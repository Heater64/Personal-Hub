import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  distanceMeters,
  filterJourneyPoints,
  journeyMetrics,
  journeyClientId,
} from '../tamp/src/utils/journeys.js';
import { prepareJourney, journeyNotification } from '../tamp/src/utils/journeys.js';

const point = (lat, lng, at, accuracy = 10) => ({ lat, lng, at, accuracy });

test('filters invalid, inaccurate, duplicate and sub-threshold points', () => {
  const points = filterJourneyPoints([
    point(40, -3, '2026-12-01T10:00:00Z'),
    point(40.00001, -3, '2026-12-01T10:00:05Z'),
    point(40.002, -3, '2026-12-01T10:00:10Z', 60),
    point(40.002, -3, '2026-12-01T10:00:11Z'),
    point(91, -3, '2026-12-01T10:00:12Z'),
  ]);
  assert.equal(points.length, 2);
  assert.equal(points[0].at, '2026-12-01T10:00:00.000Z');
  assert.equal(points[1].at, '2026-12-01T10:00:11.000Z');
});

test('calculates route distance and duration without inventing missing metrics', () => {
  const metrics = journeyMetrics([
    point(40, -3, '2026-12-01T10:00:00Z'),
    point(40.002, -3, '2026-12-01T10:02:00Z'),
  ]);
  assert.ok(metrics.distanceM > 100);
  assert.equal(metrics.durationS, 120);
  assert.equal(journeyMetrics([]).distanceM, 0);
  assert.equal(journeyMetrics([]).startedAt, null);
});

test('distance returns null when coordinates are incomplete', () => {
  assert.equal(distanceMeters({ lat: 40 }, { lat: 41, lng: -3 }), null);
});

test('client ids are bounded and empty ids are rejected', () => {
  assert.equal(journeyClientId('  trip-1  '), 'trip-1');
  assert.equal(journeyClientId(''), null);
  assert.equal(journeyClientId('x'.repeat(100)).length, 80);
});

test('prepares only shareable journeys and formats a notification summary', () => {
  const journey = prepareJourney([
    point(40, -3, '2026-12-01T10:00:00Z'),
    point(40.002, -3, '2026-12-01T10:02:00Z'),
  ], 'local-trip');
  assert.equal(journey.client_id, 'local-trip');
  assert.equal(journey.point_count, 2);
  assert.equal(journey.precision_mode, 'precise');
  assert.equal(prepareJourney([point(40, -3, '2026-12-01T10:00:00Z')], 'empty'), null);
  assert.match(journeyNotification({ id: 'trip', distance_m: 1200, duration_s: 120 }).body, /1,2 km/);
});

test('migration protects member visibility and owner-only deletion', async () => {
  const sql = await readFile(new URL('../sql/052_recorridos_compartidos.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.couple_trips/);
  assert.match(sql, /couple_id UUID NOT NULL/);
  assert.match(sql, /UNIQUE \(owner_id, client_id\)/);
  assert.match(sql, /couple_id = public\.current_couple_id\(\)/);
  assert.match(sql, /CREATE POLICY couple_trips_delete_owner[\s\S]*?owner_id = auth\.uid\(\)/);
  assert.match(sql, /deleted_at IS NULL/);
  assert.match(sql, /notification_sent_at TIMESTAMPTZ/);
});

test('native recording reuses the foreground service and exposes explicit stop/discard methods', async () => {
  const service = await readFile(new URL('../android/app/src/main/java/com/heater64/personalhub/DeviceStatusService.java', import.meta.url), 'utf8');
  const plugin = await readFile(new URL('../android/app/src/main/java/com/heater64/personalhub/DeviceStatusPlugin.java', import.meta.url), 'utf8');
  assert.match(service, /static String startJourney\(/);
  assert.match(service, /JOURNEY_MAX_ACCURACY_M/);
  assert.match(service, /recordJourneyLocation\(candidate\)/);
  assert.match(service, /JOURNEY_IDLE_MS/);
  assert.match(service, /journey_pending_uploads/);
  assert.match(service, /postAutomaticJourney/);
  assert.match(plugin, /public void startJourney\(/);
  assert.match(plugin, /public void stopJourney\(/);
  assert.match(plugin, /public void discardJourney\(/);
});

test('journey API only notifies an authenticated owner of an existing journey', async () => {
  const api = await readFile(new URL('../api/journeys.js', import.meta.url), 'utf8');
  assert.match(api, /Authorization/);
  assert.match(api, /\.eq\('owner_id', auth\.user\.id\)/);
  assert.match(api, /journey_shared/);
  assert.match(api, /action === 'share'/);
  assert.match(api, /prepareAutomaticJourney/);
  assert.match(api, /deleted_at/);
  assert.match(api, /notification_sent_at/);
  assert.doesNotMatch(api, /console\.log\([^)]*token/i);
});
