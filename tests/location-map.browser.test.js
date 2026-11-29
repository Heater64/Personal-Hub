import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';

const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const plain = source => source.replace(/^import\s[\s\S]*?;\s*$/gm, '').replace(/\bexport (?=(?:async )?(?:function|const|class))/g, '');

test('map moves from a five-day-old fixture to a new fix and reports refresh failures honestly', async t => {
  const browser = await chromium.launch({ headless: true, channel: process.env.TEST_BROWSER_CHANNEL || 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.fulfill({ status: 200, contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9V8AAAAASUVORK5CYII=', 'base64') }));
  await page.setContent('<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>');
  for (const file of ['tamp/src/styles/design-tokens.css', 'node_modules/leaflet/dist/leaflet.css', 'tamp/src/styles/ubicacion.css']) {
    await page.addStyleTag({ content: await read(file) });
  }
  await page.addStyleTag({ content: 'body{margin:0}*{box-sizing:border-box}.locmap{min-height:440px}' });
  await page.addScriptTag({ content: await read('node_modules/leaflet/dist/leaflet-src.js') });
  const mapSource = plain(await read('tamp/src/components/location/map.js')).replace("import('leaflet')", 'Promise.resolve({default: window.L})');
  await page.addScriptTag({ content: `
    const icon = () => ''; ${plain(await read('tamp/src/utils/escape.js'))}
    ${plain(await read('tamp/src/services/location-refresh.js'))}
    const oldAt = new Date(Date.now() - 5 * 86400000).toISOString();
    const recentAt = new Date().toISOString();
    const isFresh = at => Date.now() - Date.parse(at) < 900000;
    const isStale = at => !isFresh(at);
    const timeAgo = at => isStale(at) ? 'hace 5 días' : 'ahora';
    const getUserPref = (_key, value) => value;
    const userStore = { getUser: () => ({ id: 'fixture', name: 'Prueba' }), isAdmin: false };
    const startLocationSharing = () => {}; const stopLocationSharing = () => {};
    const fetchMyLocation = () => null; const fetchProfile = async () => null;
    let onLocation; const watchDistance = handler => { onLocation = handler; return () => {}; };
    let refreshResult = { ok: false, requested: false, ownUpdated: false, reason: 'timeout', requestError: '' };
    const refreshBothLocations = async () => { if (refreshResult.throw) throw new Error('fixture'); return refreshResult; };
    const publishSharingState = async () => true;
    const formatDistance = km => km + ' km'; const distanceKm = () => 1;
    const togetherInfo = () => ({ together: true }); const TOGETHER_M = 10;
    const deviceCardHTML = () => ''; const wireDeviceCards = () => () => {};
    const createPlacesPanel = () => ({ el: document.createElement('div'), refresh(){}, dispose(){} });
    const createLocationSettings = () => ({ el: document.createElement('div'), refresh(){}, setMe(){}, dispose(){} });
    ${mapSource}
    ${plain(await read('tamp/src/pages/Ubicacion.js'))}
    const screen = UbicacionPage({navigate(){}}); document.body.append(screen);
    window.fixture = {
      update: fresh => onLocation({ km: 1, me: { lat: 40, lng: -3, at: recentAt, stale: false }, partner: {
        userId: 'partner', name: 'Otra prueba', lat: fresh ? 45 : 40, lng: fresh ? 2 : -3,
        at: fresh ? recentAt : oldAt, stale: !fresh, sharing: true,
      }, partnerId: 'partner' }),
      result: result => { refreshResult = result; },
    };
    window.fixture.update(false);
  ` });
  await page.waitForSelector('.locmap__pin--them');
  await t.test('stale positions never claim the couple is currently together', async () => {
    assert.notEqual(await page.locator('[data-distance]').innerText(), 'Juntos');
    assert.match(await page.locator('[data-status]').innerText(), /hace 5 días/);
  });
  await t.test('new coordinates remain visible without manually recentering the map', async () => {
    await page.evaluate(() => window.fixture.update(true));
    await page.waitForTimeout(350);
    const box = await page.locator('.locmap__canvas').boundingBox();
    const marker = await page.locator('.locmap__pin--them').boundingBox();
    assert.ok(marker.x >= box.x && marker.x < box.x + box.width);
    assert.ok(marker.y >= box.y && marker.y < box.y + box.height);
  });
  await t.test('a GPS failure is not described as a successful own refresh', async () => {
    await page.evaluate(() => window.fixture.result({ ok: false, requested: false, ownUpdated: false, reason: 'timeout', requestError: 'network' }));
    await page.locator('[data-refresh]').click();
    assert.doesNotMatch(await page.locator('[data-status]').innerText(), /Tu posición se actualizó/);
  });
  await t.test('successful own refresh does not hide a failed request to the other phone', async () => {
    await page.evaluate(() => window.fixture.result({ ok: true, requested: false, ownUpdated: true, requestError: 'network', location: { lat: 40, lng: -3, at: new Date().toISOString() } }));
    await page.locator('[data-refresh]').click();
    assert.match(await page.locator('[data-status]').innerText(), /no se pudo pedir la suya/);
  });
  await t.test('an unexpected refresh error restores the button without an unhandled rejection', async () => {
    await page.evaluate(() => window.fixture.result({ throw: true }));
    await page.locator('[data-refresh]').click();
    assert.equal(await page.locator('[data-refresh]').isEnabled(), true);
    assert.match(await page.locator('[data-status]').innerText(), /No se pudo actualizar/);
  });
  const screenshots = path.join(os.tmpdir(), 'personal-hub-location-fix');
  await mkdir(screenshots, { recursive: true });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}`);
    await page.screenshot({ path: path.join(screenshots, `map-${width}.png`) });
  }
  assert.deepEqual(errors, []);
});
