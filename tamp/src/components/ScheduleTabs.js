import '../styles/schedules.css';
import { icon } from './ui.js';
import { escapeHtml as esc } from '../utils/escape.js';
import { todayISO, timeInSpain } from '../utils/format.js';
import { occurrencesForRange, parseICS, exportICS } from '../utils/schedules.js';
import {
  listSchedules,
  listCategories,
  saveSchedule,
  removeSchedule,
} from '../services/schedules.service.js';

const DAY_NAMES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const GRID_MIN_START_MINUTES = 8 * 60;
const GRID_MAX_END_MINUTES = 21 * 60;
const GRID_HOUR_HEIGHT = 64;
const SUBJECT_COLORS = Object.freeze({
  'geografia i història': 'var(--schedule-subject-geography)',
  'tecnologia i digitalització': 'var(--schedule-subject-technology)',
  'llengua estrangera': 'var(--schedule-subject-english)',
  recreo: 'var(--schedule-subject-break)',
  optativa: 'var(--schedule-subject-elective)',
  'biologia i geologia': 'var(--schedule-subject-biology)',
  'llengua castellana i literatura': 'var(--schedule-subject-spanish)',
  'física i química': 'var(--schedule-subject-physics)',
  tutoria: 'var(--schedule-subject-tutoring)',
  'valencià: llengua i literatura': 'var(--schedule-subject-valencian)',
  música: 'var(--schedule-subject-music)',
  'educació física': 'var(--schedule-subject-pe)',
  'educació plàstica': 'var(--schedule-subject-art)',
  'atenció educativa': 'var(--schedule-subject-support)',
  religió: 'var(--schedule-subject-religion)',
});
const subjectKey = title => String(title || '').toLocaleLowerCase('es').replace(/…+$/u, '').trim();
const clockMinutes = value => {
  const [hours, minutes] = String(value || '').slice(0, 5).split(':').map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : GRID_MIN_START_MINUTES;
};
const dayAt = (date, offset) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};
const monday = date => {
  const value = new Date(`${date}T12:00:00Z`);
  const day = value.getUTCDay() || 7;
  value.setUTCDate(value.getUTCDate() - day + 1);
  return value.toISOString().slice(0, 10);
};
const addMonths = (date, offset) => {
  const value = new Date(`${date.slice(0, 7)}-01T12:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.toISOString().slice(0, 10);
};
const scheduleColor = item => {
  const explicit = String(item?.color || '').trim().toLowerCase();
  if (explicit && explicit !== '#c65a3a' && explicit !== 'coral') return item.color;
  const title = subjectKey(item?.title);
  if (SUBJECT_COLORS[title]) return SUBJECT_COLORS[title];
  const fallbackColors = Object.values(SUBJECT_COLORS);
  const hash = [...title].reduce((sum, character) => ((sum * 31) + character.codePointAt(0)) % 997, 7);
  return fallbackColors[hash % fallbackColors.length];
};
const nowInTimeline = (date, start, end) => {
  if (date !== todayISO()) return '';
  const [hours, minutes] = timeInSpain().split(':').map(Number);
  const current = (hours * 60) + minutes;
  if (current < start || current > end) return '';
  return `<div class="schedule-now-line" style="--now-top:${((current - start) / 60) * GRID_HOUR_HEIGHT}px"><span>Ahora · ${timeInSpain()}</span></div>`;
};

function hideCalendar(page, hidden) {
  for (const selector of ['.ag-today-banner', '.ag-hero', '.ag-special-next', '.ag-cal', '.ag-status', '.ag-section', '.ag-list']) {
    const node = page.querySelector(selector);
    if (node) node.hidden = hidden;
  }
}

export function mountScheduleTabs(page) {
  const marker = page.querySelector('.ag-today-banner') || page.querySelector('.ag-hero');
  if (!marker) return () => {};
  const shell = document.createElement('section');
  shell.className = 'schedule-tabs-shell';
  shell.innerHTML = `
    <div class="schedule-tabs" role="tablist" aria-label="Calendario compartido">
      <button type="button" role="tab" aria-selected="true" data-schedule-tab="calendar">Calendario</button>
      <button type="button" role="tab" aria-selected="false" data-schedule-tab="schedule">Horarios</button>
    </div>
    <div class="schedule-panel" data-schedule-panel="schedule" hidden>
      <div class="schedule-panel__head">
        <div><span class="ag-eyebrow">Horarios</span><h2>Nuestro horario</h2></div>
        <div class="schedule-panel__actions"><button type="button" class="btn-soft" data-schedule-full-view aria-pressed="false">${icon('maximize', 15)} <span class="schedule-full-view-label">Vista completa</span></button><div class="schedule-tools"><button type="button" class="btn-soft schedule-tools__trigger" data-schedule-tools aria-expanded="false" aria-haspopup="menu" aria-label="Más opciones">⋯</button><div class="schedule-tools__menu" data-schedule-tools-menu role="menu" hidden><button type="button" role="menuitem" class="schedule-share-button" data-schedule-share aria-live="polite">${icon('heart', 15)} <span data-schedule-share-label>Compartir mi horario</span></button><button type="button" role="menuitem" data-schedule-import>Importar ICS</button><button type="button" role="menuitem" data-schedule-export>Exportar ICS</button></div></div><button type="button" class="btn btn--sm" data-schedule-new aria-label="Nueva actividad">${icon('plus', 15)} <span>Nueva actividad</span></button><input type="file" accept=".ics,text/calendar" data-schedule-file hidden></div>
      </div>
      <div class="schedule-toolbar">
        <div class="schedule-segment" role="group" aria-label="Vista del calendario"><button type="button" data-schedule-view="day" aria-pressed="false">Día</button><button type="button" data-schedule-view="week" aria-pressed="true">Semana</button><button type="button" data-schedule-view="month" aria-pressed="false">Mes</button><button type="button" data-schedule-view="agenda" aria-pressed="false">Agenda</button></div>
        <div class="schedule-segment" role="group" aria-label="Horario visible">
          <button type="button" data-schedule-mode="mine" aria-pressed="true">Mi horario</button>
          <button type="button" data-schedule-mode="partner" aria-pressed="false">Su horario</button>
          <button type="button" data-schedule-mode="both" aria-pressed="false">Ambos</button>
        </div>
        <div class="schedule-week-nav"><button type="button" class="icon-btn" data-week-prev aria-label="Semana anterior">${icon('chevron-left', 18)}</button><b data-week-label></b><button type="button" class="icon-btn" data-week-next aria-label="Semana siguiente">${icon('chevron-right', 18)}</button><button type="button" class="ag-textbtn" data-week-today>Hoy</button></div>
      </div>
      <div class="schedule-date-strip" data-schedule-date-strip aria-label="Elegir día"></div>
      <div class="schedule-day-context"><b data-schedule-day-label></b></div>
      <div class="schedule-overview" data-schedule-overview role="region" aria-label="Resumen del horario"></div>
      <div class="schedule-form" data-schedule-form hidden></div>
      <div class="schedule-grid-wrap"><div class="schedule-grid" data-schedule-grid></div></div>
      <p class="schedule-note" data-schedule-note role="status"></p>
    </div>
  `;
  marker.before(shell);

  let week = monday(todayISO());
  let schedules = [];
  let categories = [];
  let active = true;
  let fullView = false;
  const preferenceKey = `tamp.schedule.preferences.${page.dataset.userId || 'local'}`;
  const preferences = (() => {
    try { return JSON.parse(localStorage.getItem(preferenceKey) || '{}') || {}; } catch { return {}; }
  })();
  const isSmallViewport = () => window.matchMedia?.('(max-width: 720px)').matches;
  let calendarView = preferences.view || (isSmallViewport() ? 'day' : 'week');
  let mode = preferences.mode || 'mine';

  function savePreferences() {
    try { localStorage.setItem(preferenceKey, JSON.stringify({ view: calendarView, mode })); } catch { /* almacenamiento opcional */ }
  }

  function paintDateStrip() {
    const strip = q('[data-schedule-date-strip]');
    if (!strip) return;
    const dates = weekDates();
    strip.innerHTML = dates.map(date => {
      const current = date === todayISO();
      const selected = date === week;
      const count = schedules.filter(visible).flatMap(row => occurrencesForRange(row, date, date)).length;
      const day = DAY_NAMES[(new Date(`${date}T12:00:00Z`).getUTCDay() || 7) - 1];
      return `<button type="button" class="schedule-date-chip${current ? ' is-today' : ''}${selected ? ' is-selected' : ''}" data-schedule-date="${date}" aria-pressed="${selected}"><span>${day}</span><b>${date.slice(8)}</b>${count ? `<i aria-label="${count} actividades">${count}</i>` : ''}</button>`;
    }).join('');
    strip.hidden = calendarView === 'month';
    const label = q('[data-schedule-day-label]');
    if (label) {
      const selected = calendarView === 'day' ? week : todayISO();
      label.textContent = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric' }).format(new Date(`${selected}T12:00:00Z`)).replace(/^./u, char => char.toUpperCase());
    }
  }

  const q = selector => shell.querySelector(selector);
  shell.querySelectorAll('[data-schedule-view]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.scheduleView === calendarView)));
  shell.querySelectorAll('[data-schedule-mode]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.scheduleMode === mode)));
  const setFullView = enabled => {
    fullView = enabled;
    shell.classList.toggle('is-full-view', enabled);
    const button = q('[data-schedule-full-view]');
    if (button) {
      button.setAttribute('aria-pressed', String(enabled));
      button.querySelector('.schedule-full-view-label').textContent = enabled ? 'Salir de vista completa' : 'Vista completa';
      button.setAttribute('aria-label', enabled ? 'Salir de vista completa' : 'Abrir vista completa');
    }
  };
  const note = text => { const node = q('[data-schedule-note]'); if (node) node.textContent = text || ''; };
  const setShareFeedback = ({ pending = false, empty = false, shared = false } = {}) => {
    const button = q('[data-schedule-share]');
    if (!button) return;
    const label = button.querySelector('[data-schedule-share-label]');
    button.classList.toggle('is-shared', shared && !pending && !empty);
    button.classList.toggle('is-pending', pending);
    button.setAttribute('aria-label', empty ? 'No hay actividades para compartir' : pending ? 'Horario guardado localmente, pendiente de sincronización' : shared ? 'Dejar de compartir horario' : 'Compartir mi horario');
    if (label) label.textContent = empty ? 'Sin actividades' : pending ? 'Pendiente de sincronizar' : shared ? 'Horario compartido' : 'Compartir mi horario';
  };
  // Offline rows live in the current user's scoped cache. Treat them as local
  // even if an older session wrote a stale author_id before auth finished.
  const ownSchedule = row => row.author_id === page.dataset.userId || !row.author_id || row.offline_pending;
  const visible = row => mode === 'both' || (mode === 'mine' ? ownSchedule(row) : !ownSchedule(row));

  function weekDates() { return Array.from({ length: 7 }, (_, index) => dayAt(week, index)); }
  function monthDates() {
    const first = `${week.slice(0, 7)}-01`;
    const start = monday(first);
    return Array.from({ length: 42 }, (_, index) => dayAt(start, index));
  }
  function datesForView() { return calendarView === 'day' ? [week] : calendarView === 'month' ? monthDates() : weekDates(); }
  function movePeriod(direction) {
    week = calendarView === 'day'
      ? dayAt(week, direction)
      : calendarView === 'month'
        ? addMonths(week, direction)
        : dayAt(week, direction * 7);
    void load();
  }
  function labelForView(dates) {
    if (calendarView === 'day') return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${dates[0]}T12:00:00Z`));
    if (calendarView === 'month') return new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(`${dates[15]}T12:00:00Z`));
    const shortDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
    return `${shortDate.format(new Date(`${dates[0]}T12:00:00Z`))} – ${shortDate.format(new Date(`${dates[6]}T12:00:00Z`))} ${dates[6].slice(0, 4)}`;
  }
  function paintWeek() {
    const dates = datesForView();
    q('[data-week-label]').textContent = labelForView(dates);
    const stepLabel = calendarView === 'day' ? 'Día' : calendarView === 'month' ? 'Mes' : 'Semana';
    q('[data-week-prev]').setAttribute('aria-label', `${stepLabel} anterior`);
    q('[data-week-next]').setAttribute('aria-label', `${stepLabel} siguiente`);
    const rows = schedules.filter(visible);
    const visibleItems = dates.flatMap(date => rows.flatMap(row => occurrencesForRange(row, date, date)));
    const overview = q('[data-schedule-overview]');
    if (overview) overview.innerHTML = calendarView === 'agenda'
      ? `<span class="schedule-overview__item"><b>${visibleItems.length}</b> ${visibleItems.length === 1 ? 'actividad' : 'actividades'} en agenda</span>${mode === 'both' ? '<span class="schedule-overview__item schedule-overview__item--shared">Mi horario · Su horario</span>' : ''}`
      : '';
    if (calendarView === 'month') {
      q('[data-schedule-grid]').className = 'schedule-month-grid';
      q('[data-schedule-grid]').innerHTML = dates.map(date => {
        const items = rows.flatMap(row => occurrencesForRange(row, date, date));
        const events = items.map(item => `<button type="button" class="schedule-month-event" data-schedule-id="${esc(item.id || '')}" style="--schedule-color:${esc(scheduleColor(item))}"><strong>${esc(item.title)}</strong><small>${esc(item.start_time.slice(0, 5))}</small></button>`).join('');
        const outside = date.slice(0, 7) !== week.slice(0, 7);
        return `<div class="schedule-month-cell${date === todayISO() ? ' is-today' : ''}${outside ? ' is-outside-month' : ''}"><b>${date.slice(8)}</b><div>${events || '<span class="schedule-empty">—</span>'}</div></div>`;
      }).join('');
      return;
    }
    if (calendarView === 'agenda') {
      q('[data-schedule-grid]').className = 'schedule-agenda';
      const agendaItems = weekDates().flatMap(date => rows
        .flatMap(row => occurrencesForRange(row, date, date).map(item => ({ ...item, owner: ownSchedule(row) ? 'Mi horario' : 'Su horario' }))))
        .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`));
      const now = todayISO();
      const nowItems = agendaItems.filter(item => item.date === now && clockMinutes(item.start_time) <= clockMinutes(timeInSpain()) && clockMinutes(item.end_time) >= clockMinutes(timeInSpain()));
      const nowPanel = `<section class="schedule-now-summary"><span class="ag-eyebrow">Ahora</span><div class="schedule-now-summary__items">${nowItems.length ? nowItems.map(item => `<span><b>${esc(item.title)}</b><small>${esc(item.owner)} · hasta ${esc(item.end_time.slice(0, 5))}</small></span>`).join('') : '<span><b>Sin actividades programadas ahora</b><small>La ausencia de una actividad no indica disponibilidad.</small></span>'}</div></section>`;
      const list = agendaItems.length ? agendaItems.map(item => `<button type="button" class="schedule-agenda-item" data-schedule-id="${esc(item.id || '')}" style="--schedule-color:${esc(scheduleColor(item))}"><span class="schedule-agenda-item__time">${esc(item.start_time.slice(0, 5))}<small>${esc(item.end_time.slice(0, 5))}</small></span><span class="schedule-agenda-item__body"><b>${esc(item.title)}</b><small>${esc(item.owner)} · ${esc(item.date)}</small></span></button>`).join('') : '<span class="schedule-empty">No hay actividades registradas en este periodo.</span>';
      q('[data-schedule-grid]').innerHTML = `${nowPanel}<div class="schedule-agenda-list">${list}</div>`;
      return;
    }
    q('[data-schedule-grid]').className = `schedule-grid is-${calendarView}-view${mode === 'both' ? ' is-both-mode' : ''}`;
    const timelineRows = rows.filter(row => row.start_time && row.end_time);
    const earliest = timelineRows.reduce((value, row) => Math.min(value, clockMinutes(row.start_time)), GRID_MAX_END_MINUTES);
    const latest = timelineRows.reduce((value, row) => Math.max(value, clockMinutes(row.end_time)), GRID_MIN_START_MINUTES);
    const timelineStart = Math.max(6 * 60, Math.min(14 * 60, Math.floor(earliest / 60) * 60));
    const timelineEnd = Math.min(22 * 60, Math.max(16 * 60, Math.ceil(latest / 60) * 60));
    const timelineHours = Math.max(1, (timelineEnd - timelineStart) / 60);
    const timeLabels = Array.from({ length: timelineHours + 1 }, (_, index) => `<span>${String((timelineStart / 60) + index).padStart(2, '0')}:00</span>`).join('');
    const renderTrack = (date, trackRows, label, showNowLine = true) => {
      const items = trackRows.flatMap(row => occurrencesForRange(row, date, date));
      const groupedItems = items.sort((a, b) => a.start_time.localeCompare(b.start_time)).reduce((groups, item) => {
        const previous = groups[groups.length - 1];
        if (previous && previous.title === item.title && previous.end_time === item.start_time && previous.id === item.id) {
          previous.end_time = item.end_time;
          previous.sessionCount += 1;
          previous.groupIds.push(item.id);
        } else groups.push({ ...item, sessionCount: 1, groupIds: [item.id] });
        return groups;
      }, []);
      const events = groupedItems.map(item => {
        const start = Math.max(timelineStart, clockMinutes(item.start_time));
        const end = Math.min(timelineEnd, clockMinutes(item.end_time));
        const top = Math.max(0, (start - timelineStart) / 60 * GRID_HOUR_HEIGHT);
        const height = Math.max(30, (end - start) / 60 * GRID_HOUR_HEIGHT);
        return `<button type="button" class="schedule-event${item.sessionCount > 1 ? ' is-grouped' : ''}" data-schedule-id="${esc(item.id || '')}" data-schedule-group="${esc(item.groupIds.join(','))}" style="--event-top:${top}px;--event-height:${height}px;--schedule-color:${esc(scheduleColor(item))}"><strong>${esc(item.title)}</strong><small>${esc(item.start_time.slice(0, 5))}–${esc(item.end_time.slice(0, 5))}${item.sessionCount > 1 ? ` · ${item.sessionCount} sesiones consecutivas` : ''}</small></button>`;
      }).join('');
      return `<div class="schedule-track">${label ? `<div class="schedule-track__label">${label}</div>` : ''}<div class="schedule-column__body">${showNowLine ? nowInTimeline(date, timelineStart, timelineEnd) : ''}${events || '<span class="schedule-empty">—</span>'}</div></div>`;
    };
    const cells = dates.map(date => {
      const dayLabel = DAY_NAMES[(new Date(`${date}T12:00:00Z`).getUTCDay() || 7) - 1];
      const isToday = date === todayISO();
      if (mode === 'both') {
        const mine = rows.filter(ownSchedule);
        const partner = rows.filter(row => !ownSchedule(row));
        return `<div class="schedule-day-column schedule-day-column--both${isToday ? ' is-today' : ''}"><div class="schedule-column__head"><b>${dayLabel}</b><span>${date.slice(8)}</span></div><div class="schedule-parallel">${renderTrack(date, mine, 'Mi horario', true)}${renderTrack(date, partner, 'Su horario', false)}</div></div>`;
      }
      return `<div class="schedule-day-column${isToday ? ' is-today' : ''}"><div class="schedule-column__head"><b>${dayLabel}</b><span>${date.slice(8)}</span></div>${renderTrack(date, rows, '')}</div>`;
    }).join('');
    q('[data-schedule-grid]').style.setProperty('--schedule-grid-hours', timelineHours);
    q('[data-schedule-grid]').innerHTML = `<div class="schedule-time-gutter" aria-hidden="true">${timeLabels}</div>${cells}`;
  }

  function formHTML(row = null) {
    const categoryOptions = categories.map(item => `<option value="${esc(item.id)}">${esc(item.name || item.label)}</option>`).join('');
    return `<form class="schedule-editor"><div class="schedule-editor__row"><label>Actividad<input name="title" required maxlength="140" placeholder="Ej. Clase de matemáticas"></label><label>Categoría<select name="category_id">${categoryOptions}</select></label><label>Color de tarjeta<input name="color" type="color" value="#c65a3a" aria-label="Color de tarjeta"><small>Se aplicará a todas las tarjetas con este nombre.</small></label></div><label>Descripción opcional<textarea name="description" maxlength="4000"></textarea></label><div class="schedule-editor__row"><label>Día principal<select name="weekday">${DAY_NAMES.map((day, index) => `<option value="${index + 1}">${day}</option>`).join('')}</select></label><label>Inicio<input name="start_time" type="time" value="09:00" required></label><label>Fin<input name="end_time" type="time" value="10:00" required></label></div><fieldset class="schedule-days"><legend>Días de repetición</legend>${DAY_NAMES.map((day, index) => `<label><input type="checkbox" name="recurrence_days" value="${index + 1}" data-day="${index + 1}"${index === 0 ? ' checked' : ''}><span>${day}</span></label>`).join('')}</fieldset><div class="schedule-editor__row"><label>Desde<input name="starts_on" type="date" value="${monday(todayISO())}" required></label><label>Hasta<input name="ends_on" type="date"></label><label>Repetición<select name="recurrence"><option value="weekly">Cada semana</option><option value="biweekly">Cada dos semanas</option><option value="once">Una vez</option><option value="daily">Cada día</option><option value="custom">Días seleccionados</option></select></label></div><div class="schedule-editor__row"><label>Semana<select name="week_pattern"><option value="all">Todas</option><option value="a">Semana A</option><option value="b">Semana B</option></select></label><label>Visibilidad<select name="visibility"><option value="details">Compartida con mi pareja</option><option value="private">Privada</option><option value="busy">Solo ocupado</option></select></label></div><div class="schedule-editor__actions"><button type="button" class="btn-soft" data-schedule-cancel>Cancelar</button>${row ? '<button type="button" class="btn-soft" data-schedule-delete>Eliminar</button>' : ''}<button type="submit" class="btn">Guardar actividad</button></div><p class="schedule-form__error" data-form-error role="alert"></p></form>`;
  }

  function openScheduleForm(row = null) {
    const formWrap = q('[data-schedule-form]');
    formWrap.hidden = false;
    formWrap.innerHTML = formHTML(row);
    const form = formWrap.querySelector('form');
    if (row) {
      for (const [key, value] of Object.entries(row)) if (form.elements[key] && key !== 'recurrence_days') form.elements[key].value = Array.isArray(value) ? value.join(',') : String(value ?? '');
      const days = new Set((row.recurrence_days?.length ? row.recurrence_days : [row.weekday]).map(Number));
      form.querySelectorAll('input[name="recurrence_days"]').forEach(input => { input.checked = days.has(Number(input.value)); });
    }
    const weekday = form.elements.weekday;
    const recurrence = form.elements.recurrence;
    const dayChecks = () => [...form.querySelectorAll('input[name="recurrence_days"]:checked')];
    weekday.addEventListener('change', () => {
      if (recurrence.value !== 'custom') form.querySelectorAll('input[name="recurrence_days"]').forEach(input => { input.checked = Number(input.value) === Number(weekday.value); });
    });
    recurrence.addEventListener('change', () => {
      if (recurrence.value === 'custom' && !dayChecks().length) form.querySelectorAll('input[name="recurrence_days"]').forEach(input => { input.checked = Number(input.value) <= 5; });
    });
    form.elements.title.focus();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      values.recurrence_days = dayChecks().map(input => Number(input.value));
      values.weekday = values.recurrence_days[0] || Number(values.weekday);
      values.reference_date = values.starts_on;
      try {
        await saveSchedule(values, row);
        const sameSubject = schedules.filter(item => item.id !== row?.id && subjectKey(item.title) === subjectKey(values.title) && (ownSchedule(item) || item.author_id === row?.author_id));
        await Promise.all(sameSubject.map(item => saveSchedule({ ...item, color: values.color }, item)));
        formWrap.hidden = true;
        await load();
      } catch (error) { form.querySelector('[data-form-error]').textContent = error.message || 'No se pudo guardar.'; }
    });
    form.querySelector('[data-schedule-cancel]').onclick = () => { formWrap.hidden = true; };
    form.querySelector('[data-schedule-delete]')?.addEventListener('click', async () => {
      if (!window.confirm('¿Eliminar esta actividad?')) return;
      await removeSchedule(row);
      formWrap.hidden = true;
      await load();
    });
  }

  function exportVisibleSchedules() {
    const rows = schedules.filter(visible);
    const blob = new Blob([exportICS(rows.map(row => ({ ...row, starts_on: row.starts_on, start_time: row.start_time, end_time: row.end_time })))], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `tamp-horarios-${week}.ics`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function previewICS(file) {
    const wrap = q('[data-schedule-form]');
    const reader = new FileReader();
    reader.onload = () => {
      const imported = parseICS(reader.result);
      wrap.hidden = false;
      wrap.innerHTML = imported.length
        ? `<form class="schedule-editor"><h3>Revisar importación</h3><p>Selecciona las actividades que quieres convertir en horario editable.</p>${imported.map((item, index) => `<label class="schedule-import-item"><input type="checkbox" name="import-${index}" checked><span><b>${esc(item.title)}</b><small>${esc(item.starts_on)}${item.start_time ? ` · ${esc(item.start_time.slice(0, 5))}` : ' · Todo el día'}</small></span></label>`).join('')}<div class="schedule-editor__actions"><button type="button" class="btn-soft" data-schedule-cancel>Cancelar</button><button type="submit" class="btn">Importar seleccionadas</button></div><p class="schedule-form__error" data-form-error role="alert"></p></form>`
        : '<p class="schedule-form__error">No se encontraron actividades válidas en este archivo.</p>';
      if (!imported.length) return;
      const form = wrap.querySelector('form');
      form.querySelector('[data-schedule-cancel]').onclick = () => { wrap.hidden = true; };
      form.onsubmit = async event => {
        event.preventDefault();
        const selected = imported.filter((_, index) => form.elements[`import-${index}`].checked);
        try {
          for (const item of selected) {
            const weekdayValue = new Date(`${item.starts_on}T12:00:00Z`).getUTCDay() || 7;
            await saveSchedule({ title: item.title, description: item.description, category_id: 'otros', weekday: weekdayValue, start_time: item.start_time || '00:00', end_time: item.end_time || item.start_time || '23:59', starts_on: item.starts_on, ends_on: item.starts_on, recurrence: 'once', reference_date: item.starts_on, visibility: 'private' });
          }
          wrap.hidden = true;
          await load();
        } catch (error) { form.querySelector('[data-form-error]').textContent = error.message || 'No se pudo importar.'; }
      };
    };
    reader.readAsText(file);
  }

  async function load() {
    const [scheduleResult, categoryResult] = await Promise.all([listSchedules(), listCategories()]);
    if (!active) return;
    schedules = scheduleResult.schedules || [];
    categories = categoryResult.categories || [];
    const mine = schedules.filter(ownSchedule);
    setShareFeedback({ shared: mine.length > 0 && mine.every(row => row.visibility === 'details'), pending: Boolean(scheduleResult.offline), empty: !mine.length });
    paintDateStrip();
    paintWeek();
    if (scheduleResult.offline) note('Mostrando el último horario guardado. Se sincronizará al recuperar la conexión.');
  }

  function setTab(tab) {
    page.classList.toggle('is-schedule-tab', tab === 'schedule');
    for (const button of shell.querySelectorAll('[data-schedule-tab]')) button.setAttribute('aria-selected', String(button.dataset.scheduleTab === tab));
    for (const panel of shell.querySelectorAll('[data-schedule-panel]')) panel.hidden = panel.dataset.schedulePanel !== tab;
    hideCalendar(page, tab !== 'calendar');
    if (tab !== 'calendar') void load();
  }

  shell.addEventListener('click', async event => {
    if (Date.now() < ignoreClickUntil) return;
    const tab = event.target.closest('[data-schedule-tab]'); if (tab) { setTab(tab.dataset.scheduleTab); return; }
    const modeButton = event.target.closest('[data-schedule-mode]'); if (modeButton) { mode = modeButton.dataset.scheduleMode; savePreferences(); shell.querySelectorAll('[data-schedule-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === modeButton))); paintDateStrip(); paintWeek(); return; }
    const viewButton = event.target.closest('[data-schedule-view]'); if (viewButton) { calendarView = viewButton.dataset.scheduleView; week = calendarView === 'day' ? todayISO() : monday(week); savePreferences(); shell.querySelectorAll('[data-schedule-view]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.scheduleView === calendarView))); void load(); return; }
    const dateButton = event.target.closest('[data-schedule-date]'); if (dateButton) { calendarView = 'day'; week = dateButton.dataset.scheduleDate; savePreferences(); shell.querySelectorAll('[data-schedule-view]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.scheduleView === 'day'))); void load(); return; }
    if (event.target.closest('[data-schedule-share]')) {
      const mine = schedules.filter(ownSchedule);
      const button = q('[data-schedule-share]');
      if (button?.disabled) return;
      const shouldShare = !button?.classList.contains('is-shared');
      if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
      try {
        const results = await Promise.all(mine.map(row => saveSchedule({ ...row, visibility: shouldShare ? 'details' : 'private' }, row)));
        const pending = results.some(result => result?.offline);
        setShareFeedback({ pending, empty: !mine.length, shared: shouldShare && !pending });
        note(!mine.length ? 'Aún no hay actividades para compartir.' : pending ? 'Guardado en este dispositivo; se sincronizará con tu pareja al recuperar la conexión.' : shouldShare ? 'Tu horario ya está compartido con tu pareja.' : 'Tu horario ya no se comparte con tu pareja.');
        await load();
      } finally {
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
      }
      return;
    }
    if (event.target.closest('[data-schedule-new]')) { openScheduleForm(); return; }
    if (event.target.closest('[data-schedule-full-view]')) { setFullView(!fullView); return; }
    if (event.target.closest('[data-schedule-tools]')) { const trigger = q('[data-schedule-tools]'); const menu = q('[data-schedule-tools-menu]'); menu.hidden = !menu.hidden; trigger.setAttribute('aria-expanded', String(!menu.hidden)); return; }
    if (event.target.closest('[data-schedule-import]')) { q('[data-schedule-file]').click(); return; }
    if (event.target.closest('[data-schedule-export]')) { exportVisibleSchedules(); return; }
    if (event.target.closest('[data-week-prev]')) { movePeriod(-1); return; }
    if (event.target.closest('[data-week-next]')) { movePeriod(1); return; }
    if (event.target.closest('[data-week-today]')) { week = calendarView === 'day' ? todayISO() : monday(todayISO()); void load(); return; }
    const eventButton = event.target.closest('[data-schedule-id]');
    if (eventButton) {
      const row = schedules.find(item => item.id === eventButton.dataset.scheduleId);
      if (row && (row.author_id === page.dataset.userId || row.offline_pending)) openScheduleForm(row);
    }
  });

  q('[data-schedule-file]').addEventListener('change', event => { if (event.target.files?.[0]) previewICS(event.target.files[0]); event.target.value = ''; });
  let swipeStart = null;
  let ignoreClickUntil = 0;
  const swipeSurface = q('.schedule-grid-wrap');
  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const finishSwipe = event => {
    if (!swipeStart || event.pointerId !== swipeStart.pointerId) return;
    const { x, y } = swipeStart;
    swipeStart = null;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    ignoreClickUntil = Date.now() + 400;
    movePeriod(dx < 0 ? 1 : -1);
    if (!reducedMotion()) window.navigator.vibrate?.(8);
  };
  swipeSurface?.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
    swipeStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }, { passive: true });
  swipeSurface?.addEventListener('pointerup', finishSwipe, { passive: true });
  swipeSurface?.addEventListener('pointercancel', () => { swipeStart = null; }, { passive: true });
  const nowTimer = setInterval(() => { if (active && calendarView !== 'month') paintWeek(); }, 30000);
  const onKeyDown = event => { if (event.key === 'Escape' && fullView) setFullView(false); if (event.key === 'Escape') { const menu = q('[data-schedule-tools-menu]'); if (menu && !menu.hidden) { menu.hidden = true; q('[data-schedule-tools]').setAttribute('aria-expanded', 'false'); } } };
  document.addEventListener('keydown', onKeyDown);

  void load();
  return () => { active = false; clearInterval(nowTimer); document.removeEventListener('keydown', onKeyDown); shell.remove(); };
}

