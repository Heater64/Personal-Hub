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
  dedupeScheduleRows,
  dedupeScheduleOccurrences,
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

test('deduplica reglas de horario idénticas sin ocultar actividades distintas', () => {
  const duplicate = { ...base, id: 'copy-1', author_id: 'partner' };
  const distinct = { ...duplicate, id: 'copy-2', description: 'Clase especial' };
  assert.deepEqual(dedupeScheduleRows([duplicate, { ...duplicate, id: 'copy-3' }, distinct]), [duplicate, distinct]);
});

test('deduplica ocurrencias visibles repetidas del mismo día', () => {
  const occurrence = { date: '2026-12-04', author_id: 'partner', title: 'Recreo', start_time: '10:45:00', end_time: '11:15:00' };
  assert.equal(dedupeScheduleOccurrences([occurrence, { ...occurrence, id: 'copy' }]).length, 1);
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

test('el editor permite una actividad recurrente de lunes a viernes', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  assert.match(page, /value="custom"/);
  assert.match(page, /name="recurrence_days"/);
  assert.match(page, /data-day="\$\{index \+ 1\}"/);
  assert.match(page, /DAY_NAMES\.map\(\(day, index\)/);
  assert.match(page, /name="starts_on" type="date" value="\$\{monday\(todayISO\(\)\)\}"/);
});

test('el editor permite personalizar el color de la tarjeta', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  assert.match(page, /name="color"/);
  assert.match(page, /type="color"/);
});

test('horarios ofrece una vista completa accesible y reversible', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const styles = await readFile(path.join(root, 'tamp', 'src', 'styles', 'schedules.css'), 'utf8');
  assert.match(page, /data-schedule-full-view/);
  assert.match(page, /Vista completa/);
  assert.match(page, /schedule-full-view-label/);
  assert.match(page, /is-full-view/);
  assert.match(styles, /\.schedule-tabs-shell\.is-full-view/);
  assert.match(styles, /aria-pressed="true"/);
});

test('horarios ofrece vistas de día, semana y mes y agrupa las acciones secundarias', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const styles = await readFile(path.join(root, 'tamp', 'src', 'styles', 'schedules.css'), 'utf8');
  assert.match(page, /data-schedule-view="day"/);
  assert.match(page, /data-schedule-view="week"/);
  assert.match(page, /data-schedule-view="month"/);
  assert.match(page, /data-schedule-view="agenda"/);
  assert.match(page, /data-schedule-tools-menu/);
  assert.match(styles, /\.schedule-month-grid/);
  assert.match(styles, /\.schedule-tools__menu/);
});

test('horarios adapta la vista inicial al móvil, recuerda preferencias y ofrece agenda', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const styles = await readFile(path.join(root, 'tamp', 'src', 'styles', 'schedules.css'), 'utf8');
  assert.match(page, /matchMedia\?\.\('\(max-width: 720px\)'\)/);
  assert.match(page, /tamp\.schedule\.preferences/);
  assert.match(page, /data-schedule-date-strip/);
  assert.match(page, /schedule-now-summary/);
  assert.match(page, /La ausencia de una actividad no indica disponibilidad/);
  assert.match(styles, /\.schedule-date-strip/);
  assert.match(styles, /\.schedule-agenda-item/);
  assert.match(styles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(styles, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(styles, /schedule-toolbar > \.schedule-segment:nth-child\(2\).*button\[aria-pressed="true"\]/s);
});

test('horarios permite desplazar horizontalmente la cuadrícula en móvil', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const styles = await readFile(path.join(root, 'tamp', 'src', 'styles', 'schedules.css'), 'utf8');
  assert.match(styles, /\.schedule-grid-wrap \{[^}]*overflow-x: auto/s);
  assert.match(styles, /\.schedule-grid-wrap \{[^}]*touch-action: pan-x pan-y/s);
  assert.match(styles, /-webkit-overflow-scrolling: touch/);
});

test('la vista Día empieza en la fecha real de hoy', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  assert.match(page, /calendarView === 'day'[\s\S]{0,180}todayISO\(\)/);
  assert.match(page, /data-week-today[\s\S]{0,180}calendarView === 'day'[\s\S]{0,80}todayISO\(\)/);
  assert.match(page, /dayLabel[\s\S]{0,180}getUTCDay\(\)/);
});

test('la cuadrícula de horarios coloca las actividades sobre una línea temporal', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const styles = await readFile(path.join(root, 'tamp', 'src', 'styles', 'schedules.css'), 'utf8');
  assert.match(page, /schedule-time-gutter/);
  assert.match(page, /schedule-day-column/);
  assert.match(page, /--event-top/);
  assert.match(styles, /\.schedule-grid\s*\{/);
  assert.match(styles, /\.schedule-event\s*\{[^}]*position:\s*absolute/s);
  assert.match(page, /schedule-day-column\$\{isToday/);
  assert.match(styles, /\.schedule-day-column\.is-today/);
  assert.match(page, /timelineStart/);
  assert.match(page, /schedule-grid-hours/);
  assert.match(styles, /--schedule-grid-hours/);
  assert.match(page, /schedule-now-line/);
  assert.match(page, /renderTrack\(date, mine, 'Mi horario', true\)/);
  assert.match(page, /renderTrack\(date, partner, 'Su horario', false\)/);
  assert.match(styles, /\.schedule-now-line/);
  assert.match(page, /scheduleColor/);
  assert.match(page, /'geografia i història': 'var\(--schedule-subject-geography\)'/);
  assert.match(page, /'tecnologia i digitalització': 'var\(--schedule-subject-technology\)'/);
  assert.match(page, /'llengua estrangera': 'var\(--schedule-subject-english\)'/);
  assert.match(styles, /--schedule-subject-geography:\s*#4f8edb/);
  assert.match(styles, /--schedule-subject-technology:\s*#9a72df/);
  assert.match(page, /sameSubject/);
  assert.match(page, /Se aplicará a todas las tarjetas con este nombre/);
  assert.match(page, /data-schedule-share/);
  assert.match(page, /setShareFeedback/);
  assert.match(page, /data-schedule-share-label/);
  assert.match(page, /aria-busy/);
  assert.match(page, /shouldShare/);
  assert.match(page, /mode === 'mine' \? ownSchedule\(row\) : !ownSchedule\(row\)/);
  assert.match(page, /schedule-parallel/);
  assert.match(page, /data-schedule-overview/);
  assert.match(page, /is-outside-month/);
  assert.match(page, /renderTrack/);
  assert.match(page, /sesiones consecutivas/);
  assert.match(page, /data-schedule-group/);
  assert.match(styles, /\.schedule-share-button\.is-shared/);
  assert.match(styles, /\.schedule-share-button\.is-pending/);
  assert.match(styles, /\.schedule-grid\.is-both-mode/);
  assert.match(styles, /\.schedule-parallel/);
  assert.match(styles, /\.schedule-overview/);
  assert.match(styles, /\.schedule-event\.is-grouped/);
  assert.match(styles, /overflow-y: visible/);
  assert.match(styles, /touch-action: pan-y/);
  assert.match(styles, /\.schedule-event:focus-visible/);
  assert.match(page, /se sincronizará con tu pareja al recuperar la conexión/);
  assert.match(page, /value="details">Compartida con mi pareja/);
  const service = await readFile(path.join(root, 'tamp', 'src', 'services', 'schedules.service.js'), 'utf8');
  assert.match(service, /from\('schedules'\)\.select\('\*'\)/);
  assert.match(service, /visibleScheduleRow/);
  assert.match(service, /pendingCachedSchedules/);
  assert.match(service, /servidor devolvió un horario vacío/);
});

test('la migración mantiene el aislamiento y las tres capas de calendario', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const migration = await readFile(path.join(root, 'sql', '054_calendario_horarios.sql'), 'utf8');
  const page = await readFile(path.join(root, 'tamp', 'src', 'components', 'ScheduleTabs.js'), 'utf8');
  const home = await readFile(path.join(root, 'tamp', 'src', 'pages', 'Home.js'), 'utf8');
  const homeCss = await readFile(path.join(root, 'tamp', 'src', 'styles', 'home.css'), 'utf8');
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /visible_schedule_items/);
  assert.match(migration, /visibility <> 'private'/);
  assert.match(page, /data-schedule-tab="calendar"/);
  assert.match(page, /data-schedule-tab="schedule"/);
  assert.doesNotMatch(page, /data-schedule-tab="availability"/);
  assert.match(home, /listSchedules/);
  assert.match(home, /homeTodayScheduleSlot/);
  assert.match(home, /home-schedule-card__eyebrow">Nuestro día</);
  assert.doesNotMatch(home, /home-schedule-card__eyebrow">Vuestro día</);
  assert.match(homeCss, /\.home-shortcut__body b \{[\s\S]*?text-overflow:\s*ellipsis;[\s\S]*?white-space:\s*nowrap;/);
});

