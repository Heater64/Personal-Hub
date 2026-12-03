import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Destacados de hoy reparte las tarjetas en todo el ancho disponible', () => {
  const css = fs.readFileSync(new URL('../tamp/src/styles/home.css', import.meta.url), 'utf8');
  const desktopGrid = css.slice(css.indexOf('@media (min-width: 768px)'));

  assert.match(desktopGrid, /grid-template-columns:\s*repeat\(auto-fit, minmax\(min\(100%, 220px\), 1fr\)\)/);
  assert.match(desktopGrid, /justify-content:\s*stretch/);
});

test('Inicio muestra la actividad actual de ambas personas en el vistazo de horarios', () => {
  const home = fs.readFileSync(new URL('../tamp/src/pages/Home.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../tamp/src/styles/home.css', import.meta.url), 'utf8');
  assert.match(home, /timeInSpain/);
  assert.match(home, /start_time\.slice\(0, 5\) <= now/);
  assert.match(home, /renderOwner\('Tú'/);
  assert.match(home, /renderOwner\('Tu pareja'/);
  assert.match(home, /clearInterval\(todayScheduleTimer\)/);
  assert.match(css, /\.home-schedule-card__person/);
});
