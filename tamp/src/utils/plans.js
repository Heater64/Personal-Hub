export const PLAN_KIND = 'plan';

export const PLAN_STATES = Object.freeze({
  pending: 'pendiente',
  planned: 'planeada',
  completed: 'realizada',
});

export const PLAN_CATEGORIES = Object.freeze([
  { id: 'lugares', label: 'Lugares', icon: 'map', color: 'coral' },
  { id: 'videos-pareja', label: 'Vídeos de pareja', icon: 'camera', color: 'violet' },
  { id: 'citas', label: 'Citas y planes', icon: 'heart', color: 'rose' },
  { id: 'compras', label: 'Compras', icon: 'bag', color: 'gold' },
  { id: 'comida', label: 'Comida', icon: 'coffee', color: 'green' },
  { id: 'actividades', label: 'Actividades', icon: 'spark', color: 'blue' },
  { id: 'sin-clasificar', label: 'Sin clasificar', icon: 'inbox', color: 'neutral' },
]);

export const PLAN_SORTS = Object.freeze({
  recent: 'recientes',
  oldest: 'antiguos',
  planned: 'fecha',
  alphabetical: 'alfabetico',
});

const PLATFORM_RULES = [
  ['tiktok', /(^|\.)tiktok\.com$/i],
  ['instagram', /(^|\.)instagram\.com$/i],
  ['youtube', /(^|\.)youtube\.com$|(^|\.)youtu\.be$/i],
];

export function normalizePlanUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function platformFromUrl(value) {
  const normalized = normalizePlanUrl(value);
  if (!normalized) return null;
  const host = new URL(normalized).hostname.replace(/^www\./i, '');
  return PLATFORM_RULES.find(([, rule]) => rule.test(host))?.[0] || 'web';
}

export function planStatusForDate(plannedDay, currentState = PLAN_STATES.pending) {
  if (currentState === PLAN_STATES.completed) return PLAN_STATES.completed;
  return plannedDay ? PLAN_STATES.planned : PLAN_STATES.pending;
}

export function validatePlanInput(input = {}) {
  const title = String(input.title || '').trim();
  if (!title) return { ok: false, error: 'El título es obligatorio.' };
  if (title.length > 140) return { ok: false, error: 'El título no puede superar 140 caracteres.' };

  const sourceUrl = normalizePlanUrl(input.source_url);
  if (input.source_url && !sourceUrl) return { ok: false, error: 'El enlace no es válido.' };

  const budget = input.budget_cents === '' || input.budget_cents == null
    ? null
    : Number(input.budget_cents);
  if (budget != null && (!Number.isInteger(budget) || budget < 0)) {
    return { ok: false, error: 'El presupuesto no es válido.' };
  }

  const duration = input.duration_minutes === '' || input.duration_minutes == null
    ? null
    : Number(input.duration_minutes);
  if (duration != null && (!Number.isInteger(duration) || duration <= 0)) {
    return { ok: false, error: 'La duración no es válida.' };
  }

  const plannedDay = input.planned_day || null;
  if (plannedDay && !/^\d{4}-\d{2}-\d{2}$/.test(plannedDay)) {
    return { ok: false, error: 'La fecha planeada no es válida.' };
  }

  const state = planStatusForDate(plannedDay, input.status);
  return {
    ok: true,
    value: {
      title,
      category_id: String(input.category_id || 'sin-clasificar'),
      description: String(input.description || '').trim().slice(0, 4000),
      source_url: sourceUrl,
      source_platform: sourceUrl ? platformFromUrl(sourceUrl) : null,
      cover_url: normalizePlanUrl(input.cover_url) || '',
      budget_cents: budget,
      duration_minutes: duration,
      location: String(input.location || '').trim().slice(0, 200),
      place_type: ['casa', 'fuera'].includes(input.place_type) ? input.place_type : null,
      planned_day: plannedDay,
      status: state,
      is_favorite: input.is_favorite === true || input.is_favorite === 'true',
      memory_text: String(input.memory_text || '').trim().slice(0, 4000),
    },
  };
}

export function filterPlans(plans, filters = {}) {
  const query = String(filters.query || '').trim().toLocaleLowerCase();
  return (Array.isArray(plans) ? plans : []).filter(plan => {
    if (filters.category && plan.category_id !== filters.category) return false;
    if (filters.status && plan.status !== filters.status) return false;
    if (filters.favorite && !plan.is_favorite) return false;
    if (filters.placeType && plan.place_type !== filters.placeType) return false;
    if (query && ![plan.title, plan.description, plan.location, plan.source_platform]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase()
      .includes(query)) return false;
    return true;
  });
}

export function sortPlans(plans, sort = PLAN_SORTS.recent) {
  return [...(Array.isArray(plans) ? plans : [])].sort((a, b) => {
    if (sort === PLAN_SORTS.alphabetical) return String(a.title).localeCompare(String(b.title), 'es');
    if (sort === PLAN_SORTS.planned) return String(a.planned_day || '9999').localeCompare(String(b.planned_day || '9999'));
    if (sort === PLAN_SORTS.oldest) return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

export function planMetrics(plans) {
  const list = Array.isArray(plans) ? plans : [];
  return {
    total: list.length,
    pending: list.filter(plan => plan.status === PLAN_STATES.pending).length,
    planned: list.filter(plan => plan.status === PLAN_STATES.planned).length,
    completed: list.filter(plan => plan.status === PLAN_STATES.completed).length,
  };
}

export function choosePlan(plans, random = Math.random, previousId = null) {
  const eligible = (Array.isArray(plans) ? plans : []).filter(plan => plan.status === PLAN_STATES.pending);
  if (!eligible.length) return null;
  const withoutPrevious = eligible.length > 1 ? eligible.filter(plan => plan.id !== previousId) : eligible;
  return withoutPrevious[Math.min(withoutPrevious.length - 1, Math.floor(random() * withoutPrevious.length))];
}

export function sharePayloadFrom(value = {}) {
  const url = normalizePlanUrl(value.url || value.text || '');
  return {
    source_url: url,
    source_platform: platformFromUrl(url),
    title: String(value.title || '').trim().slice(0, 140),
    cover_url: normalizePlanUrl(value.cover_url || '') || '',
  };
}
