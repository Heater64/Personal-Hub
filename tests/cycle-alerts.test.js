// ==========================================
// AVISOS DEL CICLO — ella registra, él se entera
//
// El aviso es seguimiento del admin (024/028), así que el texto no viaja en
// la petición: el servidor lee la fila que ella acaba de guardar. Aquí se
// comprueba que las tres piezas existen y siguen conectadas:
//   cliente (cycle.service) → notifications.service → /api/push → payload
// ==========================================

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = path => readFile(join(root, path), 'utf8');

test('cada cambio solicita aviso solo con permiso explícito y compartir activo', async () => {
  const service = await read('tamp/src/services/cycle.service.js');

  // Menstruación nueva o con fecha de fin: es el aviso que explica su semana.
  assert.match(service, /notifyCycleIfAllowed\('cycle_period'\)/);
  // Un día con síntomas, flujo o nota.
  assert.match(service, /notifyCycleIfAllowed\('cycle_log'\)/);
  // Y cuando activa o amplía lo que comparte.
  assert.match(service, /notifyCycleIfAllowed\('cycle_share'\)/);
  assert.match(service, /sharing_enabled, cycle_notifications_enabled/);
  assert.match(service, /data\?\.sharing_enabled !== true \|\| data\?\.cycle_notifications_enabled !== true/);

  // Un guardado que no cambia nada no debe sonar en su móvil.
  assert.match(
    service,
    /before\.flow !== payload\.flow[\s\S]{0,300}?if \(changed\) void notifyCycleIfAllowed/,
    'el aviso de un día solo sale si el registro cambió'
  );
  // Editar las notas de una menstruación ya guardada tampoco avisa.
  assert.match(service, /if \(!period\.id \|\| endsToday\) void notifyCycleIfAllowed/);
});

test('el formulario guarda el consentimiento separado de avisos del ciclo', async () => {
  const settings = await read('tamp/src/pages/menstruacion/settings.js');
  const service = await read('tamp/src/services/cycle.service.js');

  assert.match(settings, /toggleRow\('cycle_notifications_enabled',[\s\S]*?cycle_notifications_enabled === true/);
  assert.match(settings, /cycleNotificationsEnabled:\s*form\.elements\.cycle_notifications_enabled\.checked/);
  assert.match(service, /cycleNotificationsEnabled = false/);
  assert.match(service, /cycle_notifications_enabled:\s*enabled === true && cycleNotificationsEnabled === true/);
});

test('el servidor exige compartir y consentimiento antes de emitir avisos del ciclo', async () => {
  const push = await read('api/push.js');
  const handler = push.slice(
    push.indexOf('async function handleNotifyAdmin'),
    push.indexOf('async function lastMaldiaNote')
  );

  assert.match(handler, /from\('cycle_sharing'\)[\s\S]{0,200}select\('sharing_enabled, cycle_notifications_enabled, shared_fields'\)/);
  assert.match(handler, /cycleSharing\?\.sharing_enabled !== true \|\| cycleSharing\?\.cycle_notifications_enabled !== true/);
});

test('el cliente solo acepta las clases del ciclo que el servidor conoce', async () => {
  const notifications = await read('tamp/src/services/notifications.service.js');
  assert.match(notifications, /export function notifyAdminOfCycle/);
  assert.match(
    notifications,
    /\['cycle_period', 'cycle_log', 'cycle_share'\]/,
    'la lista blanca del cliente y los kinds del servidor deben coincidir'
  );
  assert.match(notifications, /adminCycle: true/, 'se conserva el valor existente del interruptor receptor');
  assert.match(notifications, /admin_cycle: settings\.adminCycle !== false/, 'se refleja en Supabase');
});

test('el servidor compone el texto leyendo la base, no el cuerpo', async () => {
  const push = await read('api/push.js');
  const handler = push.slice(
    push.indexOf('async function handleNotifyAdmin'),
    push.indexOf('async function lastMaldiaNote')
  );

  // Cada clase lee su tabla.
  assert.match(handler, /\.from\('cycle_periods'\)/);
  assert.match(handler, /\.from\('cycle_daily_logs'\)/);
  assert.match(handler, /\.from\('cycle_sharing'\)/);
  assert.match(handler, /adminCyclePeriodPayload\(period\)/);
  assert.match(handler, /adminCycleLogPayload\(log\)/);
  assert.match(handler, /adminCycleSharePayload\(cycleSharing\)/);
  // Sin las tablas del ciclo (migración no aplicada) se salta, no se rompe.
  assert.match(handler, /missingTables\.has\(error\.code\)/);

  // Los textos hablan de lo que ella apuntó, con los síntomas en su nombre.
  assert.match(push, /export function adminCyclePeriodPayload/);
  assert.match(push, /export function adminCycleLogPayload/);
  assert.match(push, /'dolor-abdominal': 'Dolor abdominal'/);
  assert.match(push, /key\.startsWith\('custom:'\) \? key\.slice\(7\)/, 'los síntomas escritos por ella salen tal cual');
  // Y abre su vista de pareja, que es la única que él tiene.
  assert.match(push, /const ADMIN_CYCLE_DESTINATION = '\/menstruacion'/);
});

test('la migración del interruptor está en sql/ y documentada', async () => {
  const sql = await read('sql/028_avisos_ciclo.sql');
  assert.match(sql, /ADD COLUMN IF NOT EXISTS admin_cycle BOOLEAN NOT NULL DEFAULT TRUE/);
  const readme = await read('sql/README.md');
  assert.match(readme, /028_avisos_ciclo\.sql/);
});

test('049 limita los datos del resumen a los permisos activos', async () => {
  const sql = await read('sql/049_cycle_partner_minimized_snapshot.sql');
  assert.match(sql, /cycle_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE/);
  assert.match(sql, /IF 'period' = ANY\(v_fields\) THEN[\s\S]*?jsonb_build_object\('start_date', p\.start_date, 'end_date', p\.end_date\)/);
  assert.match(sql, /'nextStart', CASE WHEN 'next_period' = ANY\(v_fields\)/);
  assert.match(sql, /'cycleDay', CASE WHEN 'cycle_day' = ANY\(v_fields\)/);
  assert.doesNotMatch(sql, /'settings'\s*,/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.cycle_partner_snapshot\(\) FROM PUBLIC/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.cycle_partner_snapshot\(\) TO authenticated, service_role/);
  const readme = await read('sql/README.md');
  assert.match(readme, /049_cycle_partner_minimized_snapshot\.sql/);
});
