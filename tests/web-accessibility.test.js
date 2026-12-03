import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';

const gamesDir = path.resolve('tamp/public/games');

test('el saludo de Inicio reserva espacio para el apodo en tablet', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/home.css'), 'utf8');
  const tablet = css.match(/@media \(min-width:\s*601px\) and \(max-width:\s*840px\) \{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(tablet, /\.home-topbar__greet\s*\{[^}]*font-size:\s*clamp\([^;]*calc\(/);
});

test('Just The Way You Are ofrece seek accesible por teclado y no inicia audio al cargar', async () => {
  const source = await readFile(path.resolve('tamp/src/pages/JustTheWayYouAre.js'), 'utf8');

  assert.match(source, /id="progressTrack"[^>]*role="slider"/);
  assert.match(source, /aria-valuemin="0"/);
  assert.match(source, /aria-valuetext=/);
  assert.match(source, /progressTrack\?\.addEventListener\('keydown'/);
  assert.match(source, /loadedmetadata/);
  assert.match(source, /ArrowLeft|ArrowRight/);
  assert.match(source, /audio id="jtAudio" loop preload="metadata"/);
  assert.doesNotMatch(source, /Attempt autoplay gracefully/);
  const styles = await readFile(path.resolve('tamp/src/styles/justthewayyouare.css'), 'utf8');
  assert.match(styles, /\.jt-progress-track:focus-visible\s*\{/);
  assert.match(styles, /\.jt-progress-track\s*\{[^}]*min-height:\s*44px;/);
  assert.match(styles, /\.jt-progress-track\s*\{[^}]*background:\s*transparent;/);
  assert.match(styles, /\.jt-progress-track::before\s*\{[^}]*height:\s*3px;/);
  assert.match(styles, /\.jt-progress-fill\s*\{[^}]*height:\s*3px;/);
});

test('el campo de Login muestra contorno inmediato al recibir foco de teclado', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/login.css'), 'utf8');

  assert.match(css, /\.form-input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--primary\);/);
  assert.match(css, /\.form-input:focus-visible\s*\{[^}]*transition:\s*none;/);
});

test('la navegación mensual conserva objetivos táctiles mínimos de 44 px', async () => {
  const styles = path.resolve('tamp/src/styles');
  const [ui, agenda, calendar, feelings, surprises, admin] = await Promise.all([
    readFile(path.join(styles, 'ui.css'), 'utf8'),
    readFile(path.join(styles, 'agenda.css'), 'utf8'),
    readFile(path.join(styles, 'calendario.css'), 'utf8'),
    readFile(path.join(styles, 'sentimientos.css'), 'utf8'),
    readFile(path.join(styles, 'sorpresas.css'), 'utf8'),
    readFile(path.join(styles, 'admin.css'), 'utf8'),
  ]);

  assert.match(ui, /\.icon-btn\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(agenda, /\.ag-textbtn\s*\{[^}]*min-height:\s*44px;/);
  assert.match(calendar, /\.cal-today-btn\s*\{[^}]*min-height:\s*44px;/);
  assert.doesNotMatch(calendar, /\.cal-nav \.icon-btn\s*\{[^}]*width:\s*3[0-9]px/);
  assert.doesNotMatch(feelings, /\.sent-history-nav \.icon-btn\s*\{[^}]*width:\s*3[0-9]px/);
  assert.doesNotMatch(surprises, /\.srp-month-nav \.icon-btn\s*\{[^}]*width:\s*3[0-9]px/);
  assert.match(admin, /\.moods-nav-btn\s*\{[^}]*width:\s*44px;\s*height:\s*44px;/);
  assert.match(admin, /\.admin-cal-nav \.admin-btn-sm\s*\{[^}]*min-width:\s*44px;\s*min-height:\s*44px;/);
});

test('los controles del dashboard de administración reservan 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/admin.css'), 'utf8');

  assert.match(css, /\.dash-range-select\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.admin-btn-ghost\s*\{[^}]*min-width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.dash-chart-toggle\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.dash-link\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.dash-more-btn\s*\{[^}]*min-height:\s*44px;/);
});

test('los controles de Sentimientos reservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/sentimientos.css'), 'utf8');

  assert.match(css, /\.sent-mood-btn\s*\{[^}]*min-width:\s*44px;/);
  assert.match(css, /\.sent-month-person\s*\{[^}]*min-height:\s*44px;/);
});

test('el visor multimedia conserva controles táctiles y foco visible en pantallas pequeñas', async () => {
  const lightbox = await readFile(path.resolve('tamp/src/styles/lightbox.css'), 'utf8');
  const mobile = lightbox.match(/@media \(max-width: 640px\) \{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(mobile, /\.ml-nav\s*\{\s*width:\s*44px;\s*height:\s*44px;/);
  assert.match(mobile, /\.ml-topbar-btn\s*\{\s*width:\s*44px;\s*height:\s*44px;/);
  assert.match(mobile, /\.ml-zoom-btn,\s*\.ml-rotate-btn\s*\{\s*width:\s*44px;\s*height:\s*44px;/);
  assert.match(mobile, /\.ml-vc-btn\s*\{\s*width:\s*44px;\s*height:\s*44px;/);
  assert.match(lightbox, /\.media-lightbox :is\(button, \.ml-thumb\):focus-visible\s*\{[^}]*outline:\s*2px solid var\(--theme-accent\)/);
  assert.doesNotMatch(lightbox, /transition:\s*all\b/);
});

test('los controles principales de Series conservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/series.css'), 'utf8');

  assert.match(css, /\.sx-tab\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-icon-btn\s*\{[^}]*width:\s*44px;\s*height:\s*44px;/);
  assert.match(css, /\.sx-continue-title\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-step\s*\{[^}]*width:\s*44px;\s*height:\s*44px;/);
  assert.match(css, /\.sx-more\s*\{[^}]*width:\s*44px;\s*height:\s*44px;/);
  assert.match(css, /\.sx-link\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-seg button\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-btn--compact\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-pick-body \.sx-btn\s*\{[^}]*min-height:\s*44px;/);
});

test('la búsqueda y el favorito de Biblioteca de Series conservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/series.css'), 'utf8');

  assert.match(css, /\.sx-filters-head\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-search input\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-fav\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.sx-fav::before\s*\{[^}]*inset:\s*7px;[^}]*border-radius:\s*8px;[^}]*background:/);
  assert.match(css, /\.sx-fav:hover::before\s*\{[^}]*background:/);
});

test('los controles de la ficha de Series conservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/series.css'), 'utf8');
  const narrow = css.match(/@media \(max-width:\s*560px\) \{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(css, /\.sx-back\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.sx-detail-actions \.sx-icon-btn\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.sx-rating-select\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-ep-page\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.sx-ep-page-select select\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-common-item\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.sx-mini\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.doesNotMatch(narrow, /\.sx-(?:rating-select|ep-page|mini|common-item)[^}]*\{[^}]*?(?:min-height|width|height):\s*(?:3[0-9]|4[0-3])px/);
});

test('las fechas del calendario del ánimo conservan un objetivo de 44 px en móvil estrecho', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/sentimientos.css'), 'utf8');
  const cell = css.match(/\.sent-hist-cell\s*\{([^}]*)\}/)?.[1] || '';
  const hitTarget = css.match(/\.sent-hist-cell\.is-openable::before\s*\{([^}]*)\}/)?.[1] || '';
  const narrow = css.match(/@media \(max-width:\s*400px\)\s*\{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(cell, /min-height:\s*4[4-9]px;/);
  assert.match(hitTarget, /width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(hitTarget, /pointer-events:\s*auto;/);
  assert.doesNotMatch(narrow, /\.sent-hist-cell\s*\{[^}]*min-height:\s*40px;/);
});

test('las acciones de Razones conservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/razones.css'), 'utf8');

  assert.match(css, /\.razones-chip\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.razones-admin-btn\s*\{[^}]*min-height:\s*44px;/);
  assert.match(css, /\.razon-fav\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.razon-menu-btn\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.doesNotMatch(css, /transition:\s*all\s+var\(--dur-fast\)/);
});

test('la retirada de Curiosidades no deja estilos de interacción exclusivos', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/rincon.css'), 'utf8');
  assert.doesNotMatch(css, /\.disco-|\.curio-/);
});

test('los controles de edición del perfil alcanzan 44 px', async () => {
  const [profile, ui] = await Promise.all([
    readFile(path.resolve('tamp/src/styles/profile.css'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/ui.css'), 'utf8'),
  ]);

  assert.match(profile, /\.prof-name-edit\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(profile, /\.prof-seg-btn\s*\{[^}]*min-height:\s*44px;/);
  assert.match(profile, /\.prof-days-edit\s*\{[^}]*min-height:\s*44px;/);
  assert.match(profile, /\.prof-btn--sm\s*\{[^}]*min-height:\s*44px;/);
  assert.match(profile, /\.prof-toggle\s*\{[^}]*height:\s*44px;/);
  assert.match(profile, /\.prof-toggle-slider\s*\{[^}]*inset:\s*6px 0;/);
  assert.match(ui, /\.prof-seg-btn\s*\{[^}]*min-height:\s*44px;/);
});

test('la navegación lateral reserva áreas táctiles de 44 px', async () => {
  const [nav, ui] = await Promise.all([
    readFile(path.resolve('tamp/src/styles/nav.css'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/ui.css'), 'utf8'),
  ]);

  assert.match(nav, /\.side-logout\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(ui, /\.side-search\s*\{[^}]*min-height:\s*44px;/);
});

test('los tabs de secciones de Administración reservan 44 px y conservan desplazamiento', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/admin.css'), 'utf8');
  const tabRules = [...css.matchAll(/\.admin-section-tab\s*\{([^}]*)\}/g)]
    .map(match => match[1])
    .filter(rule => /min-height:/.test(rule));
  const track = css.match(/\.admin-section-nav__track\s*\{([^}]*)\}/)?.[1] || '';

  assert.equal(tabRules.length, 2, 'se esperan las reglas de tamaño base y estrecha de los tabs');
  for (const rule of tabRules) assert.match(rule, /min-height:\s*44px;/);
  assert.match(track, /overflow-x:\s*auto;/);
});

test('Open When conserva objetivos de 44 px para acciones y medios', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8');
  const action = css.match(/\.ow-card-action-btn\s*\{([^}]*)\}/)?.[1] || '';
  const actionVisualRules = [...css.matchAll(/(?:^|\})\s*\.ow-card-action-btn::before\s*\{([^}]*)\}/g)].map(match => match[1]);

  assert.match(css, /\.ow-play-btn\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.ow-album-thumb\s*\{[^}]*width:\s*44px;[^}]*height:\s*44px;/);
  assert.match(css, /\.ow-admin-btn\s*\{[^}]*min-height:\s*44px;/);
  assert.match(action, /width:\s*44px;/);
  assert.match(action, /height:\s*44px(?:;|$)/);
  assert.ok(actionVisualRules.some(rule => /inset:\s*8px;/.test(rule)));
  assert.match(css, /\.ow-card-action-btn:focus-visible\s*\{[^}]*outline:\s*2px solid/);
});

test('Open When apila las cartas en una sola columna en móvil', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8');

  assert.ok(
    css.includes('@media(max-width:520px){.ow-cats{grid-template-columns:1fr}.ow-grid{grid-template-columns:1fr}'),
    'la regla móvil de Open When debe apilar la cuadrícula'
  );
});

test('Open When usa una cabecera principal compacta con contadores reales', async () => {
  const [page, css] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8'),
  ]);

  assert.match(page, /class="ow-landing-head"/);
  assert.match(page, /class="ow-landing-back[^"]*"[^>]*data-landing-back/);
  assert.match(page, /class="ow-landing-create"[^>]*data-new-letter/);
  assert.match(page, /PARA CADA MOMENTO/);
  assert.match(page, /id="ow-landing-title">Open When/);
  assert.match(page, /Cartas disponibles/);
  assert.match(page, /Por descubrir/);
  assert.match(page, /Leídas/);
  assert.match(page, /Math\.max\(0, list\.length - n\)/);
  assert.doesNotMatch(page, /Una carta para cada momento/);
  assert.doesNotMatch(page, /data-explore/);
  assert.match(css, /\.ow-landing-head\s*\{/);
  assert.match(css, /\.ow-landing-stats\s*\{/);
  assert.match(css, /\.ow-landing-art.*ow-envelope/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test('Open When conserva categorías y borradores fuera de la cabecera', async () => {
  const page = await readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8');

  assert.match(page, /id="owCategories"/);
  assert.match(page, /cats\.map\(catCard\)/);
  assert.match(page, /data-drafts/);
  assert.match(page, /Mis borradores/);
});

test('Open When permite preparar una categoría nueva desde el editor admin', async () => {
  const [page, css, db] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8'),
    readFile(path.resolve('tamp/src/services/db.service.js'), 'utf8'),
  ]);

  assert.match(page, /ow-category-add-trigger/);
  assert.match(page, /owNewCategoryTitle/);
  assert.match(page, /owNewCategoryEmoji/);
  assert.match(page, /owNewCategoryTagline/);
  assert.match(page, /customCategoryIdFor/);
  assert.match(page, /saveOpenWhenCatalog\(nextCustom, savedCategories\)/);
  assert.match(page, /if \(!userStore\.isAdmin\) return;/);
  assert.match(db, /async function getOpenWhenCatalog\(\)/);
  assert.match(db, /async function saveOpenWhenCatalog\(customLetters, customCategories = \[\]\)/);
  assert.match(css, /\.ow-new-category-panel\s*\{/);
  assert.match(css, /\.ow-category-confirm\s*\{/);
});

test('Open When usa sobres temáticos y comunica lectura con la ilustración', async () => {
  const [page, css] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8'),
  ]);

  assert.match(page, /visualThemeFor\(letter\)/);
  assert.match(page, /class="ow-card ow-card--\$\{visualTheme\}/);
  assert.doesNotMatch(page, /ow-card__seen/);
  assert.match(css, /\.ow-envelope--closed \.ow-env-paper/);
  assert.match(css, /\.ow-envelope--open \.ow-env-flap/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test('Open When mantiene la tarjeta pulsable sin abrir al tocar controles internos', async () => {
  const page = await readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8');

  assert.match(page, /<article class="ow-card ow-card--\$\{visualTheme\}[^>]*data-open="\$\{letter\.id\}"[^>]*tabindex="0"/);
  assert.match(page, /const admin = e\.target\.closest\('\.ow-card__admin'\)/);
  assert.match(page, /const card = e\.target\.closest\('\.ow-card\[data-open\]'\)/);
  assert.match(page, /e\.target\.closest\('button,summary,a,details'\)/);
});

test('Open When usa una cabecera de categoría única y distribución persistente', async () => {
  const [page, css] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8'),
  ]);

  assert.match(page, /class="ow-category-topbar"/);
  assert.match(page, /class="ow-category-hero ow-category-hero--\$\{cat\.id\}"/);
  assert.match(page, /data-layout="\$\{columns\}"/);
  assert.match(page, /setUserPref\(OPENWHEN_LAYOUT_KEY/);
  assert.match(page, /navigator\.vibrate\?\.\(8\)/);
  assert.match(page, /openwhen-category-active/);
  assert.doesNotMatch(page, /Nueva en \$\{escapeHtml\(cat\.title\)\}/);
  assert.match(css, /\.ow-category-topbar\s*\{[^}]*position:\s*sticky/);
  assert.match(css, /\.ow-category-controls\s*\{[^}]*position:\s*sticky/);
  assert.match(css, /\.ow-category-hero\s*\{[^}]*--ow-scroll-progress/);
  assert.match(css, /\.ow-grid--1\s*\{[^}]*grid-template-columns:\s*1fr/);
});

test('Open When expone un escenario reutilizable para la apertura física del sobre', async () => {
  const [page, css] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/OpenWhen.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/openwhen.css'), 'utf8'),
  ]);

  for (const className of [
    'ow-envelope-stage',
    'ow-envelope-stage__ambient',
    'ow-envelope-stage__particles',
    'ow-envelope-stage__paper',
    'ow-envelope-stage__back',
    'ow-envelope-stage__flap-front',
    'ow-envelope-stage__flap-inner',
    'ow-envelope-stage__fold-front',
    'ow-envelope-stage__seal',
    'ow-envelope-stage__skip',
  ]) {
    assert.match(page, new RegExp(className));
  }
  assert.match(page, /createOpenWhenEnvelopeAnimation/);
  assert.match(page, /requestAnimationFrame\(\(\) => revealLetter\(\)\)/);
  assert.match(page, /data-open-envelope.*revealLetter\(true\)/s);
  assert.match(page, /data-replay-open/);
  assert.match(page, /function replayOpening/);
  assert.match(page, /replayOpening\(replay\.dataset\.replayOpen\)/);
  assert.match(css, /\.ow-envelope-stage\s*\{[^}]*perspective/);
  assert.match(css, /\.ow-envelope-stage\.is-unsealing/);
  assert.match(css, /\.ow-envelope-stage\.is-opening/);
  assert.match(css, /\.ow-envelope-stage\.is-extracting/);
  assert.match(css, /\.ow-envelope-stage\.is-expanding/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test('Those Eyes conserva un botón de reproducción de 44 px en todos los breakpoints', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/thoseeyes.css'), 'utf8');
  const playButtonRules = [...css.matchAll(/\.thoseeyes-play-btn\s*\{([^}]*)\}/g)]
    .map(match => match[1])
    .filter(rule => /(?:width|height):/.test(rule));

  assert.ok(playButtonRules.length >= 4, 'se esperan reglas base y responsive');
  for (const rule of playButtonRules) {
    const width = Number(rule.match(/width:\s*(\d+)px/)?.[1]);
    const height = Number(rule.match(/height:\s*(\d+)px/)?.[1]);
    assert.ok(width >= 44 && height >= 44, `objetivo insuficiente: ${width} × ${height} px`);
  }
});

test('los controles de Sorpresas reservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/sorpresas.css'), 'utf8');
  const rule = selector => css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';

  assert.match(rule('\\.srp-subhead__back'), /width:\s*44px;/);
  assert.match(rule('\\.srp-head__more'), /width:\s*44px;/);
  assert.match(rule('\\.srp-head__more'), /height:\s*44px;/);
  assert.match(rule('\\.srp-tabs button'), /min-height:\s*44px;/);
  assert.match(rule('\\.srp-search input'), /min-height:\s*44px;/);
  assert.match(rule('\\.srp-gift__more'), /width:\s*44px;/);
  assert.match(rule('\\.srp-gift__more'), /height:\s*44px;/);
});

test('Sorpresas usa una cabecera editorial y navegación contextual integrada', async () => {
  const [page, css] = await Promise.all([
    readFile(path.resolve('tamp/src/pages/Sorpresas.js'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/sorpresas.css'), 'utf8'),
  ]);
  assert.match(page, /srp-editorial--gifts/);
  assert.match(page, /srp-editorial--people/);
  assert.match(page, /srp-editorial--agenda/);
  assert.match(page, /data-new-gift/);
  assert.match(css, /\.srp-tabs button::after/);
  assert.match(css, /\.srp-editorial__stats/);
  assert.match(page, /srp-delivery/);
  assert.match(css, /prefers-reduced-motion/);
});

test('las pestañas de Rincón y la búsqueda de Galería reservan 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/rincon.css'), 'utf8');
  const tabs = [...css.matchAll(/\.rincon-tabs \.chip\s*\{([^}]*)\}/g)].map(match => match[1]);
  const search = css.match(/\.memes-search input\s*\{([^}]*)\}/)?.[1] || '';

  assert.ok(tabs.some(rule => /min-height:\s*44px;/.test(rule)));
  assert.match(search, /min-height:\s*44px;/);
});

test('los controles de Minecraft reservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/minecraft.css'), 'utf8');
  const rule = selector => css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';

  assert.match(rule('\\.mc-subnav \\.chip'), /min-height:\s*44px;/);
  assert.match(rule('\\.rincon-back-btn'), /min-height:\s*44px;/);
  assert.match(rule('\\.mc-add-world'), /min-height:\s*44px;/);
  assert.match(rule('\\.mc-world-menu'), /width:\s*44px;/);
  assert.match(rule('\\.mc-world-menu'), /height:\s*44px;/);
});

test('los controles de la biblioteca de Memes reservan 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/rincon.css'), 'utf8');
  const rule = selector => css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';

  assert.match(rule('\\.meme-sort-btn'), /min-height:\s*44px;/);
  assert.match(rule('\\.meme-album-menu'), /width:\s*44px;/);
  assert.match(rule('\\.meme-album-menu'), /height:\s*44px;/);
  assert.match(rule('\\.meme-cta-btn'), /min-height:\s*44px;/);
});

test('los botones pequeños compartidos reservan un objetivo de 44 px', async () => {
  const [ui, surprises] = await Promise.all([
    readFile(path.resolve('tamp/src/styles/ui.css'), 'utf8'),
    readFile(path.resolve('tamp/src/styles/sorpresas.css'), 'utf8'),
  ]);
  const smallButton = ui.match(/\.btn--sm\s*\{([^}]*)\}/)?.[1] || '';
  const surpriseButton = surprises.match(/\.srp-head__new\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(smallButton, /min-height:\s*44px;/);
  assert.match(surpriseButton, /min-height:\s*44px;/);
});

test('las acciones de las tarjetas de Agenda reservan 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/agenda.css'), 'utf8');
  const action = css.match(/\.ag-card__action\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(action, /min-height:\s*44px;/);
});

test('los controles visibles de Canciones reservan objetivos de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/canciones.css'), 'utf8');
  const rule = selector => css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';

  assert.match(rule('\\.music-more'), /min-height:\s*44px;/);
  assert.match(rule('\\.music-pl-tab'), /min-height:\s*44px;/);
  for (const selector of ['\\.music-queue-btn', '\\.music-pl-manage-btn', '\\.music-track-fav', '\\.music-track-menu']) {
    assert.match(rule(selector), /width:\s*44px;/);
    assert.match(rule(selector), /height:\s*44px;/);
  }

  assert.match(rule('\\.music-track'), /grid-template-columns:\s*28px 54px 1fr auto 44px 44px 36px;/);
  assert.match(css, /@media \(max-width: 768px\)[\s\S]*?\.music-track\s*\{[^}]*grid-template-columns:\s*26px 42px 1fr auto 44px 44px;/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*?\.music-track\s*\{[^}]*grid-template-columns:\s*22px 42px 1fr 44px 44px;/);
});

test('el campo y el limpiador de búsqueda de Música reservan 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/canciones.css'), 'utf8');
  const rule = selector => css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';

  assert.match(rule('\\.music-search-wrap'), /padding:\s*0\s+16px;/);
  assert.match(rule('\\.music-search-input'), /min-height:\s*44px;/);
  assert.match(rule('\\.music-search-clear'), /width:\s*44px;/);
  assert.match(rule('\\.music-search-clear'), /height:\s*44px;/);
});

test('gestión de playlist conserva un disco compacto dentro del objetivo de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/canciones.css'), 'utf8');
  const manage = css.match(/\.music-playlist-manage\s*\{([^}]*)\}/)?.[1] || '';
  const visual = css.match(/\.music-playlist-manage::before\s*\{([^}]*)\}/)?.[1] || '';
  const hover = css.match(/\.music-playlist-manage:hover::before,\s*\.music-playlist-manage\.is-open::before\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(manage, /width:\s*44px;/);
  assert.match(manage, /height:\s*44px;/);
  assert.match(visual, /inset:\s*7px;/);
  assert.match(visual, /backdrop-filter:\s*blur\(6px\)/);
  assert.match(hover, /background:\s*var\(--theme-accent,\s*#e8735a\)/);
});

test('el cierre de los modales de Canciones reserva 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/canciones.css'), 'utf8');
  const close = css.match(/\.music-modal-close\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(close, /width:\s*44px;/);
  assert.match(close, /height:\s*44px;/);
});

test('los minijuegos permiten ampliar la página con los controles del navegador', async () => {
  const files = (await readdir(gamesDir)).filter(file => file.endsWith('.html'));
  const restricted = [];

  for (const file of files) {
    const html = await readFile(path.join(gamesDir, file), 'utf8');
    if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:\.0)?(?:\s*[,;]|\s*"|$)/i.test(html)) {
      restricted.push(file);
    }
  }

  assert.deepEqual(restricted, [], `juegos que bloquean el zoom: ${restricted.join(', ')}`);
});

test('2048 expone el tablero y sus cambios a lectores de pantalla', async () => {
  const html = await readFile(path.join(gamesDir, '2048.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="boardAnnounce"([^>]*)>/)?.[1] || '';
  const draw = html.match(/function draw\(\) \{([\s\S]*?)function roundRect/)?.[1] || '';
  const keyboard = html.match(/canvas\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /\.sr-only\s*\{[^}]*clip:\s*rect\(0,\s*0,\s*0,\s*0\)/);
  assert.match(html, /id="gameCanvas"[^>]*aria-label="Tablero de 2048[^"]*"/);
  assert.match(html, /const rows = grid\.map\(\(row, index\) =>/);
  assert.match(html, /row\.map\(value => value \|\| 'vacía'\)/);
  assert.match(draw, /updateBoardAnnouncement\(\)/);
  assert.match(draw, /grid\[r\]\[c\]/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.match(keyboard, /if \(k === 'r' \|\| k === 'R'\)/);
  assert.doesNotMatch(html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '', /resetGame\(\)|togglePause\(\)/);
  assert.match(html, /Con el tablero enfocado: Flechas\/WASD mover · P pausa · R nueva partida/);
});

test('Conecta 4 expone la cuadrícula y sus movimientos a lectores de pantalla', async () => {
  const html = await readFile(path.join(gamesDir, 'conecta4.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="moveAnnounce"([^>]*)>/)?.[1] || '';
  const draw = html.match(/function draw\(\) \{([\s\S]*?)function canvasToCol/)?.[1] || '';
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /\.sr-only\s*\{[^}]*clip:\s*rect\(0,\s*0,\s*0,\s*0\)/);
  assert.match(html, /id="boardDescription"[^>]*role="region"[^>]*aria-label="Estado actual del tablero"/);
  assert.match(html, /const description = board\.map\(\(row, r\) =>/);
  assert.match(html, /columna \$\{c \+ 1\}: \$\{player === 1 \? 'jugador 1, ficha roja'/);
  assert.match(html, /board\[r\]\[c\]/);
  assert.match(draw, /boardDescription\.textContent = description/);
  assert.match(html, /moveAnnounce\.textContent = `Jugador \$\{turn\} coloca una ficha/);
  assert.match(html, /moveAnnounce\.textContent = 'Partida nueva\. Turno del Jugador 1\.'/);
  assert.match(html, /La columna \$\{col \+ 1\} está llena\. Elige otra columna\./);
  assert.match(html, /if \(checkWin\(row, col\)\) \{\s*over = true;\s*moveAnnounce\.textContent = `¡Jugador \$\{turn\} ha ganado!`;/);
  assert.match(html, /else if \(board\.every\(r => r\.every\(c => c\)\)\) \{\s*over = true;\s*moveAnnounce\.textContent = 'La partida termina en empate\.'/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('resetGame()'));
  assert.match(html, /Con el tablero enfocado: 1–7 suelta ficha · P\/Escape pausa · R reinicia/);
});

test('Hundir la flota confina el cambio de turno y limita el atajo de reinicio', async () => {
  const html = await readFile(path.join(gamesDir, 'battleship.html'), 'utf8');
  const passOverlay = html.match(/<div class="pass-overlay" id="passOverlay"[^>]*>/)?.[0] || '';
  const gameMessage = html.match(/<div class="game-message" id="gameMessage"[^>]*>/)?.[0] || '';
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const showPass = html.match(/function showPassOverlay\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';
  const showMessage = html.match(/function showMessage\(icon, title, text\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(passOverlay, /role="dialog"/);
  assert.match(passOverlay, /aria-modal="true"/);
  assert.match(passOverlay, /aria-labelledby="passTitle"/);
  assert.match(gameMessage, /role="alertdialog"/);
  assert.match(gameMessage, /aria-modal="true"/);
  assert.match(gameMessage, /aria-labelledby="msgTitle"/);
  assert.match(showPass, /gameContainer\.inert = true;/);
  assert.match(showPass, /passBtn\.focus\(\{ preventScroll: true \}\)/);
  assert.match(showMessage, /gameContainer\.inert = true;/);
  assert.match(showMessage, /msgBtn\.focus\(\{ preventScroll: true \}\)/);
  assert.match(html, /passOverlay\.addEventListener\('keydown', \(e\) => \{\s*if \(e\.key === 'Tab'\) \{\s*e\.preventDefault\(\);\s*passBtn\.focus\(\);/);
  assert.match(html, /passOverlay\.classList\.remove\('show'\);\s*gameContainer\.inert = false;[\s\S]*?canvas\.focus\(\{ preventScroll: true \}\)/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.doesNotMatch(keyboard, /Enter|passOverlay/);
  assert.match(html, /Con el tablero enfocado: R nueva partida/);
});

test('Memoria limita el reinicio al foco de una carta y evita repeticiones', async () => {
  const html = await readFile(path.join(gamesDir, 'memoria.html'), 'utf8');
  const gridShortcuts = html.match(/grid\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const globalKeyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /id="gameGrid"/);
  assert.match(gridShortcuts, /if \(e\.repeat\) return;/);
  assert.match(gridShortcuts, /if \(e\.key === 'r' \|\| e\.key === 'R' \|\| e\.key === 'n' \|\| e\.key === 'N'\) \{[\s\S]*?newGame\(\)/);
  assert.doesNotMatch(globalKeyboard, /e\.key === '[rRnN]'/);
  assert.match(html, /Con una carta enfocada: Enter\/Espacio voltea · R\/N nueva partida/);
  assert.match(html, /grid\.querySelector\('\.card'\)\?\.focus\(\{ preventScroll: true \}\)/);
});

test('Buscaminas permite recorrer y jugar el tablero con teclado', async () => {
  const html = await readFile(path.join(gamesDir, 'buscaminas.html'), 'utf8');
  const board = html.match(/<div class="board" id="board"([^>]*)>/)?.[1] || '';
  const shortcuts = html.match(/boardEl\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(board, /\brole="grid"/);
  assert.match(board, /\baria-label="Tablero de Buscaminas"/);
  assert.match(html, /class="game-message" id="gameMessage" role="alert" aria-atomic="true"/);
  assert.match(html, /Con una casilla enfocada: Flechas mover · Enter\/Espacio revelar o marcar · B: bandera/);
  assert.match(html, /rowEl\.setAttribute\('role', 'row'\)/);
  assert.match(html, /cell\.setAttribute\('role', 'gridcell'\)/);
  assert.match(html, /cell\.setAttribute\('aria-label', `Fila \$\{y \+ 1\}, columna \$\{x \+ 1\}: \$\{cellState\}`\)/);
  assert.match(html, /cell\.tabIndex = x === activeCell\.x && y === activeCell\.y \? 0 : -1/);
  assert.match(html, /const moves = \{\s*ArrowLeft: \[-1, 0\], ArrowRight: \[1, 0\],\s*ArrowUp: \[0, -1\], ArrowDown: \[0, 1\]/);
  assert.match(html, /e\.key === 'Enter' \|\| e\.key === ' '/);
  assert.match(shortcuts, /if \(e\.repeat\) return;/);
  assert.match(shortcuts, /if \(e\.key === 'b' \|\| e\.key === 'B'\)/);
  assert.match(shortcuts, /if \(e\.key === 'r' \|\| e\.key === 'R'\) \{[\s\S]*?getCellElement\(activeCell\.x, activeCell\.y\)\?\.focus/);
  assert.match(html, /R: nuevo juego/);
  assert.match(html, /hideMessage\(\);\s*resetGame\(\);\s*getCellElement\(activeCell\.x, activeCell\.y\)\?\.focus\(\);/);
});

test('Tres en Raya anuncia el estado y permite jugar con el teclado', async () => {
  const html = await readFile(path.join(gamesDir, 'tresenraya.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="boardAnnounce"([^>]*)>/)?.[1] || '';
  const draw = html.match(/function draw\(\) \{([\s\S]*?)canvas\.addEventListener\('click'/)?.[1] || '';
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /\.sr-only\s*\{[^}]*clip:\s*rect\(0,\s*0,\s*0,\s*0\)/);
  assert.match(html, /id="gameCanvas"[^>]*aria-label="Tres en Raya[^"]*"/);
  assert.match(html, /Con el tablero enfocado: Flechas para mover · Enter\/Espacio o 1–9 para jugar/);
  assert.match(html, /function updateBoardAnnouncement\(/);
  assert.match(draw, /updateBoardAnnouncement\(\)/);
  assert.match(html, /e\.key === 'ArrowRight'/);
  assert.match(html, /playMove\(activeCell\)/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf("e.key === 'r'"));
  assert.match(keyboard, /if \(e\.repeat && \([\s\S]*?\)\) return;/);
  assert.match(html, /getElementById\('resetBtn'\)\.addEventListener\('click', \(\) => \{ resetGame\(\); canvas\.focus\(\{ preventScroll: true \}\); \}\)/);
});

test('Breakout anuncia puntuación, vidas y controles de teclado', async () => {
  const html = await readFile(path.join(gamesDir, 'breakout.html'), 'utf8');
  const canvas = html.match(/<canvas id="gameCanvas"([^>]*)>/)?.[1] || '';
  const announce = html.match(/<p class="sr-only" id="gameAnnounce"([^>]*)>/)?.[1] || '';
  const gameMessage = html.match(/<div class="game-message" id="gameMessage"([^>]*)>/)?.[1] || '';
  const gameStart = html.match(/<div class="game-message(?: show)?" id="gameStart"([^>]*)>/)?.[1] || '';
  const keyboardHandlers = [...html.matchAll(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/g)].map((match) => match[1]);

  assert.match(canvas, /\btabindex="0"/);
  assert.match(canvas, /\baria-label="Breakout[^"]*"/);
  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /Flechas izquierda y derecha para mover la paleta/);
  assert.match(html, /function updateGameAnnouncement\(/);
  assert.match(html, /updateGameAnnouncement\('Bloque destruido'\)/);
  assert.match(html, /updateGameAnnouncement\('Has perdido una vida'\)/);
  assert.match(gameMessage, /role="alertdialog"[^>]*aria-modal="true"[^>]*aria-labelledby="msgTitle"[^>]*aria-describedby="msgText"/);
  assert.match(gameStart, /role="dialog"[^>]*aria-modal="true"[^>]*aria-labelledby="startTitle"[^>]*aria-describedby="startDescription"/);
  assert.match(html, /id="startDescription"/);
  assert.match(html, /const gameSurface = document\.querySelector\('\.game-container'\)/);
  assert.match(html, /gameSurface\.inert = true;\s+document\.getElementById\('startBtn'\)\.focus\(\{ preventScroll: true \}\)/,
    'la pantalla de inicio bloquea la superficie de juego y enfoca Jugar');
  assert.match(html, /gameMessage\.classList\.add\('show'\);\s+requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(\{ preventScroll: true \}\)/,
    'la pantalla de resultado recibe el foco al abrir');
  assert.match(html, /document\.getElementById\('gameStart'\)\.classList\.remove\('show'\);\s+gameSurface\.inert = false;[\s\S]*?canvas\.focus\(\{ preventScroll: true \}\)/,
    'Jugar devuelve la navegación al tablero');
  assert.match(html, /if \(activeDialog && e\.key === 'Tab'\)[\s\S]*?e\.preventDefault\(\)[\s\S]*?activeDialog\.querySelector\('button:not\(:disabled\)'\)\?\.focus/,
    'Tab permanece dentro del diálogo con el único control disponible');
  assert.match(html, /document\.getElementById\('startBtn'\)[\s\S]*?canvas\.focus\(/);
  assert.equal(keyboardHandlers.length, 1, 'un solo manejador debe coordinar los controles del teclado');
  assert.match(keyboardHandlers[0], /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboardHandlers[0], /if \(!e\.repeat\) togglePause\(\)/);
  assert.match(html, /canvas\.addEventListener\('blur', \(\) => \{[\s\S]*?keys\[key\] = false/);
});

test('Lanza Cuchillos limita Espacio y pausa al canvas enfocado', async () => {
  const html = await readFile(path.join(gamesDir, 'cuchillos.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /<canvas id="gameCanvas"[^>]*tabindex="0"/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(e\.code === 'Space'\) \{\s*e\.preventDefault\(\);\s*if \(!e\.repeat\) throwKnife\(\);\s*return;\s*\}/);
  assert.match(keyboard, /if \(\(e\.key === 'p' \|\| e\.key === 'P'\) && !e\.repeat\) togglePause\(\);/);
  assert.match(html, /Con la diana enfocada: Espacio lanza · P pausa/);
});

test('Meteoritos limita el movimiento y la pausa al campo enfocado', async () => {
  const html = await readFile(path.join(gamesDir, 'meteoritos.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const startGame = html.match(/function startGame\(\) \{([\s\S]*?)\n[ \t]{12}\}/)?.[1] || '';

  assert.match(html, /<canvas id="gameCanvas"[^>]*tabindex="0"/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('keys[key] = true'));
  assert.match(html, /canvas\.addEventListener\('blur', \(\) => \{[\s\S]*?keys\[key\] = false/);
  assert.match(startGame, /canvas\.focus\(\{ preventScroll: true \}\)/);
  assert.match(html, /paused = !paused;[\s\S]{0,500}if \(!paused\) canvas\.focus\(\{ preventScroll: true \}\)/);
  assert.match(html, /Con el campo enfocado: Flechas\/WASD mover · Espacio o P pausar/);
});

test('Pong anuncia marcador y pausa', async () => {
  const html = await readFile(path.join(gamesDir, 'pong.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="gameAnnounce"([^>]*)>/)?.[1] || '';
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alert"[^>]*aria-live="assertive"/);
  assert.match(html, /#gameCanvas:focus-visible/);
  assert.match(html, /Con el canvas enfocado:/);
  assert.match(html, /Espacio pausa o reanuda/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(html, /canvas\.addEventListener\('blur', \(\) => \{[\s\S]*?keys\[key\] = false/);
  assert.match(html, /function updateGameAnnouncement\(/);
  assert.match(html, /function scorePoint\(who\)\s*\{[\s\S]*?updateGameAnnouncement\(/);
  assert.match(html, /function togglePause\(\)\s*\{[\s\S]*?updateGameAnnouncement\(/);
});

test('Agujero Negro limita el teclado al canvas y anuncia el estado', async () => {
  const html = await readFile(path.join(gamesDir, 'agujero-negro.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const keyup = html.match(/document\.addEventListener\('keyup', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"[^>]*aria-live="assertive"/);
  assert.match(html, /id="gameStart"[^>]*role="dialog"[^>]*aria-modal="true"[^>]*aria-describedby="gameStartDescription"/);
  assert.match(html, /canvas:focus-visible/);
  assert.match(html, /Con el canvas enfocado: WASD o flechas/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(keyup, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(html, /canvas\.addEventListener\('blur', \(\) => \{[\s\S]*?keysPressed = \{\}/);
  assert.match(html, /function announceGameStatus\(/);
  assert.match(html, /announceGameStatus\('Partida iniciada\.'\)/);
  assert.match(html, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.focus\(/);
  assert.match(html, /gameSurface\.inert = true/);
  assert.match(html, /gameSurface\.inert = false/);
  assert.match(html, /document\.getElementById\('msgBtn'\)\.focus\(/);
  assert.match(html, /document\.getElementById\('resetBtn'\)\.addEventListener\('click', \(\) => \{\s*resetGame\(\);\s*canvas\.focus\(/);
  assert.match(html, /document\.getElementById\('msgBtn'\)\.addEventListener\('click', \(\) => \{[\s\S]*?canvas\.focus\(/);
});

test('los bottom sheets sin título usan su encabezado como nombre accesible', async () => {
  const ui = await readFile(path.resolve('tamp/src/components/ui.js'), 'utf8');
  const panels = await readFile(path.resolve('tamp/src/pages/series/panels.js'), 'utf8');
  const editor = await readFile(path.resolve('tamp/src/pages/series/editor.js'), 'utf8');
  const openSheet = ui.match(/export function openSheet\([\s\S]*?\n\}/)?.[0] || '';

  assert.match(panels, /openSheet\('', sheet =>/);
  assert.match(panels, /<h2>\$\{escapeHtml\(title\.titulo \|\| 'Sin título'\)\}<\/h2>/);
  assert.match(editor, /openSheet\('', sheet =>/);
  assert.match(openSheet, /querySelector\('h1, h2, h3, h4'\)/);
  assert.match(openSheet, /setAttribute\('aria-labelledby'/);
  assert.match(openSheet, /setAttribute\('aria-label', 'Panel de opciones'\)/);
});

test('Doodle Jump espera a Jugar y limita los atajos al canvas', async () => {
  const html = await readFile(path.join(gamesDir, 'doodle.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const keyup = html.match(/document\.addEventListener\('keyup', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /let doodle, platforms, score, highScore, running = false/);
  assert.match(html, /id="gameStart"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"/);
  assert.match(html, /Con el canvas enfocado: ← → mover · P pausa/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(keyup, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(html, /canvas\.addEventListener\('blur', \(\) => \{[\s\S]*?moving = \{ left: false, right: false \}/);
  assert.match(html, /resetGame\(\{ start: false \}\)/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.addEventListener\('click', \(\) => \{[\s\S]*?running = true;[\s\S]*?canvas\.focus\(/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.focus\(/);
  assert.match(html, /document\.getElementById\('msgBtn'\)\.focus\(/);
});

test('Invasores espera a Jugar antes de iniciar la oleada', async () => {
  const html = await readFile(path.join(gamesDir, 'invaders.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /let aliens, ship, bullets, alienBullets, score, highScore, lives, level, running = false/);
  assert.match(html, /id="gameStart"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"/);
  assert.match(html, /resetGame\(\{ start: false \}\)/);
  assert.match(html, /pauseBtn\.disabled = !start/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.addEventListener\('click', \(\) => \{[\s\S]*?running = true;[\s\S]*?canvas\.focus\(/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.focus\(/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
});

test('Asteroides espera a Jugar antes de activar la nave', async () => {
  const html = await readFile(path.join(gamesDir, 'asteroides.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /let ship, rocks, bullets, particles, score, highScore, lives, level, running = false/);
  assert.match(html, /id="gameStart"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"/);
  assert.match(html, /resetGame\(\{ start: false \}\)/);
  assert.match(html, /pauseBtn\.disabled = !start/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.addEventListener\('click', \(\) => \{[\s\S]*?running = true;[\s\S]*?canvas\.focus\(/);
  assert.match(html, /document\.getElementById\('startBtn'\)\.focus\(/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
});

test('Torre limita el teclado al canvas y evita colocaciones repetidas', async () => {
  const html = await readFile(path.join(gamesDir, 'torre.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /Con el tablero enfocado: Espacio coloca · P pausa/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(keyboard, /!e\.repeat/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"/);
  assert.match(html, /gameSurface\.inert = true/);
  assert.match(html, /document\.getElementById\('msgBtn'\)\.focus\(/);
  assert.match(html, /canvas\.focus\(\{ preventScroll: true \}\)/);
});

test('Simon Dice anuncia cada secuencia y admite controles por teclado', async () => {
  const html = await readFile(path.join(gamesDir, 'simon.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="gameAnnounce"([^>]*)>/)?.[1] || '';
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /#gameCanvas:focus-visible/);
  assert.match(html, /Con el tablero enfocado: 1–4 \(rojo, azul, verde, amarillo\) · R reinicia · Repite la secuencia/);
  assert.match(html, /function announceGameStatus\(/);
  assert.match(html, /gameAnnounce\.textContent = `Observa: \$\{COLORS\[sequence\[i\]\]\.name\}`/);
  assert.match(html, /Repite la secuencia de \$\{sequence\.length\} colores/);
  assert.match(html, /announceGameStatus\('Secuencia correcta'\)/);
  assert.match(html, /announceGameStatus\('Has perdido'\)/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf("e.key === 'r'"));
  assert.match(keyboard, /if \(e\.repeat && \([\s\S]*?\)\) return;/);
  assert.match(html, /getElementById\('resetBtn'\)\.addEventListener\('click', \(\) => \{ resetGame\(\); canvas\.focus\(\{ preventScroll: true \}\); \}\)/);
});

test('Nonogramas permite recorrer y editar el tablero con teclado', async () => {
  const html = await readFile(path.join(gamesDir, 'nonogramas.html'), 'utf8');
  const announce = html.match(/<p class="sr-only" id="boardAnnounce"([^>]*)>/)?.[1] || '';

  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /#gameCanvas:focus-visible/);
  assert.match(html, /Flechas: mover · Espacio\/Enter: rellenar · X: marcar X · M: cambiar modo/);
  assert.match(html, /canvas\.setAttribute\('aria-label', `Nonogramas/);
  assert.match(html, /e\.key === 'ArrowRight'/);
  assert.match(html, /e\.key === 'Enter' \|\| e\.key === ' '/);
  assert.match(html, /e\.key === 'x' \|\| e\.key === 'X'/);
  assert.match(html, /id="modeBtn"[^>]*aria-pressed=/);
});

test('Laberinto expone el mapa y anuncia los movimientos', async () => {
  const html = await readFile(path.join(gamesDir, 'laberinto.html'), 'utf8');
  const canvas = html.match(/<canvas id="gameCanvas"([^>]*)>/)?.[1] || '';
  const announce = html.match(/<p class="sr-only" id="mazeAnnounce"([^>]*)>/)?.[1] || '';

  assert.match(canvas, /\brole="application"/);
  assert.match(canvas, /\btabindex="0"/);
  assert.match(announce, /\brole="status"/);
  assert.match(announce, /\baria-live="polite"/);
  assert.match(html, /id="mazeDescription"[^>]*role="region"/);
  assert.match(html, /#gameCanvas:focus-visible/);
  assert.match(html, /function updateAccessibleMaze\(/);
  assert.match(html, /Leyenda: '#' pared, '·' camino, 'P' jugador, 'S' salida/);
  assert.match(html, /Avanzaste al \$\{directionName\}/);
  assert.match(html, /movementKeys\.includes\(key\) && document\.activeElement !== canvas/);
});

test('Match-3 limita el teclado al canvas y anuncia la selección', async () => {
  const html = await readFile(path.join(gamesDir, 'match3.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /id="gameCanvas"[^>]*aria-label="Tablero de Match-3/);
  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /Flechas: mover selección · Espacio: seleccionar o intercambiar · R: reiniciar/);
  assert.match(html, /canvas\.addEventListener\('focus',\s*\(\)\s*=>\s*updateGameAnnouncement\(/);
  assert.match(keyboard, /document\.activeElement !== canvas/);
  assert.match(keyboard, /e\.preventDefault\(\)/);
  assert.match(html, /function updateGameAnnouncement\(/);
  assert.match(html, /gameAnnounce\.textContent = `\$\{prefix\}Fila \$\{cur\.r \+ 1\}, columna \$\{cur\.c \+ 1\}/);
});

test('Snake limita sus atajos al tablero y anuncia eventos de partida', async () => {
  const html = await readFile(path.join(gamesDir, 'snake.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const updateGame = html.match(/function updateGame\(\) \{([\s\S]*?)\/\/ --- Game Over ---/)?.[1] || '';
  const togglePause = html.match(/function togglePause\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alert"[^>]*aria-live="assertive"[^>]*aria-atomic="true"/);
  assert.match(html, /Con el tablero enfocado: flechas\/WASD mover · Espacio pausa · R reinicia · M sonido/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(html, /canvas\.focus\(\{ preventScroll: true \}\);/);
  assert.match(updateGame, /announceGameStatus\(`Comida especial obtenida/);
  assert.match(updateGame, /announceGameStatus\(`Comida obtenida/);
  assert.match(togglePause, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /function gameOver\(\) \{[\s\S]*?showMessage\(/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
  assert.match(html, /msgStayBtn'\)\.addEventListener\('click', \(\) => \{\s*hideMessage\(\);\s*startBtn\.focus\(/);
});

test('Flappy limita el teclado al canvas y anuncia puntos, pausa y fin', async () => {
  const html = await readFile(path.join(gamesDir, 'flappy.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const resetGame = html.match(/function resetGame\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';
  const doFlap = html.match(/const doFlap = \(e\) => \{([\s\S]*?)\n\s*\};/)?.[1] || '';
  const togglePause = html.match(/function togglePause\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alert"[^>]*aria-live="assertive"/);
  assert.match(html, /#gameCanvas:focus-visible/);
  assert.match(html, /\.game-header\s*\{[^}]*margin: 12px auto 15px;/);
  assert.match(html, /@media \(max-width: 600px\)[\s\S]*?\.game-header\s*\{[^}]*margin: 0 auto 10px;/);
  assert.ok(html.includes('Con el tablero enfocado: Espacio/Flecha arriba vuelan · P/Escape pausa'));
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(resetGame, /running = false;/);
  assert.match(resetGame, /pauseBtn\.disabled = true;/);
  assert.match(doFlap, /if \(!running\) \{[\s\S]*?running = true;[\s\S]*?pauseBtn\.disabled = false;[\s\S]*?announceGameStatus\('Partida iniciada\.'\)[\s\S]*?flap\(\);/);
  assert.match(html, /function announceGameStatus\(/);
  assert.match(html, /score\+\+;[\s\S]*?updateUI\(\);\s*announceGameStatus\(`Punto\. Puntuación: \$\{score\}/);
  assert.match(togglePause, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
});

test('Tetris limita el teclado al canvas y anuncia partida, líneas y pausa', async () => {
  const html = await readFile(path.join(gamesDir, 'tetris.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const togglePause = html.match(/function togglePause\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"[^>]*aria-labelledby="msgTitle"[^>]*aria-describedby="msgText"/);
  assert.match(html, /gameSurface\.inert = true/);
  assert.match(html, /gameSurface\.inert = false/);
  assert.match(html, /canvas:focus-visible/);
  assert.match(html, /Con el tablero enfocado: ← → mover · ↑ rotar · ↓ bajar · Espacio soltar · P pausa/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(html, /function startGame\(\) \{[\s\S]*?announceGameStatus\('Partida iniciada\.'\)[\s\S]*?canvas\.focus\(/);
  assert.match(html, /updateUI\(\);\s*announceGameStatus\(`\$\{cleared\} \$\{cleared === 1 \? 'línea completada' : 'líneas completadas'\}/);
  assert.match(togglePause, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
  assert.match(html, /if \(k === 'Escape' && gameMessage\.classList\.contains\('show'\)\) \{[\s\S]*?gameSurface\.inert = false;[\s\S]*?startBtn\.focus\(/);
  assert.match(html, /document\.getElementById\('msgBtn'\)\.addEventListener\('click', \(\) => \{[\s\S]*?resetGame\(\);[\s\S]*?canvas\.focus\(/);
});

test('Flappy mantiene los huecos de las tuberías dentro del área jugable', async () => {
  const html = await readFile(path.join(gamesDir, 'flappy.html'), 'utf8');
  const source = await readFile(path.join(gamesDir, 'flappy-physics.js'), 'utf8');
  const context = { window: {} };
  vm.runInNewContext(source, context);
  const gapTop = context.window.FlappyPhysics.gapTop;
  const samples = [gapTop(0, 520, 165), gapTop(0.5, 520, 165), gapTop(1, 520, 165)];

  assert.deepEqual(samples, [120, 217.5, 315]);
  for (const top of samples) {
    assert.ok(top >= 0, 'la parte superior del hueco no sale del tablero');
    assert.ok(top + 165 <= 480, 'el hueco deja 40 px antes del suelo');
  }
  assert.match(html, /<script src="flappy-physics\.js"><\/script>[\s\S]*?<script>/);
  assert.match(html, /const gapY = FlappyPhysics\.gapTop\(Math\.random\(\), groundY, PIPE_GAP\);/);
});

test('Asteroides limita el teclado al canvas y anuncia cambios de partida', async () => {
  const html = await readFile(path.join(gamesDir, 'asteroides.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const togglePause = html.match(/function togglePause\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"[^>]*aria-live="assertive"/);
  assert.match(html, /canvas:focus-visible/);
  assert.match(html, /Con el tablero enfocado: ← → girar · ↑ empujar · Espacio disparar · P pausa/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(html, /announceGameStatus\(`Asteroide destruido\. Puntuación: \$\{score\}/);
  assert.match(html, /announceGameStatus\(`Nave golpeada\. Vidas restantes: \$\{lives\}/);
  assert.match(togglePause, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
});

test('Dino espera la interacción y limita los atajos al canvas', async () => {
  const html = await readFile(path.join(gamesDir, 'dino.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const resetGame = html.match(/function resetGame\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';
  const doJump = html.match(/const doJump = \(e\) => \{([\s\S]*?)\n\s*\};/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alert"[^>]*aria-live="assertive"/);
  assert.match(html, /canvas:focus-visible/);
  assert.match(html, /Con el tablero enfocado: Espacio\/Flecha arriba o clic para empezar\/saltar/);
  assert.match(resetGame, /running = false;/);
  assert.match(resetGame, /pauseBtn\.disabled = true;/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(!e\.repeat\) togglePause\(\)/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.match(doJump, /if \(!running\) \{[\s\S]*?running = true;[\s\S]*?pauseBtn\.disabled = false;[\s\S]*?announceGameStatus\('Partida iniciada\.'\)[\s\S]*?jump\(\);/);
  assert.match(html, /scoreProgress \+= s \* speed \* 0\.1;\s*const pointsEarned = Math\.floor\(scoreProgress\);/);
  assert.match(html, /scoreProgress -= pointsEarned;\s*score \+= pointsEarned;/);
  assert.match(html, /score >= lastAnnouncedScore \+ 10/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
});

test('Invasores limita sus controles al canvas y anuncia impactos y pausa', async () => {
  const html = await readFile(path.join(gamesDir, 'invaders.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';
  const togglePause = html.match(/function togglePause\(\) \{([\s\S]*?)\n\s*\}/)?.[1] || '';

  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"[^>]*aria-live="assertive"/);
  assert.match(html, /canvas:focus-visible/);
  assert.match(html, /Con el tablero enfocado: ← → mover · Espacio disparar · P\/Escape pausa/);
  assert.match(keyboard, /if \(document\.activeElement !== canvas\) return;/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.ok(keyboard.indexOf('document.activeElement !== canvas') < keyboard.indexOf('e.preventDefault()'));
  assert.ok(keyboard.indexOf('e.repeat') > keyboard.indexOf('document.activeElement !== canvas'));
  assert.ok(keyboard.indexOf('e.repeat') < keyboard.indexOf('e.preventDefault()'));
  assert.match(html, /announceGameStatus\(`Alien destruido\. Puntuación: \$\{score\}/);
  assert.match(html, /announceGameStatus\(`Nave alcanzada\. Vidas restantes: \$\{lives\}/);
  assert.match(togglePause, /announceGameStatus\(paused \? 'Partida en pausa\.' : 'Partida reanudada\.'\)/);
  assert.match(html, /gameMessage\.classList\.add\('show'\);[\s\S]*?requestAnimationFrame\(\(\) => \{[\s\S]*?document\.getElementById\('msgBtn'\)\.focus\(/);
});

test('los errores del acceso tienen semántica de alerta accesible', async () => {
  const source = await readFile(path.resolve('tamp/src/pages/Login.js'), 'utf8');
  const errorContainer = source.match(/<div id="loginError"([^>]*)>/)?.[1] || '';

  assert.match(errorContainer, /\brole="alert"/);
  assert.match(errorContainer, /\baria-atomic="true"/);
});

test('el modo de recuperación oculta el formulario de inicio de sesión', async () => {
  const source = await readFile(path.resolve('tamp/src/pages/Login.js'), 'utf8');
  const loginForm = source.match(/<form id="loginForm"([^>]*)>/)?.[1] || '';

  assert.match(loginForm, /\$\{isRecovery\s*\?\s*'hidden'\s*:\s*''\}/);
});

test('el control de contraseña anuncia el estado visible en su nombre accesible', async () => {
  const source = await readFile(path.resolve('tamp/src/pages/Login.js'), 'utf8');
  const toggle = source.match(/toggleBtn\.addEventListener\('click', \(\) => \{([\s\S]*?)\n\s+\}\);/)?.[1] || '';

  assert.match(toggle, /toggleBtn\.setAttribute\('aria-label',\s*isPassword\s*\?\s*'Ocultar contraseña'\s*:\s*'Mostrar contraseña'\)/);
});

test('el botón de visibilidad de contraseña mantiene un área táctil de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/login.css'), 'utf8');
  const toggle = css.match(/\.password-toggle\s*\{([^}]*)\}/)?.[1] || '';
  const input = css.match(/\.password-wrapper \.form-input\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(toggle, /width:\s*44px/);
  assert.match(toggle, /height:\s*44px/);
  assert.match(input, /padding-right:\s*56px/);
});

test('quitar una foto tiene un objetivo táctil y un foco visible', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/ui.css'), 'utf8');
  const button = css.match(/\.portada__quitar\s*\{([^}]*)\}/)?.[1] || '';
  const target = css.match(/\.portada__quitar::before\s*\{([^}]*)\}/)?.[1] || '';
  const focus = css.match(/\.portada__quitar:focus-visible\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(button, /width:\s*44px/);
  assert.match(button, /height:\s*44px/);
  assert.match(button, /touch-action:\s*manipulation/);
  assert.match(target, /inset:\s*8px/);
  assert.match(focus, /outline:\s*2px solid var\(--accent\)/);
});

test('el botón compacto del bottom sheet mantiene un objetivo de 44 px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/ui.css'), 'utf8');
  const button = css.match(/\.mini-btn\s*\{([^}]*)\}/)?.[1] || '';
  const focus = css.match(/\.mini-btn:focus-visible\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(button, /width:\s*44px/);
  assert.match(button, /height:\s*44px/);
  assert.match(focus, /outline:\s*2px solid var\(--accent\)/);
});

test('el aviso PWA se aparta del pie cuando aparece el acceso', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/main.css'), 'utf8');
  const loginToast = css.match(/body:has\(\.login-page\)\s+\.pwa-toast-container\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(loginToast, /bottom:\s*calc\(16px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/);
});

test('el acceso mantiene contraste de texto y transiciones explícitas', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/login.css'), 'utf8');
  const input = css.match(/\.form-input\s*\{([^}]*)\}/)?.[1] || '';
  const button = css.match(/\.login-btn\s*\{([^}]*)\}/)?.[1] || '';
  const footer = css.match(/\.login-footer\s*\{([^}]*)\}/)?.[1] || '';

  assert.doesNotMatch(css, /transition:\s*all\b/);
  assert.match(input, /transition:\s*border-color var\(--dur-smooth\),\s*box-shadow var\(--dur-smooth\),\s*background-color var\(--dur-smooth\)/);
  assert.match(button, /transition:\s*background-color var\(--dur-smooth\),\s*transform var\(--dur-smooth\),\s*box-shadow var\(--dur-smooth\)/);
  assert.match(footer, /color:\s*var\(--text-secondary\)/);
});

test('el pie de Juegos conserva contraste legible', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/juegos.css'), 'utf8');
  const footer = css.match(/\.juegos-footer p\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(footer, /color:\s*var\(--theme-text-secondary\)/);
  assert.doesNotMatch(footer, /opacity\s*:/, 'el texto terciario tenue no debe atenuarse de nuevo');
});

test('las tres pestañas de Ositos caben en viewport estrecho', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/ositos.css'), 'utf8');
  const mobile = css.match(/@media\s*\(max-width:\s*620px\)\s*\{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(mobile, /\.ow-tabs\s*\{[^}]*justify-content:\s*space-between/);
  assert.match(mobile, /\.ow-tab\s*\{[^}]*flex:\s*1/);
});

test('la cuadrícula de Ositos conserva espacio para los nombres largos en escritorio compacto', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/ositos.css'), 'utf8');

  assert.match(css, /@media\s*\(max-width:\s*1100px\)\s*\{[^}]*\.ow-character-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,/s);
  assert.match(css, /@media\s*\(max-width:\s*850px\)\s*\{[^}]*\.ow-character-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/s);
});

test('el botón de favoritos de Ositos cumple un objetivo táctil de 48px', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/ositos.css'), 'utf8');
  const button = css.match(/\.ow-favorite\s*\{([^}]*)\}/)?.[1] || '';

  assert.match(button, /width:\s*48px/);
  assert.match(button, /height:\s*48px/);
});

test('Those Eyes vuelve a habilitar la reproducción cuando la pista termina de cargar', async () => {
  const source = await readFile(path.resolve('tamp/src/pages/ThoseEyes.js'), 'utf8');
  const canPlay = source.match(/audioEl\.addEventListener\('canplay', \(\) => \{([\s\S]*?)\n\s+\}\);/)?.[1] || '';

  assert.match(canPlay, /audioReady\s*=\s*true/);
  assert.match(canPlay, /playBtn\.disabled\s*=\s*false/);
  assert.match(canPlay, /playBtn\.removeAttribute\('aria-disabled'\)/);
  assert.match(canPlay, /playBtn\.removeAttribute\('title'\)/);
});

test('el foco de teclado se conserva y se reducen las animaciones del sitio', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/motion.css'), 'utf8');
  const focusSelector = ':where(a, button, input, select, textarea, [tabindex]):focus-visible';
  const focusIndex = css.indexOf(focusSelector);
  const beforeFocus = css.slice(0, focusIndex).replace(/\/\*[\s\S]*?\*\//g, '');
  const braceDepth = [...beforeFocus].reduce((depth, char) =>
    char === '{' ? depth + 1 : char === '}' ? depth - 1 : depth, 0);

  assert.ok(focusIndex >= 0, 'debe existir un anillo de foco para controles interactivos');
  assert.equal(braceDepth, 0, 'el anillo de foco no debe depender de la preferencia de movimiento');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition-duration:\s*0\.01ms\s*!important/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition-delay:\s*0ms\s*!important/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?animation-duration:\s*0\.01ms\s*!important/);
});

test('los campos del editor de episodios conservan un foco visible', async () => {
  const css = await readFile(path.resolve('tamp/src/styles/series.css'), 'utf8');
  assert.match(css, /\.sr-ep-input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--theme-accent\)/);
});

test('una imagen fallida conserva el fallback hasta que termina su onerror', async () => {
  const previous = {
    document: globalThis.document,
    HTMLImageElement: globalThis.HTMLImageElement,
    MutationObserver: globalThis.MutationObserver,
  };
  const listeners = [];

  class FakeImage {
    constructor() {
      this.style = {};
      this.parentElement = { classList: { add() {} } };
      this.nextElementSibling = {
        classList: { contains: (name) => name === 'tile__fallback' },
        style: { display: 'none' },
      };
      this.removed = false;
    }

    remove() {
      this.removed = true;
      this.parentElement = null;
      this.nextElementSibling = null;
    }
  }

  globalThis.document = {
    addEventListener(type, listener) {
      if (type === 'error') listeners.push(listener);
    },
    querySelectorAll: () => [],
    documentElement: {},
  };
  globalThis.HTMLImageElement = FakeImage;
  globalThis.MutationObserver = class {
    observe() {}
  };

  try {
    const { installImageReveal } = await import('../tamp/src/utils/imageReveal.js');
    installImageReveal();

    const image = new FakeImage();
    const fallback = image.nextElementSibling;
    listeners.at(-1)({ target: image });

    assert.doesNotThrow(() => {
      image.style.display = 'none';
      image.nextElementSibling.style.display = 'flex';
    });
    assert.equal(fallback.style.display, 'flex');

    await new Promise(queueMicrotask);
    assert.equal(image.removed, true);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('Ahorcado anuncia el progreso, conserva foco y gestiona su diálogo final', async () => {
  const html = await readFile(path.join(gamesDir, 'ahorcado.html'), 'utf8');
  const keyboard = html.match(/document\.addEventListener\('keydown', \(e\) => \{([\s\S]*?)\n\s*\}\);/)?.[1] || '';

  assert.match(html, /id="categoriesBar"[^>]*role="group"[^>]*aria-label="Categorías"/);
  assert.match(html, /aria-pressed="\$\{key === currentCategory\}"/);
  assert.match(html, /@media \(max-width: 600px\)[\s\S]*?\.categories-bar\s*\{[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(html, /@media \(max-width: 360px\)[\s\S]*?\.game-topbar\s*\{[\s\S]*?margin-left: -9px;[\s\S]*?margin-right: -9px;/);
  assert.match(html, /id="gameAnnounce"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="gameMessage"[^>]*role="alertdialog"[^>]*aria-modal="true"[^>]*aria-labelledby="msgTitle"[^>]*aria-describedby="msgText"/);
  assert.match(html, /aria-label="Silenciar sonido" aria-pressed="true"/);
  assert.match(html, /soundBtn\.setAttribute\('aria-pressed', String\(soundOn\)\)/);
  assert.match(html, /function showGameOverModal\(\)[\s\S]*?gameSurface\.inert = true;[\s\S]*?msgBtn\.focus\(/);
  assert.match(html, /function resetGame\(\{ focusLetter = false \} = \{\}\)[\s\S]*?gameSurface\.inert = false;[\s\S]*?focusLetter[\s\S]*?lettersGrid\.querySelector/);
  assert.match(html, /btn\.disabled = true/);
  assert.match(html, /focusedLetter[\s\S]*?next\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(keyboard, /isInteractiveControl/);
  assert.match(keyboard, /if \(e\.repeat\) return;/);
  assert.match(keyboard, /gameMessage\.classList\.contains\('show'\)/);
  assert.match(html, /gameAnnounce\.textContent = `Letra \$\{letter\}/);
});

test('el fallback de portada del Rincón tolera imágenes sin hermano fallback', async () => {
  const landing = await readFile(path.resolve('tamp/src/pages/rincon/landing.js'), 'utf8');
  assert.match(landing, /onerror=\"this\.hidden=true;if\(this\.nextElementSibling\)this\.nextElementSibling\.hidden=false\"/);
});
