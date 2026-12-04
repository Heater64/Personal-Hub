/* ==========================================
   SENTIMIENTOS — el ánimo de hoy, el mes y los accesos

   Una sola pantalla reúne la misma fuente de datos:

   · Sentimientos: cabecera, registro del ánimo de hoy, tarjeta «Nuestro
     ánimo» con el calendario del mes (Peluche o Princesa, navegación de
     meses, leyenda y detalle del día) y los accesos con sus ilustraciones
     SVG. Es el mismo calendario que tenía la antigua pantalla de historial,
     ahora integrado aquí; sigue aparte del calendario de planes y regalos.

   Cada registro guarda una sola emoción o varias. Los atajos van en la
   rejilla y el resto (más la que ella escriba) en el desplegable «Otras».
   Cada cambio se guarda solo, con la misma ventana de 5 minutos del modelo
   de estados.
   ========================================== */

import '../styles/sentimientos.css';
import { moodStore } from '../stores/mood.store.js';
import { userStore } from '../stores/user.store.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { skeletonHTML } from '../components/states.js';
import { bestStreak } from '../utils/pro-insights.js';
import { saveStreakWidget } from '../services/widgets.service.js';
import { icon, toast, openSheet } from '../components/ui.js';
import { escapeHtml } from '../utils/escape.js';
import { todayISO } from '../utils/format.js';
import { supabase } from '../services/supabase.js';
import { fetchPartnerPresence } from '../services/presence.service.js';
import {
  MAX_CUSTOM_LABEL,
  encodeMood,
  makeCustomMood,
  toggleMoodSelection,
} from '../data/moods.data.js';

// Ilustraciones propias de Sentimientos (SVG, sin fondo).
const ART = '/assets/icons/sentimientos';

// Los accesos de Sentimientos, en el orden en que se leen.
const CARDS = [
  {
    id: 'razones',
    art: 'razones',
    title: 'Razones',
    desc: 'Una razón nueva para quererte',
    href: '/razones',
  },
  {
    id: 'maldia',
    art: 'mal-dia',
    title: 'Mal Día',
    desc: 'Lo que nos ha afectado y cómo nos sentimos',
    href: '/maldia',
  },
  {
    id: 'openwhen',
    art: 'open-when',
    title: 'Open When',
    desc: 'Cartas para cuando las necesites',
    href: '/openwhen',
  },
  {
    id: 'calendario',
    art: 'calendario',
    title: 'Calendario',
    desc: 'Planes, fechas y regalos recibidos en un solo sitio',
    href: '/calendario',
  },
  {
    id: 'menstruacion',
    art: 'menstruacion',
    title: 'Menstruación',
    desc: 'Tu ciclo, con tus datos y tus reglas',
    href: '/menstruacion',
  },
  {
    id: 'sorpresas',
    art: 'mis-sorpresas',
    title: 'Mis sorpresas',
    desc: 'Ideas y regalos que solo tú puedes ver',
    href: '/sorpresas',
  },
];

const HIST_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
// La semana empieza en lunes (como el resto de calendarios de la app)
const HIST_WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const pad2 = n => String(n).padStart(2, '0');
const MOOD_SAVE_DELAY_MS = 30_000;

// ==========================================
// HISTORIAL — una sola fuente para la semana y el mes
// date → estado COMPLETO ({ mood, label, emoji, score }), no solo el id: así
// los días registrados con el catálogo anterior se siguen viendo tal cual se
// pusieron, aunque ya no exista ese id en el catálogo actual.
// Se siembra con el historial local y se completa con Supabase (una consulta)
// para que lo que se ve sea lo real también en otro dispositivo.
// ==========================================
function createHistoryState(todayMood) {
  const state = { historyMap: {}, rowsByDate: {}, localMap: {} };
  for (const entry of moodStore.getHistory() || []) {
    if (!entry?.date || !entry.moodId) continue;
    const stored = {
      mood: entry.moodId,
      label: entry.label,
      emoji: entry.emoji,
      score: entry.score,
    };
    state.localMap[entry.date] = stored;
    state.historyMap[entry.date] = stored;
    state.rowsByDate[entry.date] = [{ ...stored }];
  }
  if (todayMood?.id) {
    const stored = encodeMood(todayMood.items);
    if (stored) {
      state.historyMap[todayISO()] = stored;
      state.localMap[todayISO()] = stored;
    }
  }
  return state;
}

/** Fila remota → estado que se pinta (fiel a lo que se guardó ese día). */
function rowToEntry(row) {
  return {
    mood: row.mood,
    label: row.label,
    emoji: row.emoji,
    score: row.score,
  };
}

/**
 * Añade las filas del servidor encima de lo local. Vienen de la más reciente
 * a la más antigua: la primera fila de cada día es la vigente.
 */
function mergeRemoteRows(state, rows) {
  const { historyMap, rowsByDate } = state;
  const remoteDates = new Set();
  const localSeedsCleared = new Set();
  for (const row of rows || []) {
    if (row?.date && row.mood) {
      const currentRows = (rowsByDate[row.date] ||= []);
      // El historial local se siembra antes de consultar Supabase. Si la
      // respuesta trae ese mismo día, sus filas son la fuente de verdad y la
      // semilla local no debe aparecer como un registro adicional sin hora.
      if (!localSeedsCleared.has(row.date)) {
        rowsByDate[row.date] = currentRows.filter(entry => entry?.id || entry?.created_at);
        localSeedsCleared.add(row.date);
      }
      rowsByDate[row.date].push(row);
    }
    if (!row?.date || !row.mood || remoteDates.has(row.date)) continue;
    remoteDates.add(row.date);
    historyMap[row.date] = rowToEntry(row);
  }
}

/**
 * Historial completo de una persona: local primero, después el servidor.
 * Devuelve `false` si la consulta falló, para poder reintentar (y para no
 * pisar con un vacío lo que ya se estaba mostrando).
 */
async function fetchHistory(state, ownerId, selfId) {
  let rows;
  try {
    rows = (await moodStore.getMoodHistory(ownerId, '2000-01-01', todayISO(), { strict: true })) || [];
  } catch {
    return false;
  }
  for (const date of Object.keys(state.historyMap)) delete state.historyMap[date];
  for (const date of Object.keys(state.rowsByDate)) delete state.rowsByDate[date];
  if (ownerId === selfId) {
    Object.assign(state.historyMap, state.localMap);
    for (const [date, entry] of Object.entries(state.localMap)) {
      state.rowsByDate[date] = [{ ...entry }];
    }
  }
  mergeRemoteRows(state, rows);
  return true;
}

/**
 * Racha actual del historial. Ya no alimenta ninguna cifra en pantalla: la
 * usa el widget de días de la APK, que sigue igual.
 */
function computeStats(historyMap) {
  // Racha: cuenta desde hoy y, si hoy todavía no hay estado, sigue desde
  // ayer (si no, saltaría a 0 cada mañana hasta que se marcara el día).
  let streak = 0;
  const cursor = new Date();
  if (!historyMap[todayISO(cursor)]) cursor.setDate(cursor.getDate() - 1);
  while (historyMap[todayISO(cursor)]) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { streak, best: bestStreak(historyMap) };
}

/**
 * Calendario de un mes, con sus emociones resueltas desde la fila guardada
 * (no desde el catálogo actual). Devuelve el marcado, la leyenda y el número
 * de días con registro.
 */
function monthCalendar(state, month) {
  const { historyMap } = state;
  const year = month.getFullYear();
  const monthIndex = month.getMonth() + 1;
  const monthKey = `${year}-${pad2(monthIndex)}`;
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const todayStr = todayISO();
  const monthEntries = Object.keys(historyMap).filter(date => date.startsWith(monthKey));
  const firstWeekday = (new Date(year, monthIndex - 1, 1).getDay() + 6) % 7; // lunes = 0

  let cells = '';
  for (let i = 0; i < firstWeekday; i++)
    cells += '<span class="sent-hist-cell is-offset" aria-hidden="true"></span>';
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${monthKey}-${pad2(day)}`;
    const mood = historyMap[dateStr] ? moodStore.resolveMood(historyMap[dateStr]) : null;
    const isToday = dateStr === todayStr;
    const isFuture = dateStr > todayStr;
    cells += `
      <button type="button" class="sent-hist-cell${mood ? ' has-mood is-openable' : ''}${isToday ? ' is-today' : ''}${isFuture ? ' is-future' : ''}"
           data-history-date="${dateStr}" ${mood ? `title="${escapeHtml(mood.label)}" aria-label="${escapeHtml(`${day} de ${HIST_MONTHS[monthIndex - 1]} · ${mood.label}`)}"` : 'disabled aria-hidden="true"'}>
        <span class="sent-hist-day">${day}</span>
        ${mood ? `<span class="sent-hist-emoji" aria-hidden="true">${escapeHtml(mood.emoji)}</span>` : ''}
      </button>`;
  }

  // Una entrada por emoción DISTINTA del mes, con la etiqueta real: la de
  // «Otras» es la que escribió ella, no la palabra «Otras».
  const present = new Map();
  for (const date of monthEntries) {
    const resolved = moodStore.resolveMood(historyMap[date]);
    for (const item of resolved?.items || []) {
      if (!present.has(item.id)) present.set(item.id, item);
    }
  }

  return {
    count: monthEntries.length,
    legend: [...present.values()],
    html: `
      <div class="sent-hist-grid">
        ${HIST_WEEKDAYS.map(day => `<span class="sent-hist-hd">${day}</span>`).join('')}
        ${cells}
      </div>
      ${monthEntries.length ? '' : `<p class="sent-hist-empty">Aún no hay ánimos este mes.<br><small>Cada día que lo cuentas queda guardado aquí.</small></p>`}
    `,
  };
}

/** Detalle de un día: cada estado con su hora, como quedó guardado. */
function openMoodDay(state, date, ownerLabel) {
  const rows = [...(state.rowsByDate[date] || [])].sort((a, b) =>
    String(a.created_at || '').localeCompare(String(b.created_at || ''))
  );
  const dayDate = new Date(`${date}T12:00:00`);
  const dateLabel = dayDate.toLocaleDateString('es', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const entries = rows.map(row => {
    const mood = moodStore.resolveMood({
      mood: row.mood,
      label: row.label,
      emoji: row.emoji,
      score: row.score,
    });
    const at = row.created_at ? new Date(row.created_at) : null;
    const time = at && !Number.isNaN(at.getTime())
      ? at.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
      : '';
    return `<li class="sent-mood-change">
      <span class="sent-mood-change-emoji" aria-hidden="true">${escapeHtml(mood?.emoji || '💭')}</span>
      <span class="sent-mood-change-label">${escapeHtml(mood?.label || 'Estado de ánimo')}</span>
      ${time ? `<time class="sent-mood-change-time" datetime="${escapeHtml(row.created_at)}">${time}</time>` : ''}
    </li>`;
  }).join('');
  openSheet(`Ánimo de ${ownerLabel}`, sheet => {
    const body = document.createElement('div');
    body.className = 'sent-mood-day-detail';
    body.innerHTML = `<p class="sent-mood-day-date">${escapeHtml(dateLabel)}</p>
      ${rows.length ? `<p class="sent-mood-day-summary">${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}</p>` : ''}
      ${rows.length ? `<ol class="sent-mood-change-list">${entries}</ol>` : '<p class="sent-mood-day-empty">Ese día no tiene registros disponibles en este dispositivo.</p>'}`;
    sheet.append(body);
    return null;
  });
}

// ==========================================
// PAREJA — quién es la otra cuenta
// ==========================================
async function resolvePartnerId(selfId) {
  let partnerId = null;
  try {
    if (selfId && supabase) {
      const { data: membership } = await supabase.from('couple_members')
        .select('couple_id').eq('user_id', selfId).maybeSingle();
      if (membership?.couple_id) {
        const { data: members } = await supabase.from('couple_members')
          .select('user_id').eq('couple_id', membership.couple_id).neq('user_id', selfId).limit(1);
        partnerId = members?.[0]?.user_id || null;
      }
    }
  } catch { /* intenta la identidad heredada de presencia */ }
  if (!partnerId) partnerId = (await fetchPartnerPresence())?.userId || null;
  return partnerId;
}

// ==========================================
// PANTALLA · SENTIMIENTOS
// ==========================================
export function SentimientosPage(router) {
  const page = document.createElement('div');
  page.className = 'sentimientos-page';

  const quickMoods = moodStore.getQuickMoods();
  const paletteMoods = moodStore.getPaletteMoods();
  const customMood = moodStore.getCustomMood();
  const quickIds = new Set(quickMoods.map(m => m.id));

  let todayMood = moodStore.getTodayMood();
  // Lo ya guardado se muestra debajo y en el calendario; el siguiente
  // registro empieza con un borrador vacío, incluso al volver a la pantalla.
  let selection = [];

  const selfUser = userStore.getUser();
  const selfId = selfUser?.id || null;
  const selfLabel = userStore.isAdmin ? 'Peluche' : 'Princesa';
  const partnerLabel = userStore.isAdmin ? 'Princesa' : 'Peluche';
  let partnerId = null;
  // idle → loading → ready | error. Desde «error», tocar el botón reintenta.
  let partnerStatus = 'idle';
  // Mes visible del calendario: arranca en el actual y se conserva al cambiar
  // de persona.
  let month = new Date();
  let monthPerson = 'self';

  const selfHistory = createHistoryState(todayMood);
  const partnerHistory = createHistoryState(null);

  page.innerHTML = `
    ${renderPageHeader({ title: 'Sentimientos', subtitle: 'Cómo estamos y qué nos hace bien' })}

    <!-- ===== ÁNIMO DE HOY ===== -->
    <section class="card sent-mood" aria-labelledby="sentMoodTitle">
      <div class="sent-mood-head">
        <h2 class="sent-mood-title" id="sentMoodTitle">¿Cómo te sientes hoy?</h2>
        <div class="sent-mood-head-status">
          <span class="sent-mood-saved" id="moodSaved" hidden></span>
          <span class="sent-mood-draft-status" id="moodDraftStatus" role="status" aria-live="polite" hidden></span>
        </div>
      </div>
      <div class="sent-mood-grid" id="moodGrid" role="group" aria-label="Elige cómo te sientes hoy. Puedes marcar varias emociones">
        ${quickMoods
          .map(
            m => `
          <button type="button" class="sent-mood-btn" data-mood="${m.id}" aria-pressed="false">
            <span class="sent-mood-emoji" aria-hidden="true">${m.emoji}</span>
            <span class="sent-mood-label">${m.label}</span>
          </button>
        `
          )
          .join('')}
        <button type="button" class="sent-mood-btn sent-mood-btn--more" id="moodMoreBtn" aria-expanded="false" aria-controls="moodExtra">
          <span class="sent-mood-emoji" aria-hidden="true">${customMood.emoji}</span>
          <span class="sent-mood-label">Otras</span>
          <span class="sent-mood-more-count" id="moodExtraCount" hidden></span>
        </button>
      </div>

      <div class="sent-mood-extra" id="moodExtra" hidden>
        <div class="sent-mood-extra-head">
          <span class="sent-mood-extra-title">Más emociones</span>
          <small class="sent-mood-extra-hint">Puedes marcar varias · toca otra vez para quitar</small>
        </div>
        <div class="sent-mood-palette" id="moodPalette">
          ${paletteMoods
            .map(
              m => `
            <button type="button" class="sent-mood-chip" data-mood="${m.id}" aria-pressed="false">
              <span class="sent-mood-chip-emoji" aria-hidden="true">${m.emoji}</span>
              <span class="sent-mood-chip-label">${m.label}</span>
              <span class="sent-mood-chip-check" aria-hidden="true">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
        <form class="sent-mood-custom" id="moodCustomForm">
          <input
            type="text"
            id="moodCustomInput"
            class="sent-mood-custom-input"
            maxlength="${MAX_CUSTOM_LABEL}"
            placeholder="¿No está? Escríbela tú…"
            aria-label="Escribe tú la emoción"
            autocomplete="off"
          >
          <button type="submit" class="sent-mood-custom-add">Añadir</button>
        </form>
        <div class="sent-mood-custom-chips" id="moodCustomChips"></div>
      </div>

      <p class="sent-mood-feedback" id="moodFeedback" hidden>
        <span class="sent-mood-feedback-icon" aria-hidden="true"></span>
        <span class="sent-mood-feedback-text"></span>
      </p>
    </section>

    <!-- ===== NUESTRO ÁNIMO · calendario del mes ===== -->
    <section class="card sent-month" aria-labelledby="sentMonthTitle">
      <div class="sent-month-head">
        <div>
          <h2 class="sent-month-title" id="sentMonthTitle">Nuestro ánimo</h2>
          <p class="sent-month-sub" id="sentMonthSub"></p>
        </div>
        <div class="sent-month-people" role="group" aria-label="Ver el ánimo de">
          <button type="button" class="sent-month-person is-active" data-month-person="self" aria-pressed="true">${selfLabel}</button>
          <button type="button" class="sent-month-person" data-month-person="partner" aria-pressed="false">${partnerLabel}</button>
        </div>
      </div>
      <div class="sent-month-nav">
        <button type="button" class="icon-btn" id="sentMonthPrev" aria-label="Mes anterior">${icon('back', 18)}</button>
        <span class="sent-month-label" id="sentMonthLabel"></span>
        <button type="button" class="icon-btn" id="sentMonthNext" aria-label="Mes siguiente">${icon('chev', 18)}</button>
      </div>
      <div id="sentMonthCal"></div>
      <div class="sent-month-legend" id="sentMonthLegend"></div>
    </section>

    <!-- ===== ACCESOS ===== -->
    <div class="sent-cards-grid">
      ${CARDS.map(
        card => `
        <button type="button" class="sent-card lift" data-href="${card.href}">
          <span class="sent-card-cover">
            <img class="sent-card-art" src="${ART}/${card.art}.svg" alt="" width="56" height="56" loading="lazy" decoding="async">
          </span>
          <span class="sent-card-body">
            <span class="sent-card-title">${card.title}</span>
            <span class="sent-card-desc">${
              card.id === 'menstruacion' && userStore.isAdmin
                ? 'Lo que ella comparte contigo'
                : card.desc
            }</span>
          </span>
          <span class="sent-card-chev" aria-hidden="true">${icon('chev', 18)}</span>
        </button>`
      ).join('')}
    </div>
  `;

  const moreBtn = page.querySelector('#moodMoreBtn');
  const extraPanel = page.querySelector('#moodExtra');
  const customInput = page.querySelector('#moodCustomInput');
  const customForm = page.querySelector('#moodCustomForm');
  const calBox = page.querySelector('#sentMonthCal');
  const calLabel = page.querySelector('#sentMonthLabel');
  const calSub = page.querySelector('#sentMonthSub');
  const calLegend = page.querySelector('#sentMonthLegend');

  // ==========================================
  // SELECCIÓN — atajos y desplegable comparten estado
  // ==========================================
  function paintSelection() {
    page.querySelectorAll('[data-mood]').forEach(btn => {
      const active = selection.some(item => item.id === btn.dataset.mood);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    // El botón «Otras» se marca cuando hay algo elegido que no es un atajo.
    const extras = selection.filter(item => !quickIds.has(item.id));
    moreBtn.classList.toggle('is-active', extras.length > 0);
    const countEl = page.querySelector('#moodExtraCount');
    if (countEl) {
      countEl.hidden = extras.length === 0;
      countEl.textContent = extras.length > 1 ? String(extras.length) : '';
    }

    const customChips = page.querySelector('#moodCustomChips');
    const customItem = selection.find(item => item.id === customMood.id);
    customChips.innerHTML = customItem
      ? `<button type="button" class="sent-mood-custom-chip" data-custom-remove aria-label="Quitar «${escapeHtml(customItem.label)}»">
          <span aria-hidden="true">${customItem.emoji}</span>${escapeHtml(customItem.label)}
          <span class="sent-mood-custom-chip-x" aria-hidden="true">×</span>
        </button>`
      : '';
    page.querySelector('.sent-mood-custom-add').textContent = customItem ? 'Cambiar' : 'Añadir';
  }

  // ==========================================
  // ÁNIMO — pintar el estado guardado
  // ==========================================
  function applyMoodUI(mood) {
    todayMood = mood || null;

    const today = todayISO();
    if (mood) {
      const stored = encodeMood(mood.items);
      if (stored) {
        selfHistory.historyMap[today] = stored;
        selfHistory.localMap[today] = stored;
      }
    } else {
      delete selfHistory.historyMap[today];
      delete selfHistory.localMap[today];
    }

    paintSelection();

    const saved = page.querySelector('#moodSaved');
    const feedback = page.querySelector('#moodFeedback');
    if (mood) {
      if (saved) {
        saved.textContent = `Guardado · ${mood.emoji}`;
        saved.hidden = false;
      }
      if (feedback) {
        feedback.querySelector('.sent-mood-feedback-icon').textContent = mood.emoji;
        feedback.querySelector('.sent-mood-feedback-text').textContent =
          `Hoy te sientes: ${mood.label}`;
        feedback.hidden = false;
      }
    } else {
      if (saved) saved.hidden = true;
      if (feedback) feedback.hidden = true;
    }
    if (monthPerson === 'self') renderMonth();
  }

  // ==========================================
  // GUARDADO — un cambio, un guardado (con cola para no pisarse)
  // ==========================================
  let saveTimer = null;
  let saving = false;
  let queued = null;
  let draftRevision = 0;
  let selectionRevision = 0;
  let saveDeadline = 0;
  let saveCountdownTimer = null;
  let pendingSave = null;
  let disposed = false;

  function updateDraftStatus() {
    const status = page.querySelector('#moodDraftStatus');
    if (!status) return;
    if (!selection.length || !saveDeadline) {
      status.hidden = true;
      status.textContent = '';
      return;
    }
    const seconds = Math.max(1, Math.ceil((saveDeadline - Date.now()) / 1000));
    status.textContent = `Se guardará en ${seconds} s · puedes cambiarlo`;
    status.hidden = false;
  }

  function clearDraftTimer() {
    clearTimeout(saveTimer);
    clearInterval(saveCountdownTimer);
    saveTimer = null;
    saveCountdownTimer = null;
    saveDeadline = 0;
  }

  function scheduleSave() {
    const revision = ++draftRevision;
    queued = null;
    // El primer toque abre un margen fijo de 30 s. Los siguientes solo
    // actualizan el borrador: no reinician ni guardan la cuenta atrás.
    if (!selection.length) {
      pendingSave = null;
      clearDraftTimer();
      updateDraftStatus();
      return;
    }
    pendingSave = {
      items: selection.slice(),
      revision,
      selectionVersion: selectionRevision,
    };
    if (saveTimer) {
      updateDraftStatus();
      return;
    }
    saveDeadline = Date.now() + MOOD_SAVE_DELAY_MS;
    updateDraftStatus();
    saveCountdownTimer = setInterval(updateDraftStatus, 1000);
    saveTimer = setTimeout(() => {
      const snapshot = pendingSave;
      pendingSave = null;
      clearDraftTimer();
      updateDraftStatus();
      if (snapshot) void flushSave(snapshot);
    }, MOOD_SAVE_DELAY_MS);
  }

  async function flushSave(snapshot) {
    if (disposed) return;
    queued = snapshot;
    if (saving) return;
    saving = true;
    try {
      while (queued) {
        const next = queued;
        queued = null;
        await persist(next);
      }
    } finally {
      saving = false;
    }
  }

  async function persist({ items, revision, selectionVersion }) {
    try {
      const mood = await moodStore.saveMoods(items, { forceNew: true });
      if (disposed) return;
      // No borres lo que empezó a escribir o seleccionar mientras se enviaba.
      const isCurrentDraft = revision === draftRevision;
      const isCurrentSelection = selectionVersion === selectionRevision;
      if (isCurrentDraft) {
        selection = [];
        customInput.value = '';
        openPalette(false);
      }
      // Un guardado antiguo no puede pisar una selección más nueva, pero sí
      // debe actualizar el estado visible si solo cambió el texto del borrador.
      if (isCurrentSelection) applyMoodUI(mood);
      refreshStreakWidget();
    } catch {
      if (disposed) return;
      toast('No se pudo guardar el ánimo', 'error');
      // Conserva el borrador para que se pueda corregir o volver a enviar.
    }
  }


  function openPalette(open) {
    extraPanel.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    moreBtn.classList.toggle('is-open', open);
  }

  // ==========================================
  // CALENDARIO DEL MES — la misma lógica del historial
  // ==========================================
  const stateFor = who => (who === 'self' ? selfHistory : partnerHistory);
  const ownerLabelFor = who => (who === 'self' ? selfLabel : partnerLabel);

  function renderMonth() {
    if (!calBox) return;
    const who = monthPerson;
    const label = ownerLabelFor(who);
    const loading = who === 'partner' && partnerStatus === 'loading';
    const failed = who === 'partner' && partnerStatus === 'error';

    if (calLabel) calLabel.textContent = `${HIST_MONTHS[month.getMonth()]} ${month.getFullYear()}`;
    page.querySelectorAll('[data-month-person]').forEach(btn => {
      const active = btn.dataset.monthPerson === who;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    // Mientras se carga (o si falló) no se pinta «sin registro»: eso sería
    // afirmar algo que todavía no se sabe.
    if (loading) {
      if (calSub) calSub.textContent = `Cargando el ánimo de ${label}…`;
      if (calLegend) calLegend.replaceChildren();
      calBox.innerHTML = skeletonHTML({ rows: 3, label: `Cargando ánimo de ${label}` });
      return;
    }
    if (failed) {
      if (calSub) calSub.textContent = `No se pudo cargar · toca ${label} para reintentar`;
      if (calLegend) calLegend.replaceChildren();
      calBox.innerHTML = `<p class="sent-hist-empty">No se pudo cargar el ánimo de ${escapeHtml(label)}.<br><small>Vuelve a tocar su nombre para reintentar.</small></p>`;
      return;
    }

    const calendar = monthCalendar(stateFor(who), month);
    calBox.innerHTML = calendar.html;
    if (calSub) {
      calSub.textContent = calendar.count
        ? `${calendar.count} ${calendar.count === 1 ? 'día registrado' : 'días registrados'} este mes`
        : 'Sin registros este mes';
    }
    if (calLegend) {
      calLegend.innerHTML = calendar.legend.length
        ? calendar.legend
            .map(
              mood =>
                `<span class="sent-month-legend-item"><span aria-hidden="true">${escapeHtml(mood.emoji)}</span>${escapeHtml(mood.label)}</span>`
            )
            .join('')
        : '';
    }
  }

  // El widget de racha de la APK sigue guardando su dato aunque la pantalla ya
  // no enseñe cifras.
  function refreshStreakWidget() {
    const stats = computeStats(selfHistory.historyMap);
    saveStreakWidget({ days: stats.streak, best: stats.best });
  }

  /**
   * El ánimo de la pareja se pide SOLO al tocar su nombre: ni al abrir la
   * pantalla ni al volver de otra sección. Quién es se resuelve en ese
   * momento (no antes) y, si la consulta falla, se reintenta una vez; el
   * botón sigue activo, así que volver a tocarlo también reintenta.
   */
  async function loadPartner() {
    if (partnerStatus === 'loading' || partnerStatus === 'ready') return;
    partnerStatus = 'loading';
    renderMonth();
    if (!partnerId) partnerId = await resolvePartnerId(selfId);
    let ok = false;
    if (partnerId) ok = await fetchHistory(partnerHistory, partnerId, selfId);
    if (!ok && partnerId && page.isConnected) {
      ok = await fetchHistory(partnerHistory, partnerId, selfId);
    }
    if (!page.isConnected) return;
    partnerStatus = ok ? 'ready' : 'error';
    renderMonth();
  }

  page.querySelectorAll('[data-month-person]').forEach(button => {
    button.addEventListener('click', () => {
      monthPerson = button.dataset.monthPerson;
      // La pareja se pinta en cuanto su carga lo diga (cargando o lista):
      // así no parpadea un «sin registros» que todavía no se sabe.
      if (monthPerson === 'partner' && partnerStatus !== 'ready') loadPartner();
      else renderMonth();
    });
  });

  page.querySelector('#sentMonthPrev')?.addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    renderMonth();
  });
  page.querySelector('#sentMonthNext')?.addEventListener('click', () => {
    month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    renderMonth();
  });

  // El detalle del día vive en la hoja de siempre: un día con registro se abre.
  calBox?.addEventListener('click', event => {
    const cell = event.target.closest('[data-history-date]');
    if (!cell || cell.disabled) return;
    openMoodDay(stateFor(monthPerson), cell.dataset.historyDate, ownerLabelFor(monthPerson));
  });

  // ==========================================
  // EVENTOS
  // ==========================================
  page.querySelectorAll('.sent-card').forEach(card => {
    card.addEventListener('click', () => router.navigate(card.dataset.href));
  });
  page.addEventListener('click', event => {
    const removeCustom = event.target.closest('[data-custom-remove]');
    if (removeCustom && page.contains(removeCustom)) {
      selection = selection.filter(item => item.id !== customMood.id);
      customInput.value = '';
      paintSelection();
      selectionRevision++;
      scheduleSave();
      return;
    }
    const btn = event.target.closest('[data-mood]');
    if (!btn || !page.contains(btn)) return;
    selection = toggleMoodSelection(selection, btn.dataset.mood);
    paintSelection();
    selectionRevision++;
    scheduleSave();
  });

  moreBtn.addEventListener('click', () => openPalette(extraPanel.hidden));
  customInput.addEventListener('input', () => { draftRevision++; });

  customForm.addEventListener('submit', event => {
    event.preventDefault();
    const item = makeCustomMood(customInput.value);
    if (!item) {
      customInput.focus();
      toast('Escribe cómo te sientes', 'info');
      return;
    }
    // Sustituye la emoción escrita: pulsar dos veces «Cambiar» no la desmarca.
    selection = [...selection.filter(existing => existing.id !== customMood.id), item];
    customInput.value = item.label;
    paintSelection();
    selectionRevision++;
    scheduleSave();
  });

  // Estado inicial
  applyMoodUI(todayMood);
  openPalette(false);

  // El historial propio, al abrir; el de la pareja, solo cuando se pide.
  fetchHistory(selfHistory, selfId, selfId).then(() => {
    if (!page.isConnected) return;
    renderMonth();
    refreshStreakWidget();
  });

  // El ánimo puede haber cambiado en otro dispositivo mientras mirábamos
  moodStore.fetchTodayMood().then(remoteMood => {
    if (!page.isConnected || saving || draftRevision > 0) return;
    if ((remoteMood?.id || null) !== (todayMood?.id || null)) {
      applyMoodUI(remoteMood);
      refreshStreakWidget();
    }
  });

  page.cleanup = () => {
    disposed = true;
    clearDraftTimer();
    pendingSave = null;
    queued = null;
  };

  return page;
}
