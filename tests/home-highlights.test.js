import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Destacados de hoy reparte las tarjetas en todo el ancho disponible', () => {
  const css = fs.readFileSync(new URL('../tamp/src/styles/home.css', import.meta.url), 'utf8');
  const desktopGrid = css.slice(css.indexOf('@media (min-width: 768px)'));

  assert.match(desktopGrid, /grid-template-columns:\s*repeat\(auto-fit, minmax\(min\(100%, 220px\), 1fr\)\)/);
  assert.match(desktopGrid, /justify-content:\s*stretch/);
});
