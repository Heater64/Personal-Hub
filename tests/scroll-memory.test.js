import test from 'node:test';
import assert from 'node:assert/strict';

import { restoreTabScroll, saveTabScroll } from '../tamp/src/utils/scrollMemory.js';

test('restoreTabScroll reapplies the saved offset after the router mounts the route', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const scroller = { scrollTop: 0 };
  const fakeWindow = new EventTarget();
  globalThis.window = fakeWindow;
  globalThis.document = { querySelector: () => scroller };

  try {
    saveTabScroll('/rincon', 240);
    restoreTabScroll('/rincon');

    // Router._applyScroll() runs after the page factory returns and resets a
    // newly mounted route to the top. Restoration must still be pending then.
    scroller.scrollTop = 0;
    await new Promise(resolve => setTimeout(resolve, 80));

    assert.equal(scroller.scrollTop, 240);
  } finally {
    fakeWindow.dispatchEvent(new Event('keydown'));
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete globalThis.window;
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  }
});
