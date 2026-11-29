/* ==========================================
   Menstruación — Registro diario
   Formulario del día elegido (parcial, editable) + últimos registros.
   ========================================== */

import { escapeHtml } from '../../utils/escape.js';
import { icon } from '../../components/ui.js';
import { badge, fmtDay, fmtLong, logChips, chipsHTML, sectionTitle } from './shared.js';
import { renderLogForm, wireLogForm } from './sheets.js';

export function renderLog(ctx) {
  const date = ctx.ui.logDate || ctx.today;
  const log = (ctx.data?.logs || []).find(item => item.log_date === date) || null;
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
        <div class="cy-log-head__status">${log ? badge('Registrado', 'log') : badge('Sin registro')}<span class="cy-dirty-indicator" data-dirty-indicator hidden>Cambios pendientes</span></div>
      </header>

      <label class="cy-log-pick">
        <span class="cy-log-pick__label">${icon('calendar', 15)} Día</span>
        <input class="cy-input" type="date" id="cyLogDate" value="${escapeHtml(date)}" max="${ctx.today}">
      </label>

      ${renderLogForm(date, log)}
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
            <li><button type="button" class="cy-recent-item" data-open-log="${item.log_date}">
              <span class="cy-recent-dot" aria-hidden="true"></span>
              <span class="cy-recent-body">
                <span class="cy-recent-date">${escapeHtml(fmtDay(item.log_date))}</span>
                <span class="cy-chips">${chipsHTML(logChips(item))}</span>
              </span>
              <span class="cy-recent-chev" aria-hidden="true">${icon('chev', 16)}</span>
            </button></li>`
              )
              .join('')}</ul>`
          : '<p class="cy-empty-note">Todavía no has registrado ningún síntoma.</p>'
      }
    </section>
  `;
}

export function bindLog(root, ctx) {
  const dateInput = root.querySelector('#cyLogDate');
  dateInput?.addEventListener('change', () => {
    const form = root.querySelector('[data-log-form]');
    if (form?.dataset.dirty === 'true' && !window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')) {
      dateInput.value = ctx.ui.logDate;
      return;
    }
    ctx.ui.logDate = dateInput.value || ctx.today;
    ctx.repaint();
  });

  const form = root.querySelector('form.cy-form');
  if (form) wireLogForm(form, ctx);

  root.querySelectorAll('[data-open-log]').forEach(btn => {
    btn.addEventListener('click', () => {
      const form = root.querySelector('[data-log-form]');
      if (form?.dataset.dirty === 'true' && !window.confirm('Hay cambios sin guardar. ¿Quieres descartarlos?')) return;
      ctx.ui.logDate = btn.dataset.openLog;
      ctx.repaint();
    });
  });
}
