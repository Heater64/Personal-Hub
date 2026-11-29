import { createClient } from '@supabase/supabase-js';

const TMDB_API = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';
let genreCache = { expires: 0, values: {} };
const localRateLimits = new Map();
let localRateWarningShown = false;

function json(status, body) {
  return { status, body };
}

function mapTitle(item, genreNames = {}) {
  const type = item.media_type === 'tv' ? 'serie' : 'pelicula';
  const date = type === 'serie' ? item.first_air_date : item.release_date;
  const poster = item.poster_path ? `${IMAGE_BASE}/w500${item.poster_path}` : '';
  return {
    id: `tmdb:${item.media_type}:${item.id}`,
    tmdbId: Number(item.id),
    tmdbType: item.media_type,
    tipo: type,
    titulo: String(item.title || item.name || '').slice(0, 180),
    tituloOriginal: String(item.original_title || item.original_name || '').slice(0, 180),
    descripcion: String(item.overview || '').slice(0, 1800),
    portada: poster,
    banner: item.backdrop_path ? `${IMAGE_BASE}/w780${item.backdrop_path}` : '',
    anio: /^\d{4}/.test(date || '') ? date.slice(0, 4) : '',
    valoracion: Number.isFinite(Number(item.vote_average)) ? Number(item.vote_average) : 0,
    voteCount: Math.max(0, Number(item.vote_count) || 0),
    popularity: Math.max(0, Number(item.popularity) || 0),
    fecha: date || '',
    generosIds: Array.isArray(item.genre_ids) ? item.genre_ids.slice(0, 12) : [],
    generos: (item.genre_ids || []).map(id => genreNames[`${item.media_type}:${id}`]).filter(Boolean),
  };
}

export async function handleTmdbRequest(req, { localRateLimit = false } = {}) {
  if (req.method !== 'GET') return json(405, { error: 'Método no permitido.' });

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const tmdbToken = process.env.TMDB_ACCESS_TOKEN;
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !tmdbToken) {
    return json(503, { error: 'Falta configurar el servicio de búsqueda en el servidor.' });
  }

  const accessToken = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '');
  if (!accessToken) return json(401, { error: 'Inicia sesión para buscar en TMDB.' });

  try {
    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) return json(401, { error: 'La sesión ha caducado. Vuelve a iniciar sesión.' });

    const url = new URL(req.url || '/', 'http://localhost');
    const action = url.searchParams.get('action') || 'trending';
    const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
    if (!['search', 'trending', 'upcoming', 'details', 'season', 'discover', 'collection'].includes(action)) return json(400, { error: 'Acción TMDB no válida.' });
    if (action === 'search' && query.length < 2) return json(400, { error: 'Escribe al menos dos caracteres.' });

    // Los límites locales de una función serverless desaparecen al escalar o
    // reciclar instancias. El RPC serializa el contador por usuario en Postgres.
    const limiter = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: allowed, error: limitError } = await limiter.rpc('consume_tmdb_request', {
      p_user_id: user.id,
    });
    if (limitError) {
      if (localRateLimit) {
        const now = Date.now();
        const window = localRateLimits.get(user.id);
        const next = !window || now - window.startedAt >= 60_000
          ? { startedAt: now, count: 1 }
          : { ...window, count: window.count + 1 };
        localRateLimits.set(user.id, next);
        if (next.count <= 40) {
          if (!localRateWarningShown) {
            console.warn('[api/tmdb] RPC de límite no disponible; usando contador solo de desarrollo.');
            localRateWarningShown = true;
          }
        } else {
          return json(429, { error: 'Has hecho muchas búsquedas seguidas. Espera un momento.' });
        }
      } else {
      console.error('[api/tmdb] no se pudo comprobar el límite de peticiones:', limitError.code || 'unknown');
      return json(503, { error: 'La búsqueda no está disponible temporalmente.' });
      }
    }
    if (!limitError && allowed !== true) return json(429, { error: 'Has hecho muchas búsquedas seguidas. Espera un momento.' });

    const fetchTmdb = async (endpoint, params = {}) => {
      const tmdbUrl = new URL(`${TMDB_API}${endpoint}`);
      tmdbUrl.searchParams.set('language', 'es-ES');
      tmdbUrl.searchParams.set('include_adult', 'false');
      Object.entries(params).forEach(([key, value]) => tmdbUrl.searchParams.set(key, String(value)));
      const response = await fetch(tmdbUrl, {
        headers: { accept: 'application/json', Authorization: `Bearer ${tmdbToken}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        console.warn('[api/tmdb] upstream returned', response.status);
        throw new Error('TMDB_UPSTREAM');
      }
      return response.json();
    };

    const getGenreNames = async () => {
      if (genreCache.expires > Date.now()) return genreCache.values;
      const [movies, shows] = await Promise.all([
        fetchTmdb('/genre/movie/list'),
        fetchTmdb('/genre/tv/list'),
      ]);
      const values = {};
      (movies.genres || []).forEach(genre => { values[`movie:${genre.id}`] = genre.name; });
      (shows.genres || []).forEach(genre => { values[`tv:${genre.id}`] = genre.name; });
      genreCache = { expires: Date.now() + 24 * 60 * 60 * 1000, values };
      return values;
    };

    // Fichas y temporadas: completan metadatos sin importar nada por su cuenta.
    if (action === 'details' || action === 'season' || action === 'discover') {
      const mediaType = url.searchParams.get('type') === 'movie' ? 'movie' : 'tv';
      const tmdbId = Number(url.searchParams.get('id'));
      if (action === 'discover') {
        const genreNames = await getGenreNames();
        const genre = String(Number(url.searchParams.get('genre')) || '');
        const page = Math.min(500, Math.max(1, Number(url.searchParams.get('page')) || 1));
        const sort = String(url.searchParams.get('sort') || 'popularity.desc');
        const sortBy = ['popularity.desc', 'vote_average.desc', 'primary_release_date.desc', 'first_air_date.desc'].includes(sort)
          ? (sort === 'first_air_date.desc' && mediaType === 'movie' ? 'primary_release_date.desc' : sort === 'primary_release_date.desc' && mediaType === 'tv' ? 'first_air_date.desc' : sort)
          : (mediaType === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc');
        const params = { sort_by: sortBy, 'vote_count.gte': sortBy === 'vote_average.desc' ? 100 : 10, page };
        if (genre) params.with_genres = genre;
        const queryText = String(url.searchParams.get('query') || '').trim().slice(0, 100);
        if (queryText) params.with_text_query = queryText;
        const yearFrom = Number(url.searchParams.get('yearFrom'));
        const yearTo = Number(url.searchParams.get('yearTo'));
        const rating = Number(url.searchParams.get('rating'));
        if (rating > 0 && rating <= 10) params['vote_average.gte'] = rating;
        if (mediaType === 'movie') {
          if (yearFrom >= 1888 && yearFrom <= 2100) params['primary_release_date.gte'] = `${yearFrom}-01-01`;
          if (yearTo >= 1888 && yearTo <= 2100) params['primary_release_date.lte'] = `${yearTo}-12-31`;
        } else {
          if (yearFrom >= 1888 && yearFrom <= 2100) params['first_air_date.gte'] = `${yearFrom}-01-01`;
          if (yearTo >= 1888 && yearTo <= 2100) params['first_air_date.lte'] = `${yearTo}-12-31`;
        }
        const data = await fetchTmdb(`/discover/${mediaType}`, params);
        const results = (data.results || [])
          .filter(item => item && item.id && (item.title || item.name))
          .slice(0, 20)
          .map(item => mapTitle({ ...item, media_type: mediaType }, genreNames));
        return json(200, { results, page: data.page || page, totalPages: Math.min(500, Number(data.total_pages) || 1), totalResults: Number(data.total_results) || results.length, attribution: 'Datos e imágenes proporcionados por TMDB.' });
      }

      if (!tmdbId) return json(400, { error: 'Falta el identificador del título.' });

      if (action === 'season') {
        const seasonNumber = Math.max(0, Number(url.searchParams.get('season')) || 0);
        const data = await fetchTmdb(`/tv/${tmdbId}/season/${seasonNumber}`);
        const episodes = (data.episodes || []).map(episode => ({
          numero: Number(episode.episode_number) || 0,
          titulo: String(episode.name || '').slice(0, 180),
          descripcion: String(episode.overview || '').slice(0, 1200),
          miniatura: episode.still_path ? `${IMAGE_BASE}/w300${episode.still_path}` : '',
          duracion: Number(episode.runtime) || 0,
          fecha: episode.air_date || '',
        }));
        return json(200, { season: seasonNumber, episodes, attribution: 'Datos e imágenes proporcionados por TMDB.' });
      }

      const genreNames = await getGenreNames();
      const data = await fetchTmdb(`/${mediaType}/${tmdbId}`);
      const base = mapTitle({ ...data, media_type: mediaType }, genreNames);
      const seasons = mediaType === 'tv' && Array.isArray(data.seasons)
        ? data.seasons
            .filter(season => Number(season.season_number) > 0)
            .map(season => ({
              numero: Number(season.season_number) || 0,
              titulo: String(season.name || '').slice(0, 120),
              episodios: Number(season.episode_count) || 0,
              anio: /^\d{4}/.test(season.air_date || '') ? season.air_date.slice(0, 4) : '',
            }))
        : [];
      return json(200, {
        result: {
          ...base,
          generos: (data.genres || []).map(genre => genre.name).filter(Boolean).slice(0, 8),
          duracion: mediaType === 'movie' ? Number(data.runtime) || 0 : Number(data.episode_run_time?.[0]) || 0,
          fechaEstreno: data.release_date || data.first_air_date || '',
          estadoExterno: data.status || '',
          totalTemporadas: seasons.length,
          totalEpisodios: seasons.reduce((sum, season) => sum + season.episodios, 0),
          temporadasMeta: seasons,
        },
        attribution: 'Datos e imágenes proporcionados por TMDB.',
      });
    }

    const page = Math.min(500, Math.max(1, Number(url.searchParams.get('page')) || 1));
    let rawResults = [];
    let totalPages = 1;
    let totalResults = 0;
    if (action === 'search') {
      const requestedType = url.searchParams.get('type');
      const endpoint = requestedType === 'movie' || requestedType === 'tv' ? `/search/${requestedType}` : '/search/multi';
      const data = await fetchTmdb(endpoint, { query, page });
      rawResults = (data.results || []).map(item => ({ ...item, media_type: requestedType || item.media_type }));
      totalPages = Math.min(500, Number(data.total_pages) || 1);
      totalResults = Number(data.total_results) || 0;
    } else if (action === 'trending') {
      const data = await fetchTmdb('/trending/all/week', { region: 'ES', page });
      rawResults = data.results || [];
      totalPages = Math.min(500, Number(data.total_pages) || 1);
      totalResults = Number(data.total_results) || 0;
    } else if (action === 'upcoming') {
      const queryText = String(url.searchParams.get('query') || '').trim().slice(0, 100);
      const requestedType = url.searchParams.get('type');
      const mediaTypes = requestedType === 'movie' || requestedType === 'tv' ? [requestedType] : ['movie', 'tv'];
      const today = new Date().toISOString().slice(0, 10);
      const lastDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const datasets = await Promise.all(mediaTypes.map(async media => {
        if (media === 'movie' && !queryText) {
          const data = await fetchTmdb('/movie/upcoming', { region: 'ES', page });
          data.results = (data.results || []).filter(item => item.release_date && item.release_date >= today && item.release_date <= lastDate);
          return { media, data };
        }
        const fromKey = media === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte';
        const toKey = media === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte';
        const dateKey = media === 'movie' ? 'release_date' : 'first_air_date';
        const data = await fetchTmdb(`/discover/${media}`, {
          [fromKey]: today, [toKey]: lastDate,
          sort_by: media === 'movie' ? 'primary_release_date.asc' : 'first_air_date.asc',
          'vote_count.gte': 0, page, ...(queryText ? { with_text_query: queryText } : {}),
        });
        data.results = (data.results || []).filter(item => item[dateKey] && item[dateKey] >= today && item[dateKey] <= lastDate);
        return { media, data };
      }));
      rawResults = datasets.flatMap(({ media, data }) => (data.results || []).map(item => ({ ...item, media_type: media })))
        .sort((a, b) => String(a.release_date || a.first_air_date || '').localeCompare(String(b.release_date || b.first_air_date || '')));
      totalPages = Math.min(500, Math.max(1, ...datasets.map(({ data }) => Number(data.total_pages) || 1)));
      totalResults = datasets.reduce((sum, { data }) => sum + (Number(data.total_results) || 0), 0);
    } else if (action === 'collection') {
      const collection = String(url.searchParams.get('collection') || '');
      const type = url.searchParams.get('type') === 'serie' ? 'tv' : url.searchParams.get('type') === 'pelicula' ? 'movie' : '';
      if (!['popular', 'top_rated', 'upcoming'].includes(collection)) return json(400, { error: 'Colección no válida.' });
      const endpoints = collection === 'upcoming'
        ? [['movie', '/movie/upcoming']]
        : type ? [[type, `/${type}/${collection}`]] : [['movie', `/movie/${collection}`], ['tv', `/tv/${collection}`]];
      const datasets = await Promise.all(endpoints.map(async ([media, endpoint]) => {
        const data = await fetchTmdb(endpoint, { page, ...(collection === 'upcoming' ? { region: 'ES' } : {}) });
        return { media, data };
      }));
      rawResults = datasets.flatMap(({ media, data }) => (data.results || [])
        .filter(item => collection !== 'top_rated' || Number(item.vote_count) >= 100)
        .map(item => ({ ...item, media_type: media })));
      totalPages = Math.min(500, Math.max(1, ...datasets.map(({ data }) => Number(data.total_pages) || 1)));
      totalResults = datasets.reduce((sum, { data }) => sum + (Number(data.total_results) || 0), 0);
    }

    const genres = await getGenreNames();
    const results = rawResults
      .filter(item => (item.media_type === 'tv' || item.media_type === 'movie') && item.id && (item.title || item.name))
      .slice(0, 20)
      .map(item => mapTitle(item, genres));

    return json(200, {
      results,
      page,
      totalPages,
      totalResults: totalResults || results.length,
      attribution: 'Datos e imágenes proporcionados por TMDB.',
    });
  } catch (error) {
    console.error('[api/tmdb] request failed:', error?.message || 'unknown error');
    return json(502, { error: 'No se pudo conectar con TMDB. Comprueba la conexión e inténtalo otra vez.' });
  }
}
