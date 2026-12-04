export const SCHEDULE_VISIBILITY = Object.freeze({
  private: 'private',
  busy: 'busy',
  details: 'details',
});

const DAY = 86400000;

function pad(value) { return String(value).padStart(2, '0'); }

function isoDate(value) {
  const raw = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}

function time(value) {
  const raw = String(value || '').slice(0, 8);
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(raw)) return '';
  const [hours, minutes, seconds = '00'] = raw.split(':').map(Number);
  if (hours > 23 || minutes > 59 || seconds > 59) return '';
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function dateList(from, to) {
  const start = Date.parse(`${from}T12:00:00Z`);
  const end = Date.parse(`${to}T12:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const days = [];
  for (let cursor = start; cursor <= end; cursor += DAY) days.push(new Date(cursor).toISOString().slice(0, 10));
  return days;
}

function mondayIndex(day) {
  const value = new Date(`${day}T12:00:00Z`).getUTCDay();
  return value === 0 ? 7 : value;
}

export function normalizeScheduleInput(input = {}) {
  const title = String(input.title || '').trim();
  const startsOn = isoDate(input.starts_on);
  const endsOn = input.ends_on ? isoDate(input.ends_on) : null;
  const startTime = time(input.start_time);
  const endTime = time(input.end_time);
  if (!title) return { ok: false, error: 'El nombre de la actividad es obligatorio.' };
  if (title.length > 140) return { ok: false, error: 'El nombre es demasiado largo.' };
  if (!startsOn || (endsOn && endsOn < startsOn)) return { ok: false, error: 'El periodo no es válido.' };
  if (!startTime || !endTime || endTime <= startTime) return { ok: false, error: 'La hora de finalización debe ser posterior.' };
  const weekday = Number(input.weekday);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return { ok: false, error: 'El día de la semana no es válido.' };
  const recurrence = ['once', 'daily', 'weekly', 'biweekly', 'custom'].includes(input.recurrence)
    ? input.recurrence : 'weekly';
  const weekPattern = ['all', 'a', 'b'].includes(input.week_pattern) ? input.week_pattern : 'all';
  const visibility = Object.values(SCHEDULE_VISIBILITY).includes(input.visibility)
    ? input.visibility : SCHEDULE_VISIBILITY.private;
  return {
    ok: true,
    value: {
      title,
      category_id: String(input.category_id || 'otros').trim().slice(0, 80),
      description: String(input.description || '').trim().slice(0, 4000),
      weekday,
      start_time: startTime,
      end_time: endTime,
      timezone: String(input.timezone || 'Europe/Madrid').trim().slice(0, 64),
      starts_on: startsOn,
      ends_on: endsOn,
      recurrence,
      recurrence_days: Array.isArray(input.recurrence_days) ? input.recurrence_days.map(Number).filter(day => day >= 1 && day <= 7) : [weekday],
      week_pattern: weekPattern,
      reference_date: isoDate(input.reference_date) || startsOn,
      season_id: input.season_id || null,
      color: String(input.color || 'coral').trim().slice(0, 40),
      icon: String(input.icon || 'calendar').trim().slice(0, 40),
      visibility,
    },
  };
}

export function occurrencesForRange(activity, from, to) {
  if (!activity?.starts_on) return [];
  const lower = activity.starts_on > from ? activity.starts_on : from;
  const upper = activity.ends_on && activity.ends_on < to ? activity.ends_on : to;
  const days = dateList(lower, upper);
  const allowed = new Set((activity.recurrence_days?.length ? activity.recurrence_days : [activity.weekday]).map(Number));
  return days.filter(day => {
    const index = mondayIndex(day);
    if (activity.recurrence === 'once') return day === activity.starts_on;
    if (activity.recurrence === 'daily') return true;
    if (activity.recurrence === 'custom') return allowed.has(index);
    if (!allowed.has(index)) return false;
    const weeks = Math.floor((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${activity.reference_date || activity.starts_on}T12:00:00Z`)) / (7 * DAY));
    if (activity.recurrence === 'biweekly') return weeks >= 0 && weeks % 2 === 0;
    if (activity.week_pattern === 'all') return true;
    return weeks >= 0 && (weeks % 2 === 0 ? 'a' : 'b') === activity.week_pattern;
  }).map(date => ({
    ...activity,
    date,
  }));
}

export function applyScheduleExceptions(occurrences, exceptions = []) {
  const byDay = new Map((Array.isArray(exceptions) ? exceptions : []).map(item => [item.day, item]));
  return (Array.isArray(occurrences) ? occurrences : []).flatMap(item => {
    const exception = byDay.get(item.date);
    if (!exception) return [item];
    if (exception.kind === 'cancelled') return [];
    return [{
      ...item,
      ...(exception.title ? { title: exception.title } : {}),
      ...(exception.start_time ? { start_time: exception.start_time } : {}),
      ...(exception.end_time ? { end_time: exception.end_time } : {}),
      is_exception: true,
    }];
  });
}

function normalizeInterval(item) {
  return {
    date: item.date,
    start_time: time(item.start_time).slice(0, 5),
    end_time: time(item.end_time).slice(0, 5),
  };
}

export function commonFreeIntervals({ rangeStart, rangeEnd, schedules = [], confirmed = [] } = {}) {
  const result = [];
  for (const day of dateList(rangeStart, rangeEnd)) {
    const busy = schedules.filter(item => item.date === day).map(normalizeInterval).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const explicit = confirmed.filter(item => item.date === day && item.status === 'available').map(normalizeInterval);
    for (const slot of explicit) {
      if (!busy.some(item => item.start_time < slot.end_time && item.end_time > slot.start_time)) {
        result.push({ ...slot, source: 'confirmed' });
      }
    }
  }
  return result;
}

export function visibleScheduleRow(row, viewerId) {
  if (!row || row.author_id === viewerId || row.visibility === SCHEDULE_VISIBILITY.details) return row;
  if (row.visibility === SCHEDULE_VISIBILITY.busy) return { ...row, title: 'Ocupado', detail: '' };
  return null;
}

function scheduleIdentity(row) {
  return JSON.stringify({
    author_id: row?.author_id || null,
    title: row?.title || '',
    category_id: row?.category_id || null,
    description: row?.description || '',
    weekday: row?.weekday || null,
    start_time: time(row?.start_time),
    end_time: time(row?.end_time),
    timezone: row?.timezone || 'Europe/Madrid',
    starts_on: isoDate(row?.starts_on),
    ends_on: isoDate(row?.ends_on),
    recurrence: row?.recurrence || 'weekly',
    recurrence_days: [...(Array.isArray(row?.recurrence_days) ? row.recurrence_days : [])].map(Number).sort((a, b) => a - b),
    week_pattern: row?.week_pattern || 'all',
    reference_date: isoDate(row?.reference_date),
    season_id: row?.season_id || null,
    visibility: row?.visibility || SCHEDULE_VISIBILITY.private,
    color: row?.color || 'coral',
    icon: row?.icon || 'calendar',
  });
}

export function dedupeScheduleRows(rows = []) {
  const seen = new Set();
  return (Array.isArray(rows) ? rows : []).filter(row => {
    const key = scheduleIdentity(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function dedupeScheduleOccurrences(occurrences = []) {
  const seen = new Set();
  return (Array.isArray(occurrences) ? occurrences : []).filter(item => {
    const key = [item?.date || '', item?.author_id || '', item?.title || '', time(item?.start_time), time(item?.end_time)].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function unfoldICS(text) {
  return String(text || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/).filter(Boolean);
}

function icsValue(line) {
  const index = line.indexOf(':');
  return index < 0 ? '' : line.slice(index + 1);
}

function parseICSDate(line) {
  const value = icsValue(line);
  if (/^\d{8}$/.test(value)) return { date: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}`, time: null, allDay: true };
  if (!/^\d{8}T\d{6}/.test(value)) return null;
  return { date: `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`, time: `${value.slice(9, 11)}:${value.slice(11, 13)}:${value.slice(13, 15)}`, allDay: false };
}

export function parseICS(text) {
  const rows = [];
  let current = null;
  for (const line of unfoldICS(text)) {
    if (line === 'BEGIN:VEVENT') current = {};
    else if (line === 'END:VEVENT' && current) {
      if (current.title && current.start) rows.push({
        uid: current.uid || `${current.start.date}-${current.title}`,
        title: current.title,
        description: current.description || '',
        starts_on: current.start.date,
        start_time: current.start.time,
        end_time: current.end?.time || null,
        timezone: current.timezone || 'Europe/Madrid',
        all_day: current.start.allDay,
        rrule: current.rrule || '',
      });
      current = null;
    } else if (current) {
      const key = line.slice(0, line.indexOf(':')).split(';');
      const name = key[0];
      if (name === 'UID') current.uid = icsValue(line);
      if (name === 'SUMMARY') current.title = icsValue(line).replace(/\\([\\,;])/g, '$1');
      if (name === 'DESCRIPTION') current.description = icsValue(line).replace(/\\n/g, '\n');
      if (name === 'DTSTART') { current.start = parseICSDate(line); current.timezone = line.match(/TZID=([^;:]+)/)?.[1] || current.timezone; }
      if (name === 'DTEND') current.end = parseICSDate(line);
      if (name === 'RRULE') current.rrule = icsValue(line);
    }
  }
  return rows;
}

function icsEscape(value) { return String(value || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n'); }
function icsDate(day, clock) { return `${day.replaceAll('-', '')}${clock ? `T${clock.replaceAll(':', '').slice(0, 6)}` : ''}`; }

export function exportICS(rows = []) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tamp//Horarios//ES'];
  for (const row of rows) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${icsEscape(row.uid || `${row.starts_on}-${row.title}`)}`);
    lines.push(`${row.all_day ? 'DTSTART;VALUE=DATE' : 'DTSTART'}:${icsDate(row.starts_on, row.all_day ? null : row.start_time)}`);
    if (row.end_time) lines.push(`DTEND:${icsDate(row.starts_on, row.end_time)}`);
    lines.push(`SUMMARY:${icsEscape(row.title)}`);
    if (row.description) lines.push(`DESCRIPTION:${icsEscape(row.description)}`);
    if (row.rrule) lines.push(`RRULE:${row.rrule}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

