import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  PLAN_STATES,
  choosePlan,
  filterPlans,
  planMetrics,
  planStatusForDate,
  platformFromUrl,
  sharePayloadFrom,
  sortPlans,
  validatePlanInput,
} from '../tamp/src/utils/plans.js';

const plan = (overrides = {}) => ({
  id: 'p-1',
  title: 'Cena',
  category_id: 'comida',
  description: 'Una receta',
  location: 'Casa',
  status: PLAN_STATES.pending,
  is_favorite: false,
  created_at: '2026-01-01T10:00:00Z',
  ...overrides,
});

test('valida un plan y deriva plataforma y estado planeado', () => {
  const result = validatePlanInput({
    title: '  Cena  ',
    category_id: 'comida',
    source_url: 'https://www.tiktok.com/@pareja/video/1',
    planned_day: '2026-12-24',
    budget_cents: '1500',
    duration_minutes: '90',
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.title, 'Cena');
  assert.equal(result.value.source_platform, 'tiktok');
  assert.equal(result.value.status, PLAN_STATES.planned);
  assert.equal(result.value.budget_cents, 1500);
});

test('rechaza título, enlace, presupuesto y fecha inválidos', () => {
  assert.equal(validatePlanInput({}).ok, false);
  assert.equal(validatePlanInput({ title: 'x', source_url: 'javascript:alert(1)' }).ok, false);
  assert.equal(validatePlanInput({ title: 'x', budget_cents: -1 }).ok, false);
  assert.equal(validatePlanInput({ title: 'x', planned_day: 'mañana' }).ok, false);
});

test('detecta plataformas permitidas sin inventar metadatos', () => {
  assert.equal(platformFromUrl('https://instagram.com/p/abc'), 'instagram');
  assert.equal(platformFromUrl('https://example.com/idea'), 'web');
  assert.equal(platformFromUrl('not-a-url'), null);
  assert.deepEqual(sharePayloadFrom({ text: 'https://instagram.com/reel/1' }), {
    source_url: 'https://instagram.com/reel/1', source_platform: 'instagram', title: '', cover_url: ''
  });
});

test('filtra, ordena y calcula métricas de la colección', () => {
  const plans = [plan(), plan({ id: 'p-2', title: 'Viaje', category_id: 'lugares', status: PLAN_STATES.planned, planned_day: '2026-12-20', is_favorite: true, created_at: '2026-01-02T10:00:00Z' })];
  assert.equal(filterPlans(plans, { query: 'viaje' }).length, 1);
  assert.equal(filterPlans(plans, { favorite: true })[0].id, 'p-2');
  assert.equal(sortPlans(plans, 'alfabetico')[0].title, 'Cena');
  assert.deepEqual(planMetrics(plans), { total: 2, pending: 1, planned: 1, completed: 0 });
});

test('elige solo pendientes y evita repetir la sugerencia', () => {
  const plans = [plan(), plan({ id: 'p-2' }), plan({ id: 'p-3', status: PLAN_STATES.completed })];
  assert.equal(choosePlan(plans, () => 0, 'p-1').id, 'p-2');
  assert.equal(choosePlan(plans, () => 0, 'p-2').id, 'p-1');
  assert.equal(choosePlan([plan({ status: PLAN_STATES.completed })]), null);
});

test('una fecha no resucita un plan realizado', () => {
  assert.equal(planStatusForDate('2026-12-01', PLAN_STATES.completed), PLAN_STATES.completed);
  assert.equal(planStatusForDate('', PLAN_STATES.pending), PLAN_STATES.pending);
});

test('la migración de Planes protege aislamiento y estados compartidos', () => {
  const sql = fs.readFileSync(new URL('../sql/053_planes.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.couple_plans/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.couple_plan_categories/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /couple_id = public\.current_couple_id\(\)/);
  assert.match(sql, /author_id = auth\.uid\(\)/);
  assert.match(sql, /status IN \('pendiente','planeada','realizada'\)/);
  assert.match(sql, /DROP TRIGGER IF EXISTS couple_plan_categories_timestamp/);
  assert.match(sql, /DROP TRIGGER IF EXISTS couple_plans_timestamp/);
});

test('compartir enlaces abre el flujo de Planes en web y Android', () => {
  const manifest = fs.readFileSync(new URL('../tamp/public/manifest.json', import.meta.url), 'utf8');
  const androidManifest = fs.readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  const activity = fs.readFileSync(new URL('../android/app/src/main/java/com/heater64/personalhub/MainActivity.java', import.meta.url), 'utf8');
  assert.match(manifest, /"share_target"/);
  assert.match(manifest, /"action": "\/share\/planes"/);
  assert.match(androidManifest, /android\.intent\.action\.SEND/);
  assert.match(androidManifest, /android:mimeType="text\/plain"/);
  assert.match(activity, /tamp:share/);
});

test('Planes conecta descubrimiento, próximos planes y tarjetas pulsables', () => {
  const page = fs.readFileSync(new URL('../tamp/src/pages/Planes.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../tamp/src/styles/planes.css', import.meta.url), 'utf8');
  assert.match(page, /eyebrow: 'Momentos por vivir'/);
  assert.match(page, /function upcoming\(\)/);
  assert.match(page, /function unclassified\(\)/);
  assert.match(page, /data-card-open/);
  assert.match(page, /data-choice-group/);
  assert.match(css, /\.planes-upcoming__list/);
  assert.match(css, /\.planes-tab\.is-active::after/);
});
