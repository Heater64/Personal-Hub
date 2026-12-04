import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const read = file => readFile(new URL(`../tamp/src/${file}`, import.meta.url), 'utf8');
const withoutImports = source => source.replace(/^import\s[\s\S]*?;\s*$/gm, '').replace(/\bexport (?=(?:async )?(?:function|const|class))/g, '');

// Isolated browser, entirely fictional data and in-memory writes. No app session.
test('Sentimientos keeps the saved mood separate from the next draft', async t => {
  const browser = await chromium.launch({ headless: true, channel: process.env.TEST_BROWSER_CHANNEL || 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('**/*', route => route.abort());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const catalog = withoutImports(await read('data/moods.data.js'));
  const source = withoutImports(await read('pages/Sentimientos.js'))
    .replace('const MOOD_SAVE_DELAY_MS = 30_000;', 'const MOOD_SAVE_DELAY_MS = 300;');
  await page.setContent('<!doctype html><html lang="es"><body></body></html>');
  const css = await Promise.all(['design-tokens', 'reset', 'ui', 'sentimientos', 'motion'].map(name => read(`styles/${name}.css`)));
  await page.addStyleTag({ content: css.join('\n') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addScriptTag({ content: `${catalog}\n${withoutImports(await read('utils/escape.js'))}\n${withoutImports(await read('utils/format.js'))}\n
    const writes = [];
    let saved = resolveMood(encodeMood(['triste']));
    let hold = false;
    let fail = false;
    let release;
    let deletes = 0;
    const notices = [];
    const moodStore = {
      getQuickMoods: () => QUICK_MOODS, getPaletteMoods: () => PALETTE_MOODS,
      getCustomMood: () => CUSTOM_MOOD, getTodayMood: () => saved,
      getHistory: () => [], getMoodHistory: async () => [], resolveMood,
      fetchTodayMood: async () => saved,
      saveMoods: async items => {
        writes.push(items.map(item => ({ ...item })));
        if (hold) await new Promise(resolve => { release = resolve; });
        if (fail) throw new Error('fixture save failure');
        saved = resolveMood(encodeMood(items));
        return saved;
      },
      removeTodayMood: async () => { deletes++; saved = null; return { mood: null }; },
    };
    const userStore = { getUser: () => ({ id: 'fixture-self' }), isAdmin: false };
    const renderPageHeader = () => '<h1>Sentimientos</h1>';
    const skeletonHTML = () => ''; const bestStreak = () => 0;
    const saveStreakWidget = () => {}; const icon = () => '';
    const toast = message => notices.push(message); const openSheet = () => {};
    const supabase = null; const fetchPartnerPresence = async () => null;
    ${source}
    window.fixture = {
      writes, notices, setHold: value => { hold = value; }, setFail: value => { fail = value; },
      release: () => release?.(), getDeletes: () => deletes,
      mount: () => { document.body.replaceChildren(SentimientosPage({ navigate() {} })); },
    };
    window.fixture.mount();
  ` });

  await t.test('opening with a saved mood starts with an empty draft', async () => {
    assert.equal(await page.locator('[data-mood][aria-pressed="true"]').count(), 0);
    assert.match(await page.locator('#moodFeedback').innerText(), /Triste/);
    await page.locator('[data-mood="carino"]').click();
    assert.equal(await page.evaluate(() => window.fixture.writes.length), 0);
    assert.equal(await page.locator('[data-mood="carino"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('#moodDraftStatus').innerText(), /Se guardará en/);
    await page.locator('[data-mood="carino"]').click();
    assert.equal(await page.evaluate(() => window.fixture.writes.length), 0);
  });
  await t.test('successful custom submission clears text and selection', async () => {
    await page.locator('#moodMoreBtn').click();
    await page.locator('#moodCustomInput').fill('Emoción de prueba');
    await page.locator('.sent-mood-custom-add').click();
    await page.waitForFunction(() => window.fixture.writes.length === 1);
    assert.equal(await page.locator('#moodCustomInput').inputValue(), '');
    assert.equal(await page.locator('[data-mood][aria-pressed="true"]').count(), 0);
    assert.equal(await page.locator('[data-custom-remove]').count(), 0);
    assert.equal(await page.evaluate(() => window.fixture.getDeletes()), 0);
  });
  await t.test('the following save contains only the new selection', async () => {
    await page.locator('[data-mood="carino"]').click();
    await page.waitForFunction(() => window.fixture.writes.length === 2);
    assert.deepEqual(await page.evaluate(() => window.fixture.writes[1].map(item => item.id)), ['carino']);
  });
  await t.test('an earlier response does not clear a newer selection', async () => {
    await page.evaluate(() => window.fixture.setHold(true));
    await page.locator('[data-mood="triste"]').click();
    await page.waitForFunction(() => window.fixture.writes.length === 3);
    await page.locator('[data-mood="carino"]').click();
    await page.evaluate(() => { window.fixture.setHold(false); window.fixture.release(); });
    assert.equal(await page.locator('[data-mood="carino"]').getAttribute('aria-pressed'), 'true');
    await page.waitForFunction(() => window.fixture.writes.length === 4);
    assert.deepEqual(await page.evaluate(() => window.fixture.writes[3].map(item => item.id)), ['triste', 'carino']);
  });
  await t.test('a failed save keeps the draft to retry', async () => {
    await page.evaluate(() => window.fixture.setFail(true));
    await page.locator('[data-mood="enfadada"]').click();
    await page.waitForFunction(() => window.fixture.notices.length > 0);
    assert.equal(await page.locator('[data-mood="enfadada"]').getAttribute('aria-pressed'), 'true');
  });
  await t.test('clearing a draft never deletes a saved mood', async () => {
    await page.locator('[data-mood="enfadada"]').click();
    await page.waitForTimeout(450);
    assert.equal(await page.evaluate(() => window.fixture.getDeletes()), 0);
  });
  await t.test('text typed while a submission is pending is not erased', async () => {
    await page.evaluate(() => { window.fixture.setFail(false); window.fixture.setHold(true); });
    await page.locator('#moodMoreBtn').click();
    await page.locator('#moodCustomInput').fill('Primer borrador de prueba');
    await page.locator('.sent-mood-custom-add').click();
    await page.waitForFunction(() => window.fixture.writes.length === 6);
    await page.locator('#moodCustomInput').fill('Segundo borrador de prueba');
    await page.evaluate(() => { window.fixture.setHold(false); window.fixture.release(); });
    await page.waitForFunction(() => document.querySelector('#moodFeedback').textContent.includes('Primer borrador de prueba'));
    assert.equal(await page.locator('#moodCustomInput').inputValue(), 'Segundo borrador de prueba');
  });
  await t.test('submitting the same custom text twice does not cancel the draft', async () => {
    await page.evaluate(() => window.fixture.mount());
    const before = await page.evaluate(() => window.fixture.writes.length);
    await page.locator('#moodMoreBtn').click();
    await page.locator('#moodCustomInput').fill('Doble envío de prueba');
    await page.locator('.sent-mood-custom-add').click();
    await page.locator('.sent-mood-custom-add').click();
    await page.waitForTimeout(650);
    assert.equal(await page.evaluate(() => window.fixture.writes.length), before + 1);
    assert.equal(await page.locator('#moodCustomInput').inputValue(), '');
  });
  await t.test('the draft fits narrow and desktop viewports', async () => {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const geometry = await page.locator('.sent-mood').evaluate(element => {
        const input = element.querySelector('input').getBoundingClientRect();
        const button = element.querySelector('.sent-mood-custom-add').getBoundingClientRect();
        return { fits: element.scrollWidth <= element.clientWidth, inputRight: input.right, buttonLeft: button.left };
      });
      assert.equal(geometry.fits, true, `mood form fits ${width}px`);
      assert.ok(geometry.inputRight <= geometry.buttonLeft, `input and submit do not overlap at ${width}px`);
      if (width === 390) await page.screenshot({ path: path.join(tmpdir(), 'personal-hub-mood-draft-390.png') });
    }
  });
  assert.deepEqual(errors, []);
});
