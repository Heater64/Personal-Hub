import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { performLocationRefresh } from '../tamp/src/services/location-refresh.js';

const source = (await readFile(new URL('../tamp/src/services/location.service.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '')
  .replace(/\bexport (?=(?:async )?function|const)/g, '')
  .replaceAll("import('@capacitor/geolocation')", 'Promise.resolve(geoModule)');
const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const fix = timestamp => ({ timestamp, coords: { latitude: 40, longitude: -3, accuracy: 30 } });

function harness({ native = false, permission, webPermission = 'granted', position, nativeError, coupleError = false } = {}) {
  const writes = [];
  const reads = [];
  let webReads = 0;
  const oldAt = new Date(Date.now() - 5 * 86400000).toISOString();
  const recentAt = new Date().toISOString();
  const document = new EventTarget();
  document.visibilityState = 'visible';
  const context = vm.createContext({
    console, Date, Number, Map, Set, Promise, document,
    setInterval: () => 1, clearInterval() {},
    setTimeout: fn => { queueMicrotask(fn); return 1; }, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} },
    isNative: () => native, getUserPref: (_key, fallback) => fallback,
    deviceFactsSnapshot: () => ({}), onDeviceStatus: () => () => {},
    performLocationRefresh,
    geoModule: { Geolocation: {
      checkPermissions: async () => permission || { location: 'granted', coarseLocation: 'granted' },
      getCurrentPosition: async () => { if (nativeError) throw nativeError; return fix(Date.now()); },
    } },
    navigator: {
      permissions: { query: async () => ({ state: webPermission }) },
      geolocation: { getCurrentPosition(resolve) { webReads++; if (position) position(resolve); else resolve(fix(Date.now())); } },
    },
    fetch: async () => ({ ok: true, json: async () => ({ sent: 1 }) }),
    supabase: {
      auth: { getSession: async () => ({ data: { session: { access_token: 'fixture' } } }) },
      from(table) {
        const query = {
          select() { reads.push(table); return query; }, eq() { return query; }, neq() { return query; },
          order() { return query; }, limit() { return query; }, maybeSingle() { return query; },
          upsert(row) { writes.push({ table, row }); return Promise.resolve({ error: null }); },
          then(resolve, reject) {
            const data = table === 'couple_members' ? { couple_id: 'fixture-couple' }
              : table === 'couple_locations' ? [{ user_id: 'partner', location_at: recentAt, data: { lat: 41, lng: -4, at: recentAt } }]
                : [{ user_id: 'partner', data: { lat: 39, lng: -2, at: oldAt } }];
            return Promise.resolve({ data: coupleError ? null : data, error: coupleError ? new Error('network') : null }).then(resolve, reject);
          },
        };
        return query;
      },
      channel() { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
      removeChannel() {},
    },
  });
  vm.runInContext(source, context);
  return { context, writes, reads, webReads: () => webReads, oldAt, recentAt };
}

test('Android approximate permission is usable without asking for precise access', async () => {
  const { context, webReads } = harness({ native: true, permission: { location: 'denied', coarseLocation: 'granted' } });
  assert.equal(await context.locationPermissionState(), 'granted');
  const result = await context.currentPosition({ fresh: true });
  assert.equal(result.coords.latitude, 40);
  assert.equal(result.locationPrecision, 'approximate');
  assert.equal(webReads(), 0);
});

test('native GPS timeout stays a timeout and does not silently fall back to the WebView', async () => {
  const { context, webReads } = harness({ native: true, nativeError: { code: 'OS-PLUG-GLOC-0010' } });
  await assert.rejects(context.currentPosition({ fresh: true }), error => error.code === 3);
  assert.equal(webReads(), 0);
});

test('the first partner read waits for membership instead of showing the obsolete legacy row', async () => {
  const { context, reads, recentAt } = harness();
  context.startLocationSharing({ userId: 'self', isAdmin: true });
  const partner = await context.fetchPartnerLocation();
  assert.equal(partner.at, recentAt);
  assert.ok(!reads.includes('user_progress'));
  context.stopLocationSharing();
});

test('a failed membership lookup never writes coordinates to the legacy destination', async () => {
  const { context, writes } = harness({ coupleError: true });
  context.startLocationSharing({ userId: 'self', isAdmin: true });
  await settle();
  assert.equal(writes.length, 0);
  context.stopLocationSharing();
});

test('GPS sample time is preserved separately from upload time', async () => {
  const timestamp = Date.now() - 45000;
  const { context, writes } = harness({ position: resolve => resolve(fix(timestamp)) });
  context.startLocationSharing({ userId: 'self' });
  await settle();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].row.location_at, new Date(timestamp).toISOString());
  assert.equal(writes[0].row.data.location_at, new Date(timestamp).toISOString());
  assert.equal(context.fetchMyLocation().at, new Date(timestamp).toISOString());
  context.stopLocationSharing();
});

test('an explicit map refresh asks for a not-yet-granted browser permission', async () => {
  const { context, webReads, writes } = harness({ webPermission: 'prompt' });
  context.startLocationSharing({ userId: 'self' });
  await settle();
  // Abrir el mapa o entrar en Inicio no debe abrir el diálogo por su cuenta.
  assert.equal(webReads(), 0);

  const skipped = await context.refreshBothLocations();
  assert.equal(skipped.reason, 'prompt');
  assert.equal(webReads(), 0);

  // El botón «Actualizar» sí lleva un gesto de la persona: puede preguntar.
  const refreshed = await context.refreshBothLocations(undefined, { promptOwn: true });
  assert.equal(webReads(), 1);
  assert.equal(refreshed.ownUpdated, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].row.data.sharing, true);
  context.stopLocationSharing();
});

test('a five-day-old GPS fix is not uploaded as a successful current update', async () => {
  const { context, writes } = harness({ position: resolve => resolve(fix(Date.now() - 5 * 86400000)) });
  context.startLocationSharing({ userId: 'self' });
  await settle();
  assert.equal(writes.length, 0);
  assert.equal(context.fetchMyLocation(), null);
  context.stopLocationSharing();
});

test('the map receives an own GPS fix that arrives after its first partner read', async () => {
  let release;
  const { context } = harness({ position: resolve => { release = resolve; } });
  const updates = [];
  context.startLocationSharing({ userId: 'self' });
  const off = context.watchDistance(model => updates.push(model));
  await settle();
  assert.equal(updates.at(-1)?.me, null);
  release(fix(Date.now()));
  await settle();
  assert.equal(updates.at(-1)?.me?.lat, 40);
  assert.ok(Number.isFinite(updates.at(-1)?.km));
  off();
  context.stopLocationSharing();
});

test('a fresh battery heartbeat cannot make a five-day-old position fresh', () => {
  const { context, oldAt, recentAt } = harness();
  const location = context.toLocation({ lat: 40, lng: -3, at: recentAt, location_at: oldAt }, 'partner');
  assert.equal(location.at, oldAt);
  assert.equal(location.stale, true);
});

test('missing coordinates or optional sensor readings never become invented zeros', () => {
  const { context } = harness();
  assert.equal(context.toLocation({ lat: null, lng: null }), null);
  const location = context.toLocation({ lat: 40, lng: -3, accuracy: null, battery: null, speed: null });
  assert.equal(location.accuracy, null);
  assert.equal(location.battery, null);
  assert.equal(location.speed, null);
});
