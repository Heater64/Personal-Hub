import '../styles/schedules.css';
import { icon } from './ui.js';
import { escapeHtml as esc } from '../utils/escape.js';
import { todayISO } from '../utils/format.js';
import { commonFreeIntervals, occurrencesForRange, parseICS, exportICS } from '../utils/schedules.js';
import {
  listSchedules,
  listCategories,
  saveSchedule,
  listAvailability,
  saveAvailability,
  removeSchedule,
} from '../services/schedules.service.js';

const DAY_NAMES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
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

function hideCalendar(page, hidden) {
  for (const selector of ['.ag-today-banner', '.ag-hero', '.ag-cal', '.ag-status', '.ag-section', '.ag-list']) {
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
      <button type="button" role="tab" aria-selected="false" data-schedule-tab="availability">Disponibilidad</button>
    </div>
    <div class="schedule-panel" data-schedule-panel="schedule" hidden>
      <div class="schedule-panel__head">
        <div><span class="ag-eyebrow">Horarios</span><h2>Vuestro ritmo semanal</h2><p>Comparte solo lo que quieras mostrar.</p></div>
        <div class="schedule-panel__actions"><button type="button" class="btn-soft" data-schedule-import>Importar ICS</button><button type="button" class="btn-soft" data-schedule-export>Exportar ICS</button><button type="button" class="btn btn--sm" data-schedule-new>${icon('plus', 15)} <span>Nueva actividad</span></button><input type="file" accept=".ics,text/calendar" data-schedule-file hidden></div>
      </div>
      <div class="schedule-toolbar">
        <div class="schedule-segment" role="group" aria-label="Horario visible">
          <button type="button" data-schedule-mode="mine" aria-pressed="true">Mi horario</button>
          <button type="button" data-schedule-mode="partner" aria-pressed="false">Su horario</button>
          <button type="button" data-schedule-mode="both" aria-pressed="false">Ambos</button>
        </div>
        <div class="schedule-week-nav"><button type="button" class="icon-btn" data-week-prev aria-label="Semana anterior">${icon('chevron-left', 18)}</button><b data-week-label></b><button type="button" class="icon-btn" data-week-next aria-label="Semana siguiente">${icon('chevron-right', 18)}</button><button type="button" class="ag-textbtn" data-week-today>Hoy</button></div>
      </div>
      <div class="schedule-form" data-schedule-form hidden></div>
      <div class="schedule-grid-wrap"><div class="schedule-grid" data-schedule-grid></div></div>
      <p class="schedule-note" data-schedule-note role="status"></p>
    </div>
    <div class="schedule-panel" data-schedule-panel="availability" hidden>
      <div class="schedule-panel__head"><div><span class="ag-eyebrow">Disponibilidad</span><h2>Momentos para coincidir</h2><p>Solo contamos con intervalos confirmados; un hueco sin datos no significa que estés libre.</p></div><button type="button" class="btn btn--sm" data-availability-new>${icon('plus', 15)} <span>Indicar disponibilidad</span></button></div>
      <div class="schedule-form" data-availability-form hidden></div>
      <div class="availability-list" data-availability-list></div>
    </div>
  `;
  marker.before(shell);

  let mode = 'mine';
  let week = monday(todayISO());
  let schedules = [];
  let categories = [];
  let availability = [];
  let active = true;

  const q = selector => shell.querySelector(selector);
  const note = text => { const node = q('[data-schedule-note]'); if (node) node.textContent = text || ''; };
  const visible = row => mode === 'both' || (mode === 'mine' ? row.author_id === page.dataset.userId || !row.author_id : row.author_id && row.author_id !== page.dataset.userId);

  function weekDates() { return Array.from({ length: 7 }, (_, index) => dayAt(week, index)); }
  function paintWeek() {
    const dates = weekDates();
    q('[data-week-label]').textContent = `${dates[0].slice(8)}–${dates[6].slice(8)} ${dates[0].slice(0, 7)}`;
    const rows = schedules.filter(visible);
    const cells = dates.map((date, index) => {
      const items = rows.flatMap(row => occurrencesForRange(row, date, date));
      return `<div class="schedule-column"><div class="schedule-column__head"><b>${DAY_NAMES[index]}</b><span>${date.slice(8)}</span></div><div class="schedule-column__body">${items.length ? items.map(item => `<button type="button" class="schedule-event" data-schedule-id="${esc(item.id || '')}" style="--schedule-color:${esc(item.color || 'var(--primary)')}"><strong>${esc(item.title)}</strong><small>${esc(item.start_time.slice(0, 5))}–${esc(item.end_time.slice(0, 5))}</small></button>`).join('') : '<span class="schedule-empty">—</span>'}</div></div>`;
    }).join('');
    q('[data-schedule-grid]').innerHTML = cells;
  }

  function paintAvailability() {
    const start = week;
    const end = dayAt(week, 6);
    const explicit = availability.filter(item => item.status === 'available').map(item => ({ date: item.day, start_time: item.start_time, end_time: item.end_time, status: item.status }));
    const busy = schedules.flatMap(row => occurrencesForRange(row, start, end));
    const common = commonFreeIntervals({ rangeStart: start, rangeEnd: end, schedules: busy, confirmed: explicit });
    q('[data-availability-list]').innerHTML = common.length
      ? common.map(item => `<article class="availability-item"><b>${esc(item.date)}</b><span>${esc(item.start_time)}–${esc(item.end_time)}</span><small>Disponibilidad confirmada</small></article>`).join('')
      : '<div class="schedule-empty-state"><b>Aún no hay intervalos comunes confirmados</b><p>Indicar un periodo disponible ayuda a encontrar momentos sin asumir que todos los huecos están libres.</p></div>';
  }

  function formHTML(row = null) {
    const categoryOptions = categories.map(item => `<option value="${esc(item.id)}">${esc(item.name || item.label)}</option>`).join('');
    return `<form class="schedule-editor"><div class="schedule-editor__row"><label>Actividad<input name="title" required maxlength="140" placeholder="Ej. Clase de matemáticas"></label><label>Categoría<select name="category_id">${categoryOptions}</select></label></div><label>Descripción opcional<textarea name="description" maxlength="4000"></textarea></label><div class="schedule-editor__row"><label>Día<select name="weekday">${DAY_NAMES.map((day, index) => `<option value="${index + 1}">${day}</option>`).join('')}</select></label><label>Inicio<input name="start_time" type="time" value="09:00" required></label><label>Fin<input name="end_time" type="time" value="10:00" required></label></div><div class="schedule-editor__row"><label>Desde<input name="starts_on" type="date" value="${todayISO()}" required></label><label>Hasta<input name="ends_on" type="date"></label><label>Repetición<select name="recurrence"><option value="weekly">Cada semana</option><option value="biweekly">Cada dos semanas</option><option value="once">Una vez</option><option value="daily">Cada día</option></select></label></div><div class="schedule-editor__row"><label>Semana<select name="week_pattern"><option value="all">Todas</option><option value="a">Semana A</option><option value="b">Semana B</option></select></label><label>Visibilidad<select name="visibility"><option value="private">Privada</option><option value="busy">Solo ocupado</option><option value="details">Detalles</option></select></label></div><div class="schedule-editor__actions"><button type="button" class="btn-soft" data-schedule-cancel>Cancelar</button>${row ? '<button type="button" class="btn-soft" data-schedule-delete>Eliminar</button>' : ''}<button type="submit" class="btn">Guardar actividad</button></div><p class="schedule-form__error" data-form-error role="alert"></p></form>`;
  }

  function openScheduleForm(row = null) {
    const formWrap = q('[data-schedule-form]');
    formWrap.hidden = false;
    formWrap.innerHTML = formHTML(row);
    const form = formWrap.querySelector('form');
    if (row) for (const [key, value] of Object.entries(row)) if (form.elements[key]) form.elements[key].value = Array.isArray(value) ? value.join(',') : String(value ?? '');
    form.elements.title.focus();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      values.weekday = Number(values.weekday);
      values.reference_date = values.starts_on;
      try {
        await saveSchedule(values, row);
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

  function openAvailabilityForm() {
    const wrap = q('[data-availability-form]');
    wrap.hidden = false;
    wrap.innerHTML = `<form class="schedule-editor"><div class="schedule-editor__row"><label>Día<input name="day" type="date" value="${todayISO()}" required></label><label>Inicio<input name="start_time" type="time" value="17:00" required></label><label>Fin<input name="end_time" type="time" value="19:00" required></label></div><label>Estado<select name="status"><option value="available">Disponible</option><option value="unavailable">No disponible</option></select></label><div class="schedule-editor__actions"><button type="button" class="btn-soft" data-availability-cancel>Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`;
    const form = wrap.querySelector('form');
    form.onsubmit = async event => { event.preventDefault(); try { await saveAvailability(Object.fromEntries(new FormData(form))); wrap.hidden = true; await load(); } catch { /* el estado de error queda en la recarga */ } };
    form.querySelector('[data-availability-cancel]').onclick = () => { wrap.hidden = true; };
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
    const [scheduleResult, categoryResult, availabilityResult] = await Promise.all([listSchedules(), listCategories(), listAvailability(week, dayAt(week, 6))]);
    if (!active) return;
    schedules = scheduleResult.schedules || [];
    categories = categoryResult.categories || [];
    availability = availabilityResult.availability || [];
    paintWeek();
    paintAvailability();
    if (scheduleResult.offline) note('Mostrando el último horario guardado. Se sincronizará al recuperar la conexión.');
  }

  function setTab(tab) {
    for (const button of shell.querySelectorAll('[data-schedule-tab]')) button.setAttribute('aria-selected', String(button.dataset.scheduleTab === tab));
    for (const panel of shell.querySelectorAll('[data-schedule-panel]')) panel.hidden = panel.dataset.schedulePanel !== tab;
    hideCalendar(page, tab !== 'calendar');
    if (tab !== 'calendar') void load();
  }

  shell.addEventListener('click', async event => {
    const tab = event.target.closest('[data-schedule-tab]'); if (tab) { setTab(tab.dataset.scheduleTab); return; }
    const modeButton = event.target.closest('[data-schedule-mode]'); if (modeButton) { mode = modeButton.dataset.scheduleMode; shell.querySelectorAll('[data-schedule-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === modeButton))); paintWeek(); return; }
    if (event.target.closest('[data-schedule-new]')) { openScheduleForm(); return; }
    if (event.target.closest('[data-schedule-import]')) { q('[data-schedule-file]').click(); return; }
    if (event.target.closest('[data-schedule-export]')) { exportVisibleSchedules(); return; }
    if (event.target.closest('[data-availability-new]')) { openAvailabilityForm(); return; }
    if (event.target.closest('[data-week-prev]')) { week = dayAt(week, -7); void load(); return; }
    if (event.target.closest('[data-week-next]')) { week = dayAt(week, 7); void load(); return; }
    if (event.target.closest('[data-week-today]')) { week = monday(todayISO()); void load(); return; }
    const eventButton = event.target.closest('[data-schedule-id]');
    if (eventButton) {
      const row = schedules.find(item => item.id === eventButton.dataset.scheduleId);
      if (row && row.author_id === page.dataset.userId) openScheduleForm(row);
    }
  });

  q('[data-schedule-file]').addEventListener('change', event => { if (event.target.files?.[0]) previewICS(event.target.files[0]); event.target.value = ''; });

  void load();
  return () => { active = false; shell.remove(); };
}

