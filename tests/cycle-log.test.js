import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { latestLogForDate } from '../tamp/src/pages/menstruacion/shared.js';

test('al volver a abrir un día usa el registro más reciente de esa fecha', () => {
  const date = '2026-12-02';
  const previous = {
    id: 'previous',
    log_date: date,
    created_at: '2026-12-02T09:00:00.000Z',
    symptoms: [],
  };
  const latest = {
    id: 'latest',
    log_date: date,
    created_at: '2026-12-02T10:00:00.000Z',
    symptoms: ['apetito-kebab'],
  };

  assert.equal(latestLogForDate([previous, latest], date)?.id, 'latest');
});

test('mantiene visibles dos registros independientes de la misma fecha', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/log.js', import.meta.url), 'utf8');

  assert.match(source, /data-open-log-id="\$\{escapeHtml\(item\.id\)\}"/);
  assert.match(source, /data-new-log/);
});

test('el borrado de un registro diario se construye solo con su id', () => {
  const source = fs.readFileSync(new URL('../tamp/src/services/cycle.service.js', import.meta.url), 'utf8');
  const deleteSection = source.slice(source.indexOf('export async function deleteLog'));

  assert.match(deleteSection, /export async function deleteLog\(id\)/);
  assert.match(deleteSection, /\.eq\('id', id\)/);
  assert.doesNotMatch(deleteSection.split('/* ==========================================')[0], /\.eq\('log_date'/);
});

test('guardar una nueva entrada no hace upsert silencioso sobre la anterior', () => {
  const source = fs.readFileSync(new URL('../tamp/src/services/cycle.service.js', import.meta.url), 'utf8');
  const saveSection = source.slice(source.indexOf('export async function saveLog'));
  const untilSleep = saveSection.slice(0, saveSection.indexOf('/** Estado diario'));

  assert.match(untilSleep, /supabase\.from\(TABLES\.logs\)\.insert\(payload\)/);
  assert.doesNotMatch(untilSleep, /\.upsert\(payload, \{ onConflict: 'user_id,log_date' \}\)/);
});

test('la interfaz ofrece borrado para el registro que está editando', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/log.js', import.meta.url), 'utf8');

  assert.match(source, /data-delete-current-log/);
  assert.match(source, /cycleService\.deleteLog\(id\)/);
  assert.match(source, /Los demás registros de ese día se conservarán/);
});

test('cada tarjeta reciente ofrece borrar su propio registro sin abrir el formulario', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/log.js', import.meta.url), 'utf8');

  assert.match(source, /data-delete-recent-log=/);
  assert.match(source, /cycleService\.deleteLog\(button\.dataset\.deleteRecentLog\)/);
});

test('el resumen de inicio ofrece la misma acción directa por registro', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/home.js', import.meta.url), 'utf8');

  assert.match(source, /class="cy-recent-row"/);
  assert.match(source, /data-delete-recent-log=/);
});

test('Ver historial de registros lleva a Hoy, donde está la lista completa', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/home.js', import.meta.url), 'utf8');

  assert.match(source, /data-goto="registro">Ver historial/);
  assert.doesNotMatch(source, /data-goto="historial">Ver historial/);
});

test('Peluche muestra todos los registros autorizados con una lectura visual', () => {
  const source = fs.readFileSync(new URL('../tamp/src/pages/menstruacion/partner.js', import.meta.url), 'utf8');

  assert.match(source, /const historyLogs = logs;/);
  assert.match(source, /cy-partner-log-card/);
  assert.match(source, /cy-partner-hero/);
  assert.match(source, /🩸|🌸|📝/);
  assert.doesNotMatch(source, /logs\.slice\(0, 3\)/);
});
