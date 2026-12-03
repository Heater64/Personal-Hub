/* ==========================================
   Personal Hub v2 — Database Service
   Persistencia en Supabase con fallback a localStorage
   ========================================== */

import { supabase } from './supabase.js';
import { auth } from './auth.service.js';
import { escapeHtml } from '../utils/escape.js';
import { normalizeDecor, normalizeVideoMode, mediaList, MAX_EMOJIS } from '../utils/celebration.js';
import { cleanEventActions } from '../utils/event-actions.js';
import { userPrefKey } from '../utils/userStorage.js';
import { announcePublished } from './announce.service.js';
import { CATEGORIES } from '../data/openwhen-categories.data.js';

/**
 * Firma best-effort de las URLs recién subidas, para que la vista las pinte
 * bien a la primera cuando el bucket es privado. El import es diferido por la
 * misma razón que el de regalos: este archivo también se carga en pruebas con
 * Supabase simulado, donde la capa de firmas no existe. Si no está, no pasa
 * nada: con el bucket público la URL original sirve igual.
 */
async function warmMedia(urls) {
  const list = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
  if (!list.length) return;
  try {
    const { prepareMedia } = await import('./media.service.js');
    await prepareMedia(list);
  } catch {
    /* sin capa de firmas: la URL pública sigue sirviendo */
  }
}

// Storage keys for localStorage fallback
const KEYS = {
  reasons: 'ph.data.reasons',
  songs: 'ph.data.songs',
  gifts: 'ph.data.gifts',
  news: 'ph.data.news',
  maldiaFrases: 'ph.data.maldia.frases',
  maldiaMensajes: 'ph.data.maldia.mensajes',
  series: 'ph.data.series',
  moods: 'ph.data.moods',
  activity: 'ph.data.activity',
  analytics: 'ph.data.analytics'
};

// ==========================================
// HELPERS
// ==========================================

function lsGet(key, fallback = null) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

function lsSet(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* quota exceeded */ }
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ==========================================
// TOMBSTONE DE USUARIOS ELIMINADOS
// ==========================================
// En dev (Vite) no existe /api/users: el borrado de Supabase Auth se omite y
// listUsers() reconstruiría al usuario desde profiles/moods. Para que la
// eliminación funcione también en local (y como red de seguridad en prod),
// se guarda aquí el id de los usuarios eliminados y se filtran al listar.
const deletedUsersKey = () => userPrefKey('deletedUsers');

function getDeletedUserIds() {
  const list = lsGet(deletedUsersKey(), []);
  return Array.isArray(list) ? list : [];
}

function markUserDeleted(userId) {
  const list = getDeletedUserIds();
  if (!list.includes(userId)) {
    list.push(userId);
    lsSet(deletedUsersKey(), list);
  }
}

// ==========================================
// GUARDIA DE AUTORIZACIÓN
// ==========================================

/**
 * Barrera de autorización para toda escritura de contenido global.
 * Defensa en profundidad: la RLS de Supabase ya lo bloquea en servidor;
 * esta capa evita también el fallback a localStorage y las llamadas
 * directas desde la consola de un usuario no-admin.
 * Las acciones personales del usuario (mood, avatar, favoritos) NO pasan
 * por aquí: solo el contenido administrado por el admin.
 */
async function requireAdmin() {
  if (!auth.isAdmin()) {
    // Reintenta con el rol fresco de la DB (evita la ventana de timing
    // justo después del login, cuando refreshRole aún no ha resuelto).
    await auth.refreshRole();
    if (!auth.isAdmin()) {
      throw new Error('Acción restringida a administradores.');
    }
  }
}

// ==========================================
// SUPABASE HELPERS
// ==========================================

const CONTENT_TABLE = 'content';

// Detect if real Supabase credentials are present (not the placeholder values)
function isSupabaseConfigured() {
  const url = import.meta.env?.VITE_SUPABASE_URL;
  return !!url && !url.includes('placeholder');
}

async function loadContent(id, fallback = null) {
  try {
    const { data, error } = await supabase
      .from(CONTENT_TABLE)
      .select('data')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data?.data || fallback;
  } catch (err) {
    if (isSupabaseConfigured()) {
      // Supabase configurado pero caído/token expirado: si hay un espejo
      // local con datos, úsalos en vez de fallar (mismo patrón que
      // seriesData.loadCatalog() y gifts.service). El aviso de "Base de
      // datos no disponible" se muestra aparte vía checkConnection().
      const mirror = lsGet('ph.config.' + id, null);
      if (mirror !== null) return mirror;
      console.warn(`[db] Supabase read failed for "${id}":`, err.message);
      throw new Error(`No se pudo leer de Supabase: ${err.message}`);
    }
    return lsGet('ph.config.' + id, fallback);
  }
}

/** Fuente del editor. Una lectura fallida nunca equivale a una lista vacía. */
async function getAdminContentSnapshot(id) {
  await requireAdmin();
  const { data, error } = await supabase
    .from(CONTENT_TABLE)
    .select('data, updated_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return { id, exists: Boolean(data), data: data?.data ?? null, updatedAt: data?.updated_at ?? null };
}

/**
 * Cuántos elementos tiene una sección. Sirve para saber si al guardar se han
 * AÑADIDO cosas (lo único que avisa): editar un texto o reordenar no cambia
 * el recuento.
 */
const CONTENT_COUNT = {
  razones: d => (Array.isArray(d?.reasons) ? d.reasons.length : 0),
  canciones: d => (Array.isArray(d?.songs) ? d.songs.length : 0),
  noticias: d => (Array.isArray(d?.news) ? d.news.length : 0),
  audios: d => (Array.isArray(d?.audios) ? d.audios.length : 0),
  series: d => (Array.isArray(d?.series) ? d.series.length : 0),
  maldia_frases: d => (Array.isArray(d?.phrases) ? d.phrases.length : 0),
  maldia_mensajes: d => (Array.isArray(d?.messages) ? d.messages.length : 0),
  openwhen_letters: d => (Array.isArray(d?.letters) ? d.letters.length : 0),
  gifts: d => (Array.isArray(d?.gifts) ? d.gifts.length : 0),
  hub_dates: d => (d && typeof d === 'object' ? Object.keys(d).length : 0)
};

/**
 * Qué se anuncia al añadir contenido y con qué destino. `kind` decide el texto
 * y el interruptor en el servidor (ver announcePayload en api/push.js).
 */
const CONTENT_ANNOUNCE = {
  openwhen_letters: { kind: 'openwhen', section: 'Open When', url: '/openwhen' },
  gifts:            { kind: 'calendar', section: 'Calendario', url: '/calendario' },
  razones:          { kind: 'reason',   section: 'Razones', url: '/razones' },
  canciones:        { kind: 'content',  section: 'Canciones', url: '/canciones' },
  series:           { kind: 'content',  section: 'Series', url: '/series' },
  audios:           { kind: 'content',  section: 'Audios', url: '/rincon' },
  maldia_frases:    { kind: 'content',  section: 'Mal Día', url: '/maldia' },
  maldia_mensajes:  { kind: 'content',  section: 'Mal Día', url: '/maldia' },
  noticias:         { kind: 'content',  section: 'Noticias', url: '/' },
  hub_dates:        { kind: 'content',  section: 'Fechas especiales', url: '/' }
};

/** Categorías de cartas que aparecen por primera vez. */
function newCategoriesIn(prev, next) {
  const catsOf = value => new Set(
    (Array.isArray(value?.letters) ? value.letters : [])
      .map(letter => letter?.category)
      .filter(Boolean)
  );
  const before = catsOf(prev);
  return [...catsOf(next)].filter(cat => !before.has(cat));
}

/** Cartas cuya versión (updatedAt) cambió respecto a lo guardado. */
function updatedLettersIn(prev, next) {
  const before = new Map(
    (Array.isArray(prev?.letters) ? prev.letters : []).map(letter => [letter?.id, letter?.updatedAt])
  );
  return (Array.isArray(next?.letters) ? next.letters : [])
    .filter(letter => letter?.id && letter?.updatedAt && before.get(letter.id) !== letter.updatedAt);
}

async function saveContent(id, data, snapshot) {
  await requireAdmin(); // contenido global: solo ADMIN

  // Lo que había antes de escribir: el aviso de contenido nuevo sale solo si
  // el recuento sube. Si no se puede leer, `prev` es null y no se avisa —
  // mejor quedarse callado que anunciar todo el catálogo como «nuevo».
  const countOf = CONTENT_COUNT[id];
  let prev = snapshot?.data ?? null;
  if (!snapshot && CONTENT_ANNOUNCE[id]) {
    try { prev = await loadContent(id, null); } catch { prev = null; }
  }

  // Salvaguarda del catálogo de regalos: si lo que llega tiene una caída
  // drástica frente a lo que ya había, es un catálogo truncado (carga fallida
  // o bug) y sobrescribirlo BORRARÍA meses de contenido de un plumazo.
  // El panel ya avisa, pero esta es la red de seguridad definitiva.
  if (id === 'gifts' && !snapshot) {
    const incoming = Array.isArray(data?.gifts) ? data.gifts.length : 0;
    let current = 0;
    try {
      const before = prev || await loadContent('gifts', null);
      current = Array.isArray(before?.gifts) ? before.gifts.length : 0;
    } catch { /* si no se puede leer, no se bloquea el guardado */ }
    if (current > 0 && incoming * 2 < current) {
      throw new Error(
        `Guardado cancelado para proteger el calendario: hay ${current} regalos guardados y se ha recibido un catálogo de ${incoming}.`
      );
    }
  }

  try {
    const updatedAt = new Date(Math.max(Date.now(), (Date.parse(snapshot?.updatedAt) || 0) + 1)).toISOString();
    const table = supabase.from(CONTENT_TABLE);
    if (snapshot) {
      // La colección se guarda entera. Si otro editor guardó desde la carga,
      // el filtro evita sobrescribir sus cambios incluso entre lectura y escritura.
      const update = snapshot.exists ? table.update({ data, updated_at: updatedAt }).eq('id', id) : null;
      const write = update
        ? (snapshot.updatedAt === null ? update.is('updated_at', null) : update.eq('updated_at', snapshot.updatedAt))
        : table.insert({ id, data, updated_at: updatedAt });
      const { data: confirmed, error } = await write.select('updated_at').maybeSingle();
      if (error && error.code !== '23505') throw error;
      if (!confirmed) {
        throw new Error('El contenido cambió desde que lo abriste. Conserva tu edición y vuelve a cargar la sección antes de guardar.');
      }
      Object.assign(snapshot, { exists: true, data, updatedAt: confirmed.updated_at });
    } else {
      const { error } = await table.upsert({ id, data, updated_at: updatedAt }, { onConflict: 'id' });
      if (error) throw error;
    }
    lsSet('ph.config.' + id, data);
    notifyLocalSave(id, data);

    // Contenido nuevo → push a ella (el servidor decide interruptor y
    // silencio). No se espera: el guardado ya está hecho y un aviso que falle
    // no puede retrasar ni romper el panel.
    const announce = CONTENT_ANNOUNCE[id];
    if (announce && countOf && prev !== null) {
      const added = countOf(data) - countOf(prev);
      // Open When: cartas que se han editado desde la última versión guardada.
      const edited = id === 'openwhen_letters' ? updatedLettersIn(prev, data) : [];
      if (added > 0) {
        // Si además estrena categoría, el aviso dice cuál es.
        const newCatId = id === 'openwhen_letters' ? newCategoriesIn(prev, data)[0] : null;
        announcePublished(announce.kind, {
          count: added,
          section: announce.section,
          url: announce.url,
          newCategory: Boolean(newCatId),
          category: newCatId ? (CATEGORIES.find(c => c.id === newCatId)?.title || '') : ''
        }).catch(() => {});
      } else if (edited.length) {
        announcePublished(announce.kind, {
          count: edited.length,
          section: announce.section,
          url: announce.url,
          updated: true
        }).catch(() => {});
      }
    }
    return true;
  } catch (err) {
    if (snapshot || isSupabaseConfigured()) {
      console.warn(`[db] Supabase write failed for "${id}":`, err.message);
      throw new Error(`No se pudo guardar en Supabase: ${err.message}`);
    }
    lsSet('ph.config.' + id, data);
    notifyLocalSave(id, data);
    return true;
  }
}

function saveAdminContent(snapshot, data) {
  return saveContent(snapshot.id, data, snapshot);
}

/**
 * Tras guardar desde el propio panel: refresca el espejo local e invalida
 * cachés en memoria + avisa a las páginas montadas.
 * Sin esto, la usuaria que acaba de añadir un regalo en el Admin no lo ve
 * hasta recargar: el catálogo de regalos se cachea en memoria y la página
 * ya montada solo se repinta si alguien dispara el evento de cambio.
 * (El Realtime/polling de realtime.service.js cubre a OTROS dispositivos;
 * este camino cubre la misma sesión.)
 */
function notifyLocalSave(id, data) {
  try {
    if (data !== undefined) localStorage.setItem('ph.config.' + id, JSON.stringify(data));
  } catch { /* cuota llena: ignorar */ }

  if (id === 'gifts') {
    // Import diferido: gifts.service usa db.service, así que una importación
    // estática aquí crearía un ciclo.
    import('./gifts.service.js')
      .then(mod => mod.invalidateGiftsCache())
      .catch(() => {});
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ph:content-updated', { detail: { id } }));
  }
}

async function checkConnection() {
  if (!isSupabaseConfigured()) {
    return { ok: false, mode: 'local', message: 'Supabase no configurado. Usando localStorage.' };
  }
  try {
    const { error } = await supabase.from(CONTENT_TABLE).select('id').limit(1);
    if (error) throw error;
    return { ok: true, mode: 'supabase', message: 'Conectado a Supabase' };
  } catch (err) {
    return { ok: false, mode: 'supabase', message: err.message || 'Error de conexión con Supabase' };
  }
}

// ==========================================
// MOODS
// ==========================================

async function getMoods() {
  return lsGet(KEYS.moods, {});
}

async function readAdminMoods(options) {
  const { readAdminHistory } = await import('./admin-analytics-read.js');
  return readAdminHistory(isSupabaseConfigured() ? supabase : null, 'moods', options);
}

/**
 * Fetch all moods from Supabase within a date range (admin use).
 * Returns an array of mood rows.
 */
async function getAllMoods(startDate, endDate) {
  try {
    return (await readAdminMoods({ from: startDate, through: endDate })).rows;
  } catch (err) {
    console.warn('[db] Could not fetch all moods:', err.message);
    return [];
  }
}

/** Registros del ánimo de una fecha que la sesión actual puede consultar. */
async function getMoodsForDate(date) {
  if (!date) return [];
  return (await readAdminMoods({ from: date, through: date })).rows;
}

/**
 * Fecha del registro de ánimo más cercana en una dirección, para saltar los
 * días vacíos del detalle del Admin. Una sola consulta: se pide la primera
 * fila ordenada por fecha en vez de recorrer los días uno a uno.
 *
 * `direction` es 'next' (fecha >= from) o 'prev' (fecha <= from). `userId`
 * limita a una cuenta; sin él se miran todas (opción «Todos» del panel).
 * Devuelve 'YYYY-MM-DD' o null si no hay nada.
 */
async function getNearestMoodDate({ from, direction = 'next', userId = null, strict = false, signal } = {}) {
  if (!from || !isSupabaseConfigured()) return null;
  try {
    let query = supabase.from('moods').select('date');
    query = direction === 'prev'
      ? query.lte('date', from).order('date', { ascending: false })
      : query.gte('date', from).order('date', { ascending: true });
    if (userId) query = query.eq('user_id', userId);
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query.limit(1);
    if (error) throw error;
    return data?.[0]?.date || null;
  } catch (err) {
    if (strict) throw err;
    console.warn('[db] Could not find the nearest mood date:', err.message);
    return null;
  }
}

async function saveMood(date, moodData) {
  const moods = await getMoods();
  moods[date] = { ...moodData, updatedAt: new Date().toISOString() };
  lsSet(KEYS.moods, moods);

  // Save to Supabase
  const user = (await supabase.auth.getUser()).data?.user;
  if (user) {
    // El builder de supabase-js es thenable pero no expone .catch.
    // Además la tabla moods usa modelo de HISTORIAL (varias filas por día,
    // la constraint user_id+date se eliminó a propósito): usamos INSERT,
    // nunca upsert con onConflict (falla si la constraint no existe).
    try {
      await supabase.from('moods').insert({
        user_id: user.id, date, mood: moodData.mood,
        label: moodData.label, emoji: moodData.emoji,
        score: moodData.score, created_at: new Date().toISOString()
      });
    } catch { /* el fallback local ya está guardado */ }
  }
  return true;
}

async function getMoodMonth(year, month, { strict = false, userId, signal } = {}) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const result = {};

  try {
    const startDate = `${prefix}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${prefix}-${lastDay}`;
    const { rows, source } = await readAdminMoods({ from: startDate, through: endDate, userId, signal });
    for (const row of rows) {
      (result[row.date] ||= []).push({ ...row, source });
    }
    if (source === 'supabase' || strict || userId) return result;
  } catch (error) {
    if (strict) throw error;
  }

  // Compatibilidad con el historial antiguo del navegador.
  const localMoods = lsGet(KEYS.moods, {});
  Object.entries(localMoods).forEach(([date, data]) => {
    if (date.startsWith(prefix)) {
      result[date] = [{ ...data, source: 'local' }];
    }
  });

  return result;
}

// ==========================================
// REASONS (via content table)
// ==========================================

async function getReasons() {
  const data = await loadContent('razones', { reasons: [] });
  return data.reasons || [];
}

async function saveReasons(reasons) {
  return saveContent('razones', { reasons });
}

// ==========================================
// RINCÓN COVERS (via content table)
// ==========================================

async function getRinconCovers() {
  const data = await loadContent('rincon_covers', { covers: {} });
  return data.covers || {};
}

async function saveRinconCovers(covers) {
  return saveContent('rincon_covers', { covers });
}

// ==========================================
// FECHAS ESPECIALES (aniversario, inicio del Hub, cumpleaños)
// Se guardan en la tabla content y alimentan las métricas del
// dashboard del Admin (Años juntos, En el Hub, fechas importantes).
// ==========================================

const DEFAULT_HUB_DATES = {
  anniversary: '2025-07-03',   // aniversario de pareja: 03/07/2025 (día/mes/año)
  hubStart: '2024-05-10',      // inicio del Hub / primer mensaje
  birthday: '2012-09-03',      // cumpleaños de dada: 03/09/2012
  userBirthday: '2009-08-03',  // cumpleaños del admin: 03/08/2009
  events: [],                  // próximas cosas: [{ id, title, date, recurring, actions }]
  titles: {                    // títulos editables de los 4 días principales
    anniversary: 'Aniversario',
    hubStart: 'Primer mensaje',
    birthday: 'Cumpleaños de dada',
    userBirthday: 'Tu cumpleaños'
  },
  recurring: {                 // ¿se repite cada año? (cumpleaños/aniversario sí; una boda/viaje no)
    anniversary: true,
    hubStart: false,
    birthday: true,
    userBirthday: true
  },
  looks: {},                   // { [id]: { icon, description, type, image } } de los 4 principales
  seasonal: []                 // Halloween/Navidad editados + días temáticos nuevos
};

// Recorta texto y, si queda vacío, deja que lo ponga el consumidor.
// `image` sí puede ser '' a propósito (ese día no lleva foto).
const text = (value, fallback = '') => {
  const out = typeof value === 'string' ? value.trim() : '';
  return out || fallback;
};

/** URL de vídeo, fotos de la tira y ambiente de un día, ya limpios. Todo es
 *  opcional: vacío significa «como saldría por defecto». */
function cleanMedia(source) {
  const video = text(source?.video);
  return {
    video: /^https?:\/\//i.test(video) ? video : '',
    videoMode: normalizeVideoMode(source?.videoMode),
    gallery: mediaList(source?.gallery),
    decor: normalizeDecor(source?.decor),
    // Emojis que caen: se guardan como una lista corta separada por espacios.
    emojis: text(source?.emojis).split(/\s+/).filter(Boolean).slice(0, MAX_EMOJIS).join(' ')
  };
}

/** Normaliza un evento importante: solo guarda lo que tiene sentido.
 *  Sus `actions` son los botones que la hoja ofrecerá ese día. */
function cleanEvent(event) {
  if (!event || !text(event.title) || !text(event.date)) return null;
  return {
    id: text(event.id) || `ev${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    title: text(event.title).slice(0, 60),
    date: text(event.date),
    recurring: event.recurring === true,
    icon: text(event.icon, '✨'),
    description: text(event.description),
    type: text(event.type, 'custom'),
    image: text(event.image),
    ...cleanMedia(event),
    actions: cleanEventActions(event.actions)
  };
}

/** Normaliza un día temático: mes-día 'MM-DD' + los campos de la bienvenida. */
function cleanSeasonal(event) {
  const monthDay = text(event?.monthDay);
  // El formato no basta: '31-10' pasa el regexp pero no existe ese día y
  // nunca saltaría. Se comprueba que el mes y el día estén en rango.
  const match = /^(\d{2})-(\d{2})$/.exec(monthDay);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return {
    id: text(event.id) || `se${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    monthDay,
    title: text(event.title, 'Día especial'),
    icon: text(event.icon, '✨'),
    description: text(event.description),
    type: text(event.type, 'custom'),
    image: text(event.image),
    ...cleanMedia(event),
    enabled: event.enabled !== false
  };
}

function normalizeHubDates(data) {
  const merged = { ...DEFAULT_HUB_DATES, ...(data && typeof data === 'object' ? data : {}) };
  merged.events = Array.isArray(merged.events) ? merged.events : [];
  merged.titles = { ...DEFAULT_HUB_DATES.titles, ...(merged.titles && typeof merged.titles === 'object' ? merged.titles : {}) };
  merged.recurring = { ...DEFAULT_HUB_DATES.recurring, ...(merged.recurring && typeof merged.recurring === 'object' ? merged.recurring : {}) };
  merged.looks = merged.looks && typeof merged.looks === 'object' ? merged.looks : {};
  merged.seasonal = Array.isArray(merged.seasonal) ? merged.seasonal : [];
  return merged;
}

async function getHubDates() {
  try {
    return normalizeHubDates(await loadContent('hub_dates', {}));
  } catch {
    return { ...DEFAULT_HUB_DATES, titles: { ...DEFAULT_HUB_DATES.titles }, recurring: { ...DEFAULT_HUB_DATES.recurring }, looks: {}, seasonal: [] };
  }
}

async function getAdminHubDates() {
  const snapshot = await getAdminContentSnapshot('hub_dates');
  return { snapshot, dates: normalizeHubDates(snapshot.data) };
}

async function saveHubDates(dates, snapshot) {
  const clean = {
    anniversary: dates?.anniversary || DEFAULT_HUB_DATES.anniversary,
    hubStart: dates?.hubStart || DEFAULT_HUB_DATES.hubStart,
    birthday: dates?.birthday || DEFAULT_HUB_DATES.birthday,
    userBirthday: dates?.userBirthday || DEFAULT_HUB_DATES.userBirthday,
    events: Array.isArray(dates?.events)
      ? dates.events.map(cleanEvent).filter(Boolean)
      : [],
    titles: {
      anniversary: (dates?.titles?.anniversary || '').trim() || DEFAULT_HUB_DATES.titles.anniversary,
      hubStart: (dates?.titles?.hubStart || '').trim() || DEFAULT_HUB_DATES.titles.hubStart,
      birthday: (dates?.titles?.birthday || '').trim() || DEFAULT_HUB_DATES.titles.birthday,
      userBirthday: (dates?.titles?.userBirthday || '').trim() || DEFAULT_HUB_DATES.titles.userBirthday
    },
    recurring: {
      anniversary: dates?.recurring?.anniversary !== false,
      hubStart: dates?.recurring?.hubStart === true,
      birthday: dates?.recurring?.birthday !== false,
      userBirthday: dates?.recurring?.userBirthday !== false
    },
    // Cómo se ve cada uno de los cuatro en la bienvenida. Solo se guardan
    // los campos con contenido: un campo vacío vuelve al valor de fábrica.
    looks: Object.fromEntries(Object.entries(dates?.looks || {})
      .map(([id, look]) => [id, {
        icon: text(look?.icon),
        description: text(look?.description),
        type: text(look?.type),
        image: text(look?.image),
        ...cleanMedia(look)
      }])
      .filter(([, look]) => look.icon || look.description || look.type || look.image
        || look.video || look.gallery.length)),
    seasonal: Array.isArray(dates?.seasonal) ? dates.seasonal.map(cleanSeasonal).filter(Boolean) : []
  };
  await saveContent('hub_dates', clean, snapshot);
  return clean;
}

// ==========================================
// AUDIOS (El Rincón — archivo del día 3)
// Almacenados en la tabla `content` como el resto
// de contenido global: Supabase con fallback local.
// ==========================================

/** Lista de audios del Rincón: [{ id, date, year, month, title?, url, duration?, creator?, createdAt? }] */
async function getAudios() {
  const data = await loadContent('audios', { audios: [] });
  return Array.isArray(data?.audios) ? data.audios : [];
}

async function saveAudios(audios) {
  return saveContent('audios', { audios: Array.isArray(audios) ? audios : [] });
}

// ==========================================
// SONGS (via content table)
// ==========================================

async function getSongs() {
  const data = await loadContent('canciones', { songs: [] });
  return data.songs || [];
}

async function saveSongs(songs) {
  return saveContent('canciones', { songs });
}

// ==========================================
// GIFTS (via content table)
// ==========================================

async function getGifts() {
  const data = await loadContent('gifts', { gifts: [], months: {} });
  return data;
}

async function saveGifts(data) {
  return saveContent('gifts', data);
}

// ==========================================
// NEWS (via content table)
// ==========================================

async function getNews() {
  const data = await loadContent('noticias', { news: [] });
  return data.news || [];
}

async function saveNews(news) {
  return saveContent('noticias', { news });
}

// ==========================================
// MAL DÍA (via content table)
// ==========================================

async function getMaldiaFrases() {
  const data = await loadContent('maldia_frases', { phrases: [] });
  return data.phrases || [];
}

async function getMaldiaMensajes() {
  const data = await loadContent('maldia_mensajes', { messages: [] });
  return data.messages || [];
}

async function saveMaldiaFrases(frases) {
  return saveContent('maldia_frases', { phrases: frases });
}

async function saveMaldiaMensajes(mensajes) {
  return saveContent('maldia_mensajes', { messages: mensajes });
}

// ==========================================
// SERIES (via content table) — catálogo COMPARTIDO
// (la sección Series y el Admin lo leen/escriben en seriesData.js;
// aquí solo vive la capa Supabase, con fallback offline al espejo local)
// ==========================================

async function getSeries() {
  const data = await loadContent('series', { series: null });
  return data;
}

async function saveSeries(catalog) {
  return saveContent('series', { series: catalog });
}

// ==========================================
// OPEN WHEN (via content table) — cartas personalizadas del Admin
// (OpenWhen.js las fusiona con las cartas base de la app)
// ==========================================

function readOpenWhenCatalogMirror() {
  try {
    const raw = localStorage.getItem('ph.config.openwhen_letters');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.letters)) return null;
    return { letters: parsed.letters, categories: Array.isArray(parsed.categories) ? parsed.categories : [] };
  } catch { return null; }
}

async function getOpenWhenCatalog() {
  try {
    const data = await loadContent('openwhen_letters');
    if (Array.isArray(data?.letters)) {
      const catalog = { letters: data.letters, categories: Array.isArray(data.categories) ? data.categories : [] };
      try { localStorage.setItem('ph.config.openwhen_letters', JSON.stringify(catalog)); } catch { /* cuota llena: ignorar */ }
      return catalog;
    }
  } catch { /* sin red o Supabase caído: seguir con el espejo local */ }
  return readOpenWhenCatalogMirror() || { letters: [], categories: [] };
}

async function getOpenWhenLetters() {
  return (await getOpenWhenCatalog()).letters;
}

async function saveOpenWhenLetters(customLetters) {
  const catalog = await getOpenWhenCatalog();
  return saveContent('openwhen_letters', { letters: customLetters, categories: catalog.categories });
}

async function saveOpenWhenCatalog(customLetters, customCategories = []) {
  return saveContent('openwhen_letters', { letters: customLetters, categories: customCategories });
}

// ==========================================
// ACTIVITY LOG (via Supabase)
// ==========================================

async function logActivity(action, details) {
  const userId = auth.getUser()?.id || '';
  const timestamp = new Date().toISOString();
  const stored = lsGet(KEYS.activity, []);
  const activities = Array.isArray(stored) ? stored : [];
  activities.unshift({
    id: generateId(), action,
    details: details || '',
    timestamp, user_id: userId
  });
  if (activities.length > 200) activities.length = 200;
  lsSet(KEYS.activity, activities);

  if (!isSupabaseConfigured() || !userId) return;
  try {
    const { error } = await supabase.from('activity_log').insert({
      action, user_id: userId, details: details || '', timestamp
    });
    if (error) throw error;
  } catch (error) {
    console.warn('[db] Actividad no sincronizada:', error.message);
  }
}

async function readAdminActivity(options) {
  const { readAdminHistory } = await import('./admin-analytics-read.js');
  return readAdminHistory(isSupabaseConfigured() ? supabase : null, 'activity', {
    ...options, localRows: lsGet(KEYS.activity, [])
  });
}

async function getActivity(limit = 50) {
  try {
    return (await readAdminActivity({ limit })).rows;
  } catch (err) {
    console.warn('[db] Supabase activity read failed:', err.message);
    return lsGet(KEYS.activity, []).slice(0, limit);
  }
}

// ==========================================
// GENERIC COLLECTION HELPERS
// ==========================================

async function getCollection(key, fallback = []) {
  return lsGet(key, fallback);
}

async function saveCollection(key, data) {
  lsSet(key, data);
  return true;
}

// ==========================================
// ANALYTICS
// ==========================================

async function trackVisit(page) {
  const userId = auth.getUser()?.id || '';
  const visit = { page, timestamp: new Date().toISOString(), id: generateId(), user_id: userId };
  // Espejo local (offline / fallback).
  const analytics = lsGet(KEYS.analytics, { visits: [] });
  const history = Array.isArray(analytics?.visits) ? analytics.visits : [];
  history.push(visit);
  lsSet(KEYS.analytics, { visits: history.slice(-500) });

  // Sync a Supabase (analytics_visits): el Admin ve la actividad de cada
  // usuario aunque navegue desde otro dispositivo. RLS: insert = cualquier
  // autenticado, select = solo admin; aquí solo se inserta.
  if (!isSupabaseConfigured() || !userId) return;
  try {
    const { error } = await supabase.from('analytics_visits').insert({
      user_id: userId,
      page,
      timestamp: visit.timestamp,
      user_agent: (typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '').slice(0, 200)
    });
    if (error) console.warn('[db] Visita no sincronizada:', error.message);
  } catch (err) {
    console.warn('[db] Visita no sincronizada:', err.message);
  }
}

async function getAnalytics() { return lsGet(KEYS.analytics, { visits: [] }); }

async function readAdminVisits(options) {
  const { readAdminHistory } = await import('./admin-analytics-read.js');
  return readAdminHistory(isSupabaseConfigured() ? supabase : null, 'visits', {
    ...options, localRows: lsGet(KEYS.analytics, { visits: [] })?.visits
  });
}

/**
 * Visitas registradas para el Admin: [{ id, user_id, page, timestamp }] de
 * más a menos reciente. En Supabase la RLS solo deja leer al admin; si no
 * hay acceso (modo local), se devuelve el espejo local.
 * El tiempo por sección se calcula en el cliente por atribución entre
 * visitas consecutivas de la misma persona (gap <= 30 min).
 */
async function getPageVisits(limit = 2000) {
  let rows;
  try {
    ({ rows } = await readAdminVisits({ limit }));
  } catch (err) {
    console.warn('[db] Lectura de visitas fallida:', err.message);
    const { readAdminHistory } = await import('./admin-analytics-read.js');
    ({ rows } = await readAdminHistory(null, 'visits', {
      limit, localRows: lsGet(KEYS.analytics, { visits: [] })?.visits
    }));
  }
  return rows.map(v => ({
    id: v.id, user_id: v.user_id || '', page: v.page || '/', timestamp: v.timestamp
  }));
}

// ==========================================
// USERS & MOOD HISTORY
// ==========================================

// Cache in-flight listUsers() promise to avoid duplicate parallel requests
// and prevent race conditions that make the UI flicker.
let listUsersPromise = null;

// Fetch all moods for a specific user, sorted by date descending.
async function getUserMoods(userId, { strict = false, limit = 1000, signal } = {}) {
  if (!userId) return [];
  try {
    return (await readAdminMoods({ userId, limit, signal })).rows;
  } catch (err) {
    if (strict) throw err;
    console.warn('[db] Could not fetch user moods:', err.message);
    return [];
  }
}

// Upload avatar to Supabase Storage and update user metadata.
// Requires a public 'avatars' bucket with appropriate RLS policies.
async function uploadAvatar(file) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');

  if (!file.type.startsWith('image/')) {
    throw new Error('Solo se permiten imágenes');
  }

  if (file.size > 2 * 1024 * 1024) {
    throw new Error('La imagen no puede superar los 2 MB');
  }

  const fileExt = file.name.split('.').pop() || 'jpg';
  const filePath = `${user.id}/${Date.now()}.${fileExt}`;

  // 1. Upload to Storage
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { cacheControl: '3600', upsert: true });

  if (uploadError) {
    console.error('[db] Storage upload error:', uploadError);
    if (uploadError.message?.includes('row-level security policy') || uploadError.code === '42501') {
      throw new Error('No tienes permisos para subir la imagen. Verifica que el bucket "avatars" exista y que hayas iniciado sesión.');
    }
    throw new Error('Hubo un problema al subir la imagen. Inténtalo de nuevo.');
  }

  // 2. Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  // El avatar recién subido se firma ya: con el bucket privado la URL
  // pública no serviría hasta el siguiente repintado.
  await warmMedia([publicUrl]);

  // 3. Update auth metadata
  const { error: updateError } = await supabase.auth.updateUser({
    data: { avatar_url: publicUrl }
  });
  if (updateError) throw updateError;

  // 4. Update profiles table (best effort, log only)
  try {
    const { error: profileError } = await supabase.from('profiles').upsert(
      { id: user.id, avatar_url: publicUrl, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
    if (profileError) {
      console.warn('[db] Profile table update skipped/failed:', profileError.message);
    }
  } catch (err) {
    console.warn('[db] Profile upsert error:', err);
  }

  return publicUrl;
}

/**
 * Límite por tipo de subida, en MB. Única fuente de verdad: el panel de
 * admin construye con esto tanto el texto que promete ("máx. 5 MB") como la
 * comprobación previa, así que ya no puede desincronizarse del servicio.
 */
export const UPLOAD_LIMITS = { galeria: 5, memes: 50, audios: 50 };

// Upload gallery photos to Supabase Storage (same storage system as avatars).
// Falls back to 'galeria' bucket, then 'avatars' if the gallery bucket is missing.
async function uploadGalleryPhotos(files) {
  await requireAdmin(); // subir fotos de la galería: solo ADMIN
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');
  if (!files?.length) return [];

  const images = [...files].filter(f => f.type.startsWith('image/'));
  if (!images.length) throw new Error('Solo se permiten imágenes');
  const oversized = images.find(f => f.size > UPLOAD_LIMITS.galeria * 1024 * 1024);
  if (oversized) throw new Error(`Cada foto no puede superar los ${UPLOAD_LIMITS.galeria} MB`);

  const buckets = ['galeria'];
  const urls = [];

  for (const file of images) {
    const fileExt = file.name.split('.').pop() || 'jpg';
    const filePath = `galeria/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${fileExt}`;
    let uploaded = false;
    let uploadError = null;

    for (const bucket of buckets) {
      const { error } = await supabase.storage.from(bucket).upload(filePath, file, { cacheControl: '3600', upsert: false });
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filePath);
        urls.push(publicUrl);
        uploaded = true;
        break;
      }
      uploadError = error;
    }

    if (!uploaded) {
      console.error('[db] Gallery upload failed:', uploadError);
      if (uploadError?.message?.includes('row-level security policy') || uploadError?.code === '42501') {
        throw new Error('No tienes permisos para subir fotos. Verifica el bucket "galeria" en Supabase.');
      }
      throw new Error('Hubo un problema al subir una foto. Inténtalo de nuevo.');
    }
  }

  // Firmas listas antes de devolver: la galería pinta al instante y con el
  // bucket privado no hay primer intento fallido.
  await warmMedia(urls);
  return urls;
}

// Upload memes (images AND videos) to Supabase Storage.
// Falls back to 'memes' bucket, then 'galeria', then 'avatars'.
async function uploadMemes(files) {
  await requireAdmin(); // subir memes: solo ADMIN
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');
  if (!files?.length) return [];

  const media = [...files].filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));
  if (!media.length) throw new Error('Solo se permiten imágenes y vídeos');
  const oversized = media.find(f => f.size > UPLOAD_LIMITS.memes * 1024 * 1024);
  if (oversized) throw new Error(`Cada archivo no puede superar los ${UPLOAD_LIMITS.memes} MB`);

  const buckets = ['memes', 'galeria'];
  const urls = [];

  for (const file of media) {
    const fileExt = file.name.split('.').pop() || (file.type.startsWith('video/') ? 'mp4' : 'jpg');
    const filePath = `memes/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${fileExt}`;
    let uploaded = false;
    let uploadError = null;

    for (const bucket of buckets) {
      const { error } = await supabase.storage.from(bucket).upload(filePath, file, { cacheControl: '3600', upsert: false });
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filePath);
        urls.push(publicUrl);
        uploaded = true;
        break;
      }
      uploadError = error;
    }

    if (!uploaded) {
      console.error('[db] Meme upload failed:', uploadError);
      if (uploadError?.message?.includes('row-level security policy') || uploadError?.code === '42501') {
        throw new Error('No tienes permisos para subir memes. Verifica el bucket "memes" en Supabase.');
      }
      throw new Error('Hubo un problema al subir un archivo. Inténtalo de nuevo.');
    }
  }

  await warmMedia(urls);
  return urls;
}

// Upload audios (notas de voz, grabaciones) to Supabase Storage.
// Falls back to 'audios' bucket, then 'memes', then 'galeria'.
async function uploadAudios(files) {
  await requireAdmin(); // subir audios: solo ADMIN
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');
  if (!files?.length) return [];

  const audio = [...files].filter(f => f.type.startsWith('audio/'));
  if (!audio.length) throw new Error('Solo se permiten archivos de audio');
  const oversized = audio.find(f => f.size > UPLOAD_LIMITS.audios * 1024 * 1024);
  if (oversized) throw new Error(`Cada audio no puede superar los ${UPLOAD_LIMITS.audios} MB`);

  const buckets = ['audios', 'memes', 'galeria'];
  const urls = [];

  for (const file of audio) {
    const fileExt = file.name.split('.').pop() || 'm4a';
    const filePath = `audios/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${fileExt}`;
    let uploaded = false;
    let uploadError = null;

    for (const bucket of buckets) {
      const { error } = await supabase.storage.from(bucket).upload(filePath, file, { cacheControl: '3600', upsert: false });
      if (!error) {
        const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filePath);
        urls.push(publicUrl);
        uploaded = true;
        break;
      }
      uploadError = error;
    }

    if (!uploaded) {
      console.error('[db] Audio upload failed:', uploadError);
      if (uploadError?.message?.includes('row-level security policy') || uploadError?.code === '42501') {
        throw new Error('No tienes permisos para subir audios. Verifica el bucket "audios" en Supabase.');
      }
      throw new Error('Hubo un problema al subir el audio: ' + (uploadError?.message || 'inténtalo de nuevo'));
    }
  }

  await warmMedia(urls);
  return urls;
}

async function listUsers({ skipAdminApi = false } = {}) {
  await requireAdmin(); // la lista de usuarios es dato de ADMIN (emails, roles)
  if (listUsersPromise) return listUsersPromise;

  listUsersPromise = (async () => {
    // localUsers is the cached merged list from a previous successful call.
    // We keep it as a fallback if the API fails, but we don't use it for
    // deduplication because that would skip real users already in the cache.
    const localUsers = lsGet('ph.data.users', []);
    const existingIds = new Set();
    const mergedUsers = [];

    // 1. Try to fetch all real Supabase Auth users from the admin API.
    //    This requires SUPABASE_SERVICE_ROLE_KEY on the server/Vercel.
    try {
      const sessionRes = await supabase.auth.getSession();
      const accessToken = sessionRes.data?.session?.access_token;

      if (accessToken && !skipAdminApi) {
        const res = await fetch('/api/users', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        // En dev (Vite) /api/users no existe y devuelve el HTML del SPA con
        // 200: sin esta comprobación, res.json() fallaba y llenaba la consola
        // de avisos que parecían errores reales.
        const isJson = (res.headers.get('content-type') || '').includes('application/json');
        if (res.ok && isJson) {
          const authUsers = await res.json();
          authUsers.forEach(u => {
            if (!existingIds.has(u.id)) {
              mergedUsers.push(u);
              existingIds.add(u.id);
            }
          });
        } else if (isJson) {
          // Solo un error de verdad del endpoint; el HTML del SPA de dev no.
          const err = await res.json().catch(() => ({}));
          console.warn('[db] /api/users failed:', res.status, err.error || res.statusText);
        }
      }
    } catch (err) {
      console.warn('[db] Could not fetch users from /api/users:', err.message);
    }

    // 2. Query profiles table (created via Supabase trigger on auth.users)
    //    If the table doesn't exist yet, supabase returns an error silently
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, email, name, avatar_url, role, created_at, updated_at')
        .limit(100);

      if (!error && profiles && profiles.length > 0) {
        profiles.forEach(p => {
          if (!existingIds.has(p.id)) {
            mergedUsers.push({
              id: p.id, email: p.email || '',
              name: p.name || p.email?.split('@')[0] || '',
              role: p.role || 'user',
              enabled: true, photo: p.avatar_url || '',
              created_at: p.created_at, last_login: ''
            });
            existingIds.add(p.id);
          }
        });
      }
    } catch { /* profiles table might not exist */ }

    // 3. Derive users from moods table (anyone who submitted a mood is a real user)
    try {
      const { data: moodUsers, error } = await supabase
        .from('moods')
        .select('user_id')
        .limit(1000);

      if (!error && moodUsers && moodUsers.length > 0) {
        const uniqueIds = [...new Set(moodUsers.map(m => m.user_id))];
        for (const uid of uniqueIds) {
          if (!existingIds.has(uid)) {
            mergedUsers.push({
              id: uid, email: '', name: uid.slice(0, 8) + '...',
              role: 'user', enabled: true, photo: '',
              created_at: '', last_login: ''
            });
            existingIds.add(uid);
          }
        }
      }
    } catch { /* */ }

    // 4. Add cached/manually created users as fallback (only if not already fetched)
    localUsers.forEach(u => {
      if (!existingIds.has(u.id)) {
        mergedUsers.push(u);
        existingIds.add(u.id);
      }
    });

    // 5. Excluye los usuarios eliminados (tombstone local): en dev /api/users
    //    no existe, así que sin este filtro el usuario reaparecía al recargar.
    const deletedIds = new Set(getDeletedUserIds());
    const visibleUsers = mergedUsers.filter(u => !deletedIds.has(u.id));

    // Cache merged list
    lsSet('ph.data.users', visibleUsers);
    return visibleUsers;
  })();

  try {
    return await listUsersPromise;
  } finally {
    listUsersPromise = null;
  }
}

async function requestAdminUsers(payload) {
  const { data, error } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (error || !token) throw new Error('La sesión de administración ha caducado.');
  const response = await fetch('/api/users', {
    method: payload ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(payload ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) throw new Error('El servicio de cuentas no está disponible.');
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error || 'No se pudo completar la operación de cuentas.');
  return { body, truncated: response.headers.get('x-users-truncated') === 'true' };
}

let adminUsersRequest = null;
async function readAdminUsers() {
  await requireAdmin();
  if (!isSupabaseConfigured()) {
    return { rows: lsGet('ph.data.users', []), source: 'local', truncated: false };
  }
  if (!adminUsersRequest) {
    const request = requestAdminUsers().then(({ body, truncated }) => {
      if (!Array.isArray(body)) throw new Error('El servicio devolvió una lista de cuentas inválida.');
      return { rows: body, source: 'supabase', truncated };
    }).catch(async error => {
      // Vite devuelve el HTML de la SPA para /api/users. En desarrollo podemos
      // construir una lista parcial desde profiles/moods y la caché local.
      // Los errores JSON reales (permisos, sesión, servidor) siguen visibles.
      if (import.meta.env.DEV && error.message === 'El servicio de cuentas no está disponible.') {
        return { rows: await listUsers({ skipAdminApi: true }), source: 'local', truncated: true };
      }
      throw error;
    }).finally(() => {
      if (adminUsersRequest === request) adminUsersRequest = null;
    });
    adminUsersRequest = request;
  }
  return adminUsersRequest;
}

// ==========================================
// PROFILE SYNC — sincroniza nombre/avatar con la tabla profiles
// (el panel Admin, las invitaciones de juego y el RPC de rivales leen
//  de profiles; sin esto, cambiar el nombre no se propagaba al resto)
// ==========================================

async function saveProfile(updates) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('No hay sesión activa');
  const data = {};
  if (typeof updates?.name === 'string') data.name = updates.name;
  if (typeof updates?.avatar === 'string') data.avatar_url = updates.avatar;
  if (!Object.keys(data).length) return true;
  const { error } = await supabase.from('profiles').update({
    ...data,
    email: user.email || '',
    updated_at: new Date().toISOString()
  }).eq('id', user.id);
  if (error) {
    console.warn('[db] Profile sync skipped:', error.message);
  }
  return true;
}

async function saveUser(userId, updates) {
  await requireAdmin(); // gestión de usuarios: solo ADMIN
  let result = {};
  if (typeof userId === 'string' && isUuid(userId)) {
    const { body } = await requestAdminUsers({ action: 'update', id: userId, enabled: updates?.enabled });
    if (body?.success !== true) throw new Error('El servidor no confirmó el cambio de la cuenta.');
    adminUsersRequest = null;
    result = body;
  }
  const users = lsGet('ph.data.users', []);
  const idx = users.findIndex(u => u.id === userId);
  if (idx !== -1) {
    // Never persist passwords from the admin update form
    const { password, ...safeUpdates } = updates || {};
    users[idx] = { ...users[idx], ...safeUpdates };
    lsSet('ph.data.users', users);
  }

  return result;
}

async function createUser(userData) {
  await requireAdmin(); // creación de usuarios: solo ADMIN
  const users = lsGet('ph.data.users', []);
  // Never persist passwords (even locally) to avoid leaking credentials.
  const { password, ...safeData } = userData || {};
  const newUser = { id: generateId(), ...safeData, enabled: true, created_at: new Date().toISOString(), last_login: '' };
  users.push(newUser);
  lsSet('ph.data.users', users);
  logActivity('user_created', `Usuario creado: ${safeData.username}`);
  return newUser;
}

async function deleteUser(userId) {
  await requireAdmin(); // eliminación de usuarios: solo ADMIN
  let result = {};
  if (typeof userId === 'string' && isUuid(userId)) {
    const { body } = await requestAdminUsers({ action: 'delete', id: userId });
    if (body?.success !== true) throw new Error('El servidor no confirmó la eliminación de la cuenta.');
    adminUsersRequest = null;
    result = body;
  }
  const users = lsGet('ph.data.users', []);
  lsSet('ph.data.users', users.filter(u => u.id !== userId));
  void logActivity('user_deleted', `Usuario eliminado: ${userId}`);
  markUserDeleted(userId);
  return result;
}

/** ¿Es un id UUID real de Supabase Auth (no local)? */
function isUuid(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

// ==========================================
// GIFT RESPONSES — respuestas de regalos interactivos
// Guardado local por usuario + sincronización con la tabla
// user_progress (type='gift_responses', RLS por usuario).
// ==========================================

const GIFT_RESPONSES_TYPE = 'gift_responses';

function giftResponsesLocalKey(userId) {
  return `ph.giftResponses.${userId || 'guest'}`;
}

function lsGetGiftResponses(userId) {
  return lsGet(giftResponsesLocalKey(userId), {});
}

async function getCurrentUserId() {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || null;
  } catch {
    return null;
  }
}

/**
 * Guarda la respuesta de un usuario a un regalo (p. ej. un día del
 * calendario). El dato vive en localStorage y se sincroniza con Supabase
 * (user_progress), de modo que el Admin puede verlo aunque el usuario
 * responda desde otro dispositivo.
 */
async function saveGiftResponse(giftId, text) {
  if (!giftId) throw new Error('Falta el identificador del regalo.');
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Escribe una respuesta antes de enviar.');

  const userId = await getCurrentUserId();
  const all = lsGetGiftResponses(userId);
  let email = '';
  try {
    const { data: { user } } = await supabase.auth.getUser();
    email = user?.email || '';
  } catch { /* sin sesión */ }

  all[giftId] = { text: clean, respondedAt: new Date().toISOString(), email };
  lsSet(giftResponsesLocalKey(userId), all);

  // Sync a Supabase: una fila por usuario con todos sus regalos respondidos.
  if (userId && isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('user_progress')
        .upsert(
          { user_id: userId, type: GIFT_RESPONSES_TYPE, data: all, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,type' }
        );
      if (error) console.warn('[db] gift response sync failed:', error.message);
    } catch (err) {
      console.warn('[db] gift response sync failed:', err.message);
    }
  }
  return all[giftId];
}

/** Respuestas del usuario actual (por giftId). */
async function getMyGiftResponses() {
  const userId = await getCurrentUserId();
  if (userId && isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('data')
        .eq('user_id', userId)
        .eq('type', GIFT_RESPONSES_TYPE)
        .maybeSingle();
      if (!error && data?.data) {
        lsSet(giftResponsesLocalKey(userId), data.data);
        return data.data;
      }
    } catch { /* usa el guardado local */ }
  }
  return lsGetGiftResponses(userId);
}

/**
 * Todas las respuestas de todos los usuarios, agrupadas por giftId.
 * Uso exclusivo del Admin (la RLS del servidor lo refuerza).
 * Devuelve { [giftId]: [{ userId, email, text, respondedAt }] }.
 */
async function getAllGiftResponses() {
  const result = {};
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('user_id, data, updated_at')
        .eq('type', GIFT_RESPONSES_TYPE);
      if (!error && data) {
        data.forEach(row => {
          Object.entries(row.data || {}).forEach(([giftId, resp]) => {
            if (!result[giftId]) result[giftId] = [];
            result[giftId].push({
              userId: row.user_id,
              email: resp?.email || '',
              text: resp?.text || '',
              respondedAt: resp?.respondedAt || row.updated_at || ''
            });
          });
        });
        return result;
      }
    } catch { /* cae al guardado local */ }
  }

  // Fallback local: recoge todas las claves de respuestas de este navegador.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('ph.giftResponses.')) continue;
      const userId = key.replace('ph.giftResponses.', '');
      const all = JSON.parse(localStorage.getItem(key) || '{}');
      Object.entries(all).forEach(([giftId, resp]) => {
        if (!result[giftId]) result[giftId] = [];
        result[giftId].push({
          userId,
          email: resp?.email || '',
          text: resp?.text || '',
          respondedAt: resp?.respondedAt || ''
        });
      });
    }
  } catch { /* sin datos locales */ }
  return result;
}

// ==========================================
// SERIES — progreso de la cuenta
// Una fila por usuario en user_progress (type='series_progress') con todos
// los capítulos vistos, para que el avance viaje entre dispositivos. La copia
// local sigue siendo la caché y la red de seguridad sin conexión.
// ==========================================

const SERIES_PROGRESS_TYPE = 'series_progress';
const SERIES_FAVORITES_TYPE = 'series_favorites';
const SERIES_PODIO_TYPE = 'series_podio';

/** Lee una fila del usuario en user_progress por tipo (null si no existe). */
async function getSeriesUserData(type) {
  const userId = await getCurrentUserId();
  if (!userId || !isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from('user_progress')
      .select('data')
      .eq('user_id', userId)
      .eq('type', type)
      .maybeSingle();
    if (error && error.code !== 'PGRST116') throw error;
    return data?.data ?? null;
  } catch (err) {
    console.warn(`Error loading "${type}":`, err);
    return null;
  }
}

/** Escribe (upsert) una fila del usuario en user_progress por tipo. */
async function saveSeriesUserData(type, data) {
  const userId = await getCurrentUserId();
  if (!userId || !isSupabaseConfigured()) return { synced: false };
  try {
    const { error } = await supabase
      .from('user_progress')
      .upsert(
        { user_id: userId, type, data, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,type' }
      );
    if (error) throw error;
    return { synced: true };
  } catch (err) {
    console.warn(`Error saving "${type}":`, err);
    return { synced: false };
  }
}

/** Progreso de series del usuario ({ [itemId]: { watched: [...] } }). */
async function getSeriesProgress() {
  const value = await getSeriesUserData(SERIES_PROGRESS_TYPE);
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function saveSeriesProgress(all) {
  return saveSeriesUserData(SERIES_PROGRESS_TYPE, all);
}

// OsitosWorld stores only active editorial content. Legacy material remains in
// an offline archive and is never queried from this service.
const OSITOS_WORLD_ID = 'ositos_world';
const OSITOS_PROGRESS_TYPE = 'ositos_world_progress';
const OSITOS_PROGRESS_KEY = () => userPrefKey('ositosWorld.progress');

async function getOsitosWorld() {
  const value = await loadContent(OSITOS_WORLD_ID, null);
  return value && typeof value === 'object' ? value : null;
}

async function getOsitosWorldSnapshot() {
  await requireAdmin();
  if (isSupabaseConfigured()) return getAdminContentSnapshot(OSITOS_WORLD_ID);
  const data = lsGet(`ph.config.${OSITOS_WORLD_ID}`, null);
  return { id: OSITOS_WORLD_ID, exists: data !== null, data, updatedAt: null, local: true };
}

async function saveOsitosWorld(data, snapshot) {
  await requireAdmin();
  if (!isSupabaseConfigured()) {
    lsSet(`ph.config.${OSITOS_WORLD_ID}`, data);
    return { saved: true, local: true };
  }
  return saveContent(OSITOS_WORLD_ID, data, snapshot);
}

async function getOsitosWorldProgress() {
  const local = lsGet(OSITOS_PROGRESS_KEY(), null);
  const synced = await getSeriesUserData(OSITOS_PROGRESS_TYPE);
  return synced && typeof synced === 'object' && !Array.isArray(synced)
    ? { ...(local || {}), ...synced }
    : local;
}

async function saveOsitosWorldProgress(data) {
  lsSet(OSITOS_PROGRESS_KEY(), data);
  return saveSeriesUserData(OSITOS_PROGRESS_TYPE, data);
}

/** Ids de favoritas ([...]). */
async function getSeriesFavorites() {
  const value = await getSeriesUserData(SERIES_FAVORITES_TYPE);
  return Array.isArray(value) ? value : null;
}

function saveSeriesFavorites(list) {
  return saveSeriesUserData(SERIES_FAVORITES_TYPE, list);
}

/** Top 5: { series: [{ itemId, position, titulo }], movies: [...] }. */
async function getSeriesPodio() {
  const value = await getSeriesUserData(SERIES_PODIO_TYPE);
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function saveSeriesPodio(podio) {
  return saveSeriesUserData(SERIES_PODIO_TYPE, podio);
}

// ==========================================
// RAZONES — favoritas de la cuenta
// Una fila por usuario en user_progress (type='razones_favorites') con los ids
// guardados, para que las favoritas viajen entre dispositivos. La copia local
// sigue siendo la caché y la red de seguridad sin conexión.
// ==========================================

const RAZONES_FAVORITES_TYPE = 'razones_favorites';

/** Ids de las razones favoritas del usuario actual (null si aún no hay fila). */
async function getRazonesFavorites() {
  const value = await getSeriesUserData(RAZONES_FAVORITES_TYPE);
  return Array.isArray(value) ? value : null;
}

function saveRazonesFavorites(ids) {
  return saveSeriesUserData(RAZONES_FAVORITES_TYPE, Array.isArray(ids) ? ids : []);
}

// ==========================================
// MAL DÍA NOTES — notas que la usuaria deja para el Admin
// Mismo patrón que gift_responses: localStorage por usuario +
// sincronización con user_progress (type='maldia_notes').
// ==========================================

const MALDIA_NOTES_TYPE = 'maldia_notes';

function maldiaNotesLocalKey(userId) {
  return `ph.maldiaNotes.${userId || 'guest'}`;
}

/** Identidad de una nota para unir listas sin duplicar (fecha + texto). */
function maldiaNoteKey(n) {
  return `${n?.createdAt || ''}|${n?.text || ''}`;
}

/**
 * Une dos listas de notas preservando lo que haya en cualquiera de las dos.
 * Hace falta porque cada navegador guarda su propia copia local: si se
 * sobrescribiera el servidor con la copia local (a veces vacía), se perderían
 * las notas escritas desde otro dispositivo.
 */
function mergeMaldiaNotes(...lists) {
  const merged = [];
  const seen = new Set();
  for (const list of lists) {
    for (const n of Array.isArray(list) ? list : []) {
      if (!n || seen.has(maldiaNoteKey(n))) continue;
      seen.add(maldiaNoteKey(n));
      merged.push(n);
    }
  }
  return merged;
}

/** Lee la fila de notas en Supabase. `null` = sin respuesta (no tocar nada). */
async function readMaldiaNotesRow(userId) {
  if (!userId || !isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from('user_progress')
      .select('data')
      .eq('user_id', userId)
      .eq('type', MALDIA_NOTES_TYPE)
      .maybeSingle();
    if (error) return null;
    return Array.isArray(data?.data) ? data.data : [];
  } catch {
    return null;
  }
}

/**
 * Guarda una nota de Mal Día (para el Admin). Cada envío añade una
 * entrada con marca de tiempo; el Admin las lee desde el panel.
 * Devuelve la entrada con `synced: true/false` para que la UI pueda
 * avisar si la nota solo quedó en este dispositivo.
 */
async function saveMaldiaNote(text) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Escribe una nota antes de enviar.');

  const userId = await getCurrentUserId();
  let email = '';
  try {
    const { data: { user } } = await supabase.auth.getUser();
    email = user?.email || '';
  } catch { /* sin sesión */ }

  const entry = { text: clean, createdAt: new Date().toISOString(), email };

  // Primero se lee lo que ya existe y se une con lo local: nunca se pisa
  // la fila del servidor con una copia local posiblemente vacía o antigua.
  const local = lsGet(maldiaNotesLocalKey(userId), []);
  const remote = await readMaldiaNotesRow(userId);
  const merged = mergeMaldiaNotes(remote, local, [entry]);
  lsSet(maldiaNotesLocalKey(userId), merged);

  let synced = false;
  if (userId && remote !== null) {
    try {
      const { error } = await supabase
        .from('user_progress')
        .upsert(
          { user_id: userId, type: MALDIA_NOTES_TYPE, data: merged, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,type' }
        );
      if (error) console.warn('[db] maldia note sync failed:', error.message);
      else synced = true;
    } catch (err) {
      console.warn('[db] maldia note sync failed:', err.message);
    }
  }
  return { ...entry, synced };
}

/** Notas enviadas por la usuaria actual (más reciente primero). */
async function getMyMaldiaNotes() {
  const userId = await getCurrentUserId();
  const local = lsGet(maldiaNotesLocalKey(userId), []);
  const remote = await readMaldiaNotesRow(userId);
  if (remote === null) return (Array.isArray(local) ? local : []).toReversed();
  // Unión en ambos sentidos: lo local que aún no subió no se pierde, y lo
  // del servidor escrito desde otro dispositivo baja a este navegador.
  const merged = mergeMaldiaNotes(remote, local);
  lsSet(maldiaNotesLocalKey(userId), merged);
  return merged.toReversed();
}

/**
 * Todas las notas de todos los usuarios, más reciente primero.
 * Uso exclusivo del Admin (la RLS del servidor lo refuerza).
 */
async function getAllMaldiaNotes() {
  const result = [];
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('user_progress')
        .select('user_id, data, updated_at')
        .eq('type', MALDIA_NOTES_TYPE);
      if (!error && data) {
        data.forEach(row => {
          (Array.isArray(row.data) ? row.data : []).forEach(note => {
            result.push({
              userId: row.user_id,
              email: note?.email || '',
              text: note?.text || '',
              createdAt: note?.createdAt || row.updated_at || ''
            });
          });
        });
        result.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return result;
      }
    } catch { /* cae al guardado local */ }
  }

  // Fallback local: recoge las claves de notas de este navegador.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('ph.maldiaNotes.')) continue;
      const userId = key.replace('ph.maldiaNotes.', '');
      const all = JSON.parse(localStorage.getItem(key) || '[]');
      (Array.isArray(all) ? all : []).forEach(note => {
        result.push({ userId, email: note?.email || '', text: note?.text || '', createdAt: note?.createdAt || '' });
      });
    }
    result.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch { /* sin datos locales */ }
  return result;
}

// ==========================================
// MAL DÍA — LA CONVERSACIÓN
// Las notas de ella se guardan en su fila de user_progress (arriba).
// Las respuestas del admin van a una fila de `content`, porque la RLS de
// user_progress solo deja leer la fila propia (salvo al admin) y él tiene
// que poder escribir sin tocar la fila de otra cuenta.
// ==========================================

const MALDIA_THREAD_ID = 'maldia_conversacion';

/** Identidad estable de un mensaje (id propio o fecha + texto). */
function maldiaMessageKey(m) {
  return String(m?.id || `${m?.createdAt || ''}|${m?.text || ''}`);
}

/** Fila del hilo: respuestas del admin + claves de notas borradas. */
async function readMaldiaThread() {
  let data = null;
  try { data = await loadContent(MALDIA_THREAD_ID, { messages: [], deleted: [] }); }
  catch { data = null; }
  return {
    messages: Array.isArray(data?.messages) ? data.messages : [],
    deleted: Array.isArray(data?.deleted) ? data.deleted.map(String) : []
  };
}

/** Respuestas del admin, en orden cronológico. */
function mapMaldiaReplies(messages) {
  return (Array.isArray(messages) ? messages : [])
    .filter(m => m && String(m.text || '').trim())
    .map(m => ({
      key: maldiaMessageKey(m),
      id: m.id || '',
      text: String(m.text),
      createdAt: m.createdAt || '',
      email: m.email || '',
      replyTo: m.replyTo && String(m.replyTo.text || '').trim()
        ? { text: String(m.replyTo.text), author: String(m.replyTo.author || '') }
        : null,
      fromAdmin: true
    }));
}

async function getMaldiaReplies() {
  const { messages } = await readMaldiaThread();
  return mapMaldiaReplies(messages);
}

/**
 * Respuesta del admin dentro de la conversación. `content` se lee desde
 * cualquier sesión, así que ella la ve sin depender de su fila de
 * user_progress. Solo el admin puede escribir aquí (RLS + requireAdmin).
 * `replyTo` cita el mensaje concreto al que contesta.
 */
async function saveMaldiaReply(text, replyTo = null) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Escribe una respuesta antes de enviar.');

  let email = '';
  try {
    const { data: { user } } = await supabase.auth.getUser();
    email = user?.email || '';
  } catch { /* sin sesión */ }

  const entry = { id: generateId(), text: clean, createdAt: new Date().toISOString(), email };
  if (replyTo && String(replyTo.text || '').trim()) {
    entry.replyTo = {
      text: String(replyTo.text).trim().slice(0, 140),
      author: String(replyTo.author || '').slice(0, 40)
    };
  }

  const thread = await readMaldiaThread();
  await saveContent(MALDIA_THREAD_ID, {
    messages: [...thread.messages, entry],
    deleted: thread.deleted
  });
  return { ...entry, key: entry.id, replyTo: entry.replyTo || null, fromAdmin: true, synced: true };
}

/**
 * Borra un mensaje de la conversación (solo admin). Las respuestas viven en
 * `content`; las notas de ella, en su fila de user_progress. Al borrar una
 * nota se guarda su clave en `deleted`: sin esa lápida, la copia local del
 * dispositivo de ella la resucitaría en la siguiente lectura.
 */
async function deleteMaldiaMessage(message) {
  await requireAdmin();

  const key = maldiaMessageKey(message);
  if (!key || key === '|') throw new Error('No se sabe qué mensaje borrar.');

  const thread = await readMaldiaThread();

  if (message?.fromAdmin) {
    await saveContent(MALDIA_THREAD_ID, {
      messages: thread.messages.filter(m => maldiaMessageKey(m) !== key),
      deleted: thread.deleted
    });
    return true;
  }

  const userId = message?.userId;
  if (!userId) throw new Error('No se puede borrar: falta saber de quién es la nota.');

  const { data, error } = await supabase
    .from('user_progress')
    .select('data')
    .eq('user_id', userId)
    .eq('type', MALDIA_NOTES_TYPE)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer la nota: ${error.message}`);

  const notes = Array.isArray(data?.data) ? data.data : [];
  const remaining = notes.filter(n => maldiaMessageKey(n) !== key);
  const { error: writeError } = await supabase
    .from('user_progress')
    .upsert(
      { user_id: userId, type: MALDIA_NOTES_TYPE, data: remaining, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,type' }
    );
  if (writeError) throw new Error(`No se pudo borrar la nota: ${writeError.message}`);

  if (!thread.deleted.includes(key)) {
    await saveContent(MALDIA_THREAD_ID, {
      messages: thread.messages,
      deleted: [...thread.deleted, key]
    });
  }
  return true;
}

// Las notas que el admin escribió antes de que existiera la conversación se
// copian al hilo una sola vez por sesión de página.
let maldiaLegacyImportTried = false;

/**
 * La conversación entera, de lo más antiguo a lo más reciente: sus notas
 * (todas si es admin, solo las suyas si es ella) y las respuestas del admin.
 */
async function getMaldiaConversation() {
  const isAdmin = auth.isAdmin();
  const thread = await readMaldiaThread();
  const [notesRes] = await Promise.allSettled([
    isAdmin ? getAllMaldiaNotes() : getMyMaldiaNotes()
  ]);
  const allNotes = notesRes.status === 'fulfilled' && Array.isArray(notesRes.value)
    ? notesRes.value
    : [];

  // Las notas escritas con la cuenta del admin son mensajes suyos, no notas
  // de ella: van al hilo para que las dos cuentas las lean igual.
  const myId = isAdmin ? await getCurrentUserId() : '';
  const ownNotes = myId ? allNotes.filter(n => n.userId && n.userId === myId) : [];
  const deleted = new Set(thread.deleted);

  const notes = allNotes
    .filter(n => !ownNotes.includes(n))
    .filter(n => !deleted.has(maldiaMessageKey(n)))
    .map(n => ({ ...n, key: maldiaMessageKey(n), replyTo: null, fromAdmin: false }));

  const replies = mapMaldiaReplies(thread.messages).filter(r => !deleted.has(r.key));

  const legacy = ownNotes
    .filter(n => String(n.text || '').trim())
    .filter(n => !deleted.has(maldiaMessageKey(n)))
    .filter(n => !replies.some(r => `${r.createdAt}|${r.text}` === `${n.createdAt}|${n.text}`))
    .map(n => ({
      key: maldiaMessageKey(n),
      text: String(n.text || ''),
      createdAt: n.createdAt || '',
      email: n.email || '',
      replyTo: null,
      fromAdmin: true
    }));

  if (legacy.length && !maldiaLegacyImportTried) {
    maldiaLegacyImportTried = true;
    try {
      await saveContent(MALDIA_THREAD_ID, {
        messages: [
          ...thread.messages,
          ...legacy.map(l => ({ text: l.text, createdAt: l.createdAt, email: l.email }))
        ],
        deleted: thread.deleted
      });
    } catch { /* si no se puede, se quedan solo en la vista del admin */ }
  }

  const seen = new Set();
  return [...notes, ...replies, ...legacy]
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .filter(m => {
      const idea = `${m.createdAt}|${m.text}`;
      if (seen.has(idea)) return false;
      seen.add(idea);
      return true;
    });
}

// ==========================================
// FORMAT HELPERS
// ==========================================

const ACTION_LABELS = {
  'login': 'Inicio de sesión', 'logout': 'Cierre de sesión',
  'user_created': 'Usuario creado', 'user_deleted': 'Usuario eliminado',
  'user_updated': 'Usuario actualizado', 'reason_created': 'Razón creada',
  'reason_updated': 'Razón actualizada', 'reason_deleted': 'Razón eliminada',
  'song_created': 'Canción creada', 'song_updated': 'Canción actualizada',
  'song_deleted': 'Canción eliminada', 'gift_created': 'Regalo creado',
  'gift_updated': 'Regalo actualizado', 'gift_deleted': 'Regalo eliminado',
  'news_created': 'Noticia creada', 'news_updated': 'Noticia actualizada',
  'news_deleted': 'Noticia eliminada', 'series_created': 'Serie creada',
  'series_updated': 'Serie actualizada', 'series_deleted': 'Serie eliminada',
  'maldia_created': 'Frase/Mensaje creado', 'maldia_updated': 'Frase/Mensaje actualizado',
  'maldia_deleted': 'Frase/Mensaje eliminado', 'audio_created': 'Audio creado',
  'audio_updated': 'Audio actualizado', 'audio_deleted': 'Audio eliminado',
  'letter_created': 'Carta creada', 'letter_updated': 'Carta actualizada',
  'letter_deleted': 'Carta eliminada'
};

/** ¿La acción está en el catálogo? Sirve para marcar las desconocidas. */
function isKnownAction(action) { return Boolean(ACTION_LABELS[action]); }

/**
 * Etiqueta legible de una acción. Antes devolvía el id crudo ("test_probe",
 * "user_updated_2") cuando no estaba en el catálogo, y esa cadena acababa
 * tal cual en el desplegable de filtros y en la lista del panel.
 */
function formatAction(action) {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  const s = String(action || '').trim();
  if (!s) return 'Acción sin nombre';
  return s.replace(/[_-]+/g, ' ').replace(/^\w/, c => c.toUpperCase());
}

// ==========================================
// EXPORTS
// ==========================================

export const db = {
  getAdminContentSnapshot, saveAdminContent, getAdminHubDates,
  readAdminVisits, readAdminMoods, readAdminActivity,
  getMoods, saveMood, getMoodMonth, getNearestMoodDate, getAllMoods, getMoodsForDate, getUserMoods,
  getReasons, saveReasons,
  getRinconCovers, saveRinconCovers,
  getHubDates, saveHubDates,
  getAudios, saveAudios,
  getSongs, saveSongs,
  getGifts, saveGifts,
  getNews, saveNews,
  getSeries, saveSeries,
  getOpenWhenCatalog, saveOpenWhenCatalog, getOpenWhenLetters, saveOpenWhenLetters,
  getSeriesProgress, saveSeriesProgress,
  getOsitosWorld, getOsitosWorldSnapshot, saveOsitosWorld,
  getOsitosWorldProgress, saveOsitosWorldProgress,
  getSeriesFavorites, saveSeriesFavorites,
  getSeriesPodio, saveSeriesPodio,
  getRazonesFavorites, saveRazonesFavorites,
  getMaldiaFrases, getMaldiaMensajes, saveMaldiaFrases, saveMaldiaMensajes,
  logActivity, getActivity, formatAction, isKnownAction,
  trackVisit, getAnalytics, getPageVisits,
  listUsers, readAdminUsers, saveUser, createUser, deleteUser, saveProfile,
  uploadAvatar, uploadGalleryPhotos, uploadMemes, uploadAudios,
  saveGiftResponse, getMyGiftResponses, getAllGiftResponses,
  saveMaldiaNote, getMyMaldiaNotes, getAllMaldiaNotes,
  saveMaldiaReply, getMaldiaReplies, getMaldiaConversation, deleteMaldiaMessage,
  escapeHtml, generateId, checkConnection, isSupabaseConfigured
};
