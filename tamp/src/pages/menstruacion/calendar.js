/* ==========================================
   Menstruación — Calendario
   Mes navegable con días registrados, estimados, ventana fértil,
   ovulación y manchado. Estimado y registrado nunca se confunden.
   ========================================== */

import { icon } from '../../components/ui.js';
import { escapeHtml } from '../../utils/escape.js';
import {
  MONTHS,
  WEEKDAYS,
  monthTitle,
  shiftMonth,
  daysInMonth,
  leadingBlanks,
  buildDayIndex,
  dayClass,
  fmtLong,
} from './shared.js';
import { cycleDayFor } from '../../utils/cycleMath.js';
import { flowLabel, energyLabel, sleepLabel, symptomLabel } from '../../data/cycle.data.js';

function selectedDayHTML(ctx, index, date) {
  const log = index.logs.get(date);
  const period = (ctx.data?.periods || []).find(item =>
    item.start_date <= date && (item.end_date ? item.end_date >= date : date <= ctx.today)
  );
  const cycleDay = cycleDayFor(date, ctx.data?.periods || []);
  const flags = [];
  if (period) flags.push('<span class="cy-day-status is-recorded">Menstruación registrada</span>');
  else if (index.estimated.has(date)) flags.push('<span class="cy-day-status is-estimated">Menstruación estimada</span>');
  if (index.fertile.has(date)) flags.push('<span class="cy-day-status is-fertile">Ventana fértil estimada</span>');
  if (index.ovulation.has(date)) flags.push('<span class="cy-day-status is-ovulation">Ovulación estimada</span>');
  if (log?.spotting) flags.push('<span class="cy-day-status is-spotting">Manchado registrado</span>');

  const details = [];
  if (log?.flow) details.push(['Flujo', flowLabel(log.flow)]);
  if (log?.energy) details.push(['Energía', energyLabel(log.energy)]);
  if (log?.sleep_quality != null) details.push(['Sueño', sleepLabel(log.sleep_quality)]);
  if (log?.notes) details.push(['Nota', log.notes]);
  const symptoms = log?.symptoms || [];
  const symptomTags = symptoms.map(id => `<span class="cy-chip cy-chip--symptom">${escapeHtml(symptomLabel(id))}</span>`).join('');

  return `
    <section class="cy-selected-day" aria-live="polite" aria-labelledby="cySelectedDate">
      <div class="cy-selected-day__head"><div><span class="cy-hero-eyebrow">Día seleccionado</span><h2 id="cySelectedDate">${escapeHtml(fmtLong(date))}</h2></div>${cycleDay ? `<span class="cy-selected-day__cycle">Día ${cycleDay} del ciclo</span>` : ''}</div>
      ${flags.length ? `<div class="cy-day-statuses">${flags.join('')}</div>` : ''}
      ${log ? `<div class="cy-selected-day__record"><b>Registro diario</b>${symptoms.length ? `<div class="cy-chips">${symptomTags}</div>` : '<p class="cy-muted">No se marcaron síntomas en este registro.</p>'}${details.length ? `<dl>${details.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>` : ''}<button type="button" class="cy-inline-action" data-edit-selected="${date}">Ver o editar registro ${icon('chevron-right', 15)}</button></div>` : `<p class="cy-muted">No hay un registro diario para esta fecha.</p>`}
      <div class="cy-actions cy-actions--wrap"><button type="button" class="btn btn--ghost" data-add-log="${date}">${icon('plus', 16)} ${log ? 'Añadir o editar registro' : 'Añadir registro'}</button><button type="button" class="btn btn--ghost" data-add-period="${date}">${icon('droplet', 16)} Registrar menstruación</button></div>
      ${(index.estimated.has(date) || index.fertile.has(date) || index.ovulation.has(date)) ? '<p class="cy-hint">Las marcas estimadas son orientativas: no confirman ovulación ni sirven para evitar o buscar un embarazo.</p>' : ''}
    </section>
  `;
}

const LEGEND = [
  { cls: 'is-period', label: 'Menstruación registrada' },
  { cls: 'is-estimated', label: 'Menstruación estimada' },
  { cls: 'is-fertile', label: 'Ventana fértil estimada' },
  { cls: 'is-ovulation', label: 'Ovulación estimada' },
  { cls: 'is-log', label: 'Día con registro' },
  { cls: 'is-spotting', label: 'Manchado' },
  { cls: 'is-today', label: 'Hoy' },
];

export function renderCalendar(ctx) {
  const { year, month } = ctx.ui;
  const index = buildDayIndex(ctx);
  const total = daysInMonth(year, month);
  const blanks = leadingBlanks(year, month);

  const cells = [];
  for (let i = 0; i < blanks; i += 1)
    cells.push('<span class="cy-day is-empty" aria-hidden="true"></span>');

  for (let day = 1; day <= total; day += 1) {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const flags = [];
    if (index.period.has(date)) flags.push('menstruación registrada');
    else if (index.estimated.has(date)) flags.push('menstruación estimada');
    if (index.fertile.has(date)) flags.push('ventana fértil estimada');
    if (index.ovulation.has(date)) flags.push('ovulación estimada');
    if (index.logs.has(date)) flags.push('con registro');
    if (index.logs.get(date)?.spotting) flags.push('manchado');

    cells.push(`
      <button type="button" class="${dayClass(index, date, ctx.today)}${ctx.ui.calendarDate === date ? ' is-selected' : ''}" data-date="${date}" aria-pressed="${ctx.ui.calendarDate === date}"
        aria-label="${escapeHtml(`${day} de ${MONTHS[month]}: ${flags.length ? flags.join(', ') : 'sin registros'}`)}">
        <span class="cy-day-num">${day}</span>
          ${index.period.has(date) ? '<span class="cy-day-mark is-period" aria-hidden="true">•</span>' : ''}
          ${index.estimated.has(date) ? '<span class="cy-day-mark is-estimated" aria-hidden="true">◦</span>' : ''}
          ${index.logs.has(date) ? '<span class="cy-day-dot" aria-hidden="true"></span>' : ''}
        ${index.ovulation.has(date) ? '<span class="cy-day-ring" aria-hidden="true"></span>' : ''}
      </button>
    `);
  }

  return `
    <div class="cy-calendar-view">
    <section class="card cy-cal-card">
      <div class="cy-cal-head">
        <button type="button" class="icon-btn" id="cyPrevMonth" aria-label="Mes anterior">${icon('chevron-left', 18)}</button>
        <button type="button" class="cy-cal-title" id="cyTodayMonth" title="Volver al mes actual">
          ${escapeHtml(monthTitle(year, month))}
        </button>
        <button type="button" class="icon-btn" id="cyNextMonth" aria-label="Mes siguiente">${icon('chevron-right', 18)}</button>
      </div>

      <div class="cy-cal-grid" role="grid" aria-label="Calendario de ${escapeHtml(monthTitle(year, month))}">
        ${WEEKDAYS.map(day => `<span class="cy-cal-weekday" aria-hidden="true">${day}</span>`).join('')}
        ${cells.join('')}
      </div>

      <ul class="cy-legend" aria-label="Leyenda del calendario">
        ${LEGEND.map(item => `<li><span class="cy-legend-dot ${item.cls}" aria-hidden="true"></span>${item.label}</li>`).join('')}
      </ul>
    </section>

    <p class="cy-hint cy-hint--center">Lo estimado se calcula con tu historial. No confirma la ovulación ni sirve como método anticonceptivo.</p>
    ${selectedDayHTML(ctx, index, ctx.ui.calendarDate || ctx.today)}
    </div>
  `;
}

export function bindCalendar(root, ctx) {
  const goMonth = delta => {
    const next = shiftMonth(ctx.ui.year, ctx.ui.month, delta);
    ctx.ui.year = next.year;
    ctx.ui.month = next.month;
    if (ctx.ui.calendarDate?.slice(0, 7) !== `${next.year}-${String(next.month + 1).padStart(2, '0')}`) {
      ctx.ui.calendarDate = `${next.year}-${String(next.month + 1).padStart(2, '0')}-01`;
    }
    ctx.repaint();
  };

  root.querySelector('#cyPrevMonth')?.addEventListener('click', () => goMonth(-1));
  root.querySelector('#cyNextMonth')?.addEventListener('click', () => goMonth(1));
  root.querySelector('#cyTodayMonth')?.addEventListener('click', () => {
    const [year, month] = ctx.today.split('-').map(Number);
    ctx.ui.year = year;
    ctx.ui.month = month - 1;
    ctx.ui.calendarDate = ctx.today;
    ctx.repaint();
  });

  root.querySelectorAll('[data-date]').forEach(cell => {
    cell.addEventListener('click', () => {
      ctx.ui.calendarDate = cell.dataset.date;
      ctx.repaint();
    });
  });

  root.querySelectorAll('[data-edit-selected], [data-add-log]').forEach(button => {
    button.addEventListener('click', () => {
      ctx.ui.logDate = button.dataset.editSelected || button.dataset.addLog;
      ctx.setTab('registro');
    });
  });
  root.querySelectorAll('[data-add-period]').forEach(button => {
    button.addEventListener('click', () => ctx.openPeriod(null, button.dataset.addPeriod));
  });
}
