/* ==========================================
   Menstruación — resumen de pareja
   Solo representa las claves que el servidor devuelve como autorizadas.
   ========================================== */

import { icon } from '../../components/ui.js';
import { escapeHtml } from '../../utils/escape.js';
import { flowLabel, sleepLabel, symptomLabel, moodById } from '../../data/cycle.data.js';
import { emptyHtml, fmtDay, sectionTitle, FLOW_EMOJI } from './shared.js';

function shortSymptoms(log) {
  const symptoms = (log.symptoms || []).map(symptomLabel);
  const visible = symptoms.slice(0, 4).map(label => `<span class="cy-chip cy-chip--symptom">${escapeHtml(label)}</span>`);
  if (symptoms.length > 4) visible.push(`<span class="cy-chip cy-chip--more">+${symptoms.length - 4}</span>`);
  return visible.join('');
}

function logTags(log, fields) {
  const tags = [];
  if (fields.has('period') && log.flow) tags.push(`<span class="cy-chip cy-chip--flow">${FLOW_EMOJI[log.flow] || '◉'} ${escapeHtml(flowLabel(log.flow))}</span>`);
  if (fields.has('period') && log.spotting) tags.push('<span class="cy-chip cy-chip--flow">◌ Manchado</span>');
  if (fields.has('symptoms')) tags.push(shortSymptoms(log));
  if (fields.has('mood')) tags.push((log.mood || []).map(id => `<span class="cy-chip cy-chip--mood">${escapeHtml(moodById(id).label)}</span>`));
  if (fields.has('sleep_quality') && log.sleep_quality != null) tags.push(`<span class="cy-chip cy-chip--sleep">Sueño · ${escapeHtml(sleepLabel(log.sleep_quality))}</span>`);
  return tags.flat().filter(Boolean).join('');
}

export function renderPartner(ctx) {
  const snapshot = ctx.snapshot || { shared: false };
  if (!snapshot.shared) {
    return `
      <section class="cy-section">
        ${emptyHtml({
          iconHtml: icon('lock', 24),
          title: 'Ahora mismo no se comparte información',
          text: snapshot.unavailable
            ? 'No se pudo consultar el permiso. Vuelve a intentarlo más tarde.'
            : 'Esta pantalla solo muestra lo que ella ha decidido compartir. La información puede retirarse cuando quiera.',
        })}
      </section>
      <p class="cy-hint cy-hint--center">Sus registros son privados y esta vista no permite editarlos.</p>
    `;
  }

  const fields = new Set(snapshot.fields || []);
  const cycle = snapshot.cycle || {};
  const logs = snapshot.logs || [];
  const periods = snapshot.periods || [];
  const hasSharedField = [...fields].some(field => field !== 'stats' || snapshot.stats);
  const todayLog = logs.find(log => log.log_date === ctx.today);
  const historyLogs = logs.slice(0, 3);
  const cycleCards = [];

  if (fields.has('cycle_status') && cycle.phase?.label) {
    cycleCards.push(`<article class="cy-partner-value"><span class="cy-partner-value__icon">${icon('droplet', 18)}</span><span><small>Estado del ciclo</small><b>${escapeHtml(cycle.phase.label)}</b><em>${escapeHtml(cycle.phase.hint || 'Información compartida por ella.')}</em></span></article>`);
  }
  if (fields.has('cycle_day') && cycle.cycleDay != null) {
    cycleCards.push(`<article class="cy-partner-value"><span class="cy-partner-value__icon">${icon('calendar', 18)}</span><span><small>Día del ciclo</small><b>Día ${Number(cycle.cycleDay)}</b></span></article>`);
  }
  if (fields.has('next_period') && cycle.nextStart) {
    const timing = cycle.isOverdue
      ? `La fecha estimada anterior pasó hace ${Number(cycle.daysLate)} días; la nueva fecha también es orientativa.`
      : cycle.daysUntilNext === 0 ? 'Estimación para hoy' : `En ${Number(cycle.daysUntilNext)} días, según sus registros.`;
    cycleCards.push(`<article class="cy-partner-value"><span class="cy-partner-value__icon">${icon('calendar', 18)}</span><span><small>Próxima menstruación estimada</small><b>${escapeHtml(fmtDay(cycle.nextStart))}</b><em>${escapeHtml(timing)}</em></span></article>`);
  }

  const dailyFields = [];
  if (todayLog && fields.has('symptoms') && todayLog.symptoms?.length) dailyFields.push(shortSymptoms(todayLog));
  if (todayLog && fields.has('period') && (todayLog.flow || todayLog.spotting)) dailyFields.push(logTags(todayLog, new Set(['period'])));
  if (todayLog && fields.has('mood') && todayLog.mood?.length) dailyFields.push(logTags(todayLog, new Set(['mood'])));
  if (todayLog && fields.has('sleep_quality') && todayLog.sleep_quality != null) dailyFields.push(logTags(todayLog, new Set(['sleep_quality'])));
  if (todayLog && fields.has('notes') && todayLog.notes) dailyFields.push(`<p class="cy-partner-note">${escapeHtml(todayLog.notes)}</p>`);

  return `
    <div class="cy-partner-layout">
      ${snapshot.support_message ? `<section class="card cy-support"><span class="cy-support-label">Un mensaje para ti</span><p>“${escapeHtml(snapshot.support_message)}”</p></section>` : ''}
      ${hasSharedField ? `<section class="cy-section cy-partner-overview"><div class="cy-section-head">${sectionTitle('♡', 'Lo que comparte contigo')}<button type="button" class="btn btn--ghost" data-refresh>${icon('refresh', 16)} Actualizar</button></div>${cycleCards.length ? `<div class="cy-partner-values">${cycleCards.join('')}</div>` : ''}${fields.has('next_period') && cycle.nextStart ? '<p class="cy-hint">La fecha es una estimación basada en sus registros; no confirma ovulación ni sirve como método anticonceptivo.</p>' : ''}</section>` : `<section class="cy-section">${emptyHtml({ iconHtml: icon('lock', 24), title: 'No hay campos seleccionados', text: 'El acceso está activo, pero ella no ha marcado información para mostrar.' })}</section>`}
      ${fields.has('symptoms') || fields.has('period') || fields.has('mood') || fields.has('sleep_quality') || fields.has('notes') ? `<section class="cy-section cy-partner-today">${sectionTitle('◷', 'Cómo se encuentra hoy')}${dailyFields.length ? `<div class="cy-partner-today__content">${dailyFields.join('')}</div>` : '<p class="cy-muted">No hay información compartida para hoy.</p>'}</section>` : ''}
      <section class="card cy-support-guide"><b>Pequeñas formas de acompañar</b><p>Pregúntale qué necesita, escucha y respeta si prefiere descansar o tener un rato para ella.</p></section>
      ${fields.has('period') && periods.length ? `<details class="cy-partner-history"><summary>${icon('archive', 17)} Menstruaciones compartidas <span>${periods.length}</span></summary><ul class="cy-periods">${periods.map(period => `<li class="cy-period"><span class="cy-period__ic" aria-hidden="true">◌</span><span class="cy-period__body"><b>${escapeHtml(fmtDay(period.start_date))}${period.end_date ? ` → ${escapeHtml(fmtDay(period.end_date))}` : ''}</b><small>${period.end_date ? 'Periodo registrado' : 'En curso, según su registro'}</small></span></li>`).join('')}</ul></details>` : ''}
      ${(fields.has('symptoms') || fields.has('period') || fields.has('mood') || fields.has('sleep_quality') || fields.has('notes')) && historyLogs.length ? `<details class="cy-partner-history"><summary>${icon('calendar', 17)} Registros recientes <span>${historyLogs.length}</span></summary><ul class="cy-partner-log-list">${historyLogs.map(log => `<li><b>${escapeHtml(fmtDay(log.log_date))}</b><div class="cy-chips">${logTags(log, fields) || '<span class="cy-chip cy-chip--empty">Registro compartido</span>'}</div>${fields.has('notes') && log.notes ? `<p>${escapeHtml(log.notes)}</p>` : ''}</li>`).join('')}</ul></details>` : ''}
      ${fields.has('stats') && snapshot.stats ? `<details class="cy-partner-history"><summary>${icon('chart', 17)} Resumen estadístico autorizado</summary><div class="cy-partner-stats"><p><b>${Number(snapshot.stats.periods || 0)}</b><span>menstruaciones registradas</span></p><p><b>${Number(snapshot.stats.avg_cycle_length || 0)} días</b><span>duración media de referencia</span></p><p><b>${Number(snapshot.stats.avg_period_length || 0)} días</b><span>duración de menstruación de referencia</span></p></div></details>` : ''}
      <p class="cy-hint cy-hint--center">Ella controla qué información ves y puede retirarla. Esta vista es solo de consulta.</p>
    </div>
  `;
}

export function bindPartner(root, ctx) {
  root.querySelector('[data-refresh]')?.addEventListener('click', () => ctx.reload());
}
