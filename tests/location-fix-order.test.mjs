import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Standalone PostgreSQL/WASM test. The optional module path lets verification
// use a temporary PGlite install without adding a dependency to the app.
const { PGlite } = await import(process.env.PGLITE_MODULE
  ? pathToFileURL(process.env.PGLITE_MODULE).href : '@electric-sql/pglite');

test('older native heartbeats preserve the latest GPS without restoring removed private fields', async t => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE public.couple_locations (
      couple_id text, user_id text, data jsonb NOT NULL,
      location_at timestamptz, sent_at timestamptz, updated_at timestamptz,
      PRIMARY KEY(couple_id, user_id)
    )`);
    const latestAt = '2026-11-29T12:00:00.000Z';
    const oldAt = '2026-11-24T12:00:00.000Z';
    const sentAt = '2026-11-29T12:01:00.000Z';
    const latest = { lat: 41, lng: -2, accuracy: 5, speed: 0, location_precision: 'precise',
      location_at: latestAt, sharing: true, battery: 90 };
    const older = { lat: 40, lng: -3, accuracy: 30, speed: 50, location_precision: 'precise',
      location_at: oldAt, sharing: true, battery: 70, location_age_ms: 432060000 };
    const reset = async (data = latest) => {
      await db.exec('TRUNCATE public.couple_locations');
      await db.query(`INSERT INTO public.couple_locations VALUES ('couple', 'self', $1, $2, $2, $2)`,
        [data, latestAt]);
    };
    const write = async (data = older, at = oldAt) => {
      await db.query(`INSERT INTO public.couple_locations VALUES ('couple', 'self', $1, $2, $3, $3)
        ON CONFLICT(couple_id, user_id) DO UPDATE SET data = EXCLUDED.data,
          location_at = EXCLUDED.location_at, sent_at = EXCLUDED.sent_at, updated_at = EXCLUDED.updated_at`,
      [data, at, sentAt]);
      return (await db.query('SELECT * FROM public.couple_locations')).rows[0];
    };

    // Reproduce the original regression before installing the real migration.
    await reset();
    assert.equal((await write()).data.lat, 40, 'without a guard the five-day-old fix replaces the latest one');
    await db.exec(await readFile(new URL('../sql/050_location_fix_order.sql', import.meta.url), 'utf8'));

    await t.test('a stale upsert retains coordinates/time while battery and send time advance', async () => {
      await reset();
      const row = await write();
      assert.equal(row.data.lat, 41);
      assert.equal(row.data.lng, -2);
      assert.equal(row.location_at.toISOString(), latestAt);
      assert.equal(Date.parse(row.data.location_at), Date.parse(latestAt));
      assert.equal(row.sent_at.toISOString(), sentAt);
      assert.equal(row.data.battery, 70);
      assert.equal(row.data.accuracy, 5);
      assert.equal(row.data.speed, 0);
      assert.equal(row.data.location_age_ms, 60000);
    });
    await t.test('a genuinely newer fix is accepted', async () => {
      await reset();
      const row = await write({ ...older, location_at: sentAt }, sentAt);
      assert.equal(row.data.lat, 40);
      assert.equal(row.location_at.toISOString(), sentAt);
    });
    await t.test('turning sharing off does not recover any previous fields', async () => {
      await reset();
      const data = { ...older, sharing: false };
      assert.deepEqual((await write(data)).data, data);
    });
    await t.test('previously unshared coordinates are not restored', async () => {
      await reset({ ...latest, sharing: false });
      assert.deepEqual((await write()).data, older);
    });
    await t.test('removed or explicitly null coordinates remain absent', async () => {
      for (const data of [{ sharing: false }, { sharing: true }, { lat: null, lng: null }]) {
        await reset();
        assert.deepEqual((await write(data)).data, data);
      }
    });
    await t.test('an explicit timestamp removal is preserved', async () => {
      await reset();
      const row = await write(older, null);
      assert.equal(row.location_at, null);
      assert.deepEqual(row.data, older);
    });
    await t.test('omitted or null optional location fields are not restored', async () => {
      for (const clear of [false, true]) {
        await reset();
        const data = { ...older };
        const optional = ['accuracy', 'speed', 'location_age_ms', 'location_precision'];
        for (const key of optional) {
          if (clear) data[key] = null;
          else delete data[key];
        }
        const row = await write(data);
        assert.equal(row.data.lat, 41);
        for (const key of optional) assert.equal(row.data[key], clear ? null : undefined);
      }
    });
    await t.test('discarded fix accuracy is not attached to coordinates with unknown accuracy', async () => {
      const data = { ...latest };
      delete data.accuracy;
      delete data.speed;
      await reset(data);
      const row = await write();
      assert.equal(row.data.lat, 41);
      assert.equal(row.data.accuracy, undefined);
      assert.equal(row.data.speed, undefined);
    });
    await t.test('approximate coordinates do not recover a previous precise fix', async () => {
      await reset();
      const data = { ...older, location_precision: 'approximate' };
      assert.deepEqual((await write(data)).data, data);
    });
  } finally {
    await db.close();
  }
});
