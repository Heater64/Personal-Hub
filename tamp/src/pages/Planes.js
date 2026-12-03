import '../styles/planes.css';
import { renderPageHeader } from '../components/PageHeader.js';
import { emptyStateHTML, skeletonHTML } from '../components/states.js';
import { escapeHtml } from '../utils/escape.js';
import { icon, toast } from '../components/ui.js';
import {
  PLAN_CATEGORIES,
  PLAN_SORTS,
  PLAN_STATES,
  choosePlan,
  filterPlans,
  sortPlans,
  validatePlanInput,
} from '../utils/plans.js';
import {
  cachedPlans,
  listPlanCategories,
  listPlans,
  removeCategory,
  removePlan,
  saveCategory,
  savePlan,
  subscribeToPlans,
  flushPlanQueue,
} from '../services/plans.service.js';

const esc = escapeHtml;
const stateLabels = {
  [PLAN_STATES.pending]: 'Pendiente',
  [PLAN_STATES.planned]: 'Planeada',
  [PLAN_STATES.completed]: 'Realizada',
};
const PLAN_SCROLL_KEY = 'planes.scrollY';

function categoryLabel(categories, id) {
  return categories.find(category => category.id === id)?.label
    || categories.find(category => category.id === id)?.name
    || PLAN_CATEGORIES.find(category => category.id === id)?.label
    || 'Sin clasificar';
}

function money(cents) {
  return cents == null ? '' : `${(Number(cents) / 100).toFixed(2).replace('.', ',')} €`;
}

function duration(minutes) {
  if (!minutes) return '';
  const value = Number(minutes);
  return value >= 60 ? `${Math.floor(value / 60)} h${value % 60 ? ` ${value % 60} min` : ''}` : `${value} min`;
}

function dateLabel(value) {
  if (!value) return '';
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(parsed);
}

function safeMedia(value) {
  try {
    const url = new URL(String(value || ''));
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch { return ''; }
}

function socialMedia(url) {
  const safe = safeMedia(url);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
      const match = parsed.pathname.match(/\/video\/(\d+)/);
      return match ? { platform: 'TikTok', kind: 'tiktok', id: match[1], url: safe } : null;
    }
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
      return /\/(p|reel|tv)\/[A-Za-z0-9_-]+/.test(parsed.pathname)
        ? { platform: 'Instagram', kind: 'instagram', url: safe } : null;
    }
  } catch { /* URL already validated by safeMedia */ }
  return null;
}

export function PlanesPage(router) {
  const page = document.createElement('section');
  page.className = 'planes-page';
  page.setAttribute('aria-labelledby', 'planes-title');
  let plans = cachedPlans();
  let categories = PLAN_CATEGORIES.map(item => ({ ...item, is_default: true }));
  let loading = true;
  let offline = false;
  let error = '';
  let filters = { query: '', category: '', status: PLAN_STATES.pending, favorite: false };
  let sort = PLAN_SORTS.recent;
  let activeTab = PLAN_STATES.pending;
  let selected = router?.currentRoute?.params?.id || router?.currentRoute?.query?.id || null;
  let previousSuggestion = null;
  let shareOpened = false;
  let disposed = false;
  let restoreScroll = true;
  let unsubscribe = () => {};

  function getVisible() {
    return sortPlans(filterPlans(plans, { ...filters, status: activeTab }), sort);
  }

  function sharedDraft() {
    const value = router?.currentRoute?.query?.share;
    if (!value) return null;
    try {
      const raw = decodeURIComponent(value);
      const data = JSON.parse(raw);
      return { title: data.title || '', source_url: data.url || data.text || '' };
    } catch { return null; }
  }

  function header() {
    const actions = selected ? '' : `<button type="button" class="planes-add" data-new aria-label="Añadir idea" title="Añadir idea">${icon('plus', 18)}</button>`;
    return renderPageHeader({ eyebrow: 'Momentos por vivir', title: 'Nuestros planes', subtitle: 'Todo lo que nos queda por vivir', actions, className: 'planes-page__header' });
  }

  function categoryTone(category) {
    const tones = { coral: 'accent', violet: 'violet', rose: 'warm-rose', gold: 'warm-amber', green: 'green', blue: 'blue', neutral: 'text-tertiary' };
    return tones[category?.color] || 'accent';
  }

  function categoryCount(id) { return plans.filter(plan => plan.category_id === id).length; }

  function todayIllustration() {
    return `<svg class="planes-today__art" viewBox="0 0 180 130" aria-hidden="true" focusable="false"><path class="art-line" d="M23 92c20-25 43-38 70-38 28 0 47 15 64 38"/><path class="art-line art-line--soft" d="M36 97h106"/><circle class="art-sun" cx="130" cy="28" r="16"/><path class="art-star" d="m61 31 4 9 10 1-8 6 3 10-9-5-9 5 3-10-8-6 10-1z"/><path class="art-house" d="M49 89V67l22-18 22 18v22"/><path class="art-house" d="M59 89V73h24v16M70 73v16"/><path class="art-plant" d="M116 91V65m0 10c-9-4-13-10-12-17 8 1 13 6 12 17Zm0 1c9-4 13-10 12-17-8 1-13 6-12 17Z"/></svg>`;
  }

  function todayCard() {
    const pending = plans.filter(plan => plan.status === PLAN_STATES.pending);
    return `<section class="planes-today${pending.length ? '' : ' is-empty'}" aria-labelledby="planesTodayTitle"><div class="planes-today__copy"><span class="planes-kicker">Un pequeño plan para hoy</span><h2 id="planesTodayTitle">¿Qué vamos a hacer hoy?</h2><p>${pending.length ? 'Dejad que Tamp elija una idea pendiente para vosotros.' : 'Guardad vuestra primera idea y empezad a llenar esta colección.'}</p><button type="button" class="btn btn-primary" data-today>${pending.length ? 'Encontrar un plan' : 'Guardar primera idea'} ${icon('chevron-right', 15)}</button></div><div class="planes-today__illustration">${todayIllustration()}</div></section>`;
  }

  function collections() {
    const regular = categories.filter(category => category.id !== 'sin-clasificar');
    return `<section class="planes-section planes-collections" aria-labelledby="planesCollectionsTitle"><div class="planes-section__heading"><div><span class="planes-kicker">Guardar para después</span><h2 id="planesCollectionsTitle">Nuestras colecciones</h2></div><button type="button" class="planes-text-action" data-categories>${icon('gear', 15)} Gestionar</button></div><div class="planes-collections__grid">${regular.map(category => `<button type="button" class="planes-collection planes-collection--${esc(category.id)}${filters.category === category.id ? ' is-active' : ''}" data-collection="${esc(category.id)}" aria-pressed="${filters.category === category.id}" style="--collection-color:var(--${categoryTone(category)})"><span class="planes-collection__icon">${icon(category.icon || 'spark', 18)}</span><span class="planes-collection__name">${esc(category.label || category.name)}</span><span class="planes-collection__count">${categoryCount(category.id)} ${categoryCount(category.id) === 1 ? 'idea' : 'ideas'}</span></button>`).join('')}</div>${filters.category ? `<button type="button" class="planes-clear-collection" data-clear-collection>Ver todas las colecciones ${icon('chevron-right', 14)}</button>` : ''}</section>`;
  }

  function upcoming() {
    const scheduled = plans.filter(plan => plan.planned_day && plan.status !== PLAN_STATES.completed).sort((a, b) => String(a.planned_day).localeCompare(String(b.planned_day))).slice(0, 3);
    if (!scheduled.length) return '';
    return `<section class="planes-section planes-upcoming" aria-labelledby="planesUpcomingTitle"><div class="planes-section__heading"><div><span class="planes-kicker">Lo que viene</span><h2 id="planesUpcomingTitle">Próximamente</h2></div><a class="planes-text-action" href="#/calendario">Ver calendario ${icon('chevron-right', 14)}</a></div><div class="planes-upcoming__list">${scheduled.map(plan => `<button type="button" class="planes-upcoming__item" data-open="${esc(plan.id)}"><time datetime="${esc(plan.planned_day)}"><strong>${esc(new Intl.DateTimeFormat('es-ES', { day: '2-digit' }).format(new Date(`${plan.planned_day}T12:00:00`)))}</strong><span>${esc(new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(new Date(`${plan.planned_day}T12:00:00`)))}</span></time><span class="planes-upcoming__copy"><strong>${esc(plan.title)}</strong><small>${esc(categoryLabel(categories, plan.category_id))}</small></span>${icon('chevron-right', 16)}</button>`).join('')}</div></section>`;
  }

  function unclassified() {
    const count = categoryCount('sin-clasificar');
    if (!count) return '';
    return `<section class="planes-section planes-unclassified" aria-labelledby="planesUnclassifiedTitle"><div class="planes-unclassified__copy"><span class="planes-kicker">Para ordenar después</span><h2 id="planesUnclassifiedTitle">Sin clasificar</h2><p>${count} ${count === 1 ? 'idea está' : 'ideas están'} esperando una colección.</p></div><button type="button" class="btn-soft" data-collection="sin-clasificar" aria-pressed="${filters.category === 'sin-clasificar'}">Revisar ideas ${icon('chevron-right', 14)}</button></section>`;
  }

  function tabs() {
    const counts = Object.fromEntries(Object.values(PLAN_STATES).map(state => [state, plans.filter(plan => plan.status === state).length]));
    return `<div class="planes-list-head"><div class="planes-tabs" role="tablist" aria-label="Estado de las ideas">${Object.entries(stateLabels).map(([state, label]) => `<button type="button" role="tab" class="planes-tab${activeTab === state ? ' is-active' : ''}" data-tab="${state}" aria-selected="${activeTab === state}">${label}<span>${counts[state] || 0}</span></button>`).join('')}</div><div class="planes-list-actions"><button type="button" class="planes-icon-action" data-search aria-label="Buscar ideas" title="Buscar ideas">${icon('search', 18)}</button><button type="button" class="planes-icon-action" data-filters aria-label="Abrir filtros" title="Abrir filtros">${icon('filter', 18)}</button></div></div>`;
  }

  function filterDialog() {
    const dialog = document.createElement('dialog');
    dialog.className = 'planes-dialog planes-filter-dialog';
    dialog.innerHTML = `<form method="dialog" class="planes-form"><header><div><span class="planes-kicker">Afinar la colección</span><h2>Buscar y filtrar</h2></div><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header><label><span>Buscar ideas</span><input name="query" type="search" value="${esc(filters.query)}" placeholder="Título, lugar o plataforma…"></label><div class="planes-form__grid"><label><span>Categoría</span><select name="category"><option value="">Todas</option>${categories.map(category => `<option value="${esc(category.id)}"${filters.category === category.id ? ' selected' : ''}>${esc(category.label || category.name)}</option>`).join('')}</select></label><label><span>Estado</span><select name="status">${Object.entries(stateLabels).map(([id, label]) => `<option value="${id}"${activeTab === id ? ' selected' : ''}>${label}</option>`).join('')}</select></label><label><span>Ordenar</span><select name="sort">${Object.entries(PLAN_SORTS).map(([, value]) => `<option value="${value}"${sort === value ? ' selected' : ''}>${value === 'recientes' ? 'Más recientes' : value === 'antiguos' ? 'Más antiguos' : value === 'fecha' ? 'Por fecha' : 'Alfabético'}</option>`).join('')}</select></label></div><label class="planes-check"><input name="favorite" type="checkbox"${filters.favorite ? ' checked' : ''}> <span>Mostrar solo favoritas</span></label><footer><button type="submit" class="btn btn-primary" data-apply-filters>Aplicar filtros</button><button type="button" class="btn-soft" data-clear-filters>Limpiar filtros</button></footer></form>`;
    page.append(dialog);
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
    dialog.querySelector('[data-clear-filters]').addEventListener('click', () => { filters = { query: '', category: '', status: activeTab, favorite: false }; sort = PLAN_SORTS.recent; close(); paint(); });
    dialog.querySelector('form').addEventListener('submit', event => { event.preventDefault(); const data = Object.fromEntries(new FormData(dialog.querySelector('form'))); filters = { query: data.query || '', category: data.category || '', status: data.status || activeTab, favorite: dialog.querySelector('[name=favorite]').checked }; activeTab = filters.status; sort = data.sort || PLAN_SORTS.recent; close(); paint(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.showModal();
    dialog.querySelector('[name=query]').focus();
  }

  function card(plan) {
    const media = safeMedia(plan.cover_url);
    const meta = [plan.source_platform || '', plan.planned_day ? dateLabel(plan.planned_day) : '', plan.duration_minutes ? duration(plan.duration_minutes) : '', plan.budget_cents != null ? money(plan.budget_cents) : ''].filter(Boolean);
    const category = categories.find(item => item.id === plan.category_id);
    const tone = categoryTone(category);
    const fallback = `<span class="plan-card__fallback">${icon(category?.icon || 'spark', 34)}<small>${esc(categoryLabel(categories, plan.category_id))}</small></span>`;
    return `<article class="plan-card plan-card--${esc(plan.category_id)}${plan.is_favorite ? ' is-favorite' : ''}" data-card-open="${esc(plan.id)}" tabindex="0" role="link" aria-label="Abrir ${esc(plan.title)}" style="--card-color:var(--${tone})"><div class="plan-card__media${media ? '' : ' plan-card__media--empty'}">${media ? `<img src="${esc(media)}" alt="" loading="lazy">` : fallback}</div><div class="plan-card__body"><div class="plan-card__top"><span class="plan-card__category">${esc(categoryLabel(categories, plan.category_id))}</span><div class="plan-card__tools"><button type="button" class="plan-card__favorite" data-fav="${esc(plan.id)}" aria-label="${plan.is_favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}" aria-pressed="${plan.is_favorite}">${icon('heart', 18)}</button><details class="planes-detail__menu plan-card__menu"><summary class="icon-btn" aria-label="Más acciones">${icon('more', 18)}</summary><div class="planes-detail__menu-popover"><button type="button" data-edit="${esc(plan.id)}">${icon('edit', 16)} Editar idea</button><button type="button" data-remove="${esc(plan.id)}" class="is-danger">${icon('trash', 16)} Eliminar</button></div></details></div></div><h2>${esc(plan.title)}</h2>${meta.length ? `<p class="plan-card__meta">${esc(meta.join(' · '))}</p>` : ''}${plan.description ? `<p class="plan-card__description">${esc(plan.description)}</p>` : ''}<span class="plan-card__open-hint">Abrir detalle ${icon('chevron-right', 14)}</span></div></article>`;
  }

  function detail(plan) {
    if (!plan) return `${header()}${emptyStateHTML({ icon: 'search', title: 'No se encontró este plan', text: 'Puede haber sido eliminado o todavía no estar sincronizado.', action: { label: 'Volver a Planes', href: '#/planes' } })}`;
    const media = safeMedia(plan.cover_url);
    const source = socialMedia(plan.source_url);
    const category = categories.find(item => item.id === plan.category_id);
    const fallback = `<span class="planes-detail__media-fallback" style="--media-color:var(--${categoryTone(category)})">${icon(category?.icon || 'spark', 42)}<strong>${esc(categoryLabel(categories, plan.category_id))}</strong></span>`;
    const mediaBlock = source ? `<div class="planes-detail__media" data-media-host data-media-kind="${source.kind}" data-media-id="${esc(source.id || '')}" data-media-url="${esc(source.url)}">${media ? `<img src="${esc(media)}" alt="" loading="eager">` : fallback}<button type="button" class="planes-detail__media-play" data-media-play>${icon('play', 18)} <span>Ver en ${source.platform}</span></button></div>` : media ? `<div class="planes-detail__media"><img src="${esc(media)}" alt="" loading="eager"></div>` : plan.source_url ? `<div class="planes-detail__media planes-detail__media--fallback">${fallback}<a class="btn-soft" href="${esc(safeMedia(plan.source_url))}" target="_blank" rel="noopener noreferrer">${icon('external', 16)} Abrir enlace original</a></div>` : '';
    const facts = [plan.location && ['Lugar', plan.location], plan.budget_cents != null && ['Presupuesto', money(plan.budget_cents)], plan.duration_minutes && ['Duración', duration(plan.duration_minutes)], plan.place_type && ['Entorno', plan.place_type === 'casa' ? 'En casa' : 'Fuera']].filter(Boolean);
    const schedule = `<section class="planes-detail__schedule" aria-labelledby="planesScheduleTitle"><div><span class="planes-kicker">Calendario</span><h2 id="planesScheduleTitle">${plan.planned_day ? `Programado para el ${esc(dateLabel(plan.planned_day))}` : 'Sin fecha programada'}</h2></div><div class="planes-detail__schedule-actions">${plan.planned_day ? `<a class="btn-soft" href="#/calendario">${icon('calendar', 16)} Ver calendario</a><button type="button" class="btn-soft" data-schedule="${esc(plan.id)}">Reprogramar</button><button type="button" class="btn-quiet" data-schedule-cancel="${esc(plan.id)}">Cancelar</button>` : `<button type="button" class="btn-soft" data-schedule="${esc(plan.id)}">${icon('calendar', 16)} Programar plan</button>`}</div></section>`;
    const primary = plan.status === PLAN_STATES.completed ? `<button type="button" class="btn btn-primary" data-edit-memory="${esc(plan.id)}">${icon('heart', 16)} ${plan.memory_text ? 'Editar recuerdo' : 'Añadir recuerdo'}</button>` : `<button type="button" class="btn btn-primary" data-status="${esc(plan.id)}">${icon('check', 16)} Marcar como realizada</button>`;
    return `<article class="planes-detail"><header class="planes-detail__header"><button type="button" class="icon-btn" data-back aria-label="Volver a Planes">${icon('chevron-left', 20)}</button><div><span class="planes-page__eyebrow">${esc(categoryLabel(categories, plan.category_id))}</span><h1 id="planes-title">${esc(plan.title)}</h1></div><div class="planes-detail__header-actions"><button type="button" class="plan-card__favorite" data-fav="${esc(plan.id)}" aria-label="${plan.is_favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}" aria-pressed="${plan.is_favorite}">${icon('heart', 19)}</button><details class="planes-detail__menu"><summary class="icon-btn" aria-label="Más acciones">${icon('more', 19)}</summary><div class="planes-detail__menu-popover"><button type="button" data-edit="${esc(plan.id)}">${icon('edit', 16)} Editar idea</button>${plan.source_url ? `<button type="button" data-share="${esc(plan.id)}">${icon('upload', 16)} Compartir enlace</button>` : ''}<button type="button" class="is-danger" data-remove="${esc(plan.id)}">${icon('trash', 16)} Eliminar</button></div></details></div></header>${mediaBlock}<div class="planes-detail__content"><div class="planes-detail__intro"><span class="planes-detail__status is-${esc(plan.status)}">${esc(stateLabels[plan.status])}</span>${plan.description ? `<p>${esc(plan.description)}</p>` : ''}</div>${facts.length ? `<dl class="planes-detail__facts">${facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}${schedule}${plan.memory_text ? `<section class="planes-memory"><span class="planes-kicker">Recuerdo</span><p>${esc(plan.memory_text)}</p></section>` : ''}<div class="planes-detail__actions">${primary}${plan.source_url ? `<a class="btn-quiet" href="${esc(safeMedia(plan.source_url))}" target="_blank" rel="noopener noreferrer">${icon('external', 16)} Enlace original</a>` : ''}</div></div></article>`;
  }

  function emptyList(visible) {
    if (plans.length === 0) return emptyStateHTML({ icon: 'spark', title: 'Aún no hay ideas guardadas', text: 'Guardad aquí esas cosas que algún día queréis hacer juntos.', action: { label: 'Guardar primera idea', id: 'plansEmptyNew' } });
    if (filters.category) return emptyStateHTML({ icon: 'spark', title: 'Esta colección está vacía', text: 'Todavía no hay ideas guardadas en esta colección.', action: { label: 'Ver todas las colecciones', id: 'plansClearCollection' } });
    if (filters.query || filters.favorite) return emptyStateHTML({ icon: 'search', title: 'No encontramos esa idea', text: 'Prueba a cambiar la búsqueda o los filtros.', action: { label: 'Limpiar filtros', id: 'plansClearFilters' } });
    if (activeTab === PLAN_STATES.planned) return emptyStateHTML({ icon: 'calendar', title: 'No hay planes programados', text: 'Cuando pongáis una fecha, aparecerán aquí.' });
    if (activeTab === PLAN_STATES.completed) return emptyStateHTML({ icon: 'heart', title: 'Todavía no hay planes realizados', text: 'Los recuerdos de lo que hagáis juntos aparecerán aquí.' });
    return emptyStateHTML({ icon: 'spark', title: 'No hay ideas pendientes', text: 'Puedes explorar las otras pestañas o guardar una idea nueva.', action: { label: 'Guardar una idea', id: 'plansEmptyNew' } });
  }

  function paint() {
    if (selected) { page.innerHTML = detail(plans.find(plan => plan.id === selected)); return; }
    const visible = getVisible();
    page.innerHTML = `${header()}${todayCard()}${upcoming()}${collections()}${unclassified()}<section class="planes-section planes-list-section" aria-labelledby="planesListTitle"><div class="planes-section__heading"><div><span class="planes-kicker">La colección completa</span><h2 id="planesListTitle">Todas nuestras ideas</h2></div></div>${tabs()}<div class="planes-list" data-list>${loading ? skeletonHTML({ rows: 4, label: 'Cargando planes' }) : visible.length ? visible.map(card).join('') : emptyList(visible)}</div></section>${error ? `<p class="planes-error" role="alert">${esc(error)}</p>` : ''}${offline ? '<p class="planes-offline" role="status">Sin conexión: tus cambios se guardarán y se sincronizarán al volver.</p>' : ''}`;
    if (!selected && restoreScroll) {
      restoreScroll = false;
      try { const saved = Number(sessionStorage.getItem(PLAN_SCROLL_KEY)); sessionStorage.removeItem(PLAN_SCROLL_KEY); if (saved > 0) requestAnimationFrame(() => window.scrollTo({ top: saved, behavior: 'auto' })); } catch { /* almacenamiento no disponible */ }
    }
  }

  function editor(plan = null, share = null) {
    const dialog = document.createElement('dialog');
    dialog.className = 'planes-dialog';
    const value = (key, fallback = '') => esc(share?.[key] ?? plan?.[key] ?? fallback);
    dialog.innerHTML = `<form method="dialog" class="planes-form"><header><div><span class="planes-page__eyebrow">${plan ? 'Editar idea' : 'Nueva idea'}</span><h2>${plan ? esc(plan.title) : 'Guardar una idea'}</h2></div><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header><label><span>Título</span><input name="title" required maxlength="140" value="${value('title')}" autofocus></label><label><span>Categoría</span><select name="category_id">${categories.map(category => `<option value="${esc(category.id)}"${(plan?.category_id || 'sin-clasificar') === category.id ? ' selected' : ''}>${esc(category.label || category.name)}</option>`).join('')}</select></label><label><span>Descripción <small>Opcional</small></span><textarea name="description" maxlength="4000">${value('description')}</textarea></label><div class="planes-form__grid"><label><span>Enlace original <small>Opcional</small></span><input name="source_url" type="url" value="${value('source_url')}" placeholder="https://…"></label><label><span>Portada <small>Opcional</small></span><input name="cover_url" type="url" value="${value('cover_url')}" placeholder="https://…"></label><label><span>Presupuesto en céntimos <small>Opcional</small></span><input name="budget_cents" type="number" min="0" step="1" value="${value('budget_cents')}"></label><label><span>Duración en minutos <small>Opcional</small></span><input name="duration_minutes" type="number" min="1" step="1" value="${value('duration_minutes')}"></label><label><span>Ubicación <small>Opcional</small></span><input name="location" maxlength="200" value="${value('location')}"></label><label><span>Casa o fuera</span><select name="place_type"><option value="">Cualquiera</option><option value="casa"${plan?.place_type === 'casa' ? ' selected' : ''}>En casa</option><option value="fuera"${plan?.place_type === 'fuera' ? ' selected' : ''}>Fuera</option></select></label><label><span>Fecha planeada <small>Opcional</small></span><input name="planned_day" type="date" value="${value('planned_day')}"></label></div><label class="planes-check"><input name="is_favorite" type="checkbox"${plan?.is_favorite ? ' checked' : ''}> <span>Guardar como favorita</span></label><label><span>Recuerdo <small>Opcional</small></span><textarea name="memory_text" maxlength="4000" placeholder="Lo que queréis recordar cuando lo hagáis…">${value('memory_text')}</textarea></label><p class="planes-form__error" role="alert"></p><footer><button type="submit" class="btn btn-primary">Guardar idea</button><button type="button" class="btn-soft" data-close>Cancelar</button>${plan ? '<button type="button" class="btn-danger" data-delete>Eliminar</button>' : ''}</footer></form>`;
    page.append(dialog);
    const form = dialog.querySelector('form');
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      data.is_favorite = form.elements.is_favorite.checked;
      data.status = plan?.status || data.status || '';
      const checked = validatePlanInput(data);
      if (!checked.ok) { form.querySelector('[role=alert]').textContent = checked.error; return; }
      form.querySelectorAll('button').forEach(button => { button.disabled = true; });
      try { const result = await savePlan(data, plan); offline = result.offline; plans = plans.filter(item => item.id !== plan?.id && item.id !== result.plan.id).concat(result.plan); close(); paint(); toast(offline ? 'Guardado localmente; se sincronizará al volver.' : 'Idea guardada', 'success'); }
      catch (err) { form.querySelector('[role=alert]').textContent = err.message || 'No se pudo guardar la idea.'; form.querySelectorAll('button').forEach(button => { button.disabled = false; }); }
    });
    form.querySelector('[data-delete]')?.addEventListener('click', async () => { if (!confirm('¿Eliminar esta idea?')) return; await removePlan(plan); close(); selected = null; plans = plans.filter(item => item.id !== plan.id); paint(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.showModal();
    form.elements.title.focus();
  }

  function categoriesDialog() {
    const dialog = document.createElement('dialog'); dialog.className = 'planes-dialog';
    const custom = categories.filter(category => !category.is_default);
    dialog.innerHTML = `<form method="dialog" class="planes-form"><header><div><span class="planes-page__eyebrow">Organización</span><h2>Categorías</h2></div><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header><div class="planes-category-list">${categories.map(category => `<div><span>${esc(category.label || category.name)}</span>${custom.includes(category) ? `<button type="button" class="btn-soft" data-category-delete="${esc(category.id)}">Eliminar</button>` : '<small>Incluida</small>'}</div>`).join('')}</div><label><span>Nueva categoría</span><input name="name" maxlength="60" placeholder="Ej. Escapadas"></label><div class="planes-form__grid"><label><span>Icono</span><input name="icon" maxlength="40" value="spark" placeholder="spark"></label><label><span>Color</span><input name="color" maxlength="40" value="coral" placeholder="coral"></label></div><footer><button type="submit" class="btn btn-primary">Añadir categoría</button><button type="button" class="btn-soft" data-close>Cerrar</button></footer></form>`;
    page.append(dialog);
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
    dialog.querySelectorAll('[data-category-delete]').forEach(button => button.addEventListener('click', async () => { const category = categories.find(item => item.id === button.dataset.categoryDelete); if (!category || !confirm(`¿Eliminar ${category.name}?`)) return; await removeCategory(category); categories = categories.filter(item => item.id !== category.id); close(); paint(); }));
    dialog.querySelector('form').addEventListener('submit', async event => { event.preventDefault(); try { const category = await saveCategory({ name: dialog.querySelector('[name=name]').value, icon: dialog.querySelector('[name=icon]')?.value || 'spark', color: dialog.querySelector('[name=color]')?.value || 'coral', sort_order: categories.length }); categories = [...categories, { ...category, label: category.name, is_default: false }]; close(); paint(); } catch (err) { dialog.querySelector('[name=name]').setCustomValidity(err.message); dialog.querySelector('[name=name]').reportValidity(); } });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); }); dialog.showModal();
  }

  function todayDialog() {
    const dialog = document.createElement('dialog'); dialog.className = 'planes-dialog';
    const candidates = filterPlans(plans, { status: PLAN_STATES.pending });
    dialog.innerHTML = `<div class="planes-form planes-discovery"><header><div><span class="planes-page__eyebrow">Un momento para nosotros</span><h2>¿Qué nos apetece hoy?</h2></div><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header><p>Cuéntame qué os apetece y encontraré una idea pendiente que encaje.</p><fieldset><legend>¿Dónde nos apetece estar?</legend><div class="planes-choice-grid" data-choice-group="place"><button type="button" class="is-selected" data-choice="" aria-pressed="true">Nos da igual</button><button type="button" data-choice="casa" aria-pressed="false">En casa</button><button type="button" data-choice="fuera" aria-pressed="false">Fuera</button></div></fieldset><fieldset><legend>¿Cuánto queremos gastar?</legend><div class="planes-choice-grid" data-choice-group="budget"><button type="button" class="is-selected" data-choice="" aria-pressed="true">Nos da igual</button><button type="button" data-choice="free" aria-pressed="false">Gratis</button><button type="button" data-choice="1500" aria-pressed="false">Hasta 15 €</button><button type="button" data-choice="3000" aria-pressed="false">Hasta 30 €</button></div></fieldset><fieldset><legend>¿Cuánto tiempo tenemos?</legend><div class="planes-choice-grid" data-choice-group="time"><button type="button" class="is-selected" data-choice="" aria-pressed="true">Sin límite</button><button type="button" data-choice="60" aria-pressed="false">Hasta 1 h</button><button type="button" data-choice="120" aria-pressed="false">Hasta 2 h</button></div></fieldset><details class="planes-discovery__advanced"><summary>Más preferencias</summary><div class="planes-form__grid"><label><span>Categoría</span><select data-pick-category><option value="">Cualquiera</option>${categories.map(category => `<option value="${esc(category.id)}">${esc(category.label || category.name)}</option>`).join('')}</select></label><label class="planes-check"><input data-pick-favorite type="checkbox"> <span>Solo favoritas</span></label></div></details><p class="planes-pick-count" data-pick-count role="status"></p><div class="planes-pick-result" data-pick-result><p>Cuando estéis listos, pulsa «Sorpréndenos».</p></div><footer><button type="button" class="btn btn-primary" data-pick>Sorpréndenos ${icon('spark', 15)}</button><button type="button" class="btn-soft" data-close>Cerrar</button></footer></div>`;
    page.append(dialog);
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
    const result = dialog.querySelector('[data-pick-result]');
    const criteria = { place: '', budget: '', time: '', category: '', favorite: false };
    const filteredCandidates = () => candidates.filter(item => {
      const budget = item.budget_cents;
      const minutes = item.duration_minutes;
      const budgetMatches = !criteria.budget || (criteria.budget === 'free' ? budget === 0 : budget != null && budget <= Number(criteria.budget));
      const timeMatches = !criteria.time || (minutes != null && minutes <= Number(criteria.time));
      return (!criteria.category || item.category_id === criteria.category) && (!criteria.place || item.place_type === criteria.place) && budgetMatches && timeMatches && (!criteria.favorite || item.is_favorite);
    });
    const updateCount = () => { const count = filteredCandidates().length; dialog.querySelector('[data-pick-count]').textContent = count ? `${count} ${count === 1 ? 'idea encaja' : 'ideas encajan'} con lo que buscáis.` : 'No hay ideas que encajen todavía.'; };
    const pick = () => { const filtered = filteredCandidates(); const resultPlan = choosePlan(filtered, Math.random, previousSuggestion); previousSuggestion = resultPlan?.id || previousSuggestion; result.innerHTML = resultPlan ? `<article><span class="planes-kicker">Una idea para vosotros</span><h3>${esc(resultPlan.title)}</h3><p>${esc(categoryLabel(categories, resultPlan.category_id))}${resultPlan.budget_cents != null ? ` · ${esc(money(resultPlan.budget_cents))}` : ''}${resultPlan.duration_minutes ? ` · ${esc(duration(resultPlan.duration_minutes))}` : ''}</p><div><button type="button" class="btn-soft" data-open-picked="${esc(resultPlan.id)}">Ver detalle</button><button type="button" class="btn-soft" data-schedule-picked="${esc(resultPlan.id)}">Programar</button><button type="button" class="btn-soft" data-complete-picked="${esc(resultPlan.id)}">Marcar realizada</button><button type="button" class="btn-quiet" data-pick>Probar otro plan</button></div></article>` : '<p class="text-muted">No hay una idea pendiente con esos criterios. Prueba a ampliar alguna respuesta.</p>'; };
    dialog.querySelectorAll('[data-choice-group]').forEach(group => group.addEventListener('click', event => { const button = event.target.closest('[data-choice]'); if (!button) return; const groupName = group.dataset.choiceGroup; criteria[groupName] = button.dataset.choice; group.querySelectorAll('[data-choice]').forEach(item => { const active = item === button; item.classList.toggle('is-selected', active); item.setAttribute('aria-pressed', String(active)); }); updateCount(); }));
    dialog.querySelector('[data-pick-category]').addEventListener('change', event => { criteria.category = event.target.value; updateCount(); });
    dialog.querySelector('[data-pick-favorite]').addEventListener('change', event => { criteria.favorite = event.target.checked; updateCount(); });
    dialog.querySelector('[data-pick]').addEventListener('click', pick);
    dialog.addEventListener('click', async event => { const button = event.target.closest('button'); if (!button) return; if (button.hasAttribute('data-pick')) { pick(); return; } const plan = plans.find(item => item.id === (button.dataset.openPicked || button.dataset.schedulePicked || button.dataset.completePicked)); if (!plan) return; if (button.dataset.openPicked) { close(); router.navigate(`/planes/${plan.id}`); } if (button.dataset.schedulePicked) { const scheduledDay = window.prompt('Fecha para programar (AAAA-MM-DD):', plan.planned_day || new Date().toISOString().slice(0, 10)); if (scheduledDay && /^\d{4}-\d{2}-\d{2}$/.test(scheduledDay)) { close(); editor({ ...plan, planned_day: scheduledDay }); } } if (button.dataset.completePicked) { await savePlan({ ...plan, status: PLAN_STATES.completed }, plan); close(); await load(); } });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); }); updateCount(); dialog.showModal();
  }

  function scheduleDialog(plan) {
    const dialog = document.createElement('dialog');
    dialog.className = 'planes-dialog planes-schedule-dialog';
    dialog.innerHTML = `<form method="dialog" class="planes-form"><header><div><span class="planes-page__eyebrow">Calendario</span><h2>${plan.planned_day ? 'Reprogramar plan' : 'Programar plan'}</h2></div><button type="button" class="icon-btn" data-close aria-label="Cerrar">${icon('x', 18)}</button></header><label><span>Fecha</span><input name="planned_day" type="date" value="${esc(plan.planned_day || '')}" required></label><p class="planes-form__error" role="alert"></p><footer><button type="submit" class="btn btn-primary">Guardar fecha</button><button type="button" class="btn-soft" data-close>Cancelar</button></footer></form>`;
    page.append(dialog);
    const form = dialog.querySelector('form');
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      try {
        const result = await savePlan({ ...plan, planned_day: form.elements.planned_day.value, status: plan.status === PLAN_STATES.completed ? PLAN_STATES.completed : PLAN_STATES.planned }, plan);
        plans = plans.map(item => item.id === plan.id ? result.plan : item);
        close(); paint(); toast(result.offline ? 'Fecha guardada localmente' : 'Plan programado', 'success');
      } catch (error) { form.querySelector('[role=alert]').textContent = error.message || 'No se pudo programar el plan.'; }
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    dialog.showModal();
    form.elements.planned_day.focus();
  }

  async function loadDetailMedia(host) {
    const kind = host.dataset.mediaKind;
    if (kind === 'tiktok') {
      host.innerHTML = `<iframe class="planes-detail__embed" src="https://www.tiktok.com/player/v1/${encodeURIComponent(host.dataset.mediaId)}?controls=1&autoplay=0&description=1&music_info=1" title="Vídeo de TikTok" loading="lazy" allow="fullscreen; encrypted-media; picture-in-picture"></iframe>`;
      return;
    }
    host.innerHTML = `<blockquote class="instagram-media" data-instgrm-permalink="${esc(host.dataset.mediaUrl)}" data-instgrm-version="14"><a href="${esc(host.dataset.mediaUrl)}" target="_blank" rel="noopener noreferrer">Ver publicación en Instagram</a></blockquote>`;
    if (!document.querySelector('script[data-instagram-embed]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.instagram.com/embed.js';
      script.dataset.instagramEmbed = 'true';
      document.head.append(script);
    } else if (window.instgrm?.Embeds?.process) window.instgrm.Embeds.process();
  }

  async function sharePlan(plan) {
    const url = `${window.location.origin}${window.location.pathname}#/planes/${encodeURIComponent(plan.id)}`;
    try {
      if (navigator.share) await navigator.share({ title: plan.title, text: 'Una idea para Tamp', url });
      else { await navigator.clipboard.writeText(url); toast('Enlace copiado', 'success'); }
    } catch (error) { if (error?.name !== 'AbortError') toast('No se pudo compartir el enlace', 'error'); }
  }

  async function load() {
    loading = true; paint();
    try { await flushPlanQueue(); const [categoryData, result] = await Promise.all([listPlanCategories(), listPlans()]); if (disposed) return; categories = categoryData; plans = result.plans; offline = result.offline; error = ''; }
    catch { if (disposed) return; error = 'Planes todavía necesita la migración SQL 053 o una conexión disponible.'; plans = cachedPlans(); }
    loading = false; paint();
    const draft = sharedDraft();
    if (draft && !selected && !shareOpened) { shareOpened = true; editor(null, draft); }
  }

  page.addEventListener('click', async event => {
    const button = event.target.closest('button');
    const cardTarget = event.target.closest('[data-card-open]');
    if (!button && cardTarget && page.contains(cardTarget)) { try { sessionStorage.setItem(PLAN_SCROLL_KEY, String(window.scrollY)); } catch { /* almacenamiento no disponible */ } selected = cardTarget.dataset.cardOpen; router.navigate(`/planes/${selected}`); return; }
    if (!button || !page.contains(button)) return;
    if (button.hasAttribute('data-new') || button.id === 'plansEmptyNew') { editor(); return; }
    if (button.hasAttribute('data-categories')) { categoriesDialog(); return; }
    if (button.hasAttribute('data-today')) { plans.some(plan => plan.status === PLAN_STATES.pending) ? todayDialog() : editor(); return; }
    if (button.dataset.collection) { filters.category = filters.category === button.dataset.collection ? '' : button.dataset.collection; paint(); return; }
    if (button.hasAttribute('data-clear-collection')) { filters.category = ''; paint(); return; }
    if (button.hasAttribute('data-clear-filters')) { filters = { query: '', category: '', status: activeTab, favorite: false }; sort = PLAN_SORTS.recent; paint(); return; }
    if (button.dataset.tab) { activeTab = button.dataset.tab; filters.status = activeTab; paint(); return; }
    if (button.hasAttribute('data-search') || button.hasAttribute('data-filters')) { filterDialog(); return; }
    if (button.dataset.fav) { const plan = plans.find(item => item.id === button.dataset.fav); if (!plan) return; const result = await savePlan({ ...plan, is_favorite: !plan.is_favorite }, plan); plans = plans.map(item => item.id === plan.id ? result.plan : item); paint(); return; }
    if (button.hasAttribute('data-media-play')) { const host = button.closest('[data-media-host]'); if (host) await loadDetailMedia(host); return; }
    if (button.dataset.open) { selected = button.dataset.open; router.navigate(`/planes/${selected}`); return; }
    if (button.dataset.share) { const plan = plans.find(item => item.id === button.dataset.share); if (plan) await sharePlan(plan); return; }
    if (button.dataset.edit) { editor(plans.find(item => item.id === button.dataset.edit)); return; }
    if (button.dataset.editMemory) { editor(plans.find(item => item.id === button.dataset.editMemory)); return; }
    if (button.hasAttribute('data-back')) { selected = null; router.navigate('/planes'); return; }
    if (button.dataset.status) { const plan = plans.find(item => item.id === button.dataset.status); if (!plan) return; const nextStatus = plan.status === PLAN_STATES.completed ? PLAN_STATES.pending : PLAN_STATES.completed; const result = await savePlan({ ...plan, status: nextStatus, planned_day: nextStatus === PLAN_STATES.pending ? null : plan.planned_day }, plan); plans = plans.map(item => item.id === plan.id ? result.plan : item); paint(); return; }
    if (button.dataset.schedule) { const plan = plans.find(item => item.id === button.dataset.schedule); if (plan) scheduleDialog(plan); return; }
    if (button.dataset.scheduleCancel) { const plan = plans.find(item => item.id === button.dataset.scheduleCancel); if (!plan || !confirm('¿Cancelar la fecha de este plan?')) return; const result = await savePlan({ ...plan, planned_day: null, status: plan.status === PLAN_STATES.planned ? PLAN_STATES.pending : plan.status }, plan); plans = plans.map(item => item.id === plan.id ? result.plan : item); paint(); return; }
    if (button.dataset.remove) { const plan = plans.find(item => item.id === button.dataset.remove); if (!plan || !confirm('¿Eliminar esta idea?')) return; await removePlan(plan); plans = plans.filter(item => item.id !== plan.id); selected = null; router.navigate('/planes'); paint(); }
  });
  page.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key) || event.target.closest('button, details')) return;
    const cardTarget = event.target.closest('[data-card-open]');
    if (!cardTarget) return;
    event.preventDefault(); selected = cardTarget.dataset.cardOpen; router.navigate(`/planes/${selected}`);
  });
  unsubscribe = subscribeToPlans(() => { void load(); });
  window.addEventListener('online', load); window.addEventListener('focus', load);
  page.cleanup = () => { disposed = true; unsubscribe(); window.removeEventListener('online', load); window.removeEventListener('focus', load); };
  void load();
  return page;
}
