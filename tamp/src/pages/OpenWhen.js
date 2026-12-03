/* ==========================================
   Personal Hub v2 — Open When Page
   Biblioteca emocional: categorías, "Para ti"
   y estado nuevo/visto persistente por usuaria
   ========================================== */

import '../styles/openwhen.css';
import { icon, openSheet, closeSheets, toast } from '../components/ui.js';
import { userStore } from '../stores/user.store.js';
import { createLightbox, openLightbox, closeLightbox } from '../components/MediaLightbox.js';
import { escapeHtml, safeUrl } from '../utils/escape.js';
import { getUserPref, setUserPref } from '../utils/userStorage.js';
import { OPENWHEN_READ_PREFIX } from '../utils/stats-metrics.js';
import { db } from '../services/db.service.js';
import { seenCategories, markCategorySeen, readSeenUpdates, markUpdateSeen } from '../utils/openwhen-categories.js';
import { saveOpenWhenWidget } from '../services/widgets.service.js';
import { visualThemeFor } from '../utils/openwhen-visuals.js';
import { createOpenWhenEnvelopeAnimation } from '../utils/openwhen-envelope-animation.js';

import { CATEGORIES as BASE_CATEGORIES, TYPE_META, LETTERS, loadAllOpenWhenCatalog, loadAllOpenWhenLetters } from '../data/openwhen.data.js';
import { customCategoryIdFor, normalizeCustomCategory } from '../utils/openwhen-custom-categories.js';

// Reexportados para no romper los importadores existentes (Home, Admin).
const CATEGORIES = BASE_CATEGORIES;
export { CATEGORIES, TYPE_META, LETTERS, loadAllOpenWhenLetters };
export { loadAllOpenWhenCatalog };

/* ==========================================
   Motor multimedia — nota de voz (speechSynthesis),
   cajita musical (Web Audio) y álbumes (galería)
   ========================================== */

const PLAY_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const STOP_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';

const WAVE_HEIGHTS = [0.35, 0.7, 0.5, 0.9, 0.42, 0.62, 0.8, 0.3, 0.55, 0.75, 0.45, 0.68, 0.32, 0.82, 0.52, 0.92, 0.4, 0.72, 0.36, 0.6, 0.78, 0.46, 0.85, 0.5];

const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0 };

const MELODIES = {
  cuna: {
    name: 'Estrellita',
    noteDur: 0.6,
    gap: 0.1,
    notes: ['C4','C4','G4','G4','A4','A4','G4','F4','F4','E4','E4','D4','D4','C4','G4','G4','F4','F4','E4','E4','D4','G4','G4','F4','F4','E4','E4','D4','C4','C4','G4','G4','A4','A4','G4','F4','F4','E4','E4','D4','D4','C4']
  },
  alegre: {
    name: 'Campanitas',
    noteDur: 0.28,
    gap: 0.06,
    notes: ['C4','D4','E4','C4','C4','D4','E4','C4','E4','F4','G4','E4','F4','G4','G4','A4','G4','F4','E4','C4','G4','A4','G4','F4','E4','C4','C4','G4','C4','C4','G4','C4']
  }
};

let audioCtx = null;
let activeAudio = null;

function ensureCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function musicBoxNote(ctx, dest, freq, t, dur) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = freq * 2;
  const g = ctx.createGain();
  const g2 = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.4, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.7);
  g2.gain.setValueAtTime(0, t);
  g2.gain.linearRampToValueAtTime(0.09, t + 0.012);
  g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.3);
  osc.connect(g); g.connect(dest);
  osc2.connect(g2); g2.connect(dest);
  osc.start(t); osc.stop(t + dur * 1.8);
  osc2.start(t); osc2.stop(t + dur * 1.4);
}

function startMusicBox(melodyKey) {
  const ctx = ensureCtx();
  if (!ctx) return null;
  const melody = MELODIES[melodyKey] || MELODIES.cuna;
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  let t = ctx.currentTime + 0.06;
  melody.notes.forEach(n => {
    if (NOTE[n]) musicBoxNote(ctx, master, NOTE[n], t, melody.noteDur);
    t += melody.noteDur + melody.gap;
  });
  const duration = melody.notes.length * (melody.noteDur + melody.gap);
  const startedAt = performance.now();
  return {
    kind: 'musica',
    duration,
    startedAt,
    getElapsed: () => (performance.now() - startedAt) / 1000,
    stop() {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      } catch { /* noop */ }
      setTimeout(() => { try { master.disconnect(); } catch { /* noop */ } }, 150);
    }
  };
}

function pickSpanishVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  return (
    voices.find(v => /^es[-_]ES/i.test(v.lang) && /female|maria|maría|mónica|monica|helena|paulina|elvira|alba|lupe|sabina/i.test(v.name)) ||
    voices.find(v => /^es[-_](ES|MX)/i.test(v.lang)) ||
    voices.find(v => /^es/i.test(v.lang)) ||
    null
  );
}

function startVoiceNote(text) {
  const synth = window.speechSynthesis;
  if (!synth) return null;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'es-ES';
  utter.rate = 0.92;
  utter.pitch = 1.05;
  const voice = pickSpanishVoice();
  if (voice) utter.voice = voice;
  utter.onend = () => activeAudio?.onEnd?.();
  utter.onerror = () => activeAudio?.onEnd?.();
  synth.speak(utter);
  const words = text.trim().split(/\s+/).length;
  const startedAt = performance.now();
  return {
    kind: 'nota',
    duration: Math.min(Math.max(words * 0.42, 6), 45),
    startedAt,
    getElapsed: () => (performance.now() - startedAt) / 1000,
    stop() { synth.cancel(); }
  };
}

function startAudioFile(url) {
  // safeUrl valida el esquema pero devuelve HTML escapado: para el src del
  // <audio> (contexto JS) hace falta la URL cruda.
  if (!safeUrl(url)) return null;
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.src = String(url).trim();
  let duration = 0;
  audio.addEventListener('loadedmetadata', () => {
    duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  });
  const startedAt = performance.now();
  const played = audio.play();
  if (played?.catch) played.catch(() => { /* el navegador puede bloquear la reproducción */ });
  return {
    kind: 'audio',
    get duration() { return duration || Infinity; },
    startedAt,
    getElapsed: () => audio.currentTime,
    hasEnded: () => audio.ended,
    stop() {
      audio.pause();
      audio.currentTime = 0;
    }
  };
}

function safeAlbumUrls(urls) {
  return (Array.isArray(urls) ? urls : [])
    .map((value, index) => ({ url: safeUrl(value), index }))
    .filter(item => item.url);
}

function stopAllMedia() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (activeAudio) {
    activeAudio.player?.stop();
    activeAudio = null;
  }
  document.querySelectorAll('.ow-audio.playing').forEach(el => el.classList.remove('playing'));
  document.querySelectorAll('.ow-audio-progress-fill').forEach(el => { el.style.width = '0%'; });
  document.querySelectorAll('.ow-audio-time').forEach(el => { el.textContent = '0:00'; });
  document.querySelectorAll('.ow-play-btn').forEach(b => { b.innerHTML = PLAY_ICON; });
}

const SEEN_KEY = 'openwhen.seen';

function loadSeen() {
  try {
    const raw = getUserPref(SEEN_KEY, '[]');
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}


export function OpenWhenPage(router) {
  const page = document.createElement('div');
  page.className = 'openwhen-page';

  const query = router.currentRoute?.query || {};
  const requestedLetterId = typeof query.letter === 'string' && /^[\w-]{1,120}$/.test(query.letter) ? query.letter : '';
  let requestedLetterOpened = false;
  let pageActive = true;
  let view = 'landing'; // landing | category id | drafts | envelope | reader
  let activeLetterId = '';
  let categoryFilter = 'all';
  let openingMode = 'full';
  let openingOrigin = null;
  let openingController = null;
  const OPENWHEN_LAYOUT_KEY = 'openwhen.categoryLayout';
  let categoryLayout = normalizeCategoryLayout(getUserPref(OPENWHEN_LAYOUT_KEY, '1'));
  let categoryScrollTop = 0;
  let openingTimer = 0;
  let seen = loadSeen();
  let seenUpdates = readSeenUpdates();
  let letters = LETTERS; // se reemplaza con la lista fusionada tras cargar el Admin
  let CATEGORIES = BASE_CATEGORIES;

  function normalizeCategoryLayout(value) {
    const parsed = Number.parseInt(value, 10);
    return [1, 2, 3, 4].includes(parsed) ? parsed : 1;
  }

  function softHaptic() {
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(8);
  }

  function renderPreservingScroll() {
    const scrollTop = mainScroller().scrollTop;
    render();
    requestAnimationFrame(() => { mainScroller().scrollTop = scrollTop; updateCategoryHeaderFade(); });
  }

  function updateCategoryHeaderFade() {
    const hero = page.querySelector('[data-category-hero]');
    if (!hero) return;
    const progress = Math.min(1, Math.max(0, mainScroller().scrollTop / 180));
    hero.style.setProperty('--ow-scroll-progress', progress.toFixed(3));
  }

  // `status: 'pronto'` marca un borrador: todavía sin escribir o pendiente de
  // cambios. Es información solo del admin; para ella la carta no existe aún.
  function isDraft(letter) {
    return letter?.status === 'pronto';
  }

  function availableLetters() {
    return letters.filter(l => !isDraft(l));
  }

  function visibleLetters() {
    return userStore.isAdmin ? letters : availableLetters();
  }

  function catIdsWithLetters() {
    return CATEGORIES.filter(c => totalOf(c.id) > 0).map(c => c.id);
  }

  // Categorías que ella ya conoce. Las que lleguen después se marcan como
  // nuevas; abrir la categoría la da por vista.
  let seenCats = seenCategories(catIdsWithLetters());
  // Deja el widget con la cuenta de cartas sin descubrir desde el arranque.
  savePendingWidget();

  function isNewCategory(catId) {
    return !userStore.isAdmin && totalOf(catId) > 0 && !seenCats.includes(catId);
  }

  function persist() {
    setUserPref(SEEN_KEY, JSON.stringify(seen));
    savePendingWidget();
  }

  /**
   * Widget de Open When: cuántas cartas quedan por descubrir.
   * Se apoya en el estado que ya se guarda (`seen`), sin datos nuevos.
   */
  function savePendingWidget() {
    const siguiente = visibleLetters().find(isNew);
    saveOpenWhenWidget({ pending: newTotal(), category: siguiente?.category || '' });
  }

  function letterById(id) {
    return visibleLetters().find(l => l.id === id);
  }

  function lettersOf(catId) {
    return availableLetters().filter(l => l.category === catId);
  }

  function isNew(letter) {
    return !seen.includes(letter.id);
  }

  /** Carta editada desde la última vez que la abrió. */
  function isUpdated(letter) {
    return Boolean(letter?.updatedAt) && seenUpdates[letter.id] !== letter.updatedAt;
  }

  function newOf(catId) {
    return lettersOf(catId).filter(isNew);
  }

  function totalOf(catId) {
    return lettersOf(catId).length;
  }

  function newTotal() {
    return availableLetters().filter(isNew).length;
  }

  /* ---------- helpers de texto ---------- */
  function plural(n, singular, plural) {
    return `${n} ${n === 1 ? singular : plural}`;
  }

  function countText(catId) {
    const n = newOf(catId).length;
    const total = totalOf(catId);
    if (n === 0) return 'Todo visto por aquí 🤍';
    return `${plural(total, 'cosa', 'cosas')} · ${plural(n, 'nueva', 'nuevas')}`;
  }

  /* ---------- tarjetas ---------- */
  function mediaWidget(letter) {
    if (!letter.media) return '';
    if (letter.media.kind === 'album') {
      return `<div class="ow-album">${safeAlbumUrls(letter.media.urls).map(({ url, index }) => `
        <button class="ow-album-thumb" data-photo="${letter.id}" data-idx="${index}" aria-label="Ver foto ${index + 1}">
          <img src="${url}" alt="" loading="lazy">
        </button>`).join('')}</div>`;
    }
    if (letter.media.kind === 'video') {
      return `
      <div class="ow-video">
        <video controls playsinline preload="metadata" src="${safeUrl(letter.media.url)}"></video>
        <p class="ow-audio-caption">Vídeo · tócalo para verlo</p>
      </div>`;
    }

    const label = letter.media.kind === 'nota'
      ? 'Nota de voz'
      : letter.media.kind === 'audio'
        ? 'Audio'
        : `Canción · ${MELODIES[letter.media.melody]?.name || ''}`;
    return `
      <div class="ow-audio" data-audio="${letter.id}">
        <div class="ow-audio-bubble">
          <button class="ow-play-btn" data-play="${letter.id}" aria-label="Reproducir">${PLAY_ICON}</button>
          <div class="ow-waveform" aria-hidden="true">
            ${WAVE_HEIGHTS.map((h, i) => `<span style="--h:${h};--i:${i}"></span>`).join('')}
          </div>
          <span class="ow-audio-time">0:00</span>
        </div>
        <div class="ow-audio-progress"><span class="ow-audio-progress-fill"></span></div>
        <p class="ow-audio-caption">${label} · toca para escuchar</p>
      </div>`;
  }

  const VISUAL_MOTIFS = {
    moon: '☾ ✦',
    cloud: '☁ ·',
    sun: '☀ ✧',
    heart: '♥ ·',
    night: '✦ ·',
    nature: '✿ ❧',
    default: '✦ ·',
  };

  function letterCard(letter) {
    const fresh = isNew(letter);
    const draft = isDraft(letter);
    const updated = !draft && !fresh && isUpdated(letter);
    const visualTheme = visualThemeFor(letter);
    const rawAlbum = letter.media?.kind === 'album' ? letter.media.urls : null;
    const album = rawAlbum ? safeAlbumUrls(rawAlbum) : null;

    const media = album
      ? `<div class="ow-album">${album.slice(0, 3).map(({ url, index }) => `
          <button class="ow-album-thumb" data-photo="${letter.id}" data-idx="${index}" aria-label="Ver foto ${index + 1}">
            <img src="${url}" alt="" loading="lazy">
          </button>`).join('')}${rawAlbum.length > 3 ? `<span class="ow-album-more">+${rawAlbum.length - 3}</span>` : ''}</div>`
      : '';

    const videoThumb = letter.media?.kind === 'video'
      ? `<div class="ow-card__video" data-video="${letter.id}" role="button" aria-label="Ver vídeo">
          <video src="${safeUrl(letter.media.url)}" muted playsinline preload="metadata"></video>
          <span class="ow-card__video-play">▶</span>
        </div>`
      : '';

    // La tarjeta no puede ser un <button>: lleva miniaturas que también
    // lo son, y un botón dentro de otro es HTML inválido. El navegador
    // cerraba la tarjeta al encontrar la primera miniatura y las fotos
    // quedaban fuera. Un div con role="button" (más la activación de
    // teclado del listener de keydown) deja los botones interiores válidos.
    const adminActions = userStore.isAdmin
      ? `<details class="ow-card__admin"><summary class="ow-card-action-btn" aria-label="Más acciones para ${escapeHtml(letter.title)}">${icon('more', 17)}</summary>
          <div class="ow-card__menu"><button type="button" data-edit-letter="${letter.id}">${icon('edit',14)} Editar</button><button type="button" class="is-delete" data-delete-letter="${letter.id}">${icon('trash',14)} Eliminar</button></div>
        </details>`
      : '';

    return `
      <article class="ow-card ow-card--${visualTheme}${fresh ? ' is-new is-unopened' : ' is-opened'}${draft ? ' is-draft' : ''}" data-open="${letter.id}" tabindex="0" role="button" aria-label="Abrir ${escapeHtml(letter.title)}">
        ${adminActions}
        <button type="button" class="ow-card__open" data-open="${letter.id}">
          <span class="ow-card__envelope">${envelopeSvg(fresh ? 'closed' : 'open', visualTheme)}<span class="ow-card__motif" aria-hidden="true">${VISUAL_MOTIFS[visualTheme] || VISUAL_MOTIFS.default}</span></span>
          <span class="ow-card__body"><span class="ow-card__top"><b>${escapeHtml(letter.title)}</b>
            ${draft ? '<span class="ow-card__draft">Pronto</span>' : fresh ? '<span class="ow-card__badge">Sin abrir</span>' : updated ? '<span class="ow-card__updated">Actualizada</span>' : ''}
          </span><span class="ow-card__note">${escapeHtml(letter.note || '')}</span></span>
        </button>${media}${videoThumb}
      </article>`;
  }

  function catCard(cat) {
    const n = newOf(cat.id).length;
    const freshCat = isNewCategory(cat.id);
    const updatedCat = !freshCat && !userStore.isAdmin && lettersOf(cat.id).some(isUpdated);
    return `
      <button class="ow-cat ow-cat--${cat.id}${freshCat ? ' is-new' : ''}" data-cat="${cat.id}">
        <span class="ow-cat__ic">${cat.emoji}</span>
        <span class="ow-cat__body">
          <b>${escapeHtml(cat.title)}</b>
          <span class="ow-cat__count" data-cat-count="${cat.id}">${countText(cat.id)}</span>
          ${freshCat ? '<span class="ow-cat__new">Nueva categoría</span>' : ''}
          ${updatedCat ? '<span class="ow-cat__updated">Actualizada</span>' : ''}
        </span>
        ${n > 0 ? `<span class="ow-cat__dot" aria-label="${plural(n, 'cosa nueva', 'cosas nuevas')}"></span>` : ''}
        <span class="ow-cat__go" aria-hidden="true">${icon('chev', 15)}</span>
      </button>`;
  }

  /* ---------- vistas ---------- */
  function landingHTML() {
    const list = availableLetters();
    const cats = CATEGORIES;
    const n = list.filter(isNew).length;
    const read = Math.max(0, list.length - n);
    const drafts = userStore.isAdmin ? letters.filter(isDraft) : [];
    const adminBtn = userStore.isAdmin
      ? `<button type="button" class="ow-landing-create" data-new-letter aria-label="Escribir carta" title="Escribir carta">${icon('plus', 19)}</button>`
      : '';

    return `
      <header class="ow-landing-head">
        <div class="ow-landing-topbar">
          <button class="ow-landing-back ow-back" type="button" data-landing-back aria-label="Volver">${icon('chev', 19)}</button>
          ${adminBtn}
        </div>
        <div class="ow-landing-hero" aria-labelledby="ow-landing-title">
          <div class="ow-landing-copy"><span class="ow-landing-eyebrow">PARA CADA MOMENTO</span><h1 id="ow-landing-title">Open When</h1><p>Palabras para cuando las necesites</p></div>
          <div class="ow-landing-art" aria-hidden="true"><span class="ow-landing-art__glow"></span><span class="ow-landing-art__spark ow-landing-art__spark--one">✦</span><span class="ow-landing-art__spark ow-landing-art__spark--two">·</span>${envelopeSvg('hero', 'default')}<span class="ow-landing-art__spark ow-landing-art__spark--three">✧</span></div>
        </div>
        <div class="ow-landing-stats" role="group" aria-label="Resumen de cartas">
          <div class="ow-landing-stat"><strong>${list.length}</strong><span>Cartas disponibles</span></div>
          <div class="ow-landing-stat ow-landing-stat--pending"><strong>${n}</strong><span>Por descubrir</span></div>
          <div class="ow-landing-stat"><strong>${read}</strong><span>Leídas</span></div>
        </div>
      </header>
      <section class="ow-section" id="owCategories">
        <div class="ow-section-head"><div><h2>¿Qué necesitas hoy?</h2><p>Encuentra una carta para este momento</p></div></div>
        <div class="ow-cats">${cats.map(catCard).join('')}</div>
      </section>
      ${userStore.isAdmin ? `<button class="ow-drafts-access" type="button" data-drafts><span class="ow-drafts-access__icon">${icon('edit', 20)}</span><span><small>Solo para ti</small><b>Mis borradores</b><small>${plural(drafts.length, 'carta', 'cartas')} pendientes</small></span>${icon('chev', 16)}</button>` : ''}`;
  }

  function categoryHTML(catId) {
    const cat = CATEGORIES.find(c => c.id === catId);
    if (!cat) return landingHTML();
    const all = lettersOf(catId);
    const shown = all.filter(l => categoryFilter === 'all' || (categoryFilter === 'new' ? isNew(l) : !isNew(l)));

    const adminBtn = userStore.isAdmin
      ? `<button type="button" class="ow-category-add" data-new-letter="${catId}" aria-label="Crear carta en ${escapeHtml(cat.title)}" title="Crear carta">
          ${icon('plus', 20)}
        </button>`
      : '<span class="ow-category-add-placeholder" aria-hidden="true"></span>';
    const layoutOptions = [1, 2, 3, 4].map(columns => `
      <button type="button" class="ow-layout-btn${categoryLayout === columns ? ' is-active' : ''}" data-layout="${columns}" aria-label="${columns} ${columns === 1 ? 'columna' : 'columnas'}" aria-pressed="${categoryLayout === columns}">
        <span class="ow-layout-icon ow-layout-icon--${columns}" aria-hidden="true">${Array.from({ length: columns }, () => '<i></i>').join('')}</span>
      </button>`).join('');

    return `
      <div class="ow-category-topbar">
        <button class="ow-back" data-back aria-label="Volver">${icon('chev', 19)}</button>
        <h1>Open When</h1>
        ${adminBtn}
      </div>
      <section class="ow-category-hero ow-category-hero--${cat.id}" data-category-hero aria-labelledby="ow-category-title">
        <div class="ow-category-art" aria-hidden="true"><span class="ow-category-spark ow-category-spark--one">✦</span><span class="ow-category-spark ow-category-spark--two">·</span><span class="ow-category-emoji">${cat.emoji}</span><span class="ow-category-spark ow-category-spark--three">✧</span></div>
        <h2 id="ow-category-title">${escapeHtml(cat.title)}</h2>
        <p>${escapeHtml(cat.tagline || '')}</p>
        <div class="ow-category-counts"><span>${all.length}</span> ${plural(all.length, 'carta', 'cartas')} <i aria-hidden="true">·</i> <span>${newOf(catId).length}</span> por descubrir</div>
      </section>
      <div class="ow-category-controls">
        <div class="ow-filters" role="tablist" aria-label="Filtrar cartas">
          ${[['all','Todas'],['new','Sin abrir'],['read','Leídas']].map(([value,label]) => `<button type="button" role="tab" data-filter="${value}" aria-selected="${categoryFilter === value}" aria-controls="ow-letter-grid">${label}<span>${value === 'all' ? all.length : value === 'new' ? all.filter(isNew).length : all.filter(l => !isNew(l)).length}</span></button>`).join('')}
        </div>
        <div class="ow-layout-row"><h3>Tus cartas</h3><div class="ow-layout-picker" role="group" aria-label="Distribución de cartas">${layoutOptions}</div></div>
      </div>
      ${shown.length ? `<div class="ow-grid ow-grid--${categoryLayout}" id="ow-letter-grid">${shown.map(letterCard).join('')}</div>` : `<div class="ow-all-seen" id="ow-letter-grid">${all.length ? 'No hay cartas en este filtro.' : 'Aquí todavía no hay cartas.'}</div>`}`;
  }

  function envelopeSvg(kind = 'closed', theme = 'default') {
    const heartSeal = kind === 'hero' ? '<path class="ow-env-seal-heart" d="M60 60c-1.6-2.1-5-3.6-5-6.5 0-2.1 2.8-3.2 5-.9 2.2-2.3 5-.9 5 .9 0 2.9-3.4 4.4-5 6.5Z"/>' : '';
    return `<svg class="ow-envelope ow-envelope--${kind} ow-envelope--theme-${theme}" viewBox="0 0 120 90" aria-hidden="true"><rect class="ow-env-paper" x="31" y="8" width="58" height="58" rx="4"/><path class="ow-env-paper-line" d="M42 25h36M42 35h29M42 45h33"/><rect class="ow-env-body" x="10" y="27" width="100" height="55" rx="8"/><path class="ow-env-flap" d="M12 31 60 58 108 31 60 42Z"/><path class="ow-env-fold" d="M12 78l34-25m28 0 34 25"/><circle class="ow-env-seal" cx="60" cy="56" r="8"/>${heartSeal}<path class="ow-env-seal-open" d="M53 51l14 10m0-10L53 61"/></svg>`;
  }

  function envelopeStageHTML(letter, visualTheme) {
    const origin = openingOrigin
      ? ` style="--ow-origin-left:${openingOrigin.left}px;--ow-origin-top:${openingOrigin.top}px;--ow-origin-width:${openingOrigin.width}px;--ow-origin-height:${openingOrigin.height}px;"`
      : '';
    return `<section class="ow-envelope-stage ow-open-gate ow-open-gate--${visualTheme} ow-envelope-stage--${openingMode} is-idle" data-envelope-stage role="dialog" aria-modal="true" aria-labelledby="ow-envelope-stage-title" tabindex="-1"${origin}>
      <div class="ow-envelope-stage__ambient" aria-hidden="true"></div>
      <div class="ow-envelope-stage__particles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <h2 id="ow-envelope-stage-title" class="ow-envelope-stage__title">${escapeHtml(letter.title)}</h2>
      <div class="ow-envelope-stage__scene" aria-hidden="true">
        <div class="ow-envelope-stage__paper"><span>${escapeHtml(letter.title)}</span></div>
        <div class="ow-envelope-stage__back"></div>
        <div class="ow-envelope-stage__flap-front"><div class="ow-envelope-stage__flap-inner"></div></div>
        <div class="ow-envelope-stage__fold-front"></div>
        <div class="ow-envelope-stage__seal">${icon('heart', 18)}</div>
      </div>
      <button type="button" class="ow-open-action" data-open-envelope>Abrir carta</button>
      <button type="button" class="ow-skip-open ow-envelope-stage__skip" data-skip-open>Omitir animación</button>
    </section>`;
  }

  function draftsHTML() {
    if (!userStore.isAdmin) return landingHTML();
    const drafts = letters.filter(isDraft);
    return `<header class="ow-subhead"><button class="ow-back" data-back aria-label="Volver">${icon('chev', 18)}</button><div><h1>Mis borradores</h1><p>${plural(drafts.length, 'carta', 'cartas')} pendientes</p></div><button class="ow-admin-btn" data-new-draft>${icon('plus', 15)} Crear borrador</button></header>
      <p class="ow-drafts-private">Solo tú puedes ver estas cartas. No aparecen en la colección.</p>
      <div class="ow-draft-list">${drafts.length ? drafts.map(letter => `<article class="ow-draft-row"><span class="ow-draft-row__icon">${envelopeSvg('closed')}</span><div class="ow-draft-row__copy"><b>${escapeHtml(letter.title)}</b>${letter.note ? `<p>${escapeHtml(letter.note)}</p>` : ''}</div><button class="ow-draft-continue" data-edit-letter="${letter.id}">Continuar escribiendo</button><details class="ow-card__admin ow-draft-menu"><summary class="ow-card-action-btn" aria-label="Más acciones para ${escapeHtml(letter.title)}">${icon('more',17)}</summary><div class="ow-card__menu"><button type="button" data-edit-letter="${letter.id}">${icon('edit',14)} Editar</button><button type="button" class="is-delete" data-delete-letter="${letter.id}">${icon('trash',14)} Eliminar</button></div></details></article>`).join('') : '<div class="ow-all-seen">No hay borradores.</div>'}</div>`;
  }

  function letterScreen() {
    const letter = letterById(activeLetterId);
    if (!letter || isDraft(letter)) return landingHTML();
    const opened = view === 'reader';
    const media = letter.media ? mediaWidget(letter) : '';
    const dateValue = letter.date || letter.createdAt;
    const date = dateValue && !Number.isNaN(Date.parse(dateValue)) ? `<time>${new Intl.DateTimeFormat('es-ES', { dateStyle: 'long' }).format(new Date(dateValue))}</time>` : '';
    const visualTheme = visualThemeFor(letter);
    if (!opened) return `<header class="ow-subhead"><button class="ow-back" data-back aria-label="Volver">${icon('chev', 18)}</button><div><h1>${escapeHtml(letter.title)}</h1><p>${openingMode === 'short' ? 'Carta abierta' : 'Carta sin abrir'}</p></div></header>${envelopeStageHTML(letter, visualTheme)}`;
    return `<header class="ow-subhead"><button class="ow-back" data-back aria-label="Volver">${icon('chev', 18)}</button><div><h1>${escapeHtml(letter.title)}</h1><p>Open When</p></div><button class="ow-reader-replay" type="button" data-replay-open="${escapeHtml(letter.id)}">Repetir animación</button></header><article class="ow-reader-paper ow-reader-paper--${visualTheme}"><div class="ow-reader-mark" aria-hidden="true">${envelopeSvg('open', visualTheme)}</div><h2 data-reader-title tabindex="-1">${escapeHtml(letter.title)}</h2>${date}<div class="ow-reader-message">${letter.message ? escapeHtml(letter.message).replace(/\n/g, '<br>') : '<em class="ow-sheet__empty">Todavía sin escribir.</em>'}</div>${media}</article>`;
  }

  /* ---------- visor de fotos (el compartido de la app) ---------- */
  function openAlbum(letterId, idx) {
    const letter = letterById(letterId);
    if (!letter?.media || letter.media.kind !== 'album') return;
    const safeUrls = safeAlbumUrls(letter.media.urls);
    if (!safeUrls.length) return;
    const selected = safeUrls.findIndex(item => item.index === idx);
    const safeIndex = selected < 0 ? 0 : selected;
    createLightbox();
    openLightbox(safeUrls.map(item => ({ src: item.url, type: 'image' })), safeIndex);
  }

  /** Abre el vídeo de una carta en el visor compartido. */
  function openVideo(letterId) {
    const letter = letterById(letterId);
    const url = letter?.media?.kind === 'video' ? letter.media.url : null;
    if (!url) return;
    createLightbox();
    openLightbox([{ src: url, type: 'video' }], 0);
  }

  function toggleAudio(letterId) {
    const letter = letterById(letterId);
    const kind = letter?.media?.kind;
    if (!letter?.media || (kind !== 'nota' && kind !== 'cancion' && kind !== 'audio')) return;

    // La misma carta ya suena → parar
    if (activeAudio?.letterId === letterId) {
      stopAllMedia();
      return;
    }
    stopAllMedia();

    const player = kind === 'nota'
      ? startVoiceNote(letter.message)
      : kind === 'audio'
        ? startAudioFile(letter.media.url)
        : startMusicBox(letter.media.melody);
    if (!player) return;

    // El reproductor puede vivir en la página o en el sheet abierto.
    const bubble = document.querySelector(`[data-audio="${letterId}"]`);
    bubble?.classList.add('playing');
    const btn = bubble?.querySelector('.ow-play-btn');
    if (btn) btn.innerHTML = STOP_ICON;

    const onEnd = () => {
      if (activeAudio?.player === player) stopAllMedia();
    };
    activeAudio = { player, letterId, onEnd };

    const timer = setInterval(() => {
      if (activeAudio?.player !== player) { clearInterval(timer); return; }
      const elapsed = player.getElapsed();
      if (player.hasEnded?.() || elapsed >= player.duration + 0.4) { onEnd(); return; }
      const fill = bubble?.querySelector('.ow-audio-progress-fill');
      const time = bubble?.querySelector('.ow-audio-time');
      if (fill) fill.style.width = `${Math.min(100, (elapsed / player.duration) * 100)}%`;
      if (time) time.textContent = formatTime(Math.min(elapsed, player.duration));
    }, 150);
  }

  function render() {
    stopAllMedia();
    document.querySelector('.app-shell')?.classList.toggle('openwhen-category-active', CATEGORIES.some(c => c.id === view));
    if (view === 'landing') page.innerHTML = landingHTML();
    else if (view === 'drafts') page.innerHTML = draftsHTML();
    else if (view === 'envelope' || view === 'reader') page.innerHTML = letterScreen();
    else page.innerHTML = categoryHTML(view);
    if (view === 'reader') {
      requestAnimationFrame(() => page.querySelector('[data-reader-title]')?.focus({ preventScroll: true }));
    } else if (view === 'envelope') {
      requestAnimationFrame(() => page.querySelector('[data-envelope-stage]')?.focus({ preventScroll: true }));
    }
  }

  function mainScroller() {
    return page.closest('.main') || document.querySelector('.main') || page;
  }

  /* ---------- acciones ---------- */
  /** Abre la vista de sobre o la lectura, según el estado persistido. */
  function openLetter(id) {
    const letter = letterById(id);
    if (!letter) return;
    if (isDraft(letter) && !userStore.isAdmin) return;
    if (CATEGORIES.some(c => c.id === view)) {
      categoryScrollTop = mainScroller().scrollTop;
      history.replaceState({ ...(history.state || {}), __owScroll: categoryScrollTop, __owFilter: categoryFilter }, '');
    }
    const sourceCard = [...page.querySelectorAll('.ow-card[data-open]')].find(card => card.dataset.open === id);
    const sourceRect = sourceCard?.getBoundingClientRect?.();
    openingOrigin = sourceRect ? { left: sourceRect.left + sourceRect.width / 2, top: sourceRect.top + sourceRect.height / 2, width: sourceRect.width, height: sourceRect.height } : null;
    activeLetterId = id;
    openingMode = isNew(letter) ? 'full' : 'short';
    view = 'envelope';
    history.pushState({ ...(history.state || {}), __phInPage: true, __owView: view, __owLetter: id }, '');
    render();
    requestAnimationFrame(() => revealLetter());
  }

  function replayOpening(letterId = activeLetterId || history.state?.__owLetter) {
    const letter = letterById(letterId);
    if (!letter) return;
    activeLetterId = letter.id;
    openingMode = 'full';
    openingOrigin = null;
    view = 'envelope';
    history.pushState({ ...(history.state || {}), __phInPage: true, __owView: view, __owLetter: letter.id }, '');
    render();
    requestAnimationFrame(() => revealLetter());
  }

  function revealLetter(skipAnimation = false) {
    if (view !== 'envelope') return;
    const finish = () => {
      if (view !== 'envelope') return;
      const letter = letterById(activeLetterId);
      if (!letter) return;
      const id = letter.id;
      seenCats = markCategorySeen(letter.category);
      if (letter.updatedAt) seenUpdates = markUpdateSeen(letter.id, letter.updatedAt);
      if (isNew(letter)) {
        seen.push(id);
        persist();
        db.trackVisit(`${OPENWHEN_READ_PREFIX}${id}`).catch(() => {});
      }
      view = 'reader';
      history.replaceState({ ...(history.state || {}), __owView: 'reader', __owLetter: letter.id }, '');
      openingController?.destroy();
      openingController = null;
      openingOrigin = null;
      render();
    };
    if (openingController) {
      if (skipAnimation) openingController.skip();
      return;
    }
    const stage = page.querySelector('[data-envelope-stage]');
    if (!stage) return finish();
    const animationLetter = letterById(activeLetterId);
    if (!animationLetter) return finish();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    openingController = createOpenWhenEnvelopeAnimation({
      stage,
      theme: visualThemeFor(animationLetter),
      title: animationLetter.title,
      reducedMotion,
      duration: openingMode === 'short' ? 520 : 5800,
      onStateChange: (state) => {
        if (state === 'unsealing' && !reducedMotion) softHaptic();
      },
      onComplete: finish,
      onCancel: () => { openingController = null; },
      onError: () => { openingTimer = 0; },
    });
    openingController.start();
  }

  function goToCategory(catId) {
    if (!CATEGORIES.find(c => c.id === catId)) return;
    seenCats = markCategorySeen(catId);
    view = catId;
    categoryFilter = 'all';
    categoryScrollTop = 0;
    render();
    mainScroller().scrollTop = 0;
    // Entrada de historial propia: Atrás vuelve al listado de Open When
    // en vez de sacar al usuario de la página.
    history.pushState({ ...(history.state || {}), __phInPage: true, __owView: catId, __owScroll: 0, __owFilter: 'all' }, '');
  }

  function goToDrafts() {
    if (!userStore.isAdmin) return;
    view = 'drafts';
    history.pushState({ ...(history.state || {}), __phInPage: true, __owView: 'drafts' }, '');
    render();
    mainScroller().scrollTop = 0;
  }


  /* ---------- Editor In-Situ (Admin) ---------- */
  function openEditor(letterToEdit = null, defaultCat = null, defaultStatus = '') {
    if (!userStore.isAdmin) return;
    const isNew = !letterToEdit;
    const initialCat = letterToEdit?.category || defaultCat || CATEGORIES[0].id;
    const initialType = letterToEdit?.type || 'carta';
    const initialMediaKind = letterToEdit?.media?.kind || '';
    const initialStatus = letterToEdit?.status === 'pronto' || defaultStatus === 'pronto' ? 'pronto' : '';

    openSheet(isNew ? 'Escribir nueva carta' : 'Editar carta', () => {
      const container = document.createElement('div');
      container.className = 'ow-editor-form';
      let stagedCategory = null;

      container.innerHTML = `
        <div class="ow-form-field">
          <label for="owTitle">Título (Ábrela cuando...)</label>
          <input type="text" id="owTitle" placeholder="Ej: ...estés triste y me extrañes" value="${escapeHtml(letterToEdit?.title || '')}" />
        </div>
        <div class="ow-form-field">
          <label for="owNote">Subtítulo / Nota corta</label>
          <input type="text" id="owNote" placeholder="Ej: Para leer con una taza de café" value="${escapeHtml(letterToEdit?.note || '')}" />
        </div>
        <div class="ow-form-grid">
          <div class="ow-form-field ow-category-field">
            <div class="ow-form-label-row"><label for="owCategory">Categoría</label><button type="button" class="ow-category-add-trigger" id="owAddCategoryBtn">${icon('plus', 13)} Nueva categoría</button></div>
            <select id="owCategory">
              ${CATEGORIES.map(c => `<option value="${c.id}" ${c.id === initialCat ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.title)}</option>`).join('')}
            </select>
            <div class="ow-new-category-panel" id="owNewCategoryPanel" hidden>
              <div class="ow-new-category-heading"><span>Una categoría para otro momento</span><button type="button" class="ow-category-panel-close" id="owCancelCategoryBtn" aria-label="Cerrar nueva categoría">${icon('close', 14)}</button></div>
              <div class="ow-new-category-grid">
                <div class="ow-form-field ow-new-category-emoji"><label for="owNewCategoryEmoji">Icono</label><input id="owNewCategoryEmoji" maxlength="4" placeholder="✦" value="✦" /></div>
                <div class="ow-form-field"><label for="owNewCategoryTitle">Nombre</label><input id="owNewCategoryTitle" maxlength="80" placeholder="Ej: Días importantes" /></div>
              </div>
              <div class="ow-form-field"><label for="owNewCategoryTagline">Descripción <span>(opcional)</span></label><input id="owNewCategoryTagline" maxlength="140" placeholder="Para cuando quieras guardar este momento." /></div>
              <button type="button" class="ow-category-confirm" id="owConfirmCategoryBtn">Añadir categoría</button>
            </div>
          </div>
          <div class="ow-form-field">
            <label for="owType">Tipo de carta</label>
            <select id="owType">
              <option value="carta" ${initialType === 'carta' ? 'selected' : ''}>💌 Carta</option>
              <option value="mensaje" ${initialType === 'mensaje' ? 'selected' : ''}>💬 Mensaje</option>
              <option value="reto" ${initialType === 'reto' ? 'selected' : ''}>🧩 Reto</option>
              <option value="juego" ${initialType === 'juego' ? 'selected' : ''}>🎮 Juego</option>
              <option value="sorpresa" ${initialType === 'sorpresa' ? 'selected' : ''}>🎁 Sorpresa</option>
            </select>
          </div>
        </div>
        <div class="ow-form-field">
          <label for="owStatus">Estado</label>
          <select id="owStatus">
            <option value="" ${!initialStatus ? 'selected' : ''}>Lista para ella</option>
            <option value="pronto" ${initialStatus ? 'selected' : ''}>Pronto · todavía sin escribir</option>
          </select>
        </div>
        <div class="ow-form-field">
          <label for="owMessage">Contenido del mensaje</label>
          <textarea id="owMessage" rows="6" placeholder="Escribe aquí tus palabras más bonitas...">${escapeHtml(letterToEdit?.message || '')}</textarea>
        </div>
        <div class="ow-form-field">
          <label for="owMediaKind">Multimedia (opcional)</label>
          <select id="owMediaKind">
            <option value="" ${!initialMediaKind ? 'selected' : ''}>Sin multimedia</option>
            <option value="audio" ${initialMediaKind === 'audio' ? 'selected' : ''}>🎙️ Audio (URL directa mp3)</option>
            <option value="album" ${initialMediaKind === 'album' ? 'selected' : ''}>📸 Fotos (URLs por línea)</option>
            <option value="video" ${initialMediaKind === 'video' ? 'selected' : ''}>🎥 Vídeo (URL directa mp4)</option>
            <option value="nota" ${initialMediaKind === 'nota' ? 'selected' : ''}>🗣️ Nota de voz generada</option>
            <option value="cancion" ${initialMediaKind === 'cancion' ? 'selected' : ''}>🎵 Melodía cajita musical</option>
          </select>
        </div>
        <div id="owMediaExtra"></div>

        <div class="ow-editor-actions">
          <button type="button" class="btn btn-secondary" id="owCancelBtn">Cancelar</button>
          <button type="button" class="btn btn-primary" id="owSaveBtn">${isNew ? 'Guardar carta' : 'Actualizar'}</button>
        </div>
      `;

      const kindSelect = container.querySelector('#owMediaKind');
      const extraDiv = container.querySelector('#owMediaExtra');
      const categorySelect = container.querySelector('#owCategory');
      const categoryPanel = container.querySelector('#owNewCategoryPanel');
      const addCategoryBtn = container.querySelector('#owAddCategoryBtn');
      const cancelCategoryBtn = container.querySelector('#owCancelCategoryBtn');
      const confirmCategoryBtn = container.querySelector('#owConfirmCategoryBtn');

      function closeCategoryPanel() {
        categoryPanel.hidden = true;
        addCategoryBtn.focus({ preventScroll: true });
      }

      addCategoryBtn.addEventListener('click', () => {
        categoryPanel.hidden = false;
        container.querySelector('#owNewCategoryTitle').focus();
      });
      cancelCategoryBtn.addEventListener('click', closeCategoryPanel);
      confirmCategoryBtn.addEventListener('click', () => {
        const title = container.querySelector('#owNewCategoryTitle').value.trim();
        if (!title) {
          container.querySelector('#owNewCategoryTitle').focus();
          toast('Ponle un nombre a la categoría');
          return;
        }
        const existing = CATEGORIES.find(category => category.title.toLocaleLowerCase('es-ES') === title.toLocaleLowerCase('es-ES'));
        if (existing) {
          categorySelect.value = existing.id;
          stagedCategory = null;
          closeCategoryPanel();
          return;
        }
        const category = normalizeCustomCategory({
          id: customCategoryIdFor(title, CATEGORIES.map(item => item.id)),
          title,
          emoji: container.querySelector('#owNewCategoryEmoji').value.trim(),
          tagline: container.querySelector('#owNewCategoryTagline').value.trim(),
        });
        if (!category) return;
        stagedCategory = category;
        categorySelect.insertAdjacentHTML('beforeend', `<option value="${category.id}">${category.emoji} ${escapeHtml(category.title)}</option>`);
        categorySelect.value = category.id;
        closeCategoryPanel();
        toast(`Categoría «${category.title}» lista para guardar`);
      });

      function updateMediaExtra() {
        const val = kindSelect.value;
        if (val === 'audio' || val === 'video') {
          const currentUrl = (letterToEdit?.media?.kind === val ? letterToEdit.media.url : '') || '';
          extraDiv.innerHTML = `
            <div class="ow-form-field">
              <label for="owMediaUrl">URL del ${val === 'audio' ? 'Audio' : 'Vídeo'}</label>
              <input type="url" id="owMediaUrl" placeholder="https://..." value="${escapeHtml(currentUrl)}" />
            </div>
          `;
        } else if (val === 'album') {
          const urls = (letterToEdit?.media?.kind === 'album' ? (letterToEdit.media.urls || []).join('\n') : '');
          extraDiv.innerHTML = `
            <div class="ow-form-field">
              <label for="owMediaUrls">URLs de las imágenes (una por línea)</label>
              <textarea id="owMediaUrls" rows="3" placeholder="https://...\nhttps://...">${escapeHtml(urls)}</textarea>
            </div>
          `;
        } else if (val === 'cancion') {
          const melody = letterToEdit?.media?.melody || 'cuna';
          extraDiv.innerHTML = `
            <div class="ow-form-field">
              <label for="owMelody">Melodía de la cajita</label>
              <select id="owMelody">
                <option value="cuna" ${melody === 'cuna' ? 'selected' : ''}>Estrellita dónde estás</option>
                <option value="alegre" ${melody === 'alegre' ? 'selected' : ''}>Campanitas alegres</option>
              </select>
            </div>
          `;
        } else {
          extraDiv.replaceChildren();
        }
      }

      kindSelect.addEventListener('change', updateMediaExtra);
      updateMediaExtra();
      container.addEventListener('input', () => { container.dataset.dirty = 'true'; });
      container.addEventListener('change', () => { container.dataset.dirty = 'true'; });

      container.querySelector('#owCancelBtn').addEventListener('click', closeSheets);

      container.querySelector('#owSaveBtn').addEventListener('click', async (event) => {
        const saveButton = event.currentTarget;
        if (saveButton.disabled) return;
        const title = container.querySelector('#owTitle').value.trim();
        const message = container.querySelector('#owMessage').value.trim();
        const note = container.querySelector('#owNote').value.trim();
        const category = categorySelect.value;
        const type = container.querySelector('#owType').value;
        const mediaKind = kindSelect.value;

        const status = container.querySelector('#owStatus')?.value === 'pronto' ? 'pronto' : '';
        if (!title) { toast('Por favor introduce un título'); return; }
        if (!message && !status) { toast('Escribe el mensaje o marca la carta como «Pronto»'); return; }
        saveButton.disabled = true;
        saveButton.textContent = 'Guardando…';

        let media = null;
        if (mediaKind === 'audio' || mediaKind === 'video') {
          const url = container.querySelector('#owMediaUrl')?.value?.trim();
          if (!url) { toast('Falta la URL del multimedia'); return; }
          media = { kind: mediaKind, url };
        } else if (mediaKind === 'album') {
          const urls = (container.querySelector('#owMediaUrls')?.value || '')
            .split('\n').map(u => u.trim()).filter(Boolean);
          if (!urls.length) { toast('Añade al menos una foto'); return; }
          media = { kind: 'album', urls };
        } else if (mediaKind === 'nota') {
          media = { kind: 'nota' };
        } else if (mediaKind === 'cancion') {
          media = { kind: 'cancion', melody: container.querySelector('#owMelody')?.value || 'cuna' };
        }

        const id = letterToEdit?.id || db.generateId();
        const letterObj = {
          id,
          category,
          type,
          title,
          note,
          message,
          // Versión de la carta: es lo que dispara el «Actualizada» de ella.
          updatedAt: new Date().toISOString(),
          ...(status ? { status } : {}),
          ...(media ? { media } : {})
        };

        const currentCatalog = await db.getOpenWhenCatalog().catch(() => ({ letters: [], categories: [] }));
        const currentCustom = Array.isArray(currentCatalog.letters) ? currentCatalog.letters : [];
        const savedCategories = Array.isArray(currentCatalog.categories) ? [...currentCatalog.categories] : [];
        if (stagedCategory && !savedCategories.some(item => item?.id === stagedCategory.id)) savedCategories.push(stagedCategory);
        const idx = currentCustom.findIndex(x => x.id === id);
        let nextCustom;
        if (idx >= 0) {
          nextCustom = [...currentCustom];
          nextCustom[idx] = letterObj;
        } else {
          nextCustom = [...currentCustom, letterObj];
        }

        try {
        await db.saveOpenWhenCatalog(nextCustom, savedCategories);
          container.dataset.dirty = '';
          const catalog = await loadAllOpenWhenCatalog();
          letters = catalog.letters;
          CATEGORIES = catalog.categories;
          savePendingWidget();
          render();
          closeSheets();
          toast(isNew ? 'Carta guardada con éxito ♥' : 'Carta actualizada correctamente ✓');
        } catch (err) {
          saveButton.disabled = false;
          saveButton.textContent = isNew ? 'Guardar carta' : 'Actualizar';
          toast('Error al guardar carta: ' + (err.message || 'Error desconocido'));
        }
      });

      return container;
    }, () => {
      const form = document.querySelector('.ow-editor-form');
      if (!form) return true;
      return !form.dataset.dirty || confirm('Hay cambios sin guardar. ¿Quieres cerrar el editor?');
    });
  }

  async function deleteLetter(id) {
    if (!userStore.isAdmin) return;
    const letter = letterById(id);
    if (!letter) return;
    if (!confirm(`¿Eliminar la carta "${letter.title}"?`)) return;

    try {
      const currentCustom = await db.getOpenWhenLetters().catch(() => []);
      const nextCustom = currentCustom.filter(x => x.id !== id);
      await db.saveOpenWhenLetters(nextCustom);
      letters = await loadAllOpenWhenLetters();
      render();
      toast('Carta eliminada ✓');
    } catch (err) {
      toast('No se pudo eliminar: ' + (err.message || 'Error'));
    }
  }

  /* ---------- eventos ---------- */
  page.addEventListener('click', (e) => {
    const landingBack = e.target.closest('[data-landing-back]');
    if (landingBack) { router.back('/'); return; }
    if (e.target.closest('[data-drafts]')) { goToDrafts(); return; }
    if (e.target.closest('[data-new-draft]')) { openEditor(null, null, 'pronto'); return; }
    if (e.target.closest('[data-open-envelope]')) { revealLetter(true); return; }
    if (e.target.closest('[data-skip-open]')) { revealLetter(true); return; }
    const replay = e.target.closest('[data-replay-open]');
    if (replay) { replayOpening(replay.dataset.replayOpen); return; }
    const filter = e.target.closest('[data-filter]');
    if (filter) { categoryFilter = filter.dataset.filter; softHaptic(); renderPreservingScroll(); return; }

    const layout = e.target.closest('[data-layout]');
    if (layout) {
      categoryLayout = normalizeCategoryLayout(layout.dataset.layout);
      setUserPref(OPENWHEN_LAYOUT_KEY, String(categoryLayout));
      softHaptic();
      renderPreservingScroll();
      return;
    }

    const newBtn = e.target.closest('[data-new-letter]');
    if (newBtn) {
      e.stopPropagation();
      openEditor(null, newBtn.dataset.newLetter || null, view === 'drafts' ? 'pronto' : '');
      return;
    }

    const editBtn = e.target.closest('[data-edit-letter]');
    if (editBtn) {
      e.stopPropagation();
      const letId = editBtn.dataset.editLetter;
      openEditor(letterById(letId));
      return;
    }

    const delBtn = e.target.closest('[data-delete-letter]');
    if (delBtn) {
      e.stopPropagation();
      deleteLetter(delBtn.dataset.deleteLetter);
      return;
    }

    const admin = e.target.closest('.ow-card__admin');
    if (admin) {
      e.stopPropagation();
      return;
    }

    const back = e.target.closest('[data-back]');
    if (back) {
      // Si la categoría dejó su entrada de historial, se deshace con el
      // retroceso; si no, se vuelve al listado directamente.
      if (history.state?.__owView) {
        history.back();
        return;
      }
      view = 'landing';
      render();
      page.scrollTop = 0;
      return;
    }

    const cat = e.target.closest('[data-cat]');
    if (cat) {
      goToCategory(cat.dataset.cat);
      return;
    }

    const photo = e.target.closest('[data-photo]');
    if (photo) {
      e.stopPropagation();
      openAlbum(photo.dataset.photo, parseInt(photo.dataset.idx, 10) || 0);
      return;
    }

    const video = e.target.closest('[data-video]');
    if (video) {
      e.stopPropagation();
      openVideo(video.dataset.video);
      return;
    }

    const play = e.target.closest('[data-play]');
    if (play) {
      e.stopPropagation();
      toggleAudio(play.dataset.play);
      return;
    }

    const open = e.target.closest('[data-open]');
    if (open) {
      openLetter(open.dataset.open);
      return;
    }

  });

  // El retroceso del navegador desapila la vista de categoría (creada en
  // goToCategory) y acaba en el listado de Open When.
  function onPopState() {
    const target = history.state?.__owView;
    const next = ['drafts', 'envelope', 'reader'].includes(target) || CATEGORIES.some(c => c.id === target) ? target : 'landing';
    if (next === view) return;
    openingController?.cancel();
    openingController?.destroy();
    openingController = null;
    view = next;
    if (CATEGORIES.some(c => c.id === next)) {
      categoryFilter = history.state?.__owFilter || 'all';
      categoryScrollTop = Number(history.state?.__owScroll) || 0;
    }
    if (history.state?.__owLetter) activeLetterId = history.state.__owLetter;
    render();
    mainScroller().scrollTop = CATEGORIES.some(c => c.id === next) ? categoryScrollTop : 0;
    if (CATEGORIES.some(c => c.id === next) && activeLetterId) {
      requestAnimationFrame(() => page.querySelector(`.ow-card[data-open="${activeLetterId}"]`)?.focus({ preventScroll: true }));
    }
  }
  window.addEventListener('popstate', onPopState);

  // Esc cierra el visor de fotos (el sheet y el lightbox ya lo hacen solos)
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.ow-card[data-open]');
    if (!card || e.target.closest('button,summary,a,details') || e.target.closest('input,select,textarea')) return;
    e.preventDefault();
    openLetter(card.dataset.open);
  });

  render();
  mainScroller().addEventListener('scroll', updateCategoryHeaderFade, { passive: true });
  updateCategoryHeaderFade();

  function openRequestedLetter() {
    if (!pageActive || !requestedLetterId || requestedLetterOpened) return;
    const letter = letterById(requestedLetterId);
    if (!letter) return;
    requestedLetterOpened = true;
    view = letter.category;
    render();
    openLetter(requestedLetterId);
  }

  // Carga las cartas personalizadas del Admin (Supabase) y re-renderiza.
  // El deep link espera esta lista antes de intentar abrir una carta custom.
  loadAllOpenWhenCatalog().then(catalog => {
    if (!pageActive) return;
    const all = catalog.letters;
    const same = all.length === letters.length && all.every((l, i) => JSON.stringify(l) === JSON.stringify(letters[i]));
    const categoryIdsChanged = catalog.categories.length !== CATEGORIES.length || catalog.categories.some((category, index) => category.id !== CATEGORIES[index]?.id);
    if (!same || categoryIdsChanged) {
      letters = all;
      CATEGORIES = catalog.categories;
      savePendingWidget();
      render();
    }
    openRequestedLetter();
  });

  // Antes no había cleanup: el audio seguía sonando al salir de la página
  // y el visor de fotos se quedaba abierto en el DOM.
  page.cleanup = () => {
    pageActive = false;
    if (openingTimer) window.clearTimeout(openingTimer);
    openingController?.destroy();
    openingController = null;
    window.removeEventListener('popstate', onPopState);
    stopAllMedia();
    closeLightbox();
    closeSheets();
  };

  return page;
}
