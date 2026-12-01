/* Recorridos compartidos: reglas puras para puntos, métricas e idempotencia. */

export const MAX_POINT_ACCURACY_M = 50;
export const MIN_POINT_DISTANCE_M = 150;

function finite(value) {
  return Number.isFinite(Number(value));
}

export function normalizeJourneyPoint(point) {
  const lat = Number(point?.lat ?? point?.latitude);
  const lng = Number(point?.lng ?? point?.longitude);
  const at = Date.parse(point?.at || point?.timestamp || '');
  const accuracy = point?.accuracy == null ? null : Number(point.accuracy);
  if (!finite(lat) || lat < -90 || lat > 90 || !finite(lng) || lng < -180 || lng > 180) return null;
  if (!Number.isFinite(at) || (accuracy != null && (!finite(accuracy) || accuracy < 0))) return null;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    at: new Date(at).toISOString(),
    ...(accuracy == null ? {} : { accuracy: Math.round(accuracy) }),
  };
}

export function distanceMeters(a, b) {
  if (!a || !b || !finite(a.lat) || !finite(a.lng) || !finite(b.lat) || !finite(b.lng)) return null;
  const rad = value => (Number(value) * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function filterJourneyPoints(points, { maxAccuracy = MAX_POINT_ACCURACY_M, minDistance = MIN_POINT_DISTANCE_M } = {}) {
  const normalized = (Array.isArray(points) ? points : [])
    .map(normalizeJourneyPoint)
    .filter(Boolean)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const result = [];
  for (const point of normalized) {
    if (point.accuracy != null && point.accuracy > maxAccuracy) continue;
    const previous = result.at(-1);
    if (previous && Date.parse(point.at) <= Date.parse(previous.at)) continue;
    if (!previous || distanceMeters(previous, point) >= minDistance) result.push(point);
  }
  return result;
}

export function journeyMetrics(points) {
  const filtered = filterJourneyPoints(points, { minDistance: 0 });
  let distance = 0;
  for (let index = 1; index < filtered.length; index += 1) {
    distance += distanceMeters(filtered[index - 1], filtered[index]) || 0;
  }
  const first = filtered[0];
  const last = filtered.at(-1);
  return {
    points: filtered,
    pointCount: filtered.length,
    distanceM: Math.round(distance),
    startedAt: first?.at || null,
    endedAt: last?.at || null,
    durationS: first && last ? Math.max(0, Math.round((Date.parse(last.at) - Date.parse(first.at)) / 1000)) : 0,
  };
}

export function journeyClientId(value) {
  const clean = String(value || '').trim();
  return clean.slice(0, 80) || null;
}

export function prepareJourney(points, clientId, precisionMode = 'precise') {
  const metrics = journeyMetrics(filterJourneyPoints(points));
  const id = journeyClientId(clientId);
  if (!id || metrics.pointCount < 2 || !metrics.startedAt || !metrics.endedAt) return null;
  return {
    client_id: id,
    started_at: metrics.startedAt,
    ended_at: metrics.endedAt,
    duration_s: metrics.durationS,
    distance_m: metrics.distanceM,
    points: metrics.points,
    point_count: metrics.pointCount,
    precision_mode: precisionMode === 'precise' ? 'precise' : 'precise',
  };
}

export function journeyNotification(journey) {
  const distance = Number(journey?.distance_m);
  const duration = Number(journey?.duration_s);
  const km = Number.isFinite(distance) ? (distance / 1000).toFixed(distance >= 10000 ? 0 : 1).replace('.', ',') : null;
  const minutes = Number.isFinite(duration) && duration >= 0 ? Math.round(duration / 60) : null;
  return {
    id: `journey-${journey?.id || journey?.client_id || ''}`,
    journeyId: journey?.id || null,
    title: 'Recorrido compartido',
    body: [km ? `${km} km` : null, minutes ? `${minutes} min` : null].filter(Boolean).join(' · ') || 'Hay un recorrido para ti.',
    createdAt: journey?.shared_at || journey?.created_at || Date.now(),
    read: false,
    kind: 'journey',
  };
}
