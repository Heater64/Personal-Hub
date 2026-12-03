/*
 * Orquestador pequeño y defensivo para la apertura de sobres de Open When.
 * La escena visual vive en CSS; este módulo solo controla fases, cancelación
 * y el momento exacto en que la página puede marcar la carta como leída.
 */

const PHASES = [
  ['preparing', 0.1466],
  ['unsealing', 0.1810],
  ['opening', 0.2155],
  ['extracting', 0.2500],
  ['expanding', 0.2069],
];

const TERMINAL_STATES = new Set(['reading', 'cancelled', 'error']);

function safeClassList(stage) {
  return stage?.classList && typeof stage.classList.add === 'function' ? stage.classList : null;
}

export function createOpenWhenEnvelopeAnimation({
  stage,
  theme = 'default',
  title = '',
  reducedMotion = false,
  duration = 5800,
  onStateChange,
  onComplete,
  onCancel,
  onError,
} = {}) {
  let state = 'idle';
  let timer = 0;
  let phaseIndex = -1;
  let finished = false;
  let destroyed = false;
  let activeAnimation = null;
  const classes = safeClassList(stage);

  if (stage?.dataset) {
    stage.dataset.theme = theme;
    stage.dataset.letterTitle = title;
  }

  function emit(nextState) {
    if (destroyed || state === nextState) return;
    const previous = state;
    state = nextState;
    if (classes) {
      classes.remove(`is-${previous}`);
      classes.add(`is-${nextState}`);
    }
    onStateChange?.(nextState);
  }

  function clearAnimation() {
    if (timer) globalThis.clearTimeout(timer);
    timer = 0;
    try { activeAnimation?.cancel?.(); } catch { /* el fallback no debe fallar */ }
    activeAnimation = null;
  }

  function finish() {
    if (finished || destroyed) return;
    finished = true;
    clearAnimation();
    emit('reading');
    if (stage?.setAttribute) stage.setAttribute('aria-busy', 'false');
    onComplete?.();
  }

  function fail(error) {
    if (finished || destroyed) return;
    finished = true;
    clearAnimation();
    emit('error');
    onError?.(error);
    // Error visual: permitir siempre el acceso a la lectura.
    onComplete?.();
  }

  function animatePhase(nextState, phaseDuration) {
    if (finished || destroyed) return;
    try {
      emit(nextState);
      // Las clases hacen el trabajo visual. Esta llamada opcional permite a
      // navegadores con Web Animations mantener una capa de composición sin
      // convertirla en una dependencia obligatoria.
      if (typeof stage?.animate === 'function') {
        activeAnimation = stage.animate(
          [{ opacity: 0.995 }, { opacity: 1 }],
          { duration: Math.max(1, phaseDuration), easing: 'linear', fill: 'both' },
        );
      }
      timer = globalThis.setTimeout(() => {
        timer = 0;
        phaseIndex += 1;
        if (phaseIndex >= PHASES.length) finish();
        else schedulePhase();
      }, Math.max(1, phaseDuration));
    } catch (error) {
      fail(error);
    }
  }

  function schedulePhase() {
    const phase = PHASES[phaseIndex];
    if (!phase) return finish();
    animatePhase(phase[0], duration * phase[1]);
  }

  function start() {
    if (destroyed || state !== 'idle') return controller;
    if (stage?.setAttribute) stage.setAttribute('aria-busy', 'true');
    if (reducedMotion) return finish();
    phaseIndex = 0;
    schedulePhase();
    return controller;
  }

  function skip() {
    if (destroyed || finished || TERMINAL_STATES.has(state)) return controller;
    finish();
    return controller;
  }

  function cancel() {
    if (destroyed || finished || TERMINAL_STATES.has(state)) return controller;
    finished = true;
    clearAnimation();
    emit('cancelled');
    if (stage?.setAttribute) stage.setAttribute('aria-busy', 'false');
    onCancel?.();
    return controller;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearAnimation();
  }

  const controller = {
    start,
    skip,
    cancel,
    destroy,
    get state() { return state; },
  };

  return controller;
}
