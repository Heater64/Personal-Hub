import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as moods from '../tamp/src/data/moods.data.js';
import { todayISO } from '../tamp/src/utils/format.js';

const storeSource = (await readFile(new URL('../tamp/src/stores/mood.store.js', import.meta.url), 'utf8'))
  .replace(/^import\s[\s\S]*?;\s*$/gm, '')
  .replace(/^export \{.*\};$/gm, '')
  .replace('export const moodStore', 'const moodStore');

test('the feelings palette includes the couple-specific states', () => {
  assert.deepEqual(
    moods.MOODS.filter(mood => ['te-amo', 'quesito', 'yets'].includes(mood.id)),
    [
      { id: 'te-amo', label: 'Te amo', emoji: '🤍👑', score: 4 },
      { id: 'quesito', label: 'Eres un quesito', emoji: '🧀', score: 4 },
      { id: 'yets', label: 'yets', emoji: '✨', score: 4 },
    ],
  );
});

function setup({ fail = false, current = null } = {}) {
  const storage = new Map();
  if (current) storage.set('moodStates', JSON.stringify([current]));
  const writes = [];
  const result = () => ({ data: [{ id: 'fixture-mood' }], error: fail ? new Error('fixture offline') : null });
  const supabase = {
    from() {
      return {
        insert(row) { writes.push({ kind: 'insert', row }); return { select: async () => result() }; },
        update(row) { writes.push({ kind: 'update', row }); return { eq: async () => result() }; },
      };
    },
  };
  const context = vm.createContext({
    ...moods, todayISO, supabase, userPrefKey: value => value,
    userStore: { getUser: () => ({ id: 'fixture-self' }) },
    notifyMoodSaved: async () => {}, notifyAdminOfMood: async () => {},
    console: { warn() {} },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
  });
  vm.runInContext(`${storeSource}\nglobalThis.store = moodStore;`, context);
  return { store: context.store, storage, writes };
}

test('failed mood insert rejects without marking the draft as saved locally', async () => {
  const { store, storage } = setup({ fail: true });
  await assert.rejects(store.saveMoods(['triste']), /fixture offline/);
  assert.equal(store.getTodayMood(), null);
  assert.equal(storage.has('moodStates'), false);
});

test('failed mood update preserves the previous saved state', async () => {
  const current = { id: 'fixture-old', date: todayISO(), ...moods.encodeMood(['triste']), updatedAt: Date.now() };
  const { store, storage } = setup({ fail: true, current });
  await assert.rejects(store.saveMoods(['carino']), /fixture offline/);
  assert.deepEqual(JSON.parse(storage.get('moodStates')), [current]);
});

test('a historical local-only state gets an actual insert when it is retried', async () => {
  const current = { id: null, date: todayISO(), ...moods.encodeMood(['triste']), updatedAt: Date.now() };
  const { store, storage, writes } = setup({ current });
  await store.saveMoods(['carino']);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].kind, 'insert');
  assert.equal(JSON.parse(storage.get('moodStates'))[0].id, 'fixture-mood');
});

test('a Sentimientos edit after its draft window creates a new state', async () => {
  const current = { id: 'fixture-old', date: todayISO(), ...moods.encodeMood(['triste']), updatedAt: Date.now() };
  const { store, storage, writes } = setup({ current });
  await store.saveMoods(['carino'], { forceNew: true });
  assert.equal(writes[0].kind, 'insert');
  assert.equal(JSON.parse(storage.get('moodStates')).length, 2);
});
