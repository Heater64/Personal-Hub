import { createClient } from '@supabase/supabase-js';
import { sendFcmToTokens, fcmConfigured } from './_fcm.js';

const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_POINT_ACCURACY_M = 50;
const MIN_POINT_DISTANCE_M = 150;
const MAX_POINTS = 5000;

function supabaseAdmin() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function authenticate(req, res) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s*/i, '');
  if (!token) { res.status(401).json({ error: 'Missing Authorization header' }); return null; }
  const db = supabaseAdmin();
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) { res.status(401).json({ error: 'Invalid or expired session' }); return null; }
  const { data: profile } = await db.from('profiles').select('enabled').eq('id', user.id).maybeSingle();
  if (profile?.enabled === false) { res.status(403).json({ error: 'Forbidden: account disabled' }); return null; }
  return { db, user };
}

async function notifyPartner(db, ownerId, journey) {
  if (!fcmConfigured()) return 0;
  const { data: membership } = await db.from('couple_members').select('couple_id').eq('user_id', ownerId).maybeSingle();
  if (!membership?.couple_id) return 0;
  const { data: members } = await db.from('couple_members').select('user_id').eq('couple_id', membership.couple_id).neq('user_id', ownerId);
  const ids = (members || []).map(row => row.user_id).filter(Boolean);
  if (!ids.length) return 0;
  const { data: tokens } = await db.from('push_tokens').select('token').in('user_id', ids).eq('enabled', true);
  const values = (tokens || []).map(row => row.token).filter(Boolean);
  if (!values.length) return 0;
  const minutes = Math.max(1, Math.round(Number(journey.duration_s || 0) / 60));
  const km = (Number(journey.distance_m || 0) / 1000).toFixed(Number(journey.distance_m) >= 10000 ? 0 : 1).replace('.', ',');
  const result = await sendFcmToTokens(values, {
    type: 'journey_shared',
    title: 'Recorrido compartido',
    body: `${km} km · ${minutes} min. Ábrelo en Inicio.`,
    data: { type: 'journey_shared', journey_id: journey.id, url: `/?trip_id=${journey.id}`, tag: `journey-${journey.id}` },
  });
  return Number(result?.sent) || 0;
}

function normalizePoint(point) {
  const lat = Number(point?.lat);
  const lng = Number(point?.lng);
  const at = Date.parse(point?.at || '');
  const accuracy = point?.accuracy == null ? null : Number(point.accuracy);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) return null;
  if (!Number.isFinite(at) || accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > MAX_POINT_ACCURACY_M)) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), at: new Date(at).toISOString(), ...(accuracy == null ? {} : { accuracy: Math.round(accuracy) }) };
}

function distanceMeters(a, b) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function prepareAutomaticJourney(body) {
  const raw = Array.isArray(body?.points) ? body.points.slice(0, MAX_POINTS) : [];
  const points = raw.map(normalizePoint).filter(Boolean).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const filtered = [];
  for (const point of points) {
    const previous = filtered.at(-1);
    if (previous && Date.parse(point.at) <= Date.parse(previous.at)) continue;
    if (!previous || distanceMeters(previous, point) >= MIN_POINT_DISTANCE_M) filtered.push(point);
  }
  if (filtered.length < 2) return null;
  const startedAt = filtered[0].at;
  const endedAt = filtered.at(-1).at;
  let distance = 0;
  for (let index = 1; index < filtered.length; index += 1) distance += distanceMeters(filtered[index - 1], filtered[index]);
  return {
    client_id: String(body?.client_id || '').trim().slice(0, 80),
    started_at: startedAt,
    ended_at: endedAt,
    duration_s: Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000)),
    distance_m: Math.round(distance),
    points: filtered,
    point_count: filtered.length,
    precision_mode: 'precise',
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const auth = await authenticate(req, res);
  if (!auth) return;
  const { action, journey_id: journeyId } = req.body || {};
  if (action === 'share') {
    const journey = prepareAutomaticJourney(req.body);
    if (!journey?.client_id || journey.client_id.length > 80) return res.status(400).json({ error: 'Invalid automatic journey' });
    const { data: membership } = await auth.db.from('couple_members').select('couple_id').eq('user_id', auth.user.id).maybeSingle();
    if (!membership?.couple_id) return res.status(409).json({ error: 'Couple not available' });
    const { data: previous } = await auth.db.from('couple_trips').select('id, notification_sent_at').eq('owner_id', auth.user.id).eq('client_id', journey.client_id).is('deleted_at', null).maybeSingle();
    const { data: saved, error } = await auth.db.from('couple_trips').upsert({ ...journey, couple_id: membership.couple_id, owner_id: auth.user.id }, { onConflict: 'owner_id,client_id' }).select('id, owner_id, duration_s, distance_m, notification_sent_at').single();
    if (error) { console.error('[api/journeys] automatic journey save failed:', error.message); return res.status(500).json({ error: 'Could not save journey' }); }
    if (previous?.notification_sent_at) return res.status(200).json({ success: true, id: saved.id, sent: 0, duplicate: true });
    try {
      const sent = await notifyPartner(auth.db, auth.user.id, saved);
      if (sent > 0) await auth.db.from('couple_trips').update({ notification_sent_at: new Date().toISOString() }).eq('id', saved.id).eq('owner_id', auth.user.id);
      return res.status(200).json({ success: true, id: saved.id, sent });
    } catch (error) {
      console.error('[api/journeys] automatic notification failed:', error.message);
      return res.status(200).json({ success: true, id: saved.id, sent: 0, pending: true });
    }
  }
  if (action !== 'notify' || typeof journeyId !== 'string' || !UUID_RE.test(journeyId)) return res.status(400).json({ error: 'Invalid journey request' });
  const { data: journey, error } = await auth.db.from('couple_trips')
    .select('id, owner_id, duration_s, distance_m')
    .eq('id', journeyId).eq('owner_id', auth.user.id).is('deleted_at', null).maybeSingle();
  if (error) { console.error('[api/journeys] lookup failed:', error.message); return res.status(500).json({ error: 'Could not load journey' }); }
  if (!journey) return res.status(404).json({ error: 'Journey not found' });
  try {
    const sent = await notifyPartner(auth.db, auth.user.id, journey);
    return res.status(200).json({ success: true, sent });
  } catch (error) {
    console.error('[api/journeys] notification failed:', error.message);
    return res.status(200).json({ success: true, sent: 0, pending: true });
  }
}
