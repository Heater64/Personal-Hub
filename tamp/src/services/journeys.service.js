import { supabase } from './supabase.js';
import { getUserId } from '../utils/userStorage.js';
import { prepareJourney } from '../utils/journeys.js';

const TABLE = 'couple_trips';

function currentUserId() {
  return getUserId() || null;
}

export async function listSharedJourneys(limit = 40) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('id, couple_id, owner_id, started_at, ended_at, duration_s, distance_m, points, point_count, precision_mode, shared_at, created_at')
    .order('shared_at', { ascending: false })
    .limit(Math.min(Math.max(Number(limit) || 40, 1), 100));
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function shareJourney(points, clientId) {
  const userId = currentUserId();
  const journey = prepareJourney(points, clientId);
  if (!userId) throw new Error('session-required');
  if (!journey) throw new Error('journey-needs-two-valid-points');

  const { data: coupleId, error: coupleError } = await supabase.rpc('current_couple_id');
  if (coupleError || !coupleId) throw new Error('couple-required');

  const { data, error } = await supabase
    .from(TABLE)
    .upsert({ ...journey, couple_id: coupleId, owner_id: userId }, { onConflict: 'owner_id,client_id' })
    .select('id, owner_id, started_at, ended_at, duration_s, distance_m, points, point_count, precision_mode, shared_at')
    .single();
  if (error) throw error;

  // El push no es la fuente de verdad: si falla, la tarjeta sigue apareciendo
  // al abrir Inicio y puede reintentarse sin duplicar la fila.
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (token) {
      await fetch('/api/journeys', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'notify', journey_id: data.id }),
      });
    }
  } catch { /* el recorrido compartido no depende del transporte push */ }
  return data;
}

export async function deleteJourney(journeyId) {
  if (!journeyId) return false;
  const { error } = await supabase.from(TABLE).delete().eq('id', journeyId).eq('owner_id', currentUserId());
  if (error) throw error;
  return true;
}

