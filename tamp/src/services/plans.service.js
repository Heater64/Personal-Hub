import { supabase } from './supabase.js';
import { getUserId, getUserPref, setUserPref } from '../utils/userStorage.js';
import {
  PLAN_CATEGORIES,
  PLAN_STATES,
  validatePlanInput,
} from '../utils/plans.js';

const PLANS_TABLE = 'couple_plans';
const CATEGORIES_TABLE = 'couple_plan_categories';
const CACHE_KEY = 'plans.cache';
const QUEUE_KEY = 'plans.queue';

function readLocal(key, fallback) {
  try { return JSON.parse(getUserPref(key, JSON.stringify(fallback))); }
  catch { return fallback; }
}

function writeLocal(key, value) {
  try { setUserPref(key, JSON.stringify(value)); } catch { /* cuota o privacidad local */ }
}

function localId() {
  return `local-plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function queueMutation(mutation) {
  const queue = readLocal(QUEUE_KEY, []);
  const same = item => item.id === mutation.id;
  const withoutSame = queue.filter(item => !same(item));
  // Un borrado cancela una creación local aún no sincronizada; una edición
  // reemplaza la mutación anterior del mismo plan.
  if (mutation.op === 'delete' && queue.some(item => item.id === mutation.id && item.op === 'create')) {
    writeLocal(QUEUE_KEY, withoutSame);
    return;
  }
  withoutSame.push({ ...mutation, queued_at: new Date().toISOString() });
  writeLocal(QUEUE_KEY, withoutSame);
}

function cachePlans(plans) {
  writeLocal(CACHE_KEY, plans);
  return plans;
}

function mergeQueuedPlans(remote) {
  const queued = readLocal(QUEUE_KEY, []);
  const localCreates = queued.filter(item => item.op === 'create').map(item => item.values);
  const deleted = new Set(queued.filter(item => item.op === 'delete').map(item => item.id));
  const updates = new Map(queued.filter(item => item.op === 'update').map(item => [item.id, item.values]));
  const merged = (Array.isArray(remote) ? remote : [])
    .filter(plan => !deleted.has(plan.id))
    .map(plan => updates.has(plan.id) ? { ...plan, ...updates.get(plan.id) } : plan);
  return [...localCreates, ...merged];
}

export function defaultPlanCategories() {
  return PLAN_CATEGORIES.map(category => ({ ...category, is_default: true }));
}

export function cachedPlans() {
  return readLocal(CACHE_KEY, []);
}

export function cachedCategories() {
  return readLocal('plans.categories.cache', defaultPlanCategories());
}

export async function listPlanCategories() {
  const { data, error } = await supabase
    .from(CATEGORIES_TABLE)
    .select('id, name, icon, color, sort_order, created_at, updated_at')
    .order('sort_order')
    .order('name');
  if (error) {
    const fallback = cachedCategories();
    if (fallback.length) return fallback;
    throw error;
  }
  const categories = [...defaultPlanCategories(), ...(data || []).map(item => ({ ...item, is_default: false }))];
  writeLocal('plans.categories.cache', categories);
  return categories;
}

export async function listPlans() {
  const { data, error } = await supabase
    .from(PLANS_TABLE)
    .select('*')
    .is('removed_at', null)
    .order('created_at', { ascending: false });
  if (error) {
    const fallback = cachedPlans();
    if (fallback.length) return { plans: mergeQueuedPlans(fallback), offline: true };
    throw error;
  }
  const plans = cachePlans(mergeQueuedPlans(data || []));
  return { plans, offline: false };
}

export async function savePlan(input, original = null) {
  const checked = validatePlanInput(input);
  if (!checked.ok) throw new Error(checked.error);
  const values = checked.value;
  if (values.status === PLAN_STATES.completed && !input.completed_at) {
    values.completed_at = new Date().toISOString();
  }
  if (values.status !== PLAN_STATES.completed) values.completed_at = null;

  const query = original?.id && !String(original.id).startsWith('local-plan-')
    ? supabase.from(PLANS_TABLE).update(values).eq('id', original.id).eq('updated_at', original.updated_at)
    : supabase.from(PLANS_TABLE).insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (!error && data) {
    cachePlans(cachedPlans().filter(item => item.id !== original?.id && item.id !== data.id).concat(data));
    return { plan: data, offline: false };
  }

  // Offline-first: the user-authored value remains visible and is retried once
  // the app comes back online. The queue is scoped to the current account.
  const local = {
    ...values,
    ...(original || {}),
    id: original?.id || localId(),
    author_id: original?.author_id || getUserId(),
    created_at: original?.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    offline_pending: true,
  };
  const isLocal = String(local.id).startsWith('local-plan-');
  queueMutation({ op: isLocal ? 'create' : 'update', id: local.id, values: local });
  cachePlans(cachedPlans().filter(item => item.id !== local.id).concat(local));
  return { plan: local, offline: true, error };
}

export async function removePlan(plan) {
  if (!plan?.id) return false;
  if (String(plan.id).startsWith('local-plan-')) {
    queueMutation({ op: 'delete', id: plan.id });
    cachePlans(cachedPlans().filter(item => item.id !== plan.id));
    return true;
  }
  const { error } = await supabase.from(PLANS_TABLE).update({ removed_at: new Date().toISOString() }).eq('id', plan.id);
  if (error) {
    queueMutation({ op: 'delete', id: plan.id });
    cachePlans(cachedPlans().filter(item => item.id !== plan.id));
    return true;
  }
  cachePlans(cachedPlans().filter(item => item.id !== plan.id));
  return true;
}

export async function saveCategory(input, original = null) {
  const name = String(input.name || '').trim();
  if (!name || name.length > 60) throw new Error('El nombre de la categoría no es válido.');
  const values = { name, icon: String(input.icon || 'spark'), color: String(input.color || 'coral'), sort_order: Number(input.sort_order) || 0 };
  const query = original?.id
    ? supabase.from(CATEGORIES_TABLE).update(values).eq('id', original.id).eq('updated_at', original.updated_at)
    : supabase.from(CATEGORIES_TABLE).insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (error || !data) throw error || new Error('No se pudo guardar la categoría.');
  const next = cachedCategories().filter(item => item.id !== data.id).concat({ ...data, is_default: false });
  writeLocal('plans.categories.cache', next);
  return data;
}

export async function removeCategory(category) {
  if (!category?.id || category.is_default) return false;
  const { error: moveError } = await supabase.from(PLANS_TABLE).update({ category_id: 'sin-clasificar' }).eq('category_id', category.id);
  if (moveError) throw moveError;
  const { error } = await supabase.from(CATEGORIES_TABLE).delete().eq('id', category.id);
  if (error) throw error;
  writeLocal('plans.categories.cache', cachedCategories().filter(item => item.id !== category.id));
  return true;
}

export async function flushPlanQueue() {
  const queue = readLocal(QUEUE_KEY, []);
  if (!queue.length) return { flushed: 0 };
  const remaining = [];
  let flushed = 0;
  for (const item of queue) {
    try {
      if (item.op === 'delete') {
        const { error } = await supabase.from(PLANS_TABLE).update({ removed_at: new Date().toISOString() }).eq('id', item.id);
        if (error) throw error;
      } else if (item.op === 'update') {
        const { id: _id, author_id: _author, couple_id: _couple, created_at: _created,
          updated_at: _updated, offline_pending: _pending, ...payload } = item.values;
        const { error } = await supabase.from(PLANS_TABLE).update(payload).eq('id', item.id);
        if (error) throw error;
      } else {
        const { id: localIdValue, author_id: _author, couple_id: _couple, created_at: _created,
          updated_at: _updated, offline_pending: _pending, ...payload } = item.values;
        const { data, error } = await supabase.from(PLANS_TABLE).insert(payload).select('*').single();
        if (error) throw error;
        cachePlans(cachedPlans().filter(plan => plan.id !== localIdValue && plan.id !== data.id).concat(data));
      }
      flushed++;
    } catch { remaining.push(item); }
  }
  writeLocal(QUEUE_KEY, remaining);
  return { flushed, pending: remaining.length };
}

export function subscribeToPlans(onChange) {
  let channel;
  try {
    channel = supabase
      .channel('ph-plans-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: PLANS_TABLE }, onChange)
      .subscribe();
  } catch { /* la recarga al volver a foco cubre clientes sin realtime */ }
  return () => { if (channel) supabase.removeChannel(channel); };
}
