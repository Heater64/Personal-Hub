/* ==========================================
   Calendario compartido · Mal Día
   Una sola pantalla para los planes compartidos y el diario de días
   difíciles (`tamp_entries`). Las sorpresas tienen su propio módulo
   (Sorpresas.js).
   ========================================== */

import '../styles/agenda.css';
import { entries, writeEntry, dateAt, occurs } from '../services/agenda.js';
import { specialEventsForDate, loadSpecialDates } from '../utils/specialDates.js';
import { escapeHtml as esc, safeUrl } from '../utils/escape.js';
import { todayISO } from '../utils/format.js';
import { userStore } from '../stores/user.store.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { emptyStateHTML, skeletonHTML } from '../components/states.js';
import { icon, openSheet, closeSheets, toast } from '../components/ui.js';
import { pushOverlayHistory, finalizeOverlayClose } from '../utils/overlayHistory.js';
import { loadGiftsCatalog } from '../services/gifts.service.js';
import { mountScheduleTabs } from '../components/ScheduleTabs.js';

const DAY = 86400000;
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const KINDS = {
  event: {
    title: 'Calendario',
    subtitle: 'Planes, fechas y regalos recibidos en un solo sitio.',
    action: 'Nuevo plan',
    emptyTitle: 'Todavía no hay planes',
    emptyText: 'Añade el primero y aparecerá también en el Inicio.',
    icon: 'calendar',
    one: 'plan',
    plural: 'planes',
    section: 'Planes y regalos del mes',
  },
  feeling: {
    title: 'Mal día',
    subtitle: 'Un espacio para los días difíciles.',
    action: 'Anotar cómo me sentí',
    emptyTitle: 'Aún no hay registros',
    emptyText:
      'Cuando tengas un mal día, anótalo aquí. Sirve para entenderte y para que tu pareja sepa cómo acompañarte.',
    icon: 'heart',
    one: 'registro',
    plural: 'registros',
    section: 'Todos los registros',
    privateNote: 'Solo vosotros podéis leerlo.',
  },
};

const REPEATS = {
  once: 'Una vez',
  daily: 'Cada día',
  weekly: 'Cada semana',
  monthly: 'Cada mes',
  yearly: 'Cada año',
};

const FEELING_STATES = {
  pendiente: { label: 'Pendiente', tone: 'idea' },
  hablado: { label: 'Hablado', tone: 'ready' },
  resuelto: { label: 'Resuelto', tone: 'done' },
};

const FEELING_STATE_OPTIONS = Object.fromEntries(
  Object.entries(FEELING_STATES).map(([value, state]) => [value, state.label])
);

const dayDate = day => new Date(`${day}T12:00:00Z`);
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

const dateFormat = options => new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' });
const FORMAT = {
  month: dateFormat({ month: 'long', year: 'numeric' }),
  day: dateFormat({ day: 'numeric', month: 'long', year: 'numeric' }),
  weekday: dateFormat({ weekday: 'long' }),
  dayNumber: dateFormat({ day: 'numeric' }),
  shortMonth: dateFormat({ month: 'short' }),
};

const monthLabel = key => capitalize(FORMAT.month.format(new Date(`${key}-01T12:00:00Z`)));
const displayDay = day => FORMAT.day.format(dayDate(day));
const weekday = day => capitalize(FORMAT.weekday.format(dayDate(day)));

function countdown(day) {
  const days = Math.round((dayDate(day) - dayDate(todayISO())) / DAY);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  if (days > 1) return `En ${days} días`;
  if (days === -1) return 'Ayer';
  return `Hace ${-days} días`;
}

function shiftMonth(key, delta) {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

const TRASH_HINT = 'Se borra sola a los 30 días.';

function options(values, current) {
  return Object.entries(values)
    .map(
      ([value, label]) =>
        `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`
    )
    .join('');
}

/* ==========================================
   MAL DÍA — diario compartido
   La pantalla vive aquí para conservar la arquitectura (un solo módulo
   para el calendario y el diario, ver tests/tamp-agenda.test.js), pero
   tiene su propio estado y su propio lenguaje visual.
   ========================================== */

const MD_STATES = {
  pendiente: { label: 'Pendiente' },
  hablado: { label: 'Hablado' },
  resuelto: { label: 'Resuelto' },
};

const MD_CLOUD = `
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path d="M14.6 35h19.8a8.4 8.4 0 0 0 .9-16.75A12.4 12.4 0 0 0 12 22.3 6.9 6.9 0 0 0 14.6 35Z"/>
  </svg>`;

const MD_SKY = `
  <svg class="md-sky-art" viewBox="0 0 220 132" fill="none" aria-hidden="true" focusable="false">
    <circle class="md-sky-art__sun" cx="157" cy="42" r="24"/>
    <path class="md-sky-art__cloud" d="M37 84c0-15 12-27 27-27 4.2 0 8.2 1 11.7 2.7C82 48 93.5 40 107 40c18.6 0 33.6 14.4 34.8 32.7 2.4-.7 5-.9 7.6-.6 12.1 1.4 21.1 11.7 21.1 24 0 13.4-10.9 24.3-24.3 24.3H62.1C48.2 120.4 37 109.2 37 95.3c0-4 .9-7.8 2.6-11.2"/>
    <path class="md-sky-art__drop md-sky-art__drop--one" d="m61 104-4 9"/>
    <path class="md-sky-art__drop md-sky-art__drop--two" d="m88 111-4 9"/>
    <path class="md-sky-art__drop md-sky-art__drop--three" d="m119 105-4 9"/>
    <path class="md-sky-art__spark" d="m188 78 2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>
    <circle class="md-sky-art__dot" cx="31" cy="42" r="2"/>
    <circle class="md-sky-art__dot" cx="194" cy="108" r="2.5"/>
  </svg>`;

function mdCachedUsers() {
  try {
    const list = JSON.parse(localStorage.getItem('ph.data.users') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function mdTime(row) {
  if (row.clock) return row.clock.slice(0, 5);
  const created = row.created_at ? new Date(row.created_at) : null;
  if (!created || Number.isNaN(created.getTime())) return '';
  return created.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function mdMonthLabel(key) {
  return capitalize(FORMAT.month.format(new Date(`${key}-01T12:00:00Z`)))
    .replace(' de ', ' ')
    .toUpperCase();
}

const mdLongDate = day =>
  `${capitalize(FORMAT.weekday.format(dayDate(day)))}, ${FORMAT.day.format(dayDate(day))}`;

function mdStateHTML(state) {
  const info = MD_STATES[state] || MD_STATES.pendiente;
  const mark =
    state === 'resuelto' ? icon('check', 14) : '<i class="md-state__dot" aria-hidden="true"></i>';
  return `<span class="md-state is-${state}">${mark}<span>${info.label}</span></span>`;
}

function mdFocusables(root) {
  return [
    ...root.querySelectorAll(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])'
    ),
  ].filter(el => el.offsetParent !== null || el === document.activeElement);
}

function mdGuardOverlay(node, onEscape) {
  const onKey = event => {
    // Una hoja o un menú encima tienen su propio Escape y su propio Tab.
    if (document.getElementById('overlays')?.children.length) return;
    if (document.activeElement?.closest('.md-menu')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = mdFocusables(node);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!node.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}

function renderMalDia(router = null) {
  const page = document.createElement('section');
  page.className = 'md-page';

  const own = userStore.getUser()?.id;
  const ownName = (userStore.getUser()?.name || '').trim();
  const people = mdCachedUsers();

  let rows = [];
  let loaded = false;
  let active = true;
  let lastLoaded = 0;
  let revision = 0;
  let filter = 'todos';
  let trash = false;
  let readingId = '';

  const authorFor = row => {
    if (row.author_id === own) return ownName || 'Tú';
    const cached = people.find(person => person && person.id === row.author_id)?.name;
    return String(cached || '').trim() || 'Tu pareja';
  };

  const canEdit = row => row.author_id === own;

  page.innerHTML = `
    <header class="md-topbar" aria-label="Navegación de Mal día">
      <button type="button" class="md-topbar__back" data-back aria-label="Volver a Sentimientos" title="Volver a Sentimientos">${icon('back', 21)}</button>
      <h1 class="md-topbar__title">Mal día</h1>
      <button type="button" class="md-topbar__archive" data-archive aria-pressed="false" aria-label="Abrir el archivo" title="Registros archivados">${icon('archive', 20)}</button>
      <span class="md-topbar__status" data-pull-status aria-live="polite"></span>
    </header>
    <section class="md-intro" data-intro aria-labelledby="mdIntroTitle">
      <div class="md-intro__art" aria-hidden="true">${MD_SKY}</div>
      <h2 class="md-intro__title" id="mdIntroTitle">No todos los días son fáciles</h2>
      <p class="md-intro__text">Un espacio para expresar lo que sientes, a tu ritmo.</p>
      <button type="button" class="btn md-intro__cta" data-new>${icon('pencil', 17)}<span>Anotar cómo me sentí</span></button>
      <p class="md-intro__privacy">${icon('lock', 12)}<span>Un espacio privado para los dos</span></p>
    </section>
    <section class="md-journal" aria-labelledby="mdJournalTitle">
      <div class="md-journal__head">
        <h2 class="md-journal__title" id="mdJournalTitle" data-heading>Nuestro diario</h2>
        <span class="md-journal__count" data-total aria-live="polite"></span>
      </div>
      <div class="md-filters" data-filters role="tablist" aria-label="Filtrar registros"></div>
      <p class="md-archive-note" data-note hidden>Puedes recuperar un registro durante 30 días.</p>
      <div class="md-groups" data-list></div>
    </section>
  `;

  const el = selector => page.querySelector(selector);
  const list = el('[data-list]');

  /* ---------- lectura ---------- */

  let readerEl = null;
  let readerUnlock = null;
  let readerClose = null;
  let readerFocus = null;
  let journalScrollTop = 0;

  function readerHTML(row) {
    const time = mdTime(row);
    const menu = canEdit(row)
      ? `<button type="button" class="icon-btn" data-menu="${esc(row.id)}" aria-label="Opciones del registro" aria-haspopup="true" aria-expanded="false">${icon('more', 20)}</button>`
      : '<span class="md-overlay__spacer"></span>';
    return `
      <div class="md-overlay__bar">
        <button type="button" class="icon-btn" data-close aria-label="Volver al diario">${icon('back', 20)}</button>
        <span class="md-overlay__label">Registro</span>
        ${menu}
      </div>
      <div class="md-overlay__scroll">
        <article class="md-reader__card">
          <p class="md-reader__date">${esc(mdLongDate(row.day))}${time ? ` · ${esc(time)}` : ''}</p>
          <p class="md-reader__author">${esc(authorFor(row))}</p>
          <h2 class="md-reader__title" id="mdReaderTitle">${esc(row.title)}</h2>
          ${row.detail ? `<div class="md-reader__body">${esc(row.detail)}</div>` : ''}
          <div class="md-reader__foot" data-reader-state>${mdStateHTML(row.state)}</div>
        </article>
      </div>
    `;
  }

  function openReader(row) {
    if (!row || readerEl) return;
    readingId = row.id;
    journalScrollTop = document.querySelector('.main')?.scrollTop || 0;
    readerFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'md-overlay md-reader';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'mdReaderTitle');
    overlay.innerHTML = readerHTML(row);
    overlay.addEventListener('click', event => {
      if (event.target.closest('[data-close]')) {
        closeReader();
        return;
      }
      const menuButton = event.target.closest('[data-menu]');
      if (menuButton) {
        const current = rows.find(item => item.id === menuButton.dataset.menu);
        if (current) openActions(current, menuButton);
      }
    });
    readerEl = overlay;
    readerUnlock = mdGuardOverlay(overlay, () => closeReader());
    readerClose = () => closeReader();
    document.body.append(overlay);
    document.body.classList.add('md-locked');
    pushOverlayHistory(readerClose);
    overlay.querySelector('[data-close]')?.focus({ preventScroll: true });
  }

  function closeReader({ silent = false } = {}) {
    if (!readerEl) return;
    const node = readerEl;
    const close = readerClose;
    const id = readingId;
    const previous = readerFocus;
    readerEl = null;
    readingId = '';
    document.body.classList.remove('md-locked');
    node.remove();
    if (readerUnlock) readerUnlock();
    readerUnlock = null;
    if (close) finalizeOverlayClose(close);
    readerClose = null;
    readerFocus = null;
    if (silent) return;
    // Si el diario se repintó mientras se leía, el botón original ya no
    // existe: se devuelve el foco al mismo registro en la lista nueva.
    const target = previous?.isConnected
      ? previous
      : page.querySelector(
          `[data-read="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id}"]`
        );
    target?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      const scroller = document.querySelector('.main');
      if (scroller) scroller.scrollTop = journalScrollTop;
    });
  }

  /* ---------- editor ---------- */

  let editorEl = null;
  let editorUnlock = null;
  let editorHistoryClose = null;
  let editorFocus = null;
  let editorInitial = null;
  let editorDirty = false;
  let editorSaving = false;

  function formValues(form) {
    return {
      title: form.elements.title.value,
      detail: form.elements.detail.value,
      day: form.elements.day.value,
      clock: form.elements.clock.value,
      state: form.elements.state.value,
    };
  }

  function valuesChanged() {
    if (!editorEl || !editorInitial) return false;
    const now = formValues(editorEl.querySelector('form'));
    return Object.keys(editorInitial).some(key => now[key] !== editorInitial[key]);
  }

  function confirmDiscard(fromHistory) {
    if (fromHistory) {
      editorHistoryClose = () => closeEditor({ fromHistory: true });
      pushOverlayHistory(editorHistoryClose);
    }
    openSheet('¿Descartar este registro?', sheet => {
      const text = document.createElement('p');
      text.className = 'md-sheet-text';
      text.textContent =
        'Lo que has escrito no se guarda. Puedes seguir escribiendo si quieres terminar.';
      const buttons = document.createElement('div');
      buttons.className = 'md-sheet-actions';
      buttons.innerHTML = `
        <button type="button" class="btn" data-keep>Seguir escribiendo</button>
        <button type="button" class="btn-soft" data-discard>Descartar</button>
      `;
      buttons.querySelector('[data-keep]').onclick = () => closeSheets();
      buttons.querySelector('[data-discard]').onclick = () => {
        closeSheets();
        closeEditor({ skipConfirm: true });
      };
      sheet.append(text, buttons);
    });
  }

  function closeEditor({ skipConfirm = false, fromHistory = false } = {}) {
    if (!editorEl) return;
    if (!skipConfirm && editorDirty) {
      confirmDiscard(fromHistory);
      return;
    }
    const node = editorEl;
    const close = editorHistoryClose;
    editorEl = null;
    document.body.classList.remove('md-locked');
    node.remove();
    if (editorUnlock) editorUnlock();
    editorUnlock = null;
    if (close) finalizeOverlayClose(close);
    editorHistoryClose = null;
    if (editorFocus?.isConnected) editorFocus.focus({ preventScroll: true });
    editorFocus = null;
    editorInitial = null;
  }

  function openEditor(row = null) {
    if (editorEl) return;
    closeReader({ silent: true });
    const today = todayISO();
    const initial = {
      title: row?.title || '',
      detail: row?.detail || '',
      day: row?.day || today,
      clock: row?.clock?.slice(0, 5) || '',
      state: row?.state || 'pendiente',
    };
    editorInitial = initial;
    editorDirty = false;
    editorSaving = false;
    editorFocus = document.activeElement;
    const showMore =
      initial.day !== today || Boolean(initial.clock) || initial.state !== 'pendiente';

    const overlay = document.createElement('div');
    overlay.className = 'md-overlay md-editor';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'mdEditorTitle');
    overlay.innerHTML = `
      <div class="md-overlay__bar">
        <button type="button" class="icon-btn" data-close aria-label="Volver al diario">${icon('back', 20)}</button>
        <span class="md-overlay__label">${row ? 'Editar registro' : 'Nuevo registro'}</span>
        <span class="md-overlay__spacer"></span>
      </div>
      <div class="md-overlay__scroll">
        <form class="md-form" novalidate>
          <header class="md-form__head">
            <h2 id="mdEditorTitle">¿Qué ha pasado?</h2>
            <p>Escribe a tu ritmo.</p>
          </header>
          <label class="md-field">
            <span>Título</span>
            <input name="title" required maxlength="140" value="${esc(initial.title)}" placeholder="¿Qué te ha afectado?" autocomplete="off">
          </label>
          <label class="md-field">
            <span>¿Cómo te has sentido?</span>
            <textarea name="detail" maxlength="4000" rows="4" placeholder="Escribe lo que ha ocurrido y cómo te ha hecho sentir...">${esc(initial.detail)}</textarea>
          </label>
          <details class="md-more"${showMore ? ' open' : ''}>
            <summary>Fecha, hora y estado <span>Opcional</span></summary>
            <div class="md-more__body">
              <label class="md-field">
                <span>Fecha</span>
                <input name="day" type="date" required max="${today}" value="${esc(initial.day)}">
              </label>
              <label class="md-field">
                <span>Hora</span>
                <input name="clock" type="time" value="${esc(initial.clock)}">
              </label>
              <label class="md-field">
                <span>Estado</span>
                <select name="state">${options(FEELING_STATE_OPTIONS, initial.state)}</select>
              </label>
            </div>
          </details>
          <p class="md-form__privacy">${icon('lock', 14)}<span>Este registro será compartido con tu pareja. Comparte únicamente aquello que quieras contar.</span></p>
          <p class="md-form__error" role="alert"></p>
          <div class="md-form__actions">
            <button class="btn" type="submit">Guardar registro</button>
            <button class="btn-soft" type="button" data-close>Cancelar</button>
          </div>
        </form>
      </div>
    `;

    const form = overlay.querySelector('form');
    const error = overlay.querySelector('.md-form__error');
    const submit = form.querySelector('[type=submit]');
    const cancel = form.querySelector('[data-close]');

    // El textarea crece con el texto: nada de scroll interno mientras se
    // escribe, y el formulario entero sigue desplazándose con la página.
    const detail = form.elements.detail;
    const growDetail = () => {
      detail.style.height = 'auto';
      detail.style.height = `${Math.max(200, detail.scrollHeight)}px`;
    };
    detail.addEventListener('input', growDetail);

    overlay.querySelectorAll('[data-close]').forEach(button => {
      button.onclick = () => closeEditor();
    });

    const onEdit = () => {
      editorDirty = valuesChanged();
    };
    form.addEventListener('input', onEdit);
    form.addEventListener('change', onEdit);

    form.onsubmit = event => {
      event.preventDefault();
      if (editorSaving) return;
      const values = formValues(form);
      const title = values.title.trim();
      if (!title) {
        error.textContent = 'Escribe un título para poder guardarlo.';
        form.elements.title.focus();
        return;
      }
      if (values.day > todayISO()) {
        error.textContent = 'La fecha no puede ser futura.';
        form.elements.day.focus();
        return;
      }
      error.textContent = '';
      editorSaving = true;
      submit.disabled = true;
      cancel.disabled = true;
      submit.textContent = 'Guardando…';
      void (async () => {
        try {
          const saved = await writeEntry(
            'feeling',
            {
              title,
              detail: values.detail,
              day: values.day || todayISO(),
              clock: values.clock || null,
              state: values.state || 'pendiente',
            },
            row
          );
          if (saved) upsert(saved);
          editorDirty = false;
          closeEditor({ skipConfirm: true });
          paint();
          toast(row ? 'Cambios guardados' : 'Registro guardado');
          void load({ quiet: true });
        } catch (failure) {
          error.textContent = failure?.message?.includes('otro dispositivo')
            ? failure.message
            : 'No se ha podido guardar. Tu texto sigue aquí; inténtalo de nuevo.';
          submit.disabled = false;
          cancel.disabled = false;
          submit.textContent = 'Guardar registro';
        } finally {
          editorSaving = false;
          if (submit.isConnected) {
            submit.disabled = false;
            cancel.disabled = false;
            submit.textContent = 'Guardar registro';
          }
        }
      })();
    };

    editorEl = overlay;
    document.body.append(overlay);
    document.body.classList.add('md-locked');
    growDetail();
    editorUnlock = mdGuardOverlay(overlay, () => closeEditor());
    editorHistoryClose = () => closeEditor({ fromHistory: true });
    pushOverlayHistory(editorHistoryClose);
    const initialFocus = window.matchMedia('(min-width: 768px)').matches
      ? form.elements.title
      : overlay.querySelector('[data-close]');
    initialFocus?.focus({ preventScroll: true });
  }

  /* ---------- menú contextual ---------- */

  let menuEl = null;
  let menuAnchor = null;
  let menuRow = null;
  let menuCleanup = null;

  function closeMenu(returnFocus = false) {
    if (!menuEl) return;
    const anchor = menuAnchor;
    if (menuCleanup) menuCleanup();
    menuEl.remove();
    menuEl = null;
    menuAnchor = null;
    menuRow = null;
    menuCleanup = null;
    anchor?.setAttribute('aria-expanded', 'false');
    if (returnFocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
  }

  function actionsHTML(row, sheet = false) {
    const cls = sheet ? 'md-sheet-action' : 'md-menu__item';
    if (trash) {
      return `<button type="button" class="${cls}" data-act="restore">${icon('refresh', 16)}<span>Recuperar</span></button>`;
    }
    const states = Object.entries(MD_STATES)
      .map(
        ([value, info]) => `
      <button type="button" class="${cls} md-act-state${value === row.state ? ' is-current' : ''}" data-state="${value}">
        <span class="md-act-check">${value === row.state ? icon('check', 15) : ''}</span>
        <span>${info.label}</span>
      </button>`
      )
      .join('');
    return `
      <button type="button" class="${cls}" data-act="edit">${icon('edit', 16)}<span>Editar</span></button>
      <p class="md-act-label">Estado</p>
      ${states}
      <button type="button" class="${cls} is-danger" data-act="archive">${icon('archive', 16)}<span>Archivar</span></button>
    `;
  }

  function runAction(row, action) {
    if (action === 'edit') {
      closeReader({ silent: true });
      openEditor(row);
      return;
    }
    if (action === 'archive') {
      confirmArchive(row);
      return;
    }
    if (action === 'restore') void setRemoved(row, false);
  }

  function openActions(row, anchor) {
    if (!canEdit(row)) return;
    closeMenu();
    if (!window.matchMedia('(min-width: 768px)').matches) {
      openActionsSheet(row, anchor);
      return;
    }
    const menu = document.createElement('div');
    menu.className = 'md-menu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'Opciones del registro');
    menu.innerHTML = actionsHTML(row);
    document.body.append(menu);
    menuEl = menu;
    menuAnchor = anchor;
    menuRow = row;
    anchor.setAttribute('aria-expanded', 'true');

    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const right = Math.max(
        8,
        Math.min(window.innerWidth - rect.right, window.innerWidth - width - 8)
      );
      let top = rect.bottom + 6;
      if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
      menu.style.top = `${Math.round(top)}px`;
      menu.style.right = `${Math.round(right)}px`;
    };
    menu.style.visibility = 'hidden';
    place();
    menu.style.visibility = '';

    menu.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const current = menuRow;
      closeMenu(true);
      if (!current) return;
      if (button.dataset.state) void changeState(current, button.dataset.state);
      else runAction(current, button.dataset.act);
    });

    const onPointer = event => {
      if (menu.contains(event.target) || anchor.contains(event.target)) return;
      closeMenu();
    };
    const onKey = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    };
    const onMove = () => closeMenu();
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    menuCleanup = () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
    // El clic del disparador se queda el foco al terminar el evento: el
    // menú lo recoge en el siguiente tick para que Tab siga dentro.
    setTimeout(() => {
      if (menuEl !== menu) return;
      menu.querySelector('button')?.focus({ preventScroll: true });
    }, 0);
  }

  function openActionsSheet(row, anchor) {
    anchor?.setAttribute('aria-expanded', 'true');
    openSheet(
      'Opciones del registro',
      () => {
        const wrap = document.createElement('div');
        wrap.className = 'md-sheet-actions';
        wrap.innerHTML = actionsHTML(row, true);
        wrap.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          closeSheets();
          if (button.dataset.state) void changeState(row, button.dataset.state);
          else runAction(row, button.dataset.act);
        });
        return wrap;
      },
      () => anchor?.setAttribute('aria-expanded', 'false')
    );
  }

  function confirmArchive(row) {
    openSheet('Archivar registro', sheet => {
      const text = document.createElement('p');
      text.className = 'md-sheet-text';
      text.textContent = 'Dejará de aparecer en el diario. Podrás recuperarlo durante 30 días.';
      const buttons = document.createElement('div');
      buttons.className = 'md-sheet-actions';
      buttons.innerHTML = `
        <button type="button" class="btn" data-ok>Archivar</button>
        <button type="button" class="btn-soft" data-cancel>Cancelar</button>
      `;
      buttons.querySelector('[data-cancel]').onclick = () => closeSheets();
      buttons.querySelector('[data-ok]').onclick = () => {
        closeSheets();
        void setRemoved(row, true);
      };
      sheet.append(text, buttons);
    });
  }

  /* ---------- datos ---------- */

  function sortRows() {
    rows.sort(
      (first, second) =>
        String(second.day || '').localeCompare(String(first.day || '')) ||
        String(second.created_at || '').localeCompare(String(first.created_at || ''))
    );
  }

  function upsert(saved) {
    if (!saved?.id) return;
    const index = rows.findIndex(row => row.id === saved.id);
    if (index >= 0) rows[index] = { ...rows[index], ...saved };
    else rows.unshift(saved);
    sortRows();
  }

  async function changeState(row, state) {
    if (!MD_STATES[state]) return;
    const current = rows.find(item => item.id === row.id) || row;
    if (current.state === state) return;
    try {
      const saved = await writeEntry('feeling', { state }, current);
      if (saved) upsert(saved);
      paint();
      if (readingId === row.id) {
        const slot = readerEl?.querySelector('[data-reader-state]');
        if (slot) slot.innerHTML = mdStateHTML(state);
      }
      toast(`Estado: ${MD_STATES[state].label.toLowerCase()}`);
      void load({ quiet: true });
    } catch (failure) {
      toast(
        failure?.message?.includes('otro dispositivo')
          ? failure.message
          : 'No se pudo cambiar el estado. Inténtalo de nuevo.'
      );
    }
  }

  async function setRemoved(row, removed) {
    const current = rows.find(item => item.id === row.id) || row;
    try {
      const saved = await writeEntry(
        'feeling',
        { removed_at: removed ? new Date().toISOString() : null },
        current
      );
      if (saved) upsert(saved);
      if (readingId === row.id) closeReader({ silent: true });
      paint();
      toast(
        removed ? 'Registro archivado' : 'Registro recuperado',
        removed
          ? {
              label: 'Deshacer',
              fn: () => {
                const fresh = rows.find(item => item.id === row.id);
                if (fresh) void setRemoved(fresh, false);
              },
            }
          : undefined
      );
      void load({ quiet: true });
    } catch (failure) {
      toast(
        failure?.message?.includes('otro dispositivo')
          ? failure.message
          : 'No se pudo archivar. Inténtalo de nuevo.'
      );
    }
  }

  /* ---------- pintado ---------- */

  function entryHTML(row) {
    const date = dayDate(row.day);
    const number = FORMAT.dayNumber.format(date);
    const short = FORMAT.shortMonth.format(date).replace('.', '').toUpperCase();
    const detail = String(row.detail || '');
    const preview = detail.length > 420 ? `${detail.slice(0, 360).trimEnd()}…` : detail;
    const time = mdTime(row);
    const when = [capitalize(FORMAT.weekday.format(date)), time].filter(Boolean).join(' · ');
    const person = row.author_id === own
      ? userStore.getUser()
      : people.find(item => item && item.id === row.author_id);
    const avatar = person?.avatar || person?.photo || person?.avatar_url || '';
    const avatarSrc = avatar ? safeUrl(avatar) : '';
    const avatarHTML = avatarSrc
      ? `<span class="md-entry__avatar" data-avatar-fallback="${esc((authorFor(row).charAt(0) || '?').toUpperCase())}"><img src="${avatarSrc}" alt="" data-avatar></span>`
      : `<span class="md-entry__avatar md-entry__avatar--fallback" aria-hidden="true">${esc((authorFor(row).charAt(0) || '?').toUpperCase())}</span>`;
    const menu = canEdit(row)
      ? `<button type="button" class="icon-btn md-entry__more" data-menu="${esc(row.id)}" aria-label="Opciones del registro" aria-haspopup="true" aria-expanded="false">${icon('more', 20)}</button>`
      : '';
    return `
      <article class="md-entry">
        <div class="md-entry__rail" aria-hidden="true">
          <span class="md-entry__date"><b>${esc(number)}</b><span>${esc(short)}</span></span>
        </div>
        <button type="button" class="md-entry__surface" data-read="${esc(row.id)}" aria-label="Abrir registro: ${esc(row.title)}">
          <span class="md-entry__head">
            ${avatarHTML}
            <span class="md-entry__who">
              <span class="md-entry__author">${esc(authorFor(row))}</span>
              <span class="md-entry__when">${esc(when)}</span>
            </span>
            <span class="md-entry__arrow" aria-hidden="true">${icon('chevron-right', 17)}</span>
          </span>
          <span class="md-entry__title">${esc(row.title)}</span>
          ${preview ? `<span class="md-entry__body">${esc(preview)}</span>` : ''}
          <span class="md-entry__foot">${mdStateHTML(row.state)}</span>
        </button>
        ${menu}
      </article>
    `;
  }

  function groupsHTML(shown) {
    const groups = new Map();
    shown.forEach(row => {
      const key = row.day.slice(0, 7);
      const group = groups.get(key);
      if (group) group.push(row);
      else groups.set(key, [row]);
    });
    return [...groups]
      .map(
        ([key, items]) => `
      <section class="md-month" aria-labelledby="md-month-${esc(key)}">
        <h3 class="md-month__title" id="md-month-${esc(key)}">${esc(mdMonthLabel(key))}</h3>
        <div class="md-month__list">${items.map(entryHTML).join('')}</div>
      </section>
    `
      )
      .join('');
  }

  function filtersHTML(counts) {
    const items = [
      { id: 'todos', label: 'Todos' },
      { id: 'pendiente', label: 'Pendientes' },
      { id: 'resuelto', label: 'Resueltos' },
    ];
    return items
      .map(
        item => `
      <button type="button" role="tab" class="md-filter${filter === item.id ? ' is-active' : ''}"
        data-filter="${item.id}" aria-selected="${filter === item.id}" tabindex="${filter === item.id ? '0' : '-1'}">
        <span>${item.label}</span>
        <span class="md-filter__count">${counts[item.id] ?? 0}</span>
      </button>
    `
      )
      .join('');
  }

  function emptyDiaryHTML() {
    return `
      <div class="empty md-empty">
        <div class="e-ic md-empty__icon">${MD_CLOUD}</div>
        <b>Todavía no hay registros</b>
        <p>Cuando quieras contar un día difícil, este es el sitio. Sin prisa.</p>
        <button type="button" class="btn" data-new>Anotar cómo me sentí</button>
      </div>
    `;
  }

  function emptyFilterHTML() {
    const titles = {
      pendiente: 'Ningún registro pendiente',
      hablado: 'Ningún registro hablado',
      resuelto: 'Ningún registro resuelto',
    };
    return emptyStateHTML({
      icon: 'filter',
      title: titles[filter] || 'Ningún registro',
      text: 'Aquí aparecerán los registros que estén en ese estado.',
    });
  }

  function paint() {
    const base = rows.filter(row => Boolean(row.removed_at) === trash);
    const counts = { todos: base.length, pendiente: 0, hablado: 0, resuelto: 0 };
    base.forEach(row => {
      if (counts[row.state] != null) counts[row.state] += 1;
    });
    if (filter === 'hablado' && !counts.hablado) filter = 'todos';
    if (trash) filter = 'todos';

    el('[data-intro]').hidden = trash;
    const filters = el('[data-filters]');
    // Un diario vacío se queda tranquilo: no hay nada que filtrar.
    filters.hidden = trash || !base.length;
    filters.innerHTML = filtersHTML(counts);
    el('[data-note]').hidden = !trash;
    el('[data-heading]').textContent = trash ? 'Archivo' : 'Nuestro diario';
    el('[data-total]').textContent =
      `${base.length} ${base.length === 1 ? 'registro' : 'registros'}`;

    const archiveButton = el('[data-archive]');
    archiveButton.classList.toggle('is-on', trash);
    archiveButton.setAttribute('aria-pressed', String(trash));
    archiveButton.setAttribute('aria-label', trash ? 'Volver al diario' : 'Abrir el archivo');
    archiveButton.title = trash ? 'Volver al diario' : 'Registros archivados';

    const shown = filter === 'todos' ? base : base.filter(row => row.state === filter);
    if (!base.length) {
      list.innerHTML = trash
        ? emptyStateHTML({
            icon: 'archive',
            title: 'El archivo está vacío',
            text: 'Los registros archivados aparecerán aquí durante 30 días.',
          })
        : emptyDiaryHTML();
    } else if (!shown.length) {
      list.innerHTML = emptyFilterHTML();
    } else {
      list.innerHTML = groupsHTML(shown);
    }
  }

  function errorHTML() {
    return `
      <div class="md-error" role="alert">
        <span class="md-error__icon">${icon('wifi', 22)}</span>
        <div>
          <b>No se pudo cargar el diario</b>
          <p>Comprueba la conexión y vuelve a intentarlo.</p>
        </div>
        <button type="button" class="btn btn--sm" data-retry>Reintentar</button>
      </div>
    `;
  }

  /* ---------- carga ---------- */

  async function load({ quiet = false } = {}) {
    const request = ++revision;
    if (!loaded) {
      list.innerHTML = skeletonHTML({ rows: 3, label: 'Cargando registros' });
      el('[data-total]').textContent = '';
    }
    try {
      const data = await entries('feeling');
      if (!active || request !== revision) return;
      rows = (Array.isArray(data) ? data : []).slice();
      sortRows();
      loaded = true;
      lastLoaded = Date.now();
      if (readingId && !rows.some(row => row.id === readingId)) closeReader({ silent: true });
      paint();
    } catch {
      if (!active || request !== revision) return;
      if (!loaded) {
        list.innerHTML = errorHTML();
        el('[data-filters]').hidden = true;
        el('[data-total]').textContent = '';
      } else if (!quiet) {
        toast('No se pudo actualizar. Revisa la conexión.');
      }
    }
  }

  /* ---------- eventos ---------- */

  page.addEventListener('click', event => {
    if (event.target.closest('[data-back]')) {
      router?.back('/sentimientos');
      return;
    }
    const filterButton = event.target.closest('[data-filter]');
    if (filterButton) {
      filter = filterButton.dataset.filter;
      paint();
      return;
    }
    if (event.target.closest('[data-new]')) {
      openEditor();
      return;
    }
    if (event.target.closest('[data-retry]')) {
      void load();
      return;
    }
    if (event.target.closest('[data-archive]')) {
      trash = !trash;
      filter = 'todos';
      closeMenu();
      closeReader({ silent: true });
      paint();
      return;
    }
    const read = event.target.closest('[data-read]');
    if (read) {
      const row = rows.find(item => item.id === read.dataset.read);
      if (row) openReader(row);
      return;
    }
    const menuButton = event.target.closest('[data-menu]');
    if (menuButton) {
      const row = rows.find(item => item.id === menuButton.dataset.menu);
      if (row) openActions(row, menuButton);
    }
  });

  page.addEventListener('keydown', event => {
    const tab = event.target.closest('[data-filter]');
    if (tab && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const tabs = [...page.querySelectorAll('[data-filter]')];
      const next = (tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      event.preventDefault();
      tabs[next]?.focus();
      tabs[next]?.click();
    }
    const card = event.target.closest('[data-read]');
    if (card && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      card.click();
    }
  });

  page.addEventListener('error', event => {
    const image = event.target.closest?.('[data-avatar]');
    if (!image) return;
    const holder = image.parentElement;
    holder.classList.add('md-entry__avatar--fallback');
    holder.textContent = holder.dataset.avatarFallback || '?';
    holder.setAttribute('aria-hidden', 'true');
  }, true);

  let pullStartY = null;
  let pullRefreshing = false;
  const pullStatus = () => el('[data-pull-status]');
  const onPointerDown = event => {
    if (event.pointerType === 'mouse' || document.querySelector('.md-overlay') || document.querySelector('.md-menu')) return;
    const scroller = document.querySelector('.main');
    if (scroller?.scrollTop === 0) pullStartY = event.clientY;
  };
  const onPointerMove = event => {
    if (pullStartY == null || pullRefreshing) return;
    const distance = event.clientY - pullStartY;
    if (distance < 12) return;
    const status = pullStatus();
    if (status) status.textContent = distance > 72 ? 'Suelta para actualizar' : 'Desliza para actualizar';
    page.classList.toggle('is-pulling', distance > 72);
  };
  const onPointerEnd = event => {
    if (pullStartY == null) return;
    const distance = event.clientY - pullStartY;
    pullStartY = null;
    page.classList.remove('is-pulling');
    if (distance <= 72 || pullRefreshing) {
      if (pullStatus()) pullStatus().textContent = '';
      return;
    }
    pullRefreshing = true;
    if (pullStatus()) pullStatus().textContent = 'Actualizando…';
    navigator.vibrate?.(8);
    void load({ quiet: true }).finally(() => {
      pullRefreshing = false;
      if (pullStatus()) pullStatus().textContent = '';
    });
  };
  page.addEventListener('pointerdown', onPointerDown, { passive: true });
  page.addEventListener('pointermove', onPointerMove, { passive: true });
  page.addEventListener('pointerup', onPointerEnd, { passive: true });
  page.addEventListener('pointercancel', onPointerEnd, { passive: true });

  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    if (document.querySelector('.md-overlay')) return;
    if (Date.now() - lastLoaded < 20000) return;
    void load({ quiet: true });
  };
  const onOnline = () => void load({ quiet: true });
  const autoRefresh = window.setInterval(() => {
    if (document.visibilityState === 'visible' && !document.querySelector('.md-overlay')) void load({ quiet: true });
  }, 60000);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);

  page.cleanup = () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
    window.clearInterval(autoRefresh);
    page.removeEventListener('pointerdown', onPointerDown);
    page.removeEventListener('pointermove', onPointerMove);
    page.removeEventListener('pointerup', onPointerEnd);
    page.removeEventListener('pointercancel', onPointerEnd);
    closeMenu();
    closeSheets();
    closeReader({ silent: true });
    closeEditor({ skipConfirm: true });
  };

  void load();
  return page;
}

function renderAgenda(kind, router = null) {
  if (kind === 'feeling') return renderMalDia(router);
  const meta = KINDS[kind];
  const page = document.createElement('section');
  page.className = 'ag-page';

  const isCalendar = kind === 'event';
  page.classList.toggle('is-calendar', isCalendar);
  // La pantalla siempre se abre en el vistazo de hoy. El botón cambia el
  // contenido de debajo del calendario sin crear otra ruta ni otra pantalla.
  const routeDay = router?.currentRoute?.query?.day;
  const initialDay =
    isCalendar && /^\d{4}-\d{2}-\d{2}$/.test(routeDay || '') ? routeDay : todayISO();
  let monthView = isCalendar && router?.currentRoute?.query?.view === 'month';
  const isFeeling = !isCalendar;
  const own = userStore.getUser()?.id;
  const canCreate = !isCalendar || userStore.isAdmin;
  const canEdit = row => (isCalendar ? Boolean(row.plan_id) || userStore.isAdmin : row.author_id === own);

  let rows = [];
  let loaded = false;
  let month = initialDay.slice(0, 7);
  let lastSelected = initialDay;
  let trash = false;
  let selected = '';
  let active = true;
  let giftsCatalog = null;
  if (isCalendar && !monthView) selected = initialDay;
  const actions = `${
    isCalendar
      ? `${canCreate ? `<button type="button" class="icon-btn" data-new aria-label="Nuevo plan" title="Nuevo plan">${icon('plus', 18)}</button>` : ''}`
      : ''
  }${
    canCreate && !isCalendar
      ? `
        <button type="button" class="icon-btn" data-trash aria-pressed="false" aria-label="Papelera" title="Papelera">${icon('archive', 18)}</button>
        <button type="button" class="btn btn--sm${isCalendar ? ' ag-action-secondary' : ''}" data-new>${icon('plus', 15)} <span>${esc(meta.action)}</span></button>
      `
      : ''
  }`;

  page.innerHTML = `
    ${renderPageHeader({
      eyebrow: isCalendar ? 'Nuestro tiempo' : '',
      title: meta.title,
      subtitle: meta.subtitle,
      actions,
      className: isCalendar ? 'ag-page-head' : '',
    })}
    ${
      isCalendar
        ? `
      <section class="ag-today-banner is-loading" data-today-banner aria-live="polite" aria-atomic="true">
        <span class="ag-eyebrow">HOY</span><p data-today-summary>Cargando momentos de hoy…</p>
      </section>`
        : ''
    }
    <section class="ag-hero" aria-live="polite">
      <div class="ag-hero__copy">
        <span class="ag-eyebrow" data-kicker></span>
        <h2 class="ag-hero__title" data-period></h2>
        <p class="ag-hero__hint" data-hint></p>
      </div>
      <div class="ag-hero__facts" data-facts></div>
    </section>
    ${isCalendar ? '<section class="ag-special-next" data-special-next hidden aria-live="polite"></section>' : ''}
    <section class="ag-cal" data-calendar aria-label="Calendario del mes">
      <div class="ag-cal__head">
        <div class="ag-monthnav" data-nav>
          <button type="button" class="icon-btn" data-prev aria-label="Mes anterior">${icon('chevron-left', 18)}</button>
          <label class="ag-monthpick"><span class="sr-only">Elegir mes</span><input type="month" data-month aria-label="Elegir mes"></label>
          <button type="button" class="icon-btn" data-next aria-label="Mes siguiente">${icon('chevron-right', 18)}</button>
        </div>
        <button type="button" class="ag-textbtn" data-today>Hoy</button>
      </div>
      <div class="ag-cal__week" aria-hidden="true">${WEEKDAYS.map(day => `<span>${day}</span>`).join('')}</div>
      <div class="ag-cal__days" data-days role="grid"></div>
      <div class="ag-calendar-legend" aria-label="Significado de los puntos del calendario">
        <span class="ag-calendar-legend__item"><i class="ag-day__dot" aria-hidden="true"></i> Plan o evento</span>
        <span class="ag-calendar-legend__item"><i class="ag-day__dot is-special" aria-hidden="true"></i> Fecha especial</span>
        <span class="ag-calendar-legend__item"><i class="ag-day__dot is-gift" aria-hidden="true"></i> Regalo recibido</span>
      </div>
    </section>
    <p class="ag-status" data-msg role="status"></p>
    <div class="ag-section" data-section hidden>
      <div class="ag-section__heading"><h2 class="ag-section__title" data-section-title></h2><span class="ag-section__count" data-count></span></div>
      ${isCalendar ? '<button type="button" class="ag-view-toggle" data-toggle-view>Ver todo el mes</button>' : ''}
    </div>
    <div class="ag-list" data-results></div>
    <dialog class="ag-dialog" aria-label="${esc(meta.action)}"></dialog>
  `;

  page.dataset.userId = own || '';
  const cleanupScheduleTabs = isCalendar ? mountScheduleTabs(page) : () => {};

  const el = selector => page.querySelector(selector);
  const dialog = el('dialog');
  const message = (text = '', isError = false) => {
    const node = el('[data-msg]');
    node.textContent = text;
    node.classList.toggle('is-error', Boolean(text) && isError);
  };

  /* ---------- datos del mes ---------- */

  function monthItems(list) {
    const items = [];
    for (let number = 1; number <= 31; number++) {
      const day = dateAt(month, number);
      if (!day.startsWith(month)) break;
      items.push(...itemsForDay(day, list));
    }
    return items.sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        (a.row.clock?.slice(0, 5) || '99:99').localeCompare(b.row.clock?.slice(0, 5) || '99:99')
    );
  }

  function itemsForDay(day, list) {
    const items = [];
    for (const special of specialEventsForDate(day)) {
      items.push({ day, row: { ...special, detail: special.description }, special: true });
    }
    for (const gift of giftsForDay(day)) items.push({ day, row: gift, gift: true });
    for (const row of list) if (occurs(row, day)) items.push({ day, row });
    return items;
  }

  function giftsForDay(day) {
    if (!isCalendar || !giftsCatalog) return [];
    const [year, month, number] = day.split('-');
    const value =
      giftsCatalog.months?.[`${year}-${month}`]?.calendarMapping?.[String(Number(number))];
    const ids = Array.isArray(value) ? value : value ? [value] : [];
    return ids
      .map(id => giftsCatalog.giftsById?.[id] || giftsCatalog.gifts?.find(gift => gift.id === id))
      .filter(Boolean)
      .map(gift => ({
        ...gift,
        id: gift.id,
        title: gift.title || 'Regalo recibido',
        summary: gift.summary || '',
        detail: gift.data?.message || gift.data?.content || gift.description || '',
      }));
  }

  /* ---------- rejilla del mes ---------- */

  function paintCalendar(items) {
    const [year, monthNumber] = month.split('-').map(Number);
    const firstWeekday = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const today = todayISO();
    const cells = [];
    const grouped = new Map();

    for (const item of items) {
      const list = grouped.get(item.day);
      if (list) list.push(item);
      else grouped.set(item.day, [item]);
    }

    for (let blank = 0; blank < firstWeekday; blank++) {
      cells.push('<span class="ag-day is-blank" aria-hidden="true"></span>');
    }

    for (let number = 1; number <= daysInMonth; number++) {
      const day = dateAt(month, number);
      const dayItems = grouped.get(day) || [];
      const types = new Set(
        dayItems.map(item => (item.gift ? 'gift' : item.special ? 'special' : 'plan'))
      );
      const dots = ['plan', 'special', 'gift']
        .filter(type => types.has(type))
        .map(
          type =>
            `<i class="ag-day__dot${type === 'special' ? ' is-special' : ''}${type === 'gift' ? ' is-gift' : ''}"></i>`
        )
        .join('');
      // El nombre cuenta lo que hay de verdad: un día con solo un regalo
      // no es «1 plan».
      const giftsCount = dayItems.filter(item => item.gift).length;
      const specialCount = dayItems.filter(item => item.special).length;
      const planCount = dayItems.length - giftsCount - specialCount;
      const labelParts = [];
      if (planCount) labelParts.push(`${planCount} ${planCount === 1 ? meta.one : meta.plural}`);
      if (giftsCount) labelParts.push(`${giftsCount} ${giftsCount === 1 ? 'regalo' : 'regalos'}`);
      if (specialCount)
        labelParts.push(
          `${specialCount} ${specialCount === 1 ? 'fecha especial' : 'fechas especiales'}`
        );
      const label = `${displayDay(day)}, ${labelParts.length ? labelParts.join(' y ') : 'sin planes ni regalos'}`;
      cells.push(`
        <button type="button" class="ag-day${day === today ? ' is-today' : ''}${day === selected ? ' is-selected' : ''}${dayItems.length ? ' has-plan' : ''}"
          data-day="${day}" role="gridcell" aria-pressed="${day === selected}" aria-label="${esc(label)}">
          <span class="ag-day__n">${number}</span>
          <span class="ag-day__dots" aria-hidden="true">${dots}</span>
        </button>
      `);
    }

    el('[data-days]').innerHTML = cells.join('');
    el('[data-month]').value = month;
  }

  /* ---------- resumen ---------- */

  function paintHero(items, relevant) {
    const kicker = el('[data-kicker]');
    const period = el('[data-period]');
    const hint = el('[data-hint]');
    const facts = el('[data-facts]');

    if (trash) {
      kicker.textContent = 'Papelera';
      period.textContent = 'Papelera';
      hint.textContent = TRASH_HINT;
    } else if (isFeeling) {
      kicker.textContent = 'Diario';
      period.textContent = 'Cómo te has sentido';
      hint.textContent = meta.privateNote;
    } else {
      kicker.textContent = 'Vista mensual';
      period.textContent = monthLabel(month);
      hint.textContent = `${items.length} ${items.length === 1 ? meta.one : meta.plural} este mes.`;
    }

    if (isFeeling) {
      const pending = relevant.filter(row => row.state === 'pendiente').length;
      const done = relevant.filter(row => row.state === 'resuelto').length;
      facts.innerHTML = `
        <div class="ag-fact"><b>${relevant.length}</b><span>registros</span></div>
        <div class="ag-fact"><b>${pending}</b><span>pendientes</span></div>
        <div class="ag-fact"><b>${done}</b><span>resueltos</span></div>
      `;
      return;
    }

    if (isCalendar) {
      facts.innerHTML = '';
      return;
    }

    const source = trash ? relevant : items;
    const days = new Set(source.map(item => item.day)).size;
    const next = items.find(item => item.day >= todayISO());
    facts.innerHTML = `
      <div class="ag-fact"><b>${source.length}</b><span>${meta.plural}</span></div>
      <div class="ag-fact"><b>${days}</b><span>días con plan</span></div>
      ${
        next
          ? `<div class="ag-fact ag-fact--wide"><b>${esc(countdown(next.day))}</b><span>${esc(next.row.title)}</span></div>`
          : '<div class="ag-fact ag-fact--wide"><b>—</b><span>sin próximos</span></div>'
      }
    `;
  }

  function paintTodaySummary(items) {
    const banner = el('[data-today-banner]');
    if (!banner) return;
    banner.hidden = false;
    if (!items.length) {
      banner.hidden = true;
      return;
    }
    const day = todayISO();
    const plans = items.filter(item => !item.gift && !item.special);
    const gifts = items.filter(item => item.gift);
    const specials = items.filter(item => item.special);
    const types = [];
    if (plans.length) types.push(`${plans.length} ${plans.length === 1 ? 'plan' : 'planes'}`);
    if (specials.length)
      types.push(
        `${specials.length} ${specials.length === 1 ? 'fecha especial' : 'fechas especiales'}`
      );
    if (gifts.length) types.push(`${gifts.length} ${gifts.length === 1 ? 'regalo' : 'regalos'}`);

    if (items.length > 1) {
      banner.className = 'ag-today-banner is-multiple';
      banner.innerHTML = `<span class="ag-today__icon" aria-hidden="true">${icon('calendar', 21)}</span><div class="ag-today__body"><span class="ag-eyebrow">HOY</span><h2>Varios momentos hoy</h2><p>${esc(types.join(' · '))}</p></div><button type="button" class="ag-today__action" data-today-scroll>Ver el día ${icon('chevron-right', 15)}</button>`;
      return;
    }

    if (plans.length === 1) {
      const { row } = plans[0];
      const detail = row.detail
        ? `<p class="ag-today__description">${esc(String(row.detail).slice(0, 180))}</p>`
        : '';
      const meta = [row.clock?.slice(0, 5), row.place].filter(Boolean).map(esc).join(' · ');
      banner.className = 'ag-today-banner is-plan';
      banner.innerHTML = `<span class="ag-today__icon" aria-hidden="true">${icon('calendar', 21)}</span><div class="ag-today__body"><span class="ag-eyebrow">Hoy tenéis un plan</span><h2>${esc(row.title)}</h2>${meta ? `<p class="ag-today__meta">${meta}</p>` : ''}${detail}</div><button type="button" class="ag-today__action" data-today-scroll aria-label="Ver plan de hoy">${icon('chevron-right', 18)}</button>`;
      return;
    }

    if (gifts.length === 1) {
      const { row } = gifts[0];
      const description = row.summary
        ? `<p class="ag-today__description">${esc(String(row.summary).slice(0, 140))}</p>`
        : '';
      banner.className = 'ag-today-banner is-gift';
      banner.innerHTML = `<span class="ag-today__icon" aria-hidden="true">${icon('gift', 21)}</span><div class="ag-today__body"><span class="ag-eyebrow">Un regalo para hoy</span><h2>${esc(row.title)}</h2>${description}</div><button type="button" class="ag-today__action" data-gift="${esc(row.id)}" data-day="${day}">Ver regalo ${icon('chevron-right', 15)}</button>`;
      return;
    }

    if (specials.length === 1) {
      const { row } = specials[0];
      const description = row.description
        ? `<p class="ag-today__description">${esc(row.description)}</p>`
        : '';
      banner.className = 'ag-today-banner is-special';
      banner.innerHTML = `<span class="ag-today__icon" aria-hidden="true">${row.icon ? esc(row.icon) : icon('star', 21)}</span><div class="ag-today__body"><span class="ag-eyebrow">Fecha especial</span><h2>${esc(row.title)}</h2><p class="ag-today__meta">${esc(displayDay(day))}</p>${description}</div><button type="button" class="ag-today__action" data-today-scroll aria-label="Ver fecha especial de hoy">${icon('chevron-right', 18)}</button>`;
      return;
    }

    banner.className = 'ag-today-banner is-empty';
    banner.innerHTML = `<span class="ag-today__icon" aria-hidden="true">${icon('calendar', 21)}</span><div class="ag-today__body"><span class="ag-eyebrow">HOY</span><h2>Un día tranquilo</h2><p>No tenéis planes para hoy</p></div>`;
  }

  function paintNextSpecial() {
    const node = el('[data-special-next]');
    if (!node) return;
    const today = todayISO();
    let upcoming = null;
    for (let offset = 0; offset <= 366 && !upcoming; offset++) {
      const day = dateAt(today.slice(0, 7), Number(today.slice(8)) + offset);
      const event = specialEventsForDate(day)[0];
      if (event) upcoming = { ...event, day };
    }
    if (!upcoming) { node.hidden = true; node.innerHTML = ''; return; }
    const days = Math.round((dayDate(upcoming.day) - dayDate(today)) / DAY);
    const countdownLabel = days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : `En ${days} días`;
    node.hidden = false;
    node.innerHTML = `<span class="ag-special-next__icon" aria-hidden="true">${esc(upcoming.icon || '✨')}</span><span class="ag-special-next__body"><span class="ag-eyebrow">Próximo momento especial</span><b>${esc(upcoming.title)}</b><small>${esc(displayDay(upcoming.day))}</small></span><strong>${esc(countdownLabel)}</strong>`;
  }

  /* ---------- tarjetas ---------- */

  function cardHTML(item) {
    const { row, day, special, gift } = item;
    const date = dayDate(day);
    const number = FORMAT.dayNumber.format(date);
    const short = FORMAT.shortMonth.format(date).replace('.', '');

    const bits = [];
    if (gift) {
      bits.push('Regalo recibido');
    } else if (special) {
      bits.push('Fecha especial');
    } else {
      bits.push(isCalendar ? 'Plan' : weekday(day));
      if (row.clock) bits.push(row.clock.slice(0, 5));
      if (isCalendar && row.frequency && row.frequency !== 'once') {
        bits.push(REPEATS[row.frequency] || row.frequency);
      }
    }
    if (isFeeling && !special) bits.push(row.author_id === own ? 'Tú' : 'Tu pareja');

    // El estado (pendiente/hablado/resuelto) es del diario de Mal Día: un
    // plan compartido no tiene ese campo editable y no debe llevar su píldora.
    const state = isFeeling ? FEELING_STATES[row.state] : null;
    // Las fechas especiales no viven en `tamp_entries`: no se pueden editar
    // desde aquí, así que no se ofrece un botón que no hace nada.
    const canTouch = !gift && !special && row.id && canEdit(row);

    if (isCalendar) bits.push(displayDay(day));

    return `
      <article class="ag-card${special ? ' is-special' : ''}${gift ? ' is-gift' : ''}">
        ${
          isCalendar
            ? `<span class="ag-card__kind${gift ? ' is-gift' : special ? ' is-special' : ''}" aria-hidden="true">${icon(gift ? 'gift' : special ? 'star' : 'calendar', 18)}</span>`
            : `<div class="ag-card__day" aria-hidden="true">
          <span class="ag-card__d">${special && row.icon ? esc(row.icon) : number}</span>
          <span class="ag-card__m">${special ? 'especial' : esc(short)}</span>
        </div>`
        }
        <div class="ag-card__body">
          <p class="ag-card__meta">${esc(bits.join(' · '))}</p>
          ${row.plan_id
            ? `<button class="ag-card__title ag-card__title--link" type="button" data-open-plan="${esc(row.plan_id)}">${esc(row.title)}</button>`
            : `<h3 class="ag-card__title">${esc(row.title)}</h3>`}
          ${
            row.detail && !gift
              ? row.detail.length > 280
                ? `<details class="ag-card__details">
                  <summary>
                    <span class="ag-card__preview">${esc(`${row.detail.slice(0, 180).trimEnd()}…`)}</span>
                    <span class="ag-card__details-action">
                      <span class="is-collapsed">Leer nota completa</span>
                      <span class="is-expanded">Ocultar nota</span>
                    </span>
                  </summary>
                  <p class="ag-card__text">${esc(row.detail)}</p>
                </details>`
                : `<p class="ag-card__text">${esc(row.detail)}</p>`
              : ''
          }
          ${isCalendar && gift && row.summary ? `<p class="ag-card__text">${esc(String(row.summary).slice(0, 180))}</p>` : ''}
          ${row.place ? `<p class="ag-card__where">${icon('map', 14)}<span>${esc(row.place)}</span></p>` : ''}
          <div class="ag-card__foot">
            ${gift ? `<button type="button" class="ag-card__action" data-gift="${esc(row.id)}" data-day="${esc(day)}">${icon('gift', 14)}<span>Ver regalo</span></button>` : ''}
            ${state && !special ? `<span class="ag-pill is-${state.tone}">${esc(state.label)}</span>` : ''}
            ${
              canTouch
                ? `<button type="button" class="ag-card__action" data-id="${esc(row.id)}">${icon(trash ? 'check' : 'edit', 14)}<span>${trash ? 'Recuperar' : 'Editar'}</span></button>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
  }

  function emptyHTML(hasSelection) {
    if (trash) {
      return emptyStateHTML({
        icon: 'archive',
        title: 'La papelera está vacía',
        text: 'Los registros borrados se guardan aquí 30 días.',
      });
    }
    if (isCalendar) {
      return emptyStateHTML({
        icon: meta.icon,
        title: monthView ? 'Mes tranquilo' : 'Nada este día',
        text: monthView
          ? 'Todavía no hay momentos programados para este mes.'
          : 'No hay planes ni regalos para este día.',
        action: canCreate ? { label: meta.action, id: 'agNewEmpty' } : null,
      });
    }
    const createAction = canCreate ? { label: meta.action, id: 'agNewEmpty' } : null;
    if (hasSelection) {
      return emptyStateHTML({
        icon: meta.icon,
        title: 'Nada este día',
        text: 'Elige otro día del calendario o crea un plan para esta fecha.',
        action: createAction,
      });
    }
    return emptyStateHTML({
      icon: meta.icon,
      title: meta.emptyTitle,
      text: meta.emptyText,
      action: createAction,
    });
  }

  /* ---------- pintado ---------- */

  function paint() {
    const relevant = rows.filter(row => Boolean(row.removed_at) === trash);
    // En la vista mensual, seleccionar "Hoy" convierte la pantalla en una
    // vista diaria real: desaparecen la cuadrícula y el contenido del resto
    // del mes. El botón permite volver a abrir el mes completo.
    // El calendario permanece siempre visible. Solo cambia la lista que hay
    // debajo: el día seleccionado (por defecto hoy) o todo el mes.
    const showCalendar = isCalendar && !trash;

    let items = [];
    let list;
    if (isCalendar && !trash) {
      items = monthItems(relevant);
      list = monthView ? items : selected ? items.filter(item => item.day === selected) : [];
    } else {
      list = relevant
        .map(row => ({ row, day: row.day }))
        .sort(
          (first, second) =>
            second.day.localeCompare(first.day) ||
            String(second.row.created_at || '').localeCompare(String(first.row.created_at || ''))
        );
    }

    paintHero(items, relevant);
    if (isCalendar) {
      paintTodaySummary(trash ? [] : itemsForDay(todayISO(), relevant));
      paintNextSpecial();
    }
    const todayBanner = el('[data-today-banner]');
    if (todayBanner) todayBanner.hidden = trash;
    const hero = el('.ag-hero');
    if (hero) hero.hidden = isCalendar;
    el('[data-calendar]').hidden = !showCalendar;
    if (showCalendar) paintCalendar(items);

    // En papelera se conserva Actualizar en la cabecera y se ocultan los
    // controles de mes junto con el calendario.
    const monthNav = el('[data-nav]');
    if (monthNav) monthNav.hidden = trash || !isCalendar;
    const todayBtn = el('[data-today]');
    if (todayBtn) todayBtn.hidden = trash || !isCalendar;
    const viewToggle = el('[data-toggle-view]');
    if (viewToggle) {
      viewToggle.textContent = monthView ? 'Ver día' : 'Ver todo el mes';
      viewToggle.hidden = trash;
      viewToggle.setAttribute('aria-pressed', String(monthView));
    }

    const trashBtn = el('[data-trash]');
    if (trashBtn) {
      trashBtn.classList.toggle('is-on', trash);
      trashBtn.setAttribute('aria-pressed', String(trash));
      trashBtn.setAttribute('aria-label', trash ? 'Volver al historial' : 'Papelera');
      trashBtn.setAttribute('title', trash ? 'Volver al historial' : 'Papelera');
    }

    el('[data-results]').innerHTML = list.length
      ? isCalendar && monthView
        ? [...new Set(list.map(item => item.day))]
            .map(
              day =>
                `<section class="ag-day-group"><h3 class="ag-day-group__title">${esc(displayDay(day))}</h3><div class="ag-day-group__items">${list
                  .filter(item => item.day === day)
                  .map(cardHTML)
                  .join('')}</div></section>`
            )
            .join('')
        : list.map(cardHTML).join('')
      : emptyHTML(Boolean(selected));

    const section = el('[data-section]');
    section.hidden = isCalendar ? trash : !list.length;
    if (isCalendar && !trash) {
      el('[data-section-title]').textContent = monthView
        ? monthLabel(month)
        : selected
          ? displayDay(selected)
          : 'Elige un día';
      const amount = list.length;
      el('[data-count]').textContent = `${amount} ${amount === 1 ? 'momento' : 'momentos'}`;
    } else if (list.length) {
      let sectionTitle = meta.section;
      if (trash) sectionTitle = 'En la papelera';
      else if (selected) sectionTitle = selected === todayISO() ? 'Hoy' : displayDay(selected);
      el('[data-section-title]').textContent = sectionTitle;
      el('[data-count]').textContent =
        `${list.length} ${list.length === 1 ? 'registro' : 'registros'}`;
    }
  }

  function showError() {
    message('');
    el('[data-section]').hidden = true;
    el('[data-results]').innerHTML = `
      <div class="ag-errorbox">
        ${icon('cloud', 22)}
        <div>
          <b>No se pudo cargar</b>
          <p>Comprueba la conexión y vuelve a intentarlo.</p>
        </div>
        <button type="button" class="btn btn--sm" data-retry>Reintentar</button>
      </div>
    `;
  }

  /* ---------- carga ---------- */

  let revision = 0;
  async function load() {
    const request = ++revision;
    message('');
    if (!loaded) {
      el('[data-results]').innerHTML = skeletonHTML({ rows: 4, label: 'Cargando' });
      el('[data-section]').hidden = true;
    }
    try {
      const [data, , gifts] = await Promise.all([
        entries(kind),
        isCalendar ? loadSpecialDates() : null,
        isCalendar ? loadGiftsCatalog() : null,
      ]);
      if (!active || request !== revision) return;
      rows = data;
      giftsCatalog = gifts || null;
      loaded = true;
      paint();
    } catch {
      if (active && request === revision) showError();
    }
  }

  /* ---------- formulario ---------- */

  function editor(row = null) {
    const title = row ? `Editar ${isCalendar ? 'plan' : 'registro'}` : meta.action;
    const kindLabel = isCalendar ? 'PLAN' : 'REGISTRO';
    const hint = isCalendar
      ? 'Los dos veréis este plan en el calendario y en el Inicio.'
      : 'Solo vosotros podéis leer este registro.';

    dialog.innerHTML = `
      <form class="ag-form">
        <div class="ag-form__head">
          <div>
            <span class="ag-eyebrow">${kindLabel}</span>
            <h2>${esc(title)}</h2>
          </div>
          <button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 16)}</button>
        </div>
        <p class="ag-form__hint">${esc(hint)}</p>
        <div class="ag-fields">
          <label class="ag-field ag-field--wide">
            <span>${isFeeling ? 'Qué ocurrió' : 'Título'}</span>
            <input name="title" required maxlength="140" value="${esc(row?.title || '')}" placeholder="${isCalendar ? 'Cena en casa, cine…' : 'Un día difícil'}" autocomplete="off">
          </label>
          <label class="ag-field ag-field--wide">
            <span>${isFeeling ? 'Cómo me sentí' : 'Detalles'} <span class="ag-optional">Opcional</span></span>
            <textarea name="detail" maxlength="4000" placeholder="${isFeeling ? 'Lo que necesitaba, lo que me ayudó…' : 'Lo que queréis recordar de este plan…'}">${esc(row?.detail || '')}</textarea>
          </label>
          <label class="ag-field">
            <span>Fecha</span>
            <input name="day" required type="date" value="${row?.day || selected || (month === todayISO().slice(0, 7) ? todayISO() : `${month}-01`)}">
          </label>
          <label class="ag-field">
            <span>Hora <span class="ag-optional">Opcional</span></span>
            <input name="clock" type="time" value="${row?.clock?.slice(0, 5) || ''}">
          </label>
          ${
            isCalendar
              ? `<label class="ag-field ag-field--wide">
                   <span>Lugar <span class="ag-optional">Opcional</span></span>
                   <input name="place" maxlength="200" value="${esc(row?.place || '')}" placeholder="Casa, parque, restaurante…">
                 </label>
                 <label class="ag-field">
                   <span>Repetir</span>
                   <select name="frequency">${options(REPEATS, row?.frequency || 'once')}</select>
                 </label>
                 <label class="ag-field" data-until>
                   <span>Repetir hasta <span class="ag-optional">Opcional</span></span>
                   <input name="until_day" type="date" value="${row?.until_day || ''}">
                 </label>`
              : ''
          }
          ${
            !isCalendar
              ? `<label class="ag-field">
                   <span>Estado</span>
                   <select name="state">${options(FEELING_STATE_OPTIONS, row?.state || 'pendiente')}</select>
                 </label>`
              : ''
          }
        </div>
        <p class="ag-error" role="alert"></p>
        <div class="ag-form__actions">
          <button class="btn" type="submit">${row ? 'Guardar cambios' : 'Guardar'}</button>
          <button class="btn-soft" type="button" data-close>Cancelar</button>
          ${row ? `<button type="button" class="btn-danger" data-remove>Enviar a la papelera</button>` : ''}
        </div>
      </form>
    `;

    const form = dialog.querySelector('form');
    const formError = form.querySelector('[role=alert]');
    form.elements.day.max = isFeeling ? todayISO() : '9999-12-31';
    dialog.querySelectorAll('[data-close]').forEach(button => {
      button.onclick = () => dialog.close();
    });

    const frequency = form.elements.frequency;
    const untilField = form.querySelector('[data-until]');
    const syncUntil = () => {
      if (untilField) untilField.hidden = frequency.value === 'once';
    };
    if (frequency) {
      frequency.addEventListener('change', syncUntil);
      syncUntil();
    }

    const persist = async values => {
      const buttons = [...form.querySelectorAll('button')];
      buttons.forEach(button => {
        button.disabled = true;
      });
      try {
        await writeEntry(kind, values, row);
        dialog.close();
        // Si se creaba desde la papelera, el plan nuevo no aparecía: se
        // vuelve a la vista normal.
        trash = false;
        if (values.day) {
          month = values.day.slice(0, 7);
          // Se va al día guardado: crear un plan para otra fecha y quedarse
          // en el día anterior parecía no haber guardado nada.
          if (!monthView) selected = values.day;
        }
        await load();
      } catch (error) {
        formError.textContent = error.message?.includes('otro dispositivo')
          ? error.message
          : 'No se ha guardado. Puedes volver a intentarlo.';
      } finally {
        buttons.forEach(button => {
          button.disabled = false;
        });
      }
    };

    form.onsubmit = event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      data.title = data.title.trim();
      if (!data.title) {
        form.elements.title.focus();
        return;
      }
      data.clock = data.clock || null;
      if (isCalendar) {
        data.until_day = data.frequency === 'once' ? null : data.until_day || null;
        if (data.until_day && data.until_day < data.day) {
          formError.textContent = 'La fecha final debe ser posterior al inicio.';
          return;
        }
      }
      void persist(data);
    };

    const remove = dialog.querySelector('[data-remove]');
    if (remove) {
      remove.onclick = () => {
        if (confirm('¿Enviar este registro a la papelera durante 30 días?')) {
          void persist({ removed_at: new Date().toISOString() });
        }
      };
    }

    dialog.showModal();
    form.elements.title.focus();
  }

  /* ---------- eventos ---------- */

  page.addEventListener('click', async event => {
    const openPlan = event.target.closest('[data-open-plan]');
    if (openPlan && router) {
      router.navigate(`/planes/${encodeURIComponent(openPlan.dataset.openPlan)}`);
      return;
    }
    const todayLink = event.target.closest('[data-today-scroll]');
    if (todayLink) {
      month = todayISO().slice(0, 7);
      selected = todayISO();
      lastSelected = selected;
      monthView = false;
      paint();
      el('[data-section]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const dayButton = event.target.closest('[data-day]');
    if (dayButton?.matches('.ag-day')) {
      selected = dayButton.dataset.day;
      lastSelected = selected;
      monthView = false;
      paint();
      return;
    }

    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.gift) {
      router?.navigate(
        `/calendario?view=recibidos&gift=${encodeURIComponent(button.dataset.gift)}&day=${encodeURIComponent(button.dataset.day || selected || todayISO())}`
      );
      return;
    }

    if (button.hasAttribute('data-toggle-view')) {
      if (!monthView && selected) lastSelected = selected;
      monthView = !monthView;
      selected = monthView ? '' : lastSelected;
      if (!monthView && selected.slice(0, 7) !== month) month = selected.slice(0, 7);
      paint();
      return;
    }

    if (button.hasAttribute('data-new') || button.id === 'agNewEmpty') editor();
    if (button.hasAttribute('data-refresh') || button.hasAttribute('data-retry')) void load();
    if (button.hasAttribute('data-today')) {
      month = todayISO().slice(0, 7);
      selected = todayISO();
      lastSelected = selected;
      monthView = false;
      paint();
    }
    if (button.hasAttribute('data-prev')) {
      month = shiftMonth(month, -1);
      selected = '';
      monthView = true;
      paint();
    }
    if (button.hasAttribute('data-next')) {
      month = shiftMonth(month, 1);
      selected = '';
      monthView = true;
      paint();
    }
    if (button.hasAttribute('data-trash')) {
      trash = !trash;
      selected = '';
      paint();
    }

    if (button.dataset.id) {
      const row = rows.find(item => item.id === button.dataset.id);
      if (!row || !canEdit(row)) return;
      if (!trash) {
        editor(row);
        return;
      }
      button.disabled = true;
      try {
        await writeEntry(kind, { removed_at: null }, row);
        await load();
      } catch {
        message('No se pudo recuperar. Actualiza para comprobar el registro.', true);
        button.disabled = false;
      }
    }
  });

  page.addEventListener('change', event => {
    if (event.target.matches('[data-month]') && event.target.value) {
      month = event.target.value;
      selected = '';
      monthView = true;
      paint();
    }
  });

  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  let resumeReloadAt = 0;
  const refreshOnResume = () => {
    if (!active || document.visibilityState === 'hidden' || Date.now() - resumeReloadAt < 1500)
      return;
    resumeReloadAt = Date.now();
    void load();
  };
  window.addEventListener('focus', refreshOnResume);
  window.addEventListener('online', refreshOnResume);

  page.cleanup = () => {
    active = false;
    cleanupScheduleTabs();
    window.removeEventListener('focus', refreshOnResume);
    window.removeEventListener('online', refreshOnResume);
    dialog.close();
  };

  void load();
  return page;
}

export const SharedPage = router => renderAgenda('event', router);
export const MalDiaPage = router => renderAgenda('feeling', router);
