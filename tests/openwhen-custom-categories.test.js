import test from 'node:test';
import assert from 'node:assert/strict';
import {
  customCategoryIdFor,
  mergeOpenWhenCategories,
  normalizeCustomCategories,
  normalizeCustomCategory,
} from '../tamp/src/utils/openwhen-custom-categories.js';

test('Open When normaliza categorías personalizadas y descarta ids inválidos', () => {
  assert.deepEqual(normalizeCustomCategory({ id: 'custom-momentos', title: 'Momentos', emoji: '🌿' }), {
    id: 'custom-momentos', title: 'Momentos', emoji: '🌿', tagline: ''
  });
  assert.equal(normalizeCustomCategory({ id: 'amor', title: 'Duplicada' }), null);
  assert.deepEqual(normalizeCustomCategories([
    { id: 'custom-a', title: 'A' },
    { id: 'custom-a', title: 'Repetida' },
    { id: 'nope', title: 'Inválida' },
  ]).map(category => category.id), ['custom-a']);
});

test('Open When genera ids estables y únicos para categorías nuevas', () => {
  assert.equal(customCategoryIdFor('Cuando necesito calma', []), 'custom-cuando-necesito-calma');
  assert.equal(customCategoryIdFor('Cuando necesito calma', ['custom-cuando-necesito-calma']), 'custom-cuando-necesito-calma-2');
});

test('Open When mezcla categorías nuevas sin duplicar las integradas', () => {
  const base = [{ id: 'amor', title: 'Amor y conexión' }];
  const merged = mergeOpenWhenCategories(base, [{ id: 'custom-viajes', title: 'Viajes', emoji: '🧭' }, { id: 'amor', title: 'Otra' }]);
  assert.deepEqual(merged.map(category => category.id), ['amor', 'custom-viajes']);
});

