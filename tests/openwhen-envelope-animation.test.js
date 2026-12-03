import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenWhenEnvelopeAnimation } from '../tamp/src/utils/openwhen-envelope-animation.js';

function fakeStage({ animate = true } = {}) {
  const classes = new Set();
  const stage = {
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
    },
  };
  if (animate) stage.animate = () => ({ cancel() {} });
  return { stage, classes };
}

test('recorre las fases de apertura y completa una sola vez', async () => {
  const { stage, classes } = fakeStage();
  const states = [];
  let completed = 0;
  const controller = createOpenWhenEnvelopeAnimation({
    stage,
    duration: 58,
    onStateChange: state => states.push(state),
    onComplete: () => { completed += 1; },
  });

  controller.start();
  await new Promise(resolve => setTimeout(resolve, 250));

  assert.deepEqual(states, ['preparing', 'unsealing', 'opening', 'extracting', 'expanding', 'reading']);
  assert.equal(completed, 1);
  assert.equal(classes.has('is-opening'), false);
});

test('reduced motion completa sin animación DOM', () => {
  const states = [];
  let completed = 0;
  const controller = createOpenWhenEnvelopeAnimation({
    stage: {},
    reducedMotion: true,
    onStateChange: state => states.push(state),
    onComplete: () => { completed += 1; },
  });

  controller.start();

  assert.deepEqual(states, ['reading']);
  assert.equal(completed, 1);
});

test('skip, cancel y destroy son idempotentes', async () => {
  const { stage } = fakeStage();
  let completed = 0;
  let cancelled = 0;
  const controller = createOpenWhenEnvelopeAnimation({
    stage,
    duration: 100,
    onComplete: () => { completed += 1; },
    onCancel: () => { cancelled += 1; },
  });

  controller.start();
  controller.skip();
  controller.skip();
  controller.cancel();
  controller.destroy();
  await new Promise(resolve => setTimeout(resolve, 120));

  assert.equal(completed, 1);
  assert.equal(cancelled, 0);
  assert.equal(controller.state, 'reading');
});

test('si falta Element.animate continúa mediante clases y no lanza', async () => {
  const { stage } = fakeStage({ animate: false });
  let completed = 0;
  const controller = createOpenWhenEnvelopeAnimation({
    stage,
    duration: 20,
    onComplete: () => { completed += 1; },
  });

  assert.doesNotThrow(() => controller.start());
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(completed, 1);
});
