/* ==========================================
   Menstruación — resumen de pareja
   Solo representa las claves que el servidor devuelve como autorizadas.
   ========================================== */

import { icon } from '../../components/ui.js';
import { escapeHtml } from '../../utils/escape.js';
import { flowLabel, sleepLabel, symptomById, symptomLabel, moodById } from '../../data/cycle.data.js';
import { emptyHtml, fmtDay, sectionTitle, FLOW_EMOJI } from './shared.js';

const SLEEP_EMOJI = { 1: '😵‍💫', 2: '😣', 3: '😐', 4: '😊', 5: '😌' };

function shortSymptoms(log) {
  return (log.symptoms || [])
    .map(id => {
      const item = symptomById(id);
      const label = String(id).startsWith('custom:') ? String(id).slice(7) : symptomLabel(id);
      return `<span class="cy-chip cy-chip--symptom"><span aria-hidden="true">${item.emoji || '✳️'}</span> ${escapeHtml(label)}</span>`;
    })
    .join('');
}

function logTags(log, fields) {
  const tags = [];
  if (fields.has('period') && log.flow) tags.push(`<span class="cy-chip cy-chip--flow"><span aria-hidden="true">${FLOW_EMOJI[log.flow] || '🩸'}</span> ${escapeHtml(flowLabel(log.flow))}</span>`);
  if (fields.has('period') && log.spotting) tags.push('<span class="cy-chip cy-chip--flow">🩹 Manchado</span>');
  if (fields.has('symptoms')) tags.push(shortSymptoms(log));
  if (fields.has('mood')) {
    tags.push((log.mood || []).map(id => {
      const mood = moodById(id);
      return `<span class="cy-chip cy-chip--mood"><span aria-hidden="true">${mood.emoji}</span> ${escapeHtml(mood.label)}</span>`;
    }).join(''));
  }
  if (fields.has('sleep_quality') && log.sleep_quality != null) {
    tags.push(`<span class="cy-chip cy-chip--sleep"><span aria-hidden="true">${SLEEP_EMOJI[Number(log.sleep_quality)] || '😴'}</span> Sueño · ${escapeHtml(sleepLabel(log.sleep_quality))}</span>`);
  }
  return tags.flat().filter(Boolean).join('');
}

function sharedLogFields(fields) {
  return ['symptoms', 'period', 'mood', 'sleep_quality', 'notes'].some(field => fields.has(field));
}

function renderLogCard(log, fields, today) {
  const isToday = log.log_date === today;
  const tags = logTags(log, fields);
  return `
    <article class="cy-partner-log-card${isToday ? ' is-today' : ''}">
      <header class="cy-partner-log-card__head">
        <span class="cy-partner-log-card__date"><span aria-hidden="true">${isToday ? '✨' : '📅'}</span> ${isToday ? 'Hoy' : escapeHtml(fmtDay(log.log_date))}</span>
        ${isToday ? '<span class="cy-partner-log-card__badge">Más reciente</span>' : ''}
      </header>
      ${tags ? `<div class="cy-partner-log-card__tags">${tags}</div>` : '<p class="cy-muted">Registro compartido sin detalles visibles.</p>'}
      ${fields.has('notes') && log.notes ? `<p class="cy-partner-log-card__note"><span aria-hidden="true">📝</span> ${escapeHtml(log.notes)}</p>` : ''}
    </article>
  `;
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
  const historyLogs = logs;
  const hasSharedField = [...fields].some(field => field !== 'stats' || snapshot.stats);
  const cycleCards = [];

  if (fields.has('cycle_status') && cycle.phase?.label) {
    const emoji = cycle.phase.id === 'menstrual' ? '🩸' : cycle.phase.id === 'fertile' ? '🌼' : cycle.phase.id === 'ovulation' ? '✨' : '🌙';
    cycleCards.push(`<article class="cy-partner-value cy-partner-value--phase"><span class="cy-partner-value__emoji" aria-hidden="true">${emoji}</span><span><small>Estado del ciclo</small><b>${escapeHtml(cycle.phase.label)}</b><em>${escapeHtml(cycle.phase.hint || 'Información compartida por ella.')}</em></span></article>`);
  }
  if (fields.has('cycle_day') && cycle.cycleDay != null) {
    cycleCards.push(`<article class="cy-partner-value"><span class="cy-partner-value__emoji" aria-hidden="true">🌙</span><span><small>Día del ciclo</small><b>Día ${Number(cycle.cycleDay)}</b></span></article>`);
  }
  if (fields.has('next_period') && cycle.nextStart) {
    const timing = cycle.isOverdue
      ? `La fecha estimada anterior pasó hace ${Number(cycle.daysLate)} días; la nueva fecha también es orientativa.`
      : cycle.daysUntilNext === 0 ? 'Estimación para hoy' : `En ${cycle.daysUntilNext} días, según sus registros.`;
    cycleCards.push(`<article class="cy-partner-value"><span class="cy-partner-value__emoji" aria-hidden="true">🗓️</span><span><small>Próxima menstruación estimada</small><b>${escapeHtml(fmtDay(cycle.nextStart))}</b><em>${escapeHtml(timing)}</em></span></article>`);
  }

  const todayLog = logs.find(log => log.log_date === ctx.today);
  const showLogs = sharedLogFields(fields) && historyLogs.length;

  return `
    <div class="cy-partner-layout">
      <section class="cy-partner-hero">
        <span class="cy-partner-hero__emoji" aria-hidden="true">🌸</span>
        <div class="cy-partner-hero__body"><b>Lo que comparte Princesa</b><span class="cy-partner-hero__meta">Su ciclo, sus registros y cómo se encuentra</span></div>
        <button type="button" class="cy-partner-refresh" data-refresh aria-label="Actualizar información compartida">${icon('refresh', 17)}</button>
      </section>

      ${snapshot.support_message ? `<section class="card cy-support"><span class="cy-support-label">💌 Un mensaje para ti</span><p>“${escapeHtml(snapshot.support_message)}”</p></section>` : ''}
      ${hasSharedField ? `<section class="cy-section cy-partner-overview"><div class="cy-section-head">${sectionTitle('💞', 'De un vistazo')}</div>${cycleCards.length ? `<div class="cy-partner-values">${cycleCards.join('')}</div>` : '<p class="cy-muted">Aún no hay datos de ciclo para mostrar.</p>'}${fields.has('next_period') && cycle.nextStart ? '<p class="cy-hint">Las fechas son estimaciones basadas en sus registros; no confirman ovulación ni sirven como método anticonceptivo.</p>' : ''}</section>` : `<section class="cy-section">${emptyHtml({ iconHtml: '🔒', title: 'No hay campos seleccionados', text: 'El acceso está activo, pero ella no ha marcado información para mostrar.' })}</section>`}
      ${todayLog && sharedLogFields(fields) ? `<section class="cy-section cy-partner-today"><div class="cy-section-head">${sectionTitle('✨', 'Lo último de hoy')}</div>${renderLogCard(todayLog, fields, ctx.today)}</section>` : ''}
      ${showLogs ? `<section class="cy-section cy-partner-history-board"><div class="cy-section-head">${sectionTitle('📚', 'Todos sus registros')}<span class="cy-log-count">${historyLogs.length}</span></div><div class="cy-partner-log-list">${historyLogs.map(log => renderLogCard(log, fields, ctx.today)).join('')}</div></section>` : ''}
      ${fields.has('period') && periods.length ? `<section class="cy-section cy-partner-history-board"><div class="cy-section-head">${sectionTitle('🩸', 'Menstruaciones registradas')}<span class="cy-log-count">${periods.length}</span></div><div class="cy-periods">${periods.map(period => `<article class="cy-period${!period.end_date ? ' is-current' : ''}"><span class="cy-period__ic" aria-hidden="true">${period.end_date ? '🩸' : '❤️'}</span><span class="cy-period__body"><b>${escapeHtml(fmtDay(period.start_date))}${period.end_date ? ` → ${escapeHtml(fmtDay(period.end_date))}` : ''}</b><small>${period.end_date ? 'Periodo registrado' : 'En curso, según su registro'}</small></span></article>`).join('')}</div></section>` : ''}
      ${fields.has('stats') && snapshot.stats ? `<section class="cy-section cy-partner-stats-board"><div class="cy-section-head">${sectionTitle('📊', 'Resumen del ciclo')}</div><div class="cy-partner-stats"><p><b>${Number(snapshot.stats.periods || 0)}</b><span>menstruaciones registradas</span></p><p><b>${Number(snapshot.stats.avg_cycle_length || 0)} días</b><span>duración media del ciclo</span></p><p><b>${Number(snapshot.stats.avg_period_length || 0)} días</b><span>duración media de la menstruación</span></p></div></section>` : ''}
      <section class="card cy-support-guide"><b>🫶 Cómo acompañarla</b><p>Pregúntale qué necesita, escucha y respeta si prefiere descansar o tener un rato para ella.</p></section>
      <p class="cy-hint cy-hint--center">Ella controla qué información ves y puede retirarla. Esta vista es solo de consulta.</p>
    </div>
  `;
}

export function bindPartner(root, ctx) {
  root.querySelector('[data-refresh]')?.addEventListener('click', () => ctx.reload());
}
