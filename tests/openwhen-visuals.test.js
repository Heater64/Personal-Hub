import test from 'node:test';
import assert from 'node:assert/strict';
import { visualThemeFor } from '../tamp/src/utils/openwhen-visuals.js';

test('Open When resuelve una identidad lunar para extrañar', () => {
  assert.equal(visualThemeFor({ title: 'Cuando me extrañes', category: 'amor' }), 'moon');
});

test('Open When usa nubes para tristeza y noche profunda para dormir', () => {
  assert.equal(visualThemeFor({ title: 'Cuando estés preocupada', category: 'tristeza' }), 'cloud');
  assert.equal(visualThemeFor({ title: 'Cuando no puedas dormir', category: 'noche' }), 'night');
});

test('Open When usa sol, corazón y naturaleza según la situación', () => {
  assert.equal(visualThemeFor({ title: 'Cuando estés feliz', category: 'alegria' }), 'sun');
  assert.equal(visualThemeFor({ title: 'Cuando necesites un abrazo', category: 'amor' }), 'heart');
  assert.equal(visualThemeFor({ title: 'Cuando necesites motivación', category: 'cuidarte' }), 'nature');
});

test('Open When conserva una variante predeterminada para cartas desconocidas', () => {
  assert.equal(visualThemeFor({ title: 'Una situación inesperada', category: 'desconocida' }), 'default');
});
