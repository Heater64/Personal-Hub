import { supabase } from './supabase.js';
import { getUserId, getUserPref, setUserPref } from '../utils/userStorage.js';
import { dedupeScheduleRows, normalizeScheduleInput, visibleScheduleRow } from '../utils/schedules.js';

const CACHE = 'schedules.cache';
const QUEUE = 'schedules.queue';

function read(key, fallback) {
  try { return JSON.parse(getUserPref(key, JSON.stringify(fallback))); } catch { return fallback; }
}
function write(key, value) { try { setUserPref(key, JSON.stringify(value)); } catch { /* almacenamiento lleno */ } }
function localId(prefix = 'schedule') { return `local-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function queue(mutation) {
  const next = read(QUEUE, []).filter(item => item.id !== mutation.id);
  next.push({ ...mutation, queued_at: new Date().toISOString() });
  write(QUEUE, next);
}

export const DEFAULT_SCHEDULE_CATEGORIES = Object.freeze([
  { id: 'clases', name: 'Clases', color: 'coral', icon: 'book' },
  { id: 'extraescolares', name: 'Extraescolares', color: 'violet', icon: 'spark' },
  { id: 'estudios', name: 'Estudios', color: 'blue', icon: 'book' },
  { id: 'trabajo', name: 'Trabajo', color: 'gold', icon: 'briefcase' },
  { id: 'deporte', name: 'Deporte', color: 'green', icon: 'activity' },
  { id: 'compromisos', name: 'Compromisos', color: 'rose', icon: 'calendar' },
  { id: 'personales', name: 'Actividades personales', color: 'neutral', icon: 'heart' },
  { id: 'otros', name: 'Otros', color: 'neutral', icon: 'dots' },
]);

export function cachedSchedules() { return dedupeScheduleRows(read(CACHE, [])); }
function pendingCachedSchedules() {
  return cachedSchedules().filter(row => row?.offline_pending || String(row?.id || '').startsWith('local-'));
}

export async function listSchedules() {
  await flushScheduleQueue();
  const { data, error } = await supabase.rpc('visible_schedule_items');
  if (error) {
    // Compatible fallback while the RPC is not deployed yet. RLS still
    // decides which rows the current account may read.
    const direct = await supabase.from('schedules').select('*').is('removed_at', null).order('starts_on').order('start_time');
    if (!direct.error) {
      const viewerId = getUserId() || (await supabase.auth.getUser()).data?.user?.id;
      const schedules = (direct.data || []).map(row => visibleScheduleRow(row, viewerId)).filter(Boolean);
      const pending = pendingCachedSchedules();
      if (!schedules.length && pending.length) return { schedules: pending, offline: true, fallback: true, error };
      const merged = dedupeScheduleRows([...schedules, ...pending.filter(local => !schedules.some(remote => remote.id === local.id))]);
      write(CACHE, merged);
      return { schedules: merged, offline: false, fallback: true, error };
    }
    return { schedules: cachedSchedules(), offline: true, error: direct.error || error };
  }
  const remote = data || [];
  const pending = pendingCachedSchedules();
  if (!remote.length && pending.length) return { schedules: pending, offline: true, error: new Error('El servidor devolvió un horario vacío mientras había cambios pendientes.') };
  const schedules = dedupeScheduleRows([...remote, ...pending.filter(local => !remote.some(item => item.id === local.id))]);
  write(CACHE, schedules);
  return { schedules, offline: false };
}

export async function listCategories() {
  const { data, error } = await supabase.from('schedule_categories').select('*').order('name');
  if (error) return { categories: read('schedules.categories', DEFAULT_SCHEDULE_CATEGORIES), offline: true, error };
  const categories = [...DEFAULT_SCHEDULE_CATEGORIES, ...(data || [])];
  write('schedules.categories', categories);
  return { categories, offline: false };
}

export async function saveCategory(input, original = null) {
  const name = String(input.name || '').trim();
  if (!name || name.length > 60) throw new Error('El nombre de la categoría no es válido.');
  const values = { name, color: String(input.color || 'coral'), icon: String(input.icon || 'calendar') };
  const query = original?.id
    ? supabase.from('schedule_categories').update(values).eq('id', original.id)
    : supabase.from('schedule_categories').insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (error || !data) throw error || new Error('No se pudo guardar la categoría.');
  return data;
}

export async function saveSchedule(input, original = null) {
  const checked = normalizeScheduleInput(input);
  if (!checked.ok) throw new Error(checked.error);
  const values = checked.value;
  const query = original?.id && !String(original.id).startsWith('local-')
    ? supabase.from('schedules').update(values).eq('id', original.id).eq('updated_at', original.updated_at)
    : supabase.from('schedules').insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (!error && data) {
    write(CACHE, cachedSchedules().filter(item => item.id !== original?.id && item.id !== data.id).concat(data));
    return { schedule: data, offline: false };
  }
  const authorId = (await supabase.auth.getUser()).data?.user?.id || getUserId() || null;
  const local = {
    ...values,
    id: original?.id || localId(),
    author_id: original?.author_id || authorId,
    created_at: original?.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    offline_pending: true,
  };
  queue({ op: original ? 'update' : 'create', id: local.id, values: local });
  write(CACHE, cachedSchedules().filter(item => item.id !== local.id).concat(local));
  return { schedule: local, offline: true, error };
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flushScheduleQueue(); });
}

export async function removeSchedule(schedule) {
  if (!schedule?.id) return false;
  if (String(schedule.id).startsWith('local-')) {
    queue({ op: 'delete', id: schedule.id });
    write(CACHE, cachedSchedules().filter(item => item.id !== schedule.id));
    return true;
  }
  const { error } = await supabase.from('schedules').update({ removed_at: new Date().toISOString() }).eq('id', schedule.id).eq('author_id', getUserId());
  if (error) { queue({ op: 'delete', id: schedule.id }); return false; }
  write(CACHE, cachedSchedules().filter(item => item.id !== schedule.id));
  return true;
}

export async function listSeasons() {
  const { data, error } = await supabase.from('schedule_seasons').select('*').order('starts_on');
  return { seasons: data || read('schedules.seasons', []), offline: Boolean(error), error };
}

export async function saveSeason(input, original = null) {
  const values = {
    name: String(input.name || '').trim(),
    starts_on: input.starts_on,
    ends_on: input.ends_on,
    archived_at: input.archived_at || null,
  };
  if (!values.name || !values.starts_on || !values.ends_on || values.ends_on < values.starts_on) throw new Error('La temporada no es válida.');
  const query = original?.id ? supabase.from('schedule_seasons').update(values).eq('id', original.id) : supabase.from('schedule_seasons').insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (error || !data) throw error || new Error('No se pudo guardar la temporada.');
  return data;
}

export async function listAvailability(from, to) {
  const query = supabase.from('schedule_availability').select('*').gte('day', from).lte('day', to).order('day').order('start_time');
  const { data, error } = await query;
  return { availability: data || [], offline: Boolean(error), error };
}

export async function saveAvailability(input, original = null) {
  const values = {
    day: input.day,
    start_time: String(input.start_time || '').slice(0, 5),
    end_time: String(input.end_time || '').slice(0, 5),
    status: input.status === 'unavailable' ? 'unavailable' : 'available',
    note: String(input.note || '').trim().slice(0, 500),
  };
  const query = original?.id ? supabase.from('schedule_availability').update(values).eq('id', original.id) : supabase.from('schedule_availability').insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (error || !data) throw error || new Error('No se pudo guardar la disponibilidad.');
  return data;
}

export async function listScheduleExceptions(scheduleId) {
  const { data, error } = await supabase.from('schedule_exceptions').select('*').eq('schedule_id', scheduleId).order('day');
  return { exceptions: data || [], offline: Boolean(error), error };
}

export async function saveScheduleException(input, original = null) {
  const values = {
    schedule_id: input.schedule_id,
    day: input.day,
    kind: ['cancelled', 'moved', 'extra'].includes(input.kind) ? input.kind : 'cancelled',
    start_time: input.start_time || null,
    end_time: input.end_time || null,
    title: input.title ? String(input.title).trim().slice(0, 140) : null,
  };
  const query = original?.id
    ? supabase.from('schedule_exceptions').update(values).eq('id', original.id)
    : supabase.from('schedule_exceptions').insert(values);
  const { data, error } = await query.select('*').maybeSingle();
  if (error || !data) throw error || new Error('No se pudo guardar la excepción.');
  return data;
}

export function subscribeToSchedules(onChange) {
  let channel;
  try {
    channel = supabase.channel('ph-schedules-sync').on('postgres_changes', { event: '*', schema: 'public', table: 'schedules' }, onChange).subscribe();
  } catch { /* la recarga al volver a foco cubre clientes sin realtime */ }
  return () => { if (channel) supabase.removeChannel(channel); };
}

export async function flushScheduleQueue() {
  const queueItems = read(QUEUE, []);
  const remaining = [];
  let flushed = 0;
  for (const item of queueItems) {
    try {
      if (item.op === 'delete') {
        const { error } = await supabase.from('schedules').update({ removed_at: new Date().toISOString() }).eq('id', item.id);
        if (error) throw error;
      } else {
        const { id: _id, author_id: _author, created_at: _created, updated_at: _updated, offline_pending: _pending, ...payload } = item.values;
        const query = item.op === 'update' ? supabase.from('schedules').update(payload).eq('id', item.id) : supabase.from('schedules').insert(payload);
        const { error } = await query;
        if (error) throw error;
      }
      flushed++;
    } catch { remaining.push(item); }
  }
  write(QUEUE, remaining);
  return { flushed, pending: remaining.length };
}

