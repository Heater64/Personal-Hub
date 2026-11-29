const DAILY_CHECKIN_OVERLAYS = '.welcome-overlay, .sleep-checkin-overlay';

let moodWelcomeState = 'pending';
const listeners = new Set();

export function getMoodWelcomeState() {
  return moodWelcomeState;
}

export function setMoodWelcomeState(state) {
  if (!['pending', 'showing', 'clear'].includes(state)) return;
  if (state === 'clear' && typeof document !== 'undefined' && document.querySelector(DAILY_CHECKIN_OVERLAYS)) {
    moodWelcomeState = 'showing';
    listeners.forEach(listener => listener(moodWelcomeState));
    return;
  }
  moodWelcomeState = state;
  listeners.forEach(listener => listener(moodWelcomeState));
}

export function onMoodWelcomeStateChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
