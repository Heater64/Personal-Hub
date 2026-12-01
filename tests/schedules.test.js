import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SCHEDULE_VISIBILITY,
  normalizeScheduleInput,
  occurrencesForRange,
  applyScheduleExceptions,
  commonFreeIntervals,
  parseICS,
  exportICS,
  visibleScheduleRow,
} from '../tamp/src/utils/schedules.js';

const base = {
  title: 'Clase de matemáticas',
  category_id: 'clases',
  weekday: 1,
  start_time: '09:00',
  end_time: '10:00',
  timezone: 'Europe/Madrid',
  starts_on: '2026-09-01',
  ends_on: '2027-06-30',
  recurrence: 'weekly',
  week_pattern: 'all',
  visibility: 'details',
};

test('normaliza una actividad y rechaza horas invertidas', () => {
  const result = normalizeScheduleInput(base);
  assert.equal(result.ok, true);
  assert.equal(result.value.start_time, '09:00:00');
  assert.equal(normalizeScheduleInput({ ...base, end_time: '08:00' }).ok, false);
});

test('expande una recurrencia semanal y respeta Semana A/B', () => {
  const activity = normalizeScheduleInput({ ...base, week_pattern: 'a', reference_date: '2026-09-01' }).value;
  const dates = occurrencesForRange(activity, '2026-09-01', '2026-09-21').map(item => item.date);
  assert.deepEqual(dates, ['2026-09-07', '2026-09-21']);
});

test('aplica una cancelación o cambio puntual sin alterar la regla recurrente', () => {
  const activity = normalizeScheduleInput({ ...base }).value;
  const occurrences = occurrencesForRange(activity, '2026-09-01', '2026-09-14');
  const changed = applyScheduleExceptions(occurrences, [{ day: '2026-09-07', kind: 'moved', start_time: '11:00:00', end_time: '12:00:00', title: 'Horario cambiado' }]);
  assert.equal(changed.find(item => item.date === '2026-09-07').start_time, '11:00:00');
  assert.equal(occurrences.find(item => item.date === '2026-09-07').start_time, '09:00:00');
});

test('calcula intervalos comunes sin tratar huecos sin confirmar como disponibilidad', () => {
  const result = commonFreeIntervals({
    rangeStart: '2026-09-07',
    rangeEnd: '2026-09-07',
    schedules: [
      { date: '2026-09-07', start_time: '09:00', end_time: '10:00', owner_id: 'a' },
      { date: '2026-09-07', start_time: '11:00', end_time: '12:00', owner_id: 'b' },
    ],
    confirmed: [{ date: '2026-09-07', start_time: '10:00', end_time: '11:00', status: 'available' }],
  });
  assert.deepEqual(result, [{ date: '2026-09-07', start_time: '10:00', end_time: '11:00', source: 'confirmed' }]);
});

test('enmascara el detalle de una actividad compartida como ocupado', () => {
  const row = { id: '1', author_id: 'partner', title: 'Entrenamiento', detail: 'Privado', visibility: SCHEDULE_VISIBILITY.busy };
  assert.deepEqual(visibleScheduleRow(row, 'me'), { ...row, title: 'Ocupado', detail: '' });
});

test('importa y exporta ICS sin inventar campos', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:school-1',
    'DTSTART;TZID=Europe/Madrid:20260907T090000',
    'DTEND;TZID=Europe/Madrid:20260907T100000',
    'SUMMARY:Clase de matemáticas',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const parsed = parseICS(ics);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Clase de matemáticas');
  assert.match(exportICS(parsed), /BEGIN:VCALENDAR/);
  assert.match(exportICS(parsed), /SUMMARY:Clase de matemáticas/);
});

test('la migración mantiene el aislamiento y las tres capas de calendario', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const migration = await readFile(path.join(root, 'sql', '054_calendario_horarios.sql'), 'utf8');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const home = await readFile(path.join(root, 'tamp', 'src', 'pages', 'Home.js'), 'utf8');
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /visible_schedule_items/);
  assert.match(migration, /visibility <> 'private'/);
  assert.match(page, /data-schedule-tab="calendar"/);
  assert.match(page, /data-schedule-tab="schedule"/);
  assert.match(page, /data-schedule-tab="availability"/);
  assert.match(home, /listSchedules/);
  assert.match(home, /homeTodayScheduleSlot/);
});

