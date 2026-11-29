/* ==========================================
   Videoteca Tamp — Descubrir
   Exploración editorial y búsqueda TMDB.
   ========================================== */

import { escapeHtml } from '../../utils/escape.js';
import { icon } from '../../components/ui.js';
import {
  searchTmdbTitles, getTrendingTmdbTitles, getUpcomingTmdbTitles,
  discoverTmdbTitles, getTmdbCollection, TMDB_GENRES
} from '../../services/tmdb.service.js';
import { state, watchlistEntryFor, isAdmin } from './store.js';
import { externalCardHTML, skeletonCardsHTML, emptyHTML } from './cards.js';

const QUICK = [
  { id: 'todo', label: 'Todos' }, { id: 'pelicula', label: 'Películas' },
  { id: 'serie', label: 'Series' }, { id: 'estrenos', label: 'Estrenos' }
];
const SHELVES = [
  { id: 'trending', title: 'Tendencias' },
  { id: 'upcoming', title: 'Próximos estrenos' },
  { id: 'series-popular', title: 'Series populares' },
  { id: 'movies-popular', title: 'Películas populares' },
  { id: 'top-rated', title: 'Mejor valoradas' }
];
const DISCOVERY_GENRES = TMDB_GENRES.filter(genre => ['28','35','16','18','27','10749','878'].includes(genre.id));
let resultsHost = null;
let rootRef = null;
let ctxRef = null;
let resultRequest = 0;
let busyPage = false;
let scrollListenerInstalled = false;
const visibleShelfItems = {};

function savedMatch(title) {
  const tmdbId = Number(title?.tmdbId) || 0;
  if (!tmdbId) return null;
  return state.catalog.find(item => Number(item.tmdbId) === tmdbId && item.tipo === title.tipo) || null;
}

const hasTmdbFilters = () => {
  const f = state.discover.filters;
  return !!(f.genre || f.yearFrom || f.yearTo || f.rating || (f.sort || 'popularity.desc') !== 'popularity.desc');
};
const hasFilters = () => hasTmdbFilters() || !!state.discover.filters.hideOwned;
const exploreMode = () => !state.discover.q.trim() && !hasFilters() && !state.discover.collection && state.discover.quick === 'todo';

function sortFilteredResults(items, sort) {
  const compare = sort === 'vote_average.desc'
    ? (a, b) => Number(b.valoracion || 0) - Number(a.valoracion || 0) || Number(b.voteCount || 0) - Number(a.voteCount || 0)
    : sort === 'primary_release_date.desc'
      ? (a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))
      : (a, b) => Number(b.popularity || 0) - Number(a.popularity || 0);
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => compare(a.item, b.item) || a.index - b.index)
    .map(entry => entry.item);
}

function titleItems() {
  const d = state.discover;
  const tipo = d.quick === 'pelicula' || d.quick === 'serie' ? d.quick : 'todo';
  let items = Array.isArray(d.items) ? d.items : [];
  if (tipo !== 'todo') items = items.filter(item => item.tipo === tipo);
  if (d.quick === 'estrenos') items = items.filter(item => item.fecha && item.fecha >= new Date().toISOString().slice(0, 10));
  if (d.filters.hideOwned) items = items.filter(item => !savedMatch(item));
  return items;
}

function cards(items, prefix = 0) {
  return items.map((title, index) => externalCardHTML(title, {
    inLibrary: !!savedMatch(title), inWatchlist: !!watchlistEntryFor(title), canAdd: isAdmin(), index: prefix + index
  })).join('');
}

function shelfHTML(shelf, seen = new Set()) {
  const entry = state.discover.shelves[shelf.id] || { loading: true, items: [] };
  visibleShelfItems[shelf.id] = [];
  if (entry.error) return `<section class="sx-discover-shelf"><div class="sx-discover-shelf-head"><h2>${shelf.title}</h2><button type="button" class="sx-link" data-retry-shelf="${shelf.id}">Reintentar</button></div><p class="sx-muted">${escapeHtml(entry.error)}</p></section>`;
  if (entry.loading) return `<section class="sx-discover-shelf"><div class="sx-discover-shelf-head"><h2>${shelf.title}</h2></div><div class="sx-discover-rail sx-discover-rail--skeleton">${Array.from({length:6}, () => '<span class="sx-skeleton sx-skeleton--poster"></span>').join('')}</div></section>`;
  const items = (entry.items || []).filter(item => !seen.has(`${item.tipo}:${item.tmdbId || item.id}`));
  visibleShelfItems[shelf.id] = items;
  if (!items.length) return '';
  return `<section class="sx-discover-shelf" aria-label="${shelf.title}">
    <div class="sx-discover-shelf-head"><h2>${shelf.title}</h2><div class="sx-discover-shelf-tools"><div class="sx-discover-arrows"><button type="button" data-shelf-scroll="-1" data-scroll-id="${shelf.id}" aria-label="Desplazar ${shelf.title} a la izquierda">${icon('chevron-left', 17)}</button><button type="button" data-shelf-scroll="1" data-scroll-id="${shelf.id}" aria-label="Desplazar ${shelf.title} a la derecha">${icon('chevron-right', 17)}</button></div><button type="button" class="sx-link" data-view-all="${shelf.id}">Ver todo ${icon('chevron-right', 14)}</button></div></div>
    <div class="sx-discover-rail" data-shelf-rail="${shelf.id}">${cards(items)}</div>
  </section>`;
}

function loadMoreHTML() {
  const d = state.discover;
  if (d.page >= d.totalPages) return '<p class="sx-discover-end">Has llegado al final de estos resultados.</p>';
  return `<button type="button" class="sx-btn sx-discover-more" data-load-more${busyPage ? ' disabled aria-busy="true"' : ''}>${busyPage ? 'Cargando…' : 'Cargar más'}</button>`;
}

function renderResults() {
  const d = state.discover;
  if (exploreMode()) {
    const seen = new Set();
    const shelves = SHELVES.map(shelf => {
      const entry = state.discover.shelves[shelf.id];
      const html = shelfHTML(shelf, seen);
      (entry?.items || []).forEach(item => seen.add(`${item.tipo}:${item.tmdbId || item.id}`));
      return html;
    });
    return `${shelves.join('')}${attributionHTML()}`;
  }
  const items = titleItems();
  const heading = d.collection ? (SHELVES.find(s => s.id === d.collection)?.title || 'Resultados') : d.q.trim() ? 'Resultados de búsqueda' : 'Resultados';
  const count = d.totalResults > 0 && !d.filters.hideOwned && d.collection !== 'top-rated' ? `<span class="sx-discover-count">${Number(d.totalResults).toLocaleString('es-ES')} resultados</span>` : '';
  if (d.q.trim().length === 1 && !hasFilters()) return `<div class="sx-discover-result-head"><h2>Buscar</h2></div>${emptyHTML({ title: 'Escribe al menos dos caracteres', text: 'Así consultamos el catálogo de TMDB con mejores resultados.' })}${attributionHTML()}`;
  if (d.loading && !items.length) return `<div class="sx-discover-result-head"><h2>${heading}</h2></div>${skeletonCardsHTML(10)}`;
  if (d.error && !items.length) return `<div class="sx-error" role="alert"><h3>No se pudo cargar el catálogo</h3><p>${escapeHtml(d.error)}</p><button type="button" class="sx-btn" data-retry>${icon('refresh', 16)} Reintentar</button></div>`;
  const back = d.collection ? '<button type="button" class="sx-link" data-back-explore>← Volver a explorar</button>' : '';
  const grid = items.length ? `<div class="sx-grid sx-grid--discover">${cards(items)}</div>` : emptyHTML({
    title: d.q.trim() ? `Sin resultados para «${d.q.trim()}»` : 'No hay títulos con estos filtros.',
    text: d.filters.hideOwned && d.page < d.totalPages
      ? 'Todos los títulos de esta página ya están en Biblioteca. Carga más para seguir explorando.'
      : 'Prueba a cambiar la búsqueda o restablecer los filtros.',
    actionLabel: 'Restablecer filtros', actionAttr: 'data-reset-filters'
  });
  const sortControl = hasTmdbFilters() && !d.collection ? `<label class="sx-discover-sort"><span>Ordenar</span><select data-discover-sort aria-label="Ordenar resultados"><option value="popularity.desc"${(d.filters.sort || 'popularity.desc') === 'popularity.desc' ? ' selected' : ''}>Popularidad</option><option value="vote_average.desc"${d.filters.sort === 'vote_average.desc' ? ' selected' : ''}>Valoración</option><option value="primary_release_date.desc"${d.filters.sort === 'primary_release_date.desc' ? ' selected' : ''}>Más recientes</option></select></label>` : '';
  return `<div class="sx-discover-result-head"><div><h2>${escapeHtml(heading)}</h2>${count}</div><div class="sx-discover-result-actions">${sortControl}${back}</div></div>
    ${d.error ? `<p class="sx-error-text" role="status">No se pudieron cargar más resultados: ${escapeHtml(d.error)}</p>` : ''}
    ${grid}${items.length || (d.filters.hideOwned && d.page < d.totalPages) ? loadMoreHTML() : ''}
    ${attributionHTML()}`;
}

function attributionHTML() {
  return `<p class="sx-attribution sx-tmdb-attribution"><img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB" loading="lazy"><span>This product uses the TMDB API but is not endorsed or certified by TMDB. <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">themoviedb.org</a></span></p>`;
}

function paint() {
  if (!resultsHost?.isConnected) return;
  rememberShelfScroll();
  resultsHost.innerHTML = renderResults();
  bindResults();
  restoreShelfScroll();
}

function pageScroller() {
  return document.querySelector('.app-shell .content') || document.scrollingElement;
}

function rememberShelfScroll() {
  if (!resultsHost?.isConnected) return;
  const positions = { ...state.discover.shelfScroll };
  resultsHost.querySelectorAll('[data-shelf-rail]').forEach(rail => { positions[rail.dataset.shelfRail] = rail.scrollLeft; });
  state.discover.shelfScroll = positions;
}

function restoreShelfScroll() {
  requestAnimationFrame(() => {
    resultsHost?.querySelectorAll('[data-shelf-rail]').forEach(rail => {
      rail.scrollLeft = Number(state.discover.shelfScroll[rail.dataset.shelfRail]) || 0;
    });
  });
}

function addFromCard(title, button) {
  if (!title || button.disabled) return;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.setAttribute('aria-label', `Añadiendo ${title.titulo} a la biblioteca`);
  const task = ctxRef?.quickAdd(title);
  if (task && typeof task.finally === 'function') task.finally(() => paint());
  else paint();
}

async function requestResultPage({ append = false } = {}) {
  const d = state.discover;
  const requestId = ++resultRequest;
  const page = append ? d.page + 1 : 1;
  d.loading = !append;
  d.error = '';
  if (!append) { d.items = []; d.page = 1; d.totalPages = 1; d.totalResults = 0; }
  paint();
  try {
    let data;
    const filters = { ...d.filters, page };
    const quickType = ['serie', 'pelicula'].includes(d.quick) ? d.quick : 'todo';
    if (d.collection === 'trending') data = await getTrendingTmdbTitles(page);
    else if (d.collection === 'upcoming' || d.quick === 'estrenos') data = await getUpcomingTmdbTitles(page, { query: d.q.trim(), tipo: quickType });
    else if (d.collection === 'series-popular') data = await getTmdbCollection('popular', { tipo: 'serie', page });
    else if (d.collection === 'movies-popular') data = await getTmdbCollection('popular', { tipo: 'pelicula', page });
    else if (d.collection === 'top-rated') data = await getTmdbCollection('top_rated', { tipo: quickType, page });
    else if (d.q.trim() && !hasTmdbFilters()) data = await searchTmdbTitles(d.q.trim(), page, quickType);
    else {
      const types = quickType === 'todo' ? ['serie', 'pelicula'] : [quickType];
      const responses = await Promise.all(types.map(tipo => discoverTmdbTitles(tipo, {
        ...filters, query: d.q.trim(), genre: filters.genre, yearFrom: filters.yearFrom, yearTo: filters.yearTo, rating: filters.rating
      })));
      data = {
        results: responses.flatMap(response => response.results || []),
        page,
        totalPages: Math.max(...responses.map(response => Number(response.totalPages) || 1)),
        totalResults: responses.reduce((total, response) => total + (Number(response.totalResults) || 0), 0)
      };
    }
    if (requestId !== resultRequest) return;
    const incoming = Array.isArray(data?.results) ? data.results : [];
    d.items = append ? [...d.items, ...incoming] : incoming;
    // TMDB ordena cada tipo por separado. Al combinar películas y series,
    // vuelve a ordenar todos los resultados cargados para mantener un único
    // ranking coherente también al añadir páginas.
    if (!d.collection && hasTmdbFilters()) d.items = sortFilteredResults(d.items, d.filters.sort);
    d.page = Number(data?.page) || page;
    d.totalPages = Math.max(1, Number(data?.totalPages) || 1);
    d.totalResults = Number(data?.totalResults) || 0;
  } catch (error) {
    if (requestId !== resultRequest) return;
    d.error = error?.message || 'No se pudo conectar con TMDB.';
  } finally {
    if (requestId === resultRequest) { d.loading = false; busyPage = false; paint(); }
  }
}

async function loadShelf(id) {
  const shelf = state.discover.shelves[id] || { items: [] };
  state.discover.shelves[id] = { ...shelf, loading: true, error: '' };
  paint();
  try {
    let data;
    if (id === 'trending') data = await getTrendingTmdbTitles();
    else if (id === 'upcoming') data = await getUpcomingTmdbTitles();
    else if (id === 'series-popular') data = await getTmdbCollection('popular', { tipo: 'serie' });
    else if (id === 'movies-popular') data = await getTmdbCollection('popular', { tipo: 'pelicula' });
    else data = await getTmdbCollection('top_rated');
    state.discover.shelves[id] = { loading: false, items: data.results || [], error: '' };
  } catch (error) {
    state.discover.shelves[id] = { loading: false, items: [], error: error?.message || 'No se pudo cargar esta colección.' };
  }
  paint();
}

function loadShelves() {
  if (state.discover.shelvesRequested) return;
  state.discover.shelvesRequested = true;
  SHELVES.forEach(shelf => { state.discover.shelves[shelf.id] = { loading: true, items: [], error: '' }; });
  paint();
  SHELVES.forEach(shelf => void loadShelf(shelf.id));
}

function startSearch() {
  clearTimeout(state.discover.timer);
  state.discover.collection = '';
  if (state.discover.q.trim().length === 1 && !hasFilters()) { state.discover.items = []; state.discover.loading = false; state.discover.error = ''; paint(); return; }
  if (exploreMode()) { paint(); loadShelves(); return; }
  void requestResultPage();
}

function openFilters() {
  rootRef?.querySelector('#sxDiscoverFilterDialog')?.showModal();
}

function bindResults() {
  if (!resultsHost) return;
  const visible = exploreMode() ? [] : titleItems();
  resultsHost.querySelectorAll('[data-external-index]').forEach(card => {
    const open = () => { const title = visible[Number(card.dataset.externalIndex)]; if (title) ctxRef?.openExternal(title); };
    card.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) { open(); return; }
      event.stopPropagation();
      const title = visible[Number(card.dataset.externalIndex)];
      if (!title) return;
      if (button.hasAttribute('data-discover-add')) addFromCard(title, button);
      else if (button.hasAttribute('data-discover-saved')) { const saved = savedMatch(title); if (saved) ctxRef?.openDetail(saved.id); }
    });
    card.addEventListener('keydown', event => { if (event.target === card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); open(); } });
  });
  resultsHost.querySelectorAll('[data-shelf-rail]').forEach(rail => {
    const items = visibleShelfItems[rail.dataset.shelfRail] || [];
    rail.querySelectorAll('[data-external-index]').forEach(card => {
      const title = items[Number(card.dataset.externalIndex)];
      card.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button) { event.stopPropagation(); if (button.hasAttribute('data-discover-add')) addFromCard(title, button); else if (button.hasAttribute('data-discover-saved') && title) { const saved = savedMatch(title); if (saved) ctxRef?.openDetail(saved.id); } return; }
        if (title) ctxRef?.openExternal(title);
      });
      card.addEventListener('keydown', event => { if (event.target === card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (title) ctxRef?.openExternal(title); } });
    });
  });
  resultsHost.querySelectorAll('[data-view-all]').forEach(button => button.addEventListener('click', () => {
    state.discover.collection = button.dataset.viewAll;
    state.discover.q = '';
    void requestResultPage();
  }));
  resultsHost.querySelectorAll('[data-retry-shelf]').forEach(button => button.addEventListener('click', () => void loadShelf(button.dataset.retryShelf)));
  resultsHost.querySelectorAll('[data-shelf-scroll]').forEach(button => button.addEventListener('click', () => {
    const rail = resultsHost.querySelector(`[data-shelf-rail="${button.dataset.scrollId}"]`);
    if (rail) rail.scrollBy({ left: Number(button.dataset.shelfScroll) * Math.max(rail.clientWidth * 0.8, 240), behavior: 'smooth' });
  }));
  resultsHost.querySelectorAll('[data-shelf-rail]').forEach(rail => {
    const update = () => {
      state.discover.shelfScroll[rail.dataset.shelfRail] = rail.scrollLeft;
      const buttons = resultsHost.querySelectorAll(`[data-scroll-id="${rail.dataset.shelfRail}"]`);
      if (buttons.length === 2) { buttons[0].disabled = rail.scrollLeft <= 2; buttons[1].disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2; }
    };
    rail.addEventListener('scroll', update, { passive: true });
    requestAnimationFrame(update);
  });
  resultsHost.querySelector('[data-retry]')?.addEventListener('click', () => void requestResultPage());
  resultsHost.querySelector('[data-discover-sort]')?.addEventListener('change', event => {
    state.discover.filters.sort = event.currentTarget.value;
    void requestResultPage();
  });
  resultsHost.querySelector('[data-load-more]')?.addEventListener('click', () => { if (!busyPage) { busyPage = true; void requestResultPage({ append: true }); } });
  resultsHost.querySelector('[data-back-explore]')?.addEventListener('click', () => { state.discover.collection = ''; state.discover.items = []; paint(); loadShelves(); });
  resultsHost.querySelector('[data-reset-filters]')?.addEventListener('click', () => {
    const d = state.discover; d.q = ''; d.quick = 'todo'; d.collection = ''; d.filters = { genre: '', yearFrom: '', yearTo: '', rating: '', hideOwned: false, sort: 'popularity.desc' };
    syncControls(); startSearch();
  });
}

function syncControls() {
  if (!rootRef) return;
  const d = state.discover;
  const input = rootRef.querySelector('#sxDiscoverSearch');
  if (input && input.value !== d.q) input.value = d.q;
  rootRef.querySelectorAll('[data-disc-quick]').forEach(button => button.classList.toggle('is-on', button.dataset.discQuick === d.quick));
  const summary = rootRef.querySelector('[data-filter-summary]');
  if (summary) summary.textContent = hasFilters() || d.filters.hideOwned ? 'Filtros activos' : 'Filtros';
}

export function renderDiscover(root, ctx) {
  rootRef = root;
  ctxRef = ctx;
  const d = state.discover;
  root.innerHTML = `
    <main class="sx-discover">
      <header class="sx-discover-heading"><h1>Descubrir</h1><p>Encuentra vuestra próxima historia</p></header>
      <div class="sx-series-nav" data-series-nav></div>
      <div class="sx-discover-tools">
        <label class="sx-search sx-search--big">${icon('search', 20)}
          <input type="search" id="sxDiscoverSearch" placeholder="Buscar series y películas" autocomplete="off" value="${escapeHtml(d.q)}" aria-label="Buscar series y películas en TMDB">
          <button type="button" class="sx-discover-clear" data-clear-search aria-label="Limpiar búsqueda"${d.q ? '' : ' hidden'}>${icon('x', 16)}</button>
        </label>
        <button type="button" class="sx-btn sx-discover-filter-button" data-open-filters>${icon('filter', 16)} <span data-filter-summary>Filtros</span></button>
      </div>
      <div class="sx-discover-quick" role="group" aria-label="Categorías rápidas">${QUICK.map(item => `<button type="button" class="sx-chip${d.quick === item.id ? ' is-on' : ''}" data-disc-quick="${item.id}">${item.label}</button>`).join('')}</div>
      <dialog class="sx-discover-dialog" id="sxDiscoverFilterDialog" aria-labelledby="sxDiscoverFilterTitle">
        <form method="dialog" class="sx-discover-filter-panel" id="sxDiscoverFilterForm">
          <header class="sx-discover-filter-head"><h2 id="sxDiscoverFilterTitle">Filtros</h2><button type="button" class="sx-icon-btn" data-close-filters aria-label="Cerrar">${icon('x', 18)}</button></header>
          <label class="sx-field"><span>Género</span><select name="genre"><option value="">Todos los géneros</option>${DISCOVERY_GENRES.map(g => `<option value="${g.id}"${d.filters.genre === g.id ? ' selected' : ''}>${escapeHtml(g.label)}</option>`).join('')}</select></label>
          <div class="sx-discover-years"><label class="sx-field"><span>Año desde</span><input name="yearFrom" type="number" min="1888" max="2100" value="${escapeHtml(d.filters.yearFrom)}" placeholder="Cualquiera"></label><label class="sx-field"><span>Año hasta</span><input name="yearTo" type="number" min="1888" max="2100" value="${escapeHtml(d.filters.yearTo)}" placeholder="Cualquiera"></label></div>
          <label class="sx-field"><span>Valoración mínima de TMDB</span><select name="rating"><option value="">Cualquiera</option>${[5,6,7,8,9].map(n => `<option value="${n}"${String(d.filters.rating) === String(n) ? ' selected' : ''}>${n}+ / 10</option>`).join('')}</select></label>
          <label class="sx-discover-owned"><input type="checkbox" name="hideOwned"${d.filters.hideOwned ? ' checked' : ''}> Ocultar títulos que ya tenemos</label>
          <footer class="sx-discover-filter-actions"><button type="button" class="sx-btn" data-reset-advanced>Restablecer</button><button type="submit" class="sx-btn sx-btn--primary">Ver resultados</button></footer>
        </form>
      </dialog>
      <div id="sxDiscoverResults" class="sx-discover-results" aria-live="polite"></div>
    </main>`;

  resultsHost = root.querySelector('#sxDiscoverResults');
  if (!scrollListenerInstalled) {
    document.addEventListener('scroll', () => {
      if (state.tab !== 'descubrir' || state.detailId) return;
      const scroller = pageScroller();
      if (scroller) state.discover.scrollY = scroller.scrollTop;
    }, true);
    scrollListenerInstalled = true;
  }
  root.querySelector('[data-open-filters]')?.addEventListener('click', openFilters);
  root.querySelector('[data-close-filters]')?.addEventListener('click', () => root.querySelector('#sxDiscoverFilterDialog')?.close());
  const input = root.querySelector('#sxDiscoverSearch');
  const clear = root.querySelector('[data-clear-search]');
  input?.addEventListener('input', () => {
    d.q = input.value; clear.hidden = !d.q;
    resultRequest += 1;
    d.loading = false;
    clearTimeout(d.timer);
    d.timer = setTimeout(startSearch, d.q.trim().length >= 2 || hasFilters() ? 350 : 0);
  });
  clear?.addEventListener('click', () => { d.q = ''; input.value = ''; clear.hidden = true; startSearch(); input.focus(); });
  root.querySelectorAll('[data-disc-quick]').forEach(button => button.addEventListener('click', () => {
    d.quick = button.dataset.discQuick; d.tipo = d.quick === 'estrenos' ? 'todo' : d.quick;
    root.querySelectorAll('[data-disc-quick]').forEach(other => other.classList.toggle('is-on', other === button));
    startSearch();
  }));
  root.querySelector('#sxDiscoverFilterForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let yearFrom = String(form.get('yearFrom') || '');
    let yearTo = String(form.get('yearTo') || '');
    if (yearFrom && yearTo && Number(yearFrom) > Number(yearTo)) [yearFrom, yearTo] = [yearTo, yearFrom];
    d.filters = { ...d.filters, genre: String(form.get('genre') || ''), yearFrom, yearTo, rating: String(form.get('rating') || ''), hideOwned: form.has('hideOwned') };
    if (d.quick === 'estrenos') d.quick = 'todo';
    root.querySelector('#sxDiscoverFilterDialog')?.close(); syncControls(); startSearch();
  });
  root.querySelector('[data-reset-advanced]')?.addEventListener('click', () => {
    d.filters = { genre: '', yearFrom: '', yearTo: '', rating: '', hideOwned: false, sort: 'popularity.desc' };
    root.querySelector('#sxDiscoverFilterForm')?.reset();
    syncControls();
  });
  paint();
  requestAnimationFrame(() => {
    const scroller = pageScroller();
    if (scroller && Number(state.discover.scrollY) > 0) scroller.scrollTop = Number(state.discover.scrollY);
  });
  if (exploreMode()) loadShelves();
  else if (!d.items.length && !d.loading) void requestResultPage();
}
