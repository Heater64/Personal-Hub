/* ==========================================
   Menstruación — Registro diario
   Formulario del día elegido (parcial, editable) + últimos registros.
   ========================================== */

import { escapeHtml } from '../../utils/escape.js';
import { icon } from '../../components/ui.js';
import { badge, fmtDay, fmtLong, latestLogForDate, logChips, chipsHTML, metricsHTML, sectionTitle } from './shared.js';
import { confirmSheet, renderLogForm, wireLogForm } from './sheets.js';
import * as cycleService from '../../services/cycle.service.js';

function logTime(log) {
  if (!log?.created_at) return '';
  return new Date(log.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function renderLog(ctx) {
  const date = ctx.ui.logDate || ctx.today;
  const allLogs = ctx.data?.logs || [];
  const log = ctx.ui.newLog
    ? null
    : (ctx.ui.logId ? allLogs.find(item => item.id === ctx.ui.logId) : latestLogForDate(allLogs, date)) || null;
  const esHoy = date === ctx.today;
  const recent = (ctx.data?.logs || [])
    .toSorted((a, b) => b.log_date.localeCompare(a.log_date))
    .slice(0, 8);

  return `
    <section class="card cy-log-card">
      <header class="cy-log-head">
        <div class="cy-log-head__text">
          <p class="cy-log-eyebrow">${esHoy ? 'Hoy' : 'Día elegido'}</p>
          <h2 class="cy-log-title">${escapeHtml(fmtLong(date))}</h2>
        </div>
        <div class="cy-log-head__status">${ctx.ui.newLog ? badge('Nuevo registro') : log ? badge('Registrado', 'log') : badge('Sin registro')}<span class="cy-dirty-indicator" data-dirty-indicator hidden>Cambios pendientes</span></div>
      </header>

      ${log && !ctx.ui.newLog ? '<button type="button" class="cy-secondary-action" data-new-log>Añadir otro registro de este día</button>' : ''}

      <label class="cy-log-pick">
        <span class="cy-log-pick__label">${icon('calendar', 15)} Día</span>
        <input class="cy-input" type="date" id="cyLogDate" value="${escapeHtml(date)}" max="${ctx.today}">
      </label>

      ${renderLogForm(date, log, { focus: ctx.ui.focus })}
      ${log && !ctx.ui.newLog ? `<button type="button" class="cy-danger-link" data-delete-current-log>${icon('trash', 16)} Eliminar este registro</button>` : ''}
    </section>

    <section class="cy-section">
      <div class="cy-section-head">
        ${sectionTitle('📝', 'Últimos registros')}
        ${recent.length ? `<span class="cy-log-count">${recent.length}</span>` : ''}
      </div>
      ${
        recent.length
          ? `<ul class="cy-recent">${recent
              .map(
                item => `
            <li class="cy-recent-row"><button type="button" class="cy-recent-item" data-open-log="${item.log_date}"${item.id ? ` data-open-log-id="${escapeHtml(item.id)}"` : ''}>
              <span class="cy-recent-dot" aria-hidden="true"></span>
              <span class="cy-recent-body">
                <span class="cy-recent-date">${escapeHtml(fmtDay(item.log_date))}</span>
                <span class="cy-chips">${chipsHTML(logChips(item))}</span>
                ${metricsHTML(item)}
                ${logTime(item) ? `<span class="cy-recent-time">${escapeHtml(logTime(item))}</span>` : ''}
              </span>
              <span class="cy-recent-chev" aria-hidden="true">${icon('chev', 16)}</span>
            </button>${item.id ? `<button type="button" class="cy-recent-delete" data-delete-recent-log="${escapeHtml(item.id)}" aria-label="Eliminar registro del ${escapeHtml(fmtDay(item.log_date))}">${icon('trash', 16)}</button>` : ''}</li>`
              )
              .join('')}</ul>`
          : '<p class="cy-empty-note">Todavía no has registrado ningún síntoma.</p>'
      }
    </section>
  `;
}

export function bindLog(root, ctx) {
  const focusTarget = ctx.ui.focus === 'sleep'
    ? root.querySelector('[data-quick-sleep]') || root.querySelector('[name="sleep_quality"]')
    : ctx.ui.focus === 'appetite'
      ? root.querySelector('[data-appetite-custom]') || root.querySelector('[data-focus-target="appetite"]')
      : null;
  if (focusTarget) {
    requestAnimationFrame(() => {
      focusTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (ctx.ui.focus === 'sleep') focusTarget.focus({ preventScroll: true });
    });
  }

  const dateInput = root.querySelector('#cyLogDate');
  dateInput?.addEventListener('change', () => {
    const form = root.querySelector('[data-log-form]');
    if (form?.dataset.dirty === 'true' && !window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')) {
      dateInput.value = ctx.ui.logDate;
      return;
    }
    ctx.ui.logDate = dateInput.value || ctx.today;
    ctx.ui.logId = null;
    ctx.ui.newLog = false;
    ctx.repaint();
  });

  const form = root.querySelector('form.cy-form');
  if (form) wireLogForm(form, ctx);

  root.querySelector('[data-new-log]')?.addEventListener('click', () => {
    ctx.ui.newLog = true;
    ctx.ui.logId = null;
    ctx.repaint();
  });

  root.querySelector('[data-delete-current-log]')?.addEventListener('click', () => {
    const id = ctx.ui.logId || latestLogForDate(ctx.data?.logs || [], ctx.ui.logDate)?.id;
    if (!id) return;
    confirmSheet({
      title: 'Eliminar registro',
      message: `Se borrará solo este registro del ${fmtLong(ctx.ui.logDate)}. Los demás registros de ese día se conservarán.`,
      onConfirm: () => cycleService.deleteLog(id),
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

  root.querySelectorAll('[data-open-log]').forEach(btn => {
    btn.addEventListener('click', () => {
      const form = root.querySelector('[data-log-form]');
      if (form?.dataset.dirty === 'true' && !window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')) return;
      ctx.ui.logDate = btn.dataset.openLog;
      ctx.ui.logId = btn.dataset.openLogId || null;
      ctx.ui.newLog = false;
      ctx.repaint();
    });
  });
}
