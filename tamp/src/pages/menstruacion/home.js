/* ==========================================
   Menstruación — Inicio
   Lectura rápida del ciclo y registro de hoy.
   ========================================== */

import { icon } from '../../components/ui.js';
import { escapeHtml } from '../../utils/escape.js';
import { EDUCATION, energyLabel, sleepLabel } from '../../data/cycle.data.js';
import { logChips, chipsHTML, metricsHTML, badge, fmtDay, sectionTitle } from './shared.js';
import { confirmSheet } from './sheets.js';
import * as cycleService from '../../services/cycle.service.js';

function renderEducation() {
  return `
    <details class="cy-edu-fold">
      <summary class="cy-edu-fold__head">
        <span class="cy-edu-fold__text">
          <span class="cy-edu-fold__title">Entender tu ciclo</span>
          <span class="cy-edu-fold__hint">${EDUCATION.length} lecturas cortas</span>
        </span>
        <span class="cy-edu-fold__more" aria-hidden="true">
          <span class="cy-edu-fold__open-label">Ver</span>
          <span class="cy-edu-fold__close-label">Ocultar</span>
        </span>
      </summary>
      <div class="cy-edu">
        ${EDUCATION.map(item => `
          <details class="cy-edu-item">
            <summary>${escapeHtml(item.title)}</summary>
            <p>${escapeHtml(item.body)}</p>
          </details>
        `).join('')}
      </div>
    </details>
  `;
}

function cycleFacts(cycle) {
  const cycleValue = cycle?.avgCycle
    ? `${cycle.avgCycle} días${cycle.cycle?.count ? ` · ${cycle.cycle.count} ciclos registrados` : ' · valor de referencia'}`
    : 'Sin datos';
  const periodValue = cycle?.avgPeriod
    ? `${cycle.avgPeriod} días${cycle.period?.count ? ` · ${cycle.period.count} registros` : ' · valor de referencia'}`
    : 'Sin datos';
  return `
    <div class="cy-facts-wrap">
      <button type="button" class="cy-facts-toggle" aria-expanded="false" aria-controls="cyFacts">
        <span class="cy-facts-toggle-label">Más información</span>
        <span class="cy-facts-toggle-chev" aria-hidden="true">${icon('chevron-down', 18)}</span>
      </button>
      <div class="cy-facts" id="cyFacts" hidden>
        <div class="cy-fact"><span class="cy-fact__label">Duración del ciclo</span><b class="cy-fact__value">${escapeHtml(cycleValue)}</b></div>
        <div class="cy-fact"><span class="cy-fact__label">Duración del sangrado</span><b class="cy-fact__value">${escapeHtml(periodValue)}</b></div>
      </div>
    </div>
  `;
}

function cycleCard(ctx) {
  const cycle = ctx.cycle;
  const periods = ctx.data?.periods || [];
  const currentPeriod = periods.find(period => !period.end_date && period.start_date <= ctx.today);
  const progress = cycle?.cycleDay && cycle?.avgCycle
    ? Math.min(1, cycle.cycleDay / cycle.avgCycle)
    : 0;
  const radius = 102;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);
  const status = currentPeriod
    ? 'Menstruación registrada'
    : cycle?.hasData
      ? `${cycle.phase.label} · estimación`
      : 'Sin datos suficientes';
  const dateLine = cycle?.nextStart
    ? `<div class="cy-cycle-next"><span>Próxima menstruación estimada</span><b>${escapeHtml(fmtDay(cycle.nextStart))}</b><small>${cycle.isOverdue ? `La fecha anterior pasó hace ${cycle.daysLate} días; esta previsión sigue siendo orientativa.` : cycle.daysUntilNext === 0 ? 'Estimación para hoy' : `En ${cycle.daysUntilNext} días, según tus registros.`}</small></div>`
    : '<div class="cy-cycle-next"><span>Próxima menstruación</span><small>Aún no se puede estimar con la información disponible.</small></div>';

  return `
    <section class="card cy-cycle-overview" aria-labelledby="cyCycleTitle">
      <div class="cy-cycle-overview__head">
        <div><span class="cy-hero-eyebrow">Tu ciclo actual</span><h2 id="cyCycleTitle">${escapeHtml(status)}</h2></div>
        ${cycle?.hasData ? badge(currentPeriod ? 'Registrado' : 'Estimación', currentPeriod ? 'period' : 'estimated') : ''}
      </div>
      <div class="cy-cycle-overview__main">
        <div class="cy-cycle-ring${currentPeriod ? ' is-recorded' : ''}" role="img" aria-label="${cycle?.cycleDay ? `Día ${cycle.cycleDay} del ciclo` : 'Día del ciclo no disponible'}">
          <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
            <circle class="cy-cycle-ring__track" cx="120" cy="120" r="${radius}" />
            <circle class="cy-cycle-ring__progress" cx="120" cy="120" r="${radius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
          </svg>
          <span class="cy-cycle-ring__value">${cycle?.cycleDay || '—'}</span>
          <span class="cy-cycle-ring__label">${cycle?.cycleDay ? 'día del ciclo' : 'sin registro'}</span>
        </div>
        <div class="cy-cycle-overview__copy">
          <p>${cycle?.hasData ? escapeHtml(cycle.phase.hint) : 'Registra una menstruación para ver el día del ciclo. Las estimaciones solo aparecen cuando hay una fecha de inicio.'}</p>
        </div>
      </div>
      ${dateLine}
      <p class="cy-hint cy-estimate-note">Las fechas y fases son estimaciones basadas en los datos disponibles. No confirman la ovulación ni sirven para evitar un embarazo.</p>
      ${cycleFacts(cycle)}
    </section>
  `;
}

function todaySummary(ctx) {
  const log = (ctx.data?.logs || []).find(item => item.log_date === ctx.today);
  const isPeriod = (ctx.data?.periods || []).some(period =>
    period.start_date <= ctx.today && (period.end_date ? period.end_date >= ctx.today : true)
  );
  if (!log) {
    return `
      <section class="cy-section cy-today-record">
        ${sectionTitle('◷', 'Tu registro de hoy')}
        ${isPeriod ? `<p class="cy-today-record__period">${icon('droplet', 16)} Menstruación registrada hoy</p>` : ''}
        <p class="cy-empty-note">Todavía no has registrado cómo te encuentras.</p>
        <button type="button" class="btn btn--ghost" data-action="new-log">${icon('plus', 16)} Añadir registro</button>
      </section>
    `;
  }

  const chips = logChips(log).filter(chip => chip.kind !== 'sleep');
  const extra = [
    log.energy ? ['Energía', energyLabel(log.energy)] : null,
    log.sleep_quality != null ? ['Sueño', sleepLabel(log.sleep_quality)] : null,
  ].filter(Boolean);
  return `
    <section class="cy-section cy-today-record">
      ${sectionTitle('◷', 'Tu registro de hoy')}
      ${isPeriod ? `<p class="cy-today-record__period">${icon('droplet', 16)} Menstruación registrada hoy</p>` : ''}
      ${chips.length ? `<div class="cy-chips cy-today-record__chips">${chipsHTML(chips)}</div>` : '<p class="cy-muted">Hay un registro guardado, sin síntomas ni flujo seleccionados.</p>'}
      ${metricsHTML(log)}
      ${extra.filter(([label]) => !['Energía', 'Sueño'].includes(label)).map(([label, value]) => `<p class="cy-today-record__detail"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></p>`).join('')}
      ${log.notes ? `<p class="cy-today-record__note">${escapeHtml(log.notes.slice(0, 220))}${log.notes.length > 220 ? '…' : ''}</p>` : ''}
      <button type="button" class="cy-inline-action" data-action="new-log">Editar ${icon('chevron-right', 15)}</button>
    </section>
  `;
}

function emptyHome(ctx) {
  const recent = (ctx.data?.logs || []).toSorted((a, b) => b.log_date.localeCompare(a.log_date)).slice(0, 3);
  return `
    <div class="cy-home-layout">
      <section class="card cy-cycle-overview cy-cycle-overview--empty" aria-labelledby="cyCycleTitle">
        <div class="cy-cycle-overview__head"><div><span class="cy-hero-eyebrow">Tu ciclo actual</span><h2 id="cyCycleTitle">Aún no hay una fecha de inicio</h2></div></div>
        <p>Los datos del ciclo y sus previsiones aparecerán aquí cuando registres una menstruación. No se inventan fechas ni fases.</p>
        <div class="cy-actions cy-actions--wrap">
          <button type="button" class="btn" data-action="new-period">${icon('droplet', 18)} Registrar menstruación</button>
          <button type="button" class="btn btn--ghost" data-action="new-log">${icon('plus', 18)} Añadir síntomas</button>
        </div>
      </section>
      ${cycleFacts(ctx.cycle)}
      ${todaySummary(ctx)}
      ${recent.length ? `<section class="cy-section cy-home-recent"><div class="cy-section-head">${sectionTitle('◷', 'Últimos registros')}<button type="button" class="cy-inline-action" data-goto="registro">Ver historial ${icon('chevron-right', 15)}</button></div><ul class="cy-recent">${recent.map(log => `<li class="cy-recent-row"><button type="button" class="cy-recent-item" data-edit-log="${escapeHtml(log.log_date)}"><span class="cy-recent-dot" aria-hidden="true"></span><span class="cy-recent-body"><span class="cy-recent-date">${escapeHtml(fmtDay(log.log_date))}</span><span class="cy-chips">${chipsHTML(logChips(log))}</span>${metricsHTML(log)}</span><span class="cy-recent-chev" aria-hidden="true">${icon('chevron-right', 16)}</span></button>${log.id ? `<button type="button" class="cy-recent-delete" data-delete-recent-log="${escapeHtml(log.id)}" aria-label="Eliminar registro del ${escapeHtml(fmtDay(log.log_date))}">${icon('trash', 16)}</button>` : ''}</li>`).join('')}</ul></section>` : ''}
      ${renderEducation()}
    </div>
  `;
}

export function renderHome(ctx) {
  const cycle = ctx.cycle;
  if (!cycle?.hasData) return emptyHome(ctx);

  const currentPeriod = (ctx.data.periods || []).find(period => !period.end_date && period.start_date <= ctx.today);
  const recent = (ctx.data.logs || [])
    .toSorted((a, b) => b.log_date.localeCompare(a.log_date))
    .slice(0, 3);

  return `
    <div class="cy-home-layout">
      ${cycleCard(ctx)}
      <section class="cy-quick-actions" aria-label="Acciones rápidas">
        <button type="button" class="cy-quick-action" data-action="${currentPeriod ? 'edit-period' : 'new-period'}">
          <span class="cy-quick-action__icon">${icon('droplet', 22)}</span>
          <span><b>${currentPeriod ? 'Menstruación en curso' : 'Registrar menstruación'}</b><small>${currentPeriod ? 'Consultar o añadir fecha de fin' : 'Añadir un inicio real'}</small></span>
          ${icon('chevron-right', 16)}
        </button>
        <button type="button" class="cy-quick-action" data-action="new-log">
          <span class="cy-quick-action__icon">${icon('plus', 22)}</span>
          <span><b>${(ctx.data.logs || []).some(log => log.log_date === ctx.today) ? 'Editar registro de hoy' : 'Añadir síntomas'}</b><small>Flujo, energía, sueño o notas</small></span>
          ${icon('chevron-right', 16)}
        </button>
      </section>
      ${todaySummary(ctx)}
      <section class="cy-section cy-home-recent">
        <div class="cy-section-head">${sectionTitle('◷', 'Últimos registros')}<button type="button" class="cy-inline-action" data-goto="registro">Ver historial ${icon('chevron-right', 15)}</button></div>
        ${recent.length ? `<ul class="cy-recent">${recent.map(log => `<li class="cy-recent-row"><button type="button" class="cy-recent-item" data-edit-log="${escapeHtml(log.log_date)}"><span class="cy-recent-dot" aria-hidden="true"></span><span class="cy-recent-body"><span class="cy-recent-date">${escapeHtml(fmtDay(log.log_date))}</span><span class="cy-chips">${chipsHTML(logChips(log))}</span>${metricsHTML(log)}</span><span class="cy-recent-chev" aria-hidden="true">${icon('chevron-right', 16)}</span></button>${log.id ? `<button type="button" class="cy-recent-delete" data-delete-recent-log="${escapeHtml(log.id)}" aria-label="Eliminar registro del ${escapeHtml(fmtDay(log.log_date))}">${icon('trash', 16)}</button>` : ''}</li>`).join('')}</ul>` : '<p class="cy-empty-note">Aquí aparecerán los días que decidas registrar.</p>'}
      </section>
      ${renderEducation()}
    </div>
  `;
}

export function bindHome(root, ctx) {
  root.querySelectorAll('.cy-facts-toggle').forEach(button => {
    button.addEventListener('click', () => {
      const panel = root.querySelector(`#${button.getAttribute('aria-controls')}`);
      if (!panel) return;
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      button.classList.toggle('is-open', !expanded);
      panel.hidden = expanded;
      const label = button.querySelector('.cy-facts-toggle-label');
      if (label) label.textContent = expanded ? 'Más información' : 'Ocultar información';
    });
  });
  root.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const currentPeriod = (ctx.data?.periods || []).find(period => !period.end_date && period.start_date <= ctx.today);
      if (button.dataset.action === 'new-period') ctx.openPeriod();
      if (button.dataset.action === 'edit-period') ctx.openPeriod(currentPeriod);
      if (button.dataset.action === 'new-log') {
        ctx.ui.logDate = ctx.today;
        ctx.setTab('registro');
      }
    });
  });
  root.querySelectorAll('[data-goto]').forEach(button => {
    button.addEventListener('click', () => ctx.setTab(button.dataset.goto));
  });
  root.querySelectorAll('[data-edit-log]').forEach(button => {
    button.addEventListener('click', () => {
      ctx.ui.logDate = button.dataset.editLog;
      ctx.setTab('registro');
    });
  });
  root.querySelectorAll('[data-delete-recent-log]').forEach(button => {
    button.addEventListener('click', event => {
      event.stopPropagation();
      confirmSheet({
        title: 'Eliminar registro',
        message: 'Se borrará solo este registro. Los demás registros del mismo día se conservarán.',
        onConfirm: () => cycleService.deleteLog(button.dataset.deleteRecentLog),
      });
    });
  });
}
