import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createOsitosViewState } from '../tamp/src/pages/ositos/navigation.js';

test('la entrada interna guarda su destino para que Atrás restaure la pantalla visible', async () => {
  const source = await readFile(new URL('../tamp/src/pages/OsitosWorld.js', import.meta.url), 'utf8');
  assert.match(source, /__ositosView:nextView/);

  const stack = [{ screen: 'explore', tab: 'mundo', selected: '', storyId: '', chapterIndex: 0, type: 'character', editId: '' }];
  const push = next => stack.push(createOsitosViewState(stack.at(-1), next));
  push({ screen: 'explore', tab: 'historias' });
  push({ screen: 'explore', tab: 'personajes' });
  push({ screen: 'character', selected: 'baton-gordito' });

  stack.pop();
  assert.equal(stack.at(-1).screen, 'explore');
  assert.equal(stack.at(-1).tab, 'personajes');
});

test('las rutas sin clave conservan el contexto y limpian la selección anterior', () => {
  const current = { screen: 'story', tab: 'historias', selected: 'personaje', storyId: 'cuento', chapterIndex: 2, type: 'story', editId: 'id-1' };
  assert.deepEqual(createOsitosViewState(current, { screen: 'reader', chapterIndex: 1 }), {
    screen: 'reader', tab: 'historias', selected: '', storyId: '', chapterIndex: 1, type: 'story', editId: '',
  });
});
