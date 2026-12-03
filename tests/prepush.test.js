import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EVENT_COMPOSITIONS, EVENT_TEMPLATES, eventTemplateFor } from '../tamp/src/utils/event-templates.js';

test('las plantillas de días especiales cubren los tipos guardados y degradan a personalizada', () => {
  for (const type of ['custom', 'birthday', 'anniversary', 'memory', 'halloween', 'christmas', 'valentine']) {
    assert.ok(EVENT_TEMPLATES[type], `falta la plantilla ${type}`);
    assert.equal(eventTemplateFor(type).id, type);
  }
  assert.equal(eventTemplateFor('tipo-antiguo').id, 'custom');
  assert.ok(eventTemplateFor('anniversary').editorHint.length > 0);
  // El metadato que comparten Admin y bienvenida: sin él, una plantilla nueva
  // se elige pero la hoja no sabe cómo montarla.
  for (const template of Object.values(EVENT_TEMPLATES)) {
    assert.ok(EVENT_COMPOSITIONS[template.composition], `composición desconocida en ${template.id}`);
    assert.equal(template.tone.length, 2, 'cada plantilla tiene acento y fondo suave');
    assert.ok(template.defaultEmoji && template.defaultDescription && template.short,
      `${template.id} necesita emoji, texto y resumen para el editor`);
  }
  assert.equal(eventTemplateFor('anniversary').composition, 'editorial');
  assert.equal(eventTemplateFor('memory').composition, 'editorial');
  assert.equal(eventTemplateFor('birthday').composition, 'celebratory');
  assert.equal(eventTemplateFor('halloween').composition, 'themed');
  assert.equal(eventTemplateFor('christmas').composition, 'themed');
  assert.equal(eventTemplateFor('valentine').composition, 'themed');
  assert.equal(eventTemplateFor('custom').composition, 'neutral');
});

test('cada plantilla cambia la composición de la bienvenida y el Inicio deja volver a verla', async () => {
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  // La hoja monta las cuatro familias y la clase lleva la composición, no
  // solo el tipo: es lo que hace que cada plantilla se vea distinta.
  assert.match(sheet, /special-event--composition-\$\{composition\.id\}/);
  for (const composition of ['editorial', 'celebratory', 'themed']) {
    assert.ok(sheet.includes(`composition.id === '${composition}'`), `la hoja monta ${composition}`);
    assert.match(css, new RegExp(`\\.special-event--composition-${composition}`), `hay estilos de ${composition}`);
  }
  // La personalizada es el camino neutro: mismos datos, composición de casa.
  assert.ok(EVENT_COMPOSITIONS.neutral, 'la plantilla personalizada tiene composición propia');
  assert.match(sheet, /special-event__identity' \}, kickerNode, iconNode/);

  // El día que cae deja un banner en Inicio que reabre la misma hoja (la
  // bienvenida solo se abre sola una vez).
  assert.match(home, /function todayEventBanner\(\)/);
  assert.match(home, /data-special-event/);
  assert.match(home, /replaySpecialEventSheet\(router\)/);
  assert.match(home, /specialEventsToday\(\)\[0\]|specialEventsToday\(\);/);
  assert.match(css, /\.home-event-banner \{/);
  assert.match(css, /\.home-event-banner:focus-visible/);

  // El editor guiado: tarjetas resumen y pasos con etiquetas explícitas.
  assert.match(admin, /class="dates-event-row dates-event-card/);
  assert.match(admin, /role="radiogroup" aria-label="Plantilla de ocasión"/);
  assert.match(admin, /class="dates-fieldset"/);
  assert.match(admin, /1 · Datos esenciales/);
  assert.match(admin, /2 · Plantilla de ocasión/);
  assert.match(admin, /3 · Ambiente/);
  assert.match(admin, /4 · Acciones de la bienvenida/);
  assert.match(admin, /5 · Cuándo aparece/);
  assert.match(admin, /aviso previo sale en pantalla al entrar en Inicio durante los 7 días anteriores; no es un push/);
  assert.doesNotMatch(admin, /dates-event-toggle/);
  assert.doesNotMatch(admin, /mediaFieldsHTML|typeOptions|templateHint/);
});

import { expandCalendarCatalog } from '../tamp/src/data/calendar-expansion.js';
import { calendarPayloadForCatalog } from '../api/push.js';
import { ROUTES } from '../tamp/src/routes.js';
import { cleanEventActions, isExternalAction, isActionRoute, MAX_EVENT_ACTIONS } from '../tamp/src/utils/event-actions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function projectPath(...parts) {
  return path.join(ROOT, ...parts);
}

const hub = (...parts) => projectPath('tamp', ...parts);

test('los juegos sirven un favicon.ico válido en la raíz pública', () => {
  const favicon = readFileSync(hub('public', 'favicon.ico'));
  assert.equal(favicon.readUInt16LE(0), 0, 'campo reservado ICO');
  assert.equal(favicon.readUInt16LE(2), 1, 'tipo ICO');
  assert.equal(favicon.readUInt16LE(4), 1, 'una imagen');
  assert.deepEqual([...favicon.subarray(22, 30)], [137, 80, 78, 71, 13, 10, 26, 10], 'payload PNG');
  assert.equal(favicon.readUInt32LE(18), 22, 'payload empieza tras la cabecera ICO');
  assert.equal(favicon.readUInt32LE(14), favicon.length - 22, 'tamaño del payload');
});

test('la agenda de Sorpresas formatea el mes de las ocasiones por separado', async () => {
  const source = await readFile(hub('src', 'pages', 'Sorpresas.js'), 'utf8');
  const monthCalls = source.match(/monthShort\(event\.date\.slice\(0, 7\)\)/g) || [];

  assert.equal(monthCalls.length, 2, 'las listas cronológica y mensual pasan una clave YYYY-MM');
  assert.doesNotMatch(source, /monthShort\(event\.date\)/, 'no se pasa una fecha YYYY-MM-DD');
});

test('el catálogo expandido cubre del 15 de agosto al 1 de octubre', () => {
  const catalog = expandCalendarCatalog({});
  const dates = [];
  for (const [monthKey, month] of Object.entries(catalog.months)) {
    for (const [day, giftId] of Object.entries(month.calendarMapping || {})) {
      if (giftId) dates.push(`${monthKey}-${String(day).padStart(2, '0')}`);
    }
  }

  assert.equal(dates.length, 48);
  const numericDates = dates.map(date => Number(date.replaceAll('-', '')));
  assert.equal(Math.min(...numericDates), Number('20260815'));
  assert.equal(Math.max(...numericDates), Number('20261001'));
  assert.equal(new Set(dates).size, dates.length);
});

test('los juegos del calendario apuntan a archivos existentes', () => {
  const catalog = expandCalendarCatalog({});
  const gameGifts = catalog.gifts.filter(gift => gift.type === 'game');

  assert.equal(gameGifts.length, 9);
  for (const gift of gameGifts) {
    assert.match(gift.redirectUrl, /^games\/[\w-]+\.html$/);
    assert.equal(existsSync(hub('public', gift.redirectUrl)), true, gift.redirectUrl);
  }
});

test('cada juego listado en Juegos tiene su página pública', async () => {
  // El catálogo vive en data/ para que Rincón no arrastre Juegos.js + juegos.css.
  const source = await readFile(hub('src', 'data', 'games.catalog.js'), 'utf8');
  const juegos = await readFile(hub('src', 'pages', 'Juegos.js'), 'utf8');
  const hrefs = [...source.matchAll(/href:\s*'([^']+\.html)'/g)].map(match => match[1]);

  assert.equal(hrefs.length, 19);
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.match(juegos, /from '\.\.\/data\/games\.catalog\.js'/);
  for (const href of hrefs) {
    const relativePath = href.replace(/^\//, '');
    assert.equal(existsSync(hub('public', relativePath)), true, href);
  }
});

test('Rincón no importa en estático Canciones ni Juegos (evita CSS/JS pesados)', async () => {
  // Tras partir la pagina, los modulos viven en src/pages/rincon/: se revisan
  // TODOS, no solo el orquestador, porque cualquiera podria reintroducir el peso.
  const rincon = await readFile(hub('src', 'pages', 'Rincon.js'), 'utf8');
  const modulos = readdirSync(hub('src', 'pages', 'rincon'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => readFileSync(hub('src', 'pages', 'rincon', f), 'utf8'))
    .join('\n');
  const todo = rincon + '\n' + modulos;

  assert.doesNotMatch(todo, /import\s+\{[^}]*\}\s+from\s+'\.{1,2}\/(pages\/)?Canciones\.js'/);
  assert.doesNotMatch(todo, /import\s+\{[^}]*\}\s+from\s+'\.{1,2}\/(pages\/)?Juegos\.js'/);
  assert.match(todo, /from '\.{1,2}\/(?:\.{1,2}\/)?(data\/)?games\.catalog\.js'/);
  // dinámico OK para portadas: vive en songCovers.js
  assert.match(todo, /import\('\.\.\/Canciones\.js'\)/);
});

test('la configuración no contiene secretos de cron ni fallbacks conocidos', async () => {
  const [vercel, pushApi] = await Promise.all([
    readFile(projectPath('vercel.json'), 'utf8'),
    readFile(projectPath('api', 'push.js'), 'utf8')
  ]);
  const config = JSON.parse(vercel);

  assert.equal(config.env?.CRON_SECRET, undefined);
  assert.doesNotMatch(vercel, /CRON_SECRET\s*[:=]\s*["'][^"']+["']/i);
  assert.doesNotMatch(pushApi, /daily-welcome-push/);
  assert.match(pushApi, /process\.env\.CRON_SECRET/);
});

test('los directorios locales de herramientas quedan fuera del repositorio', async () => {
  const gitignore = await readFile(projectPath('.gitignore'), 'utf8');
  assert.match(gitignore, /^\.agents\/$/m);
  assert.match(gitignore, /^\.freebuff\/$/m);
});

test('las políticas de playlists y telemetría aíslan al usuario autenticado', async () => {
  const schema = await readFile(projectPath('supabase-schema.sql'), 'utf8');
  const migration = await readFile(projectPath('sql', '016_aislamiento_playlists.sql'), 'utf8');

  assert.doesNotMatch(schema, /CREATE POLICY "playlists_(read_all|write_all|update_all|delete_all)"/);
  assert.match(schema, /playlists_select_owner/);
  assert.match(schema, /created_by = auth\.uid\(\)/);
  assert.match(schema, /activity_log_insert_own/);
  assert.match(schema, /analytics_visits_insert_own/);
  assert.match(schema, /analytics_events_insert_own/);
  assert.match(schema, /NEW\.enabled IS DISTINCT FROM OLD\.enabled/);
  assert.match(schema, /email_confirmed_at IS NOT NULL/);
  assert.match(migration, /playlists_select_owner/);

  const reglas = await readFile(projectPath('sql', '000_Reglas.sql'), 'utf8');
  assert.match(reglas, /email_confirmed_at IS NOT NULL/);
});

test('la sincronización no referencia una variable local inexistente', async () => {
  const source = await readFile(hub('src', 'services', 'sync.service.js'), 'utf8');
  assert.doesNotMatch(source, /hasData\(local\)/);
  assert.match(source, /hasData\(readLocal\(\)\)/);
});

test('la API de push valida sesión y enabled, y usa la tabla dedicada', async () => {
  const pushApi = await readFile(projectPath('api', 'push.js'), 'utf8');

  // Suscripciones en tabla propia, no dentro de `content`.
  assert.match(pushApi, /const PUSH_TABLE = 'push_subscriptions';/);
  // Fallback legacy si la migración 018 todavía no está aplicada.
  assert.match(pushApi, /42P01/);
  assert.match(pushApi, /getLegacySubscriptions/);
  // Autenticación unificada: token + profiles.enabled.
  assert.match(pushApi, /async function authenticate\(req, res(?:, \{ allowDisabled = false \} = \{\})?\)/);
  assert.match(pushApi, /enabled !== false/);
  assert.match(pushApi, /if \(profileError\)[\s\S]*?status\(503\)[\s\S]*?return null;/);
  // El envío diario sigue siendo exclusivo de admin y con cron GET/POST.
  assert.match(pushApi, /action === 'send' && !\['GET', 'POST'\]\.includes\(req\.method\)/);
  assert.match(pushApi, /process\.env\.CRON_SECRET/);
  assert.match(pushApi, /email_confirmed_at/);
  // La baja se hace por endpoint concreto, no borra la de otra persona.
  assert.doesNotMatch(pushApi, /else if \(endpoint\)/);
});

test('la familia azul existe como override por data-paleta (modo intacto)', async () => {
  const css = await readFile(hub('src', 'styles', 'design-tokens.css'), 'utf8');

  // La paleta se selecciona con data-paleta; el modo (claro/oscuro) con data-theme.
  assert.match(css, /:root\[data-paleta="azul"\]/);
  assert.match(css, /:root\[data-paleta="azul"\]\[data-theme="light"\]/);
  assert.match(css, /:root\[data-theme="light"\]/);
  // El override no pisa tokens estructurales, solo color/acento.
  const bloque = css.slice(css.indexOf(':root[data-paleta="azul"]'), css.indexOf(':root[data-paleta="azul"][data-theme="light"]'));
  assert.ok(bloque.includes('--accent'), 'la paleta azul debe redefinir el acento');
  assert.ok(!/--sp-|--fs-|--nav-h|--blur-/.test(bloque), 'la paleta no debe tocar tokens de espaciado/tipografía');
});

test('el servicio de temas expone 3 paletas y 3 modos con escritura dual y legacy', async () => {
  const svc = await readFile(hub('src', 'services', 'theme.service.js'), 'utf8');

  // Escritura dual: data-paleta + data-theme, y el atributo legacy data-tema.
  for (const s of ['dataset.paleta', 'dataset.theme', 'dataset.tema', 'getPaletas()', 'getModos()']) {
    assert.ok(svc.includes(s), `theme.service.js debe usar ${s}`);
  }
  // 3 paletas x 2 modos, más 'auto' como resolución automática.
  const linea = svc.split(/\r?\n/).find(l => l.includes('return [') && l.includes('coral-oscuro'));
  assert.ok(linea, 'getAvailable() debe devolver la lista de combinaciones');
  const disponibles = [...linea.matchAll(/'([a-z-]+)'/g)].map(m => m[1]);
  assert.equal(disponibles.length, 7, 'getAvailable() debe listar 6 combinaciones + auto');
  assert.equal(new Set(disponibles).size, disponibles.length, 'sin ids duplicados');
  assert.deepEqual(disponibles, [
    'coral-oscuro', 'coral-claro', 'frambuesa-oscuro', 'frambuesa-claro',
    'azul-oscuro', 'azul-claro', 'auto'
  ]);

  const boot = await readFile(hub('index.html'), 'utf8');
  for (const s of ['dataset.paleta', 'dataset.theme', 'dataset.tema']) {
    assert.ok(boot.includes(s), `index.html debe aplicar ${s} antes del primer pintado`);
  }
});

test('el arranque resuelve el modo por SO cuando no hay tema guardado', async () => {
  const boot = await readFile(hub('index.html'), 'utf8');
  assert.ok(!boot.includes('if (!t) return'));
  assert.ok(boot.includes('prefers-color-scheme'));
});

test('perfil y admin ofrecen el catálogo de paletas sin re-declararlo', async () => {
  const svc = await readFile(hub('src', 'services', 'theme.service.js'), 'utf8');
  // La fuente de verdad es theme.service: 3 paletas y 3 modos, nada más.
  const paletaCount = (svc.match(/\{\s*id:\s*'(?:coral|frambuesa|azul)'/g) || []).length;
  assert.equal(paletaCount, 3, 'theme.service debe definir 3 paletas');
  assert.ok(svc.includes("export const MODOS = ["), 'y 3 modos (auto/dark/light)');

  for (const file of ['Profile.js', 'Admin.js']) {
    const source = await readFile(hub('src', 'pages', file), 'utf8');
    assert.ok(source.includes('theme.getPaletas()'), `${file} debe enumerar theme.getPaletas()`);
    // Nada de catálogos duplicados a mano: si alguien los re-declara, se desincronizan.
    assert.doesNotMatch(source, /id:\s*'coral'/, `${file} no debe re-declarar la paleta coral`);
  }

  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  assert.ok(admin.includes('data-theme-set="paleta"'));
  assert.ok(admin.includes('data-theme-set="modo"'));
  assert.ok(admin.includes('setPaleta'), 'el handler debe usar setPaleta');
  assert.ok(admin.includes('setModo'), 'el handler debe usar setModo');
});

test('pageheader con tokens y barra movil contextual', async () => {
  const comp = await readFile(hub('src', 'components', 'PageHeader.js'), 'utf8');
  assert.ok(comp.includes('renderPageHeader'));
  assert.ok(comp.includes('<h1 class="scr-title">'));
  assert.ok(comp.includes('mobileHidden'));
  assert.ok(comp.includes('escapeHtml(title'), 'el título se escapa');

  // La clase que emite para móvil tiene que existir en el CSS, o la bandera es decorativa.
  const ui = await readFile(hub('src', 'styles', 'ui.css'), 'utf8');
  const pos = ui.indexOf('.scr-head--mobile-hidden');
  assert.notEqual(pos, -1, 'ui.css debe estilizar .scr-head--mobile-hidden');
  const bloque = ui.slice(Math.max(0, pos - 200), pos + 60);
  assert.match(bloque, /@media\s*\(max-width:\s*768px\)/, 'la regla debe vivir dentro del breakpoint móvil');
  assert.match(bloque, /\.scr-head--mobile-hidden\s*\{\s*display:\s*none;\s*\}/);

  // Clases del marcado con estilo basado en tokens.
  assert.ok(ui.includes('.scr-title'));
  assert.ok(ui.includes('.head-actions'));
  assert.ok(ui.includes('var(--'), 'ui.css debe usar tokens, no colores sueltos');
});

test('bottomnav mobile-first y compacta con etiquetas recortadas', async () => {
  const nav = await readFile(hub('src', 'styles', 'nav.css'), 'utf8');

  assert.ok(nav.includes('.bottom-nav'), 'debe existir la barra inferior');
  // Mobile-first: se oculta a partir de 768px (donde aparece el sidebar).
  const ocultar = nav.slice(nav.indexOf('.bottom-nav { display: none;') - 60, nav.indexOf('.bottom-nav { display: none;'));
  assert.match(ocultar, /@media\s*\(min-width:\s*768px\)/);
  // Compacta: etiquetas recortadas y safe-area para el gesto inferior del iPhone.
  assert.match(nav, /text-overflow:\s*ellipsis|overflow:\s*hidden/);
  assert.match(nav, /env\(safe-area-inset-bottom/);
});

test('el documento nunca se desplaza: el scroll es de .main', async () => {
  const reset = await readFile(hub('src', 'styles', 'reset.css'), 'utf8');
  const main = await readFile(hub('src', 'styles', 'main.css'), 'utf8');

  // La franja negra al pie no era un elemento: al hacer clicables las tarjetas
  // se añadió scrollIntoView, que desplazaba también el <html>. Eso arrastraba
  // toda la app (menú lateral incluido) y dejaba el hueco del documento a la
  // vista. Causa: las regiones .sr-only son position:absolute y, al no tener
  // un ancestro posicionado dentro de .main, escapaban de su recorte y
  // alargaban el documento.
  assert.match(reset, /html \{[\s\S]*?height: 100%;[\s\S]*?overflow: hidden;/,
    'el documento no puede desplazarse: el scroll lo lleva .main');
  assert.match(main, /\.main \{ position: relative;/,
    '.main es el bloque contenedor, así lo posicionado absolute queda dentro de su recorte');
  assert.match(reset, /body \{[\s\S]*?height: 100dvh;[\s\S]*?overflow: hidden;/,
    'y el body sigue bloqueado como antes');
});

test('la acción rápida flotante se ha retirado', async () => {
  const main = await readFile(hub('src', 'styles', 'main.css'), 'utf8');
  const nav = await readFile(hub('src', 'styles', 'nav.css'), 'utf8');
  const app = await readFile(hub('src', 'components', 'App.js'), 'utf8');
  const bottomNav = await readFile(hub('src', 'components', 'BottomNav.js'), 'utf8');

  // Solo abría un menú con secciones que ya están en la barra.
  assert.doesNotMatch(nav, /\.fab \{/, 'no quedan estilos del botón flotante');
  assert.doesNotMatch(app, /className = 'fab'/, 'ni se monta suelto en el shell');
  assert.doesNotMatch(app, /quickAddMenu/, 'y el shell ya no lo llama');
  assert.doesNotMatch(bottomNav, /bn-fab|data-quick-add|onQuickAdd/, 'ni como pestaña de la barra');
  assert.doesNotMatch(main, /nav-h\) \+ 90px/, 'el contenido ya no reserva hueco para un botón flotante');
});

test('inicio arranca por la tarjeta de días, sin cabecera ni frases viejas', async () => {
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  // La pantalla ya no lleva cabecera: el saludo de la tarjeta hace de encabezado.
  assert.ok(!home.includes('renderPageHeader'), 'Inicio no debe montar la cabecera de página');
  assert.ok(!home.includes('longDate'), 'la fecha larga solo alimentaba esa cabecera');
  assert.ok(!home.includes('home-hero__phrase'));
  assert.ok(!home.includes('home-hero__particle'));
  assert.ok(home.includes('homeCounter'));
  // Lo secundario (los «datos curiosos», que no son del día) salió de aquí:
  // la pantalla diaria solo lleva lo de hoy.
  assert.ok(!home.includes('FUN_FACTS'), 'ni se declaran los datos curiosos');
  assert.ok(!home.includes('Datos curiosos'), 'ni se pintan');
  // Pero sigue habiendo un único h1 en la pantalla, para lectores de pantalla.
  assert.equal([...home.matchAll(/<h1/g)].length, 1, 'Inicio debe tener exactamente un h1');
  assert.ok(home.includes('class="sr-only"'), 'ese h1 es solo para lectores de pantalla');
  // Las fechas del día salen de la zona horaria de España, no de la del navegador.
  assert.ok(home.includes('todayISO()'));
});

test('el acceso conserva la recuperación por enlace sin mostrar un acceso de recuperación', async () => {
  const login = await readFile(hub('src', 'pages', 'Login.js'), 'utf8');
  const authService = await readFile(hub('src', 'services', 'auth.service.js'), 'utf8');
  const loginCss = await readFile(hub('src', 'styles', 'login.css'), 'utf8');

  assert.doesNotMatch(login, /id="loginForgot"/, 'no se muestra el enlace que se retiró');
  assert.match(login, /id="loginRecoveryForm"/, 'la app conserva la vista abierta por el enlace seguro');
  assert.match(login, /id="loginNewPassword"/, 'la vista permite elegir una contraseña nueva');
  assert.doesNotMatch(login, /signUp\(/, 'el acceso no abre registros públicos');
  assert.match(authService, /resetPasswordForEmail\(/, 'la solicitud se envía a Supabase Auth');
  assert.match(authService, /updateUser\(\{ password \}\)/, 'la nueva contraseña se guarda en Supabase Auth');
  assert.match(authService, /redirectTo/, 'el correo vuelve a la app tras abrir el enlace');
  assert.match(authService, /\?recovery=1#\/login/, 'el código PKCE queda fuera del hash del router');
  assert.match(loginCss, /\.login-form\[hidden\]\s*\{\s*display:\s*none/, 'solo se muestra un formulario a la vez');
});

test('Inicio presenta una cabecera de pareja y una portada de días sin duplicar el saludo', async () => {
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');

  // Apodo según el rol de la sesión: admin vs. la otra cuenta.
  assert.ok(
    home.includes("userStore.isAdmin ? 'Peluche' : 'mi princesa'"),
    'el apodo debe salir de userStore.isAdmin'
  );
  assert.ok(home.includes("from '../stores/user.store.js'"), 'Home debe importar el userStore');

  // El saludo es una cabecera independiente y la portada queda reservada al
  // contador: dos jerarquías claras en vez de amontonar todo en una tarjeta.
  const posSaludo = home.indexOf('class="home-topbar__greet"');
  const posPortada = home.indexOf('<section class="home-hero"');
  const posContador = home.indexOf('home-hero__main');
  assert.notEqual(posSaludo, -1, 'debe existir la cabecera del saludo');
  assert.ok(
    posSaludo < posPortada && posPortada < posContador,
    'cabecera, portada y contador mantienen su jerarquía'
  );

  // Y el título de la pantalla ya no repite el saludo: la tarjeta es lo primero.
  assert.ok(!home.includes('renderPageHeader'), 'no debe quedar cabecera con otro saludo');

  // Las tres franjas del día, en hora de España.
  for (const s of ['Buenos días', 'Buenas tardes', 'Buenas noches']) {
    assert.ok(home.includes(s), `falta el saludo «${s}»`);
  }
  assert.ok(home.includes('TIME_GREETING[timeKey]'));
  assert.ok(home.includes('hourInSpain()'), 'la franja horaria debe ser la de España');

  // Y está estilizado con tokens, no con colores sueltos.
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');
  assert.ok(css.includes('.home-topbar__greet'), 'home.css debe estilizar .home-topbar__greet');
  const regla = css.slice(css.indexOf('.home-topbar__greet {'), css.indexOf('.home-topbar__name'));
  assert.match(regla, /var\(--/);
  assert.ok(css.includes('.home-topbar__name'));
});

test('rincon con cabecera y carrusel manual accesible', async () => {
  // La landing vive en su propio modulo desde el split de Rincón.
  const landing = await readFile(hub('src', 'pages', 'rincon', 'landing.js'), 'utf8');
  const rincon = await readFile(hub('src', 'pages', 'Rincon.js'), 'utf8');
  assert.ok(landing.includes('El Rincón'));
  assert.ok(landing.includes('aria-roledescription'));
  for (const title of ['Recuerdos', 'Entretenimiento', 'Creatividad']) {
    assert.ok(landing.includes(`>${title}</h2>`), `falta la categoría ${title}`);
  }
  assert.ok(landing.includes('Editar portadas'), 'el editor de portadas sigue disponible para admin');
  // Anti-autoplay acotado al carrusel "Descubre hoy" (getDescubreHoySet + renderLanding
  // hasta el binding de tarjetas): un setInterval legítimo en otra vista no debe romperlo.
  const start = landing.indexOf('function getDescubreHoySet()');
  const end = landing.indexOf('// Bind section card clicks', start);
  assert.notEqual(start, -1);
  assert.ok(end > start);
  const carousel = landing.slice(start, end);
  assert.ok(!carousel.includes('setInterval'));
  const code = carousel.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\/[^\n]*/g, '');
  assert.ok(!/autoplay/i.test(code));
  assert.ok((landing + rincon).includes('rincon-hero-crown') === false);
});

test('Rincón ya no importa el componente retirado de Curiosidades', async () => {
  const rincon = await readFile(hub('src', 'pages', 'Rincon.js'), 'utf8');
  assert.doesNotMatch(rincon, /curiosities\.js|curiosidadTab|curioDetail/);
});

test('la ruta antigua de Curiosidades se redirige a El Rincón', async () => {
  const routes = await readFile(hub('src', 'routes.js'), 'utf8');
  assert.match(routes, /base === '\/curiosidades'\) return '\/rincon'/);
});

test('las páginas de carga diferida se enrutan con el helper lazy', async () => {
  const main = await readFile(hub('src', 'main.js'), 'utf8');

  assert.ok(main.includes('const lazy = (loader)'), 'debe existir el helper lazy');
  // El registro declara qué pantallas pesan y main.js las monta con el helper,
  // cada una en su chunk: si una se importara de forma estática, volvería al
  // bundle de arranque y este contrato se rompería.
  for (const ruta of [
    '/openwhen', '/admin', '/rincon', '/canciones', '/juegos', '/calendario', '/series',
    // Fase 4: Inicio, Perfil, Razones y Mal Día también viajan en su chunk.
    // Son las pantallas que más CSS y JS arrastraban al arranque (home.css
    // son 66 kB) y ninguna se necesita antes de navegar a ella.
    '/', '/perfil', '/razones', '/maldia',
  ]) {
    const entrada = ROUTES.find(r => r.path === ruta);
    assert.ok(entrada, `falta la ruta ${ruta} en el registro`);
    assert.equal(entrada.lazy, true, `${ruta} debería declararse diferida`);
    const idx = main.indexOf(`'${ruta}':`);
    assert.notEqual(idx, -1, `falta la página de ${ruta} en main.js`);
    const linea = main.slice(idx, main.indexOf('\n', idx));
    if (ruta === '/calendario') {
      assert.match(main, /import\('\.\/pages\/Calendario\.js'\)/, 'el calendario carga su vista histórica bajo demanda');
      assert.match(main, /import\('\.\/pages\/Agenda\.js'\)/, 'la agenda compartida carga bajo demanda');
    } else {
      assert.ok(linea.includes('lazy('), `${ruta} debería cargarse con lazy()`);
    }
  }
  // Login se queda estático: es la primera pantalla con la sesión cerrada.
  assert.ok(main.includes("from './pages/Login.js'"), 'Login debería seguir siendo estático');
  for (const page of ['Home', 'Profile', 'Razones', 'Agenda']) {
    assert.doesNotMatch(
      main,
      new RegExp(`from '\\./pages/${page}\\.js'`),
      `${page} no debe volver al bundle de arranque`
    );
  }

  // Ni una ruta sin página ni una página sin ruta: el registro y el mapa de
  // main.js son las dos mitades de la misma lista (nada de rutas huérfanas).
  const rutas = ROUTES.map(r => r.path);
  assert.equal(new Set(rutas).size, rutas.length, 'el registro no puede repetir rutas');
  const inicioMapa = main.indexOf('const PAGES = {');
  const mapa = main.slice(inicioMapa, main.indexOf('\n};', inicioMapa));
  const paginas = [...mapa.matchAll(/^\s+'([^']+)':/gm)].map(m => m[1]);
  assert.deepEqual(paginas.slice().sort(), rutas.slice().sort(),
    'el mapa de páginas y el registro deben cubrir exactamente lo mismo');
});

test('el shell público difiere los servicios y componentes que requieren sesión', async () => {
  const app = await readFile(hub('src', 'components', 'App.js'), 'utf8');
  const pwa = await readFile(hub('src', 'services', 'pwa.service.js'), 'utf8');
  const staticRuntimeImports = [
    'db.service.js', 'cycle.service.js', 'widgets.service.js', 'notifications.service.js',
    'listenTogether.service.js', 'realtime.service.js', 'presence.service.js',
    'location.service.js', 'device.service.js', 'GameInviteCenter.js',
    'WelcomeScreen.js', 'SleepCheckinScreen.js', 'NowPlayingBar.js', 'mood.store.js',
  ];

  for (const file of staticRuntimeImports) {
    assert.doesNotMatch(app, new RegExp(`from ['\"].*${file.replace('.', '\\.')}['\"]`),
      `${file} no debe formar parte del shell público`);
    assert.ok(app.includes(file), `${file} se carga bajo demanda cuando hace falta`);
  }
  assert.doesNotMatch(pwa, /from ['\"].*notifications\.service\.js['\"]/,
    'la inscripción PWA no debe precargar notificaciones antes de usarlas');
  assert.match(pwa, /import\(['\"]\.\/notifications\.service\.js['\"]\)/,
    'notificaciones se cargan solo al evento que las necesita');
  assert.ok(app.includes("if (path && path !== '/login' && visitUser)"),
    'la analítica tampoco debe cargar el runtime sin una sesión iniciada');
  assert.match(app, /if \(userStore\.getUser\(\)\?\.id !== visitUser\.id\) return;/,
    'una carga diferida no registra la visita de una sesión que ya cambió');
  assert.match(app, /if \(userStore\.getUser\(\)\?\.id !== sessionUserId\) return;/,
    'una sesión que cambió mientras se cargaban módulos no arranca servicios con credenciales obsoletas');
});

test('cada página diferida importa su propio CSS y main.css solo trae lo compartido', async () => {
  const main = await readFile(hub('src', 'styles', 'main.css'), 'utf8');
  const diferidas = {
    'Admin.js': 'admin.css', 'Rincon.js': 'rincon.css', 'Minecraft.js': 'minecraft.css',
    'Canciones.js': 'canciones.css', 'Sentimientos.js': 'sentimientos.css',
    'Juegos.js': 'juegos.css', 'OnlineGame.js': 'online-games.css',
    'Calendario.js': 'calendario.css', 'OpenWhen.js': 'openwhen.css',
    'Series.js': 'series.css', 'ThoseEyes.js': 'thoseeyes.css',
    'JustTheWayYouAre.js': 'justthewayyouare.css', 'OsitosWorld.js': 'ositos.css',
    'Menstruacion.js': 'menstruacion.css',
    // Fase 4: también las que antes colgaban de main.css.
    'Home.js': 'home.css', 'Profile.js': 'profile.css', 'Razones.js': 'razones.css',
    'Agenda.js': 'agenda.css', 'Juntos.js': 'juntos.css', 'Ubicacion.js': 'ubicacion.css',
    'Login.js': 'login.css'
  };

  for (const [page, css] of Object.entries(diferidas)) {
    const source = await readFile(hub('src', 'pages', page), 'utf8');
    assert.ok(
      source.includes(`import '../styles/${css}';`),
      `${page} debe importar ../styles/${css} para que viaje en su chunk`
    );
    // Si además se importa en main.css, el CSS vuelve al bundle inicial.
    assert.ok(!main.includes(css), `main.css no debe importar ${css}: pesa ${css} en el bundle inicial`);
    assert.equal(existsSync(hub('src', 'styles', css)), true, css);
  }

  // Lo transversal (tokens, reset, componentes, shell) sí sigue en el bundle inicial.
  for (const compartido of ['design-tokens.css', 'reset.css', 'typography.css', 'ui.css', 'nav.css', 'lightbox.css']) {
    assert.ok(main.includes(compartido), `main.css debe conservar ${compartido}`);
  }
});

test('Mal Día se integra en Agenda y conserva la importación de notas antiguas', async () => {
  const main = await readFile(hub('src', 'main.js'), 'utf8');
  const agenda = await readFile(hub('src', 'pages', 'Agenda.js'), 'utf8');
  const service = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');

  assert.ok(main.includes("'/maldia': lazy(() => import('./pages/Agenda.js').then(m => m.MalDiaPage))"));
  assert.ok(agenda.includes("export const MalDiaPage = router => renderAgenda('feeling', router)"));
  assert.ok(service.includes('let maldiaLegacyImportTried = false;'),
    'las notas anteriores se pueden importar una sola vez al diario nuevo');
});
test('el catálogo de Open When vive en un módulo sin dependencias de UI', async () => {
  const data = await readFile(hub('src', 'data', 'openwhen.data.js'), 'utf8');
  const seed = await readFile(hub('src', 'data', 'openwhen-seed.data.js'), 'utf8');
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');

  // El módulo de datos no puede arrastrar componentes: si los importara, Home.js
  // y el service de notificaciones voltarían a traer la página entera.
  assert.doesNotMatch(data, /from '\.\.\/components\//);
  assert.doesNotMatch(data, /from '\.\.\/pages\//);
  assert.doesNotMatch(seed, /from '\.\.\//);
  assert.ok(seed.includes('export const LETTERS = ['));
  // Las categorías viven aparte (datos puros) para que el aviso del panel
  // pueda nombrar la categoría nueva sin arrastrar la base de datos.
  assert.ok(data.includes('export { CATEGORIES, LETTERS };'));
  const cats = await readFile(hub('src', 'data', 'openwhen-categories.data.js'), 'utf8');
  assert.ok(cats.includes('export const CATEGORIES = ['));
  assert.ok(data.includes('export const TYPE_META = {'));
  assert.ok(data.includes('export async function loadAllOpenWhenLetters()'));

  // Cartas de fábrica, con id único.
  const ids = [...seed.matchAll(/^\s{4}id: '([^']+)'/gm)].map(m => m[1]);
  assert.equal(ids.length, 48);
  assert.equal(new Set(ids).size, ids.length, 'las cartas de fábrica necesitan id único');

  // La página reexporta para no romper a quien importaba desde ahí.
  assert.ok(page.includes("from '../data/openwhen.data.js'"));
  assert.ok(page.includes('export { CATEGORIES, TYPE_META, LETTERS, loadAllOpenWhenLetters };'));

  // Y nadie del chunk inicial importa ya la página Open When.
  for (const [file, rel] of [['Home.js', '../data/openwhen.data.js'], ['Admin.js', '../data/openwhen.data.js']]) {
    const source = await readFile(hub('src', 'pages', file), 'utf8');
    assert.ok(source.includes(rel), `${file} debe leer el catálogo del módulo de datos`);
  }
  const notif = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  assert.ok(notif.includes("from '../data/openwhen.data.js'"));
  assert.doesNotMatch(notif, /from '\.\.\/pages\//, 'un servicio no debe importar páginas');
});

test('las medias del ciclo están plegadas hasta que se piden', async () => {
  const home = await readFile(hub('src', 'pages', 'menstruacion', 'home.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'menstruacion.css'), 'utf8');

  // La barra es la única puerta a las medias, y empieza plegada.
  assert.match(home, /class="cy-facts-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="cyFacts"/);
  assert.match(home, /id="cyFacts"[^>]*hidden/);
  assert.match(home, /Más información/);
  assert.match(home, /Ocultar información/);
  // El display de la rejilla no puede comerse el [hidden].
  assert.match(css, /\.cy-facts\[hidden\] \{\s*display: none;/);
});

test('Open When: las cartas «pronto» son borradores que solo ve el admin', async () => {
  const data = await readFile(hub('src', 'data', 'openwhen-seed.data.js'), 'utf8');
  const cats = await readFile(hub('src', 'data', 'openwhen-categories.data.js'), 'utf8');
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const notif = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');

  // Los borradores nuevos viven en sus categorías, con el título puesto y el
  // texto sin escribir a propósito.
  for (const cat of ['vacio', 'silencio']) assert.ok(cats.includes(`id: '${cat}'`));
  for (const title of [
    'Cuando estés contenta',
    'Cuando hayas ganado una competición o un entrenamiento (Esgrima)',
    'Cuando necesites descansar pero no puedes porque tienes que hacer cosas',
    'Cuando no sientas nada',
    'Cuando no sabes qué te pasa',
    'Cuando no tengas ganas de hablar',
    'Cuando no contesto'
  ]) assert.ok(data.includes(title), `falta la carta «${title}»`);

  // El estado se guarda desde los dos editores y se pinta en la tarjeta.
  assert.ok(data.includes("status: 'pronto'"));
  assert.ok(page.includes("querySelector('#owStatus')"));
  assert.ok(admin.includes('owAdminStatus'));
  assert.ok(page.includes('ow-card__draft'));

  // Para ella los borradores no existen; para el admin sí.
  assert.match(page, /function isDraft\(letter\)/);
  assert.match(page, /function availableLetters\(\)\s*\{\s*return letters\.filter\(l => !isDraft\(l\)\)/);
  assert.match(page, /function visibleLetters\(\)\s*\{\s*return userStore\.isAdmin \? letters : availableLetters\(\)/);

  // Ni se anuncian como cartas nuevas ni salen en el saludo de Inicio.
  assert.match(notif, /const ready = all\.filter\(l => l\.status !== 'pronto'\);/);
  assert.match(notif, /const fresh = ready\.filter/);
  assert.match(home, /filter\(l => l\.status !== 'pronto'\)/);
});

test('una categoría nueva de Open When lleva su propio aviso', async () => {
  const utils = await readFile(hub('src', 'utils', 'openwhen-categories.js'), 'utf8');
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  const notif = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');

  // La memoria de categorías se siembra la primera vez: lo que ya existe no
  // aparece como nuevo, solo lo que llegue después.
  assert.ok(utils.includes('openwhen.categories.seen'));
  assert.match(utils, /export function seenCategories/);
  assert.match(utils, /export function markCategorySeen/);

  // La tarjeta de la categoría avisa y, al abrirla, queda vista.
  assert.ok(page.includes('ow-cat__new'));
  assert.match(page, /Nueva categoría/);
  assert.match(page, /seenCats = markCategorySeen\(catId\)/);

  // Y el aviso distingue «Open When nueva» de «Open When actualizada».
  assert.match(notif, /'Open When nueva/);
  assert.match(notif, /'Open When actualizada/);
});

test('una carta editada se marca «Actualizada» en la carta y en su categoría', async () => {
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'openwhen.css'), 'utf8');

  // Al guardar, la carta lleva su versión (los dos editores).
  assert.match(page, /updatedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(admin, /updatedAt: new Date\(\)\.toISOString\(\)/);

  // La página compara con la última versión leída y avisa en los dos sitios.
  const utils = await readFile(hub('src', 'utils', 'openwhen-categories.js'), 'utf8');
  assert.ok(utils.includes("'openwhen.seen-updates'"));
  assert.match(utils, /export function readSeenUpdates/);
  assert.match(page, /function isUpdated\(letter\)/);
  assert.ok(page.includes('ow-card__updated'));
  assert.ok(page.includes('ow-cat__updated'));
  assert.ok(css.includes('.ow-card__updated'));
  assert.ok(css.includes('.ow-cat__updated'));

  // La carta se marca como leída cuando se abre la lectura, no al mostrar el sobre.
  assert.match(page, /function revealLetter\(skipAnimation = false\)/);
  assert.match(page, /if \(isNew\(letter\)\)\s*\{\s*seen\.push\(id\)/);

  // Y se avisa por notificación, una vez por versión.
  const notif = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  assert.ok(notif.includes('Carta actualizada en Open When'));
  assert.ok(notif.includes("'openwhen.announced-updates'"));
  assert.match(notif, /const edited = ready\.filter/);
});

test('las cartas de Open When pueden llevar audio, fotos y vídeo dentro', async () => {
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // La hoja sabe pintar los tres tipos de adjunto dentro de la carta.
  assert.ok(page.includes("kind === 'audio'"), 'falta el audio en la hoja');
  assert.ok(page.includes("kind === 'video'"), 'falta el vídeo en la hoja');
  assert.ok(page.includes("kind === 'album'"), 'faltan las fotos en la hoja');
  // El audio de archivo usa un <audio> y avisa al terminar (hasEnded).
  assert.ok(page.includes('function startAudioFile'));
  assert.ok(page.includes('hasEnded'));
  // El editor del Admin deja adjuntarlos sin tocar código y sube a Storage.
  assert.ok(admin.includes('owAdminMediaKind'), 'falta el selector de multimedia');
  assert.ok(admin.includes('uploadAudios'));
  assert.ok(admin.includes('uploadMemes'));
  assert.doesNotMatch(admin, /se crean desde el código/);
});

test('Open When valida las URL de cada foto antes de pintar y abrir el álbum', async () => {
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  assert.match(page, /function safeAlbumUrls\(urls\)/);
  assert.match(page, /safeAlbumUrls\(letter\.media\.urls\)/);
  assert.match(page, /const safeUrls = safeAlbumUrls\(letter\.media\.urls\)/);
  assert.match(page, /openLightbox\(safeUrls\.map\(item => \(\{ src: item\.url, type: 'image' \}\)\), safeIndex\)/);
});

test('el retroceso cierra las capas sin salir de la página', async () => {
  const overlays = await readFile(hub('src', 'utils', 'overlayHistory.js'), 'utf8');
  const ui = await readFile(hub('src', 'components', 'ui.js'), 'utf8');
  const ml = await readFile(hub('src', 'components', 'MediaLightbox.js'), 'utf8');
  const router = await readFile(hub('src', 'router.js'), 'utf8');
  const page = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');

  // Capa común: una entrada de historial por overlay, cierre idempotente.
  assert.ok(overlays.includes('export function pushOverlayHistory'));
  assert.ok(overlays.includes('export function finalizeOverlayClose'));
  // Hojas y visor registran su entrada y la deshacen al cerrarse.
  assert.ok(ui.includes('pushOverlayHistory(closeSheets)'));
  assert.ok(ui.includes('finalizeOverlayClose(closeSheets)'));
  assert.ok(ml.includes('pushOverlayHistory(closeLightbox)'));
  assert.ok(ml.includes('finalizeOverlayClose(closeLightbox)'));
  // El router no vuelve a montar la página en un popstate de la misma ruta
  // y su Atrás desapila primero las vistas internas.
  assert.match(router, /getCurrentPath\(\) === this\.currentRoute\.path/);
  assert.ok(router.includes('history.state?.__phInPage'));
  // La categoría de Open When deja su propia entrada de historial.
  assert.ok(page.includes('__owView'));
});

test('Atrás devuelve a la posición donde estabas', async () => {
  const router = await readFile(hub('src', 'router.js'), 'utf8');
  const memory = await readFile(hub('src', 'utils', 'scrollMemory.js'), 'utf8');
  const nav = await readFile(hub('src', 'components', 'BottomNav.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'main.css'), 'utf8');

  // El documento no se desplaza (lo bloquea reset.css), así que la restauración
  // nativa del navegador no puede funcionar: la hacemos nosotros.
  assert.ok(router.includes("history.scrollRestoration = 'manual'"));
  assert.ok(memory.includes('export function restoreScroll'));
  assert.ok(memory.includes('export function savedY'));
  assert.ok(memory.includes('__phScrollKey'), 'la posición va por entrada de historial');

  // La posición se aplica DESPUÉS de montar la página: antes no hay altura.
  const montaje = router.indexOf('this._container.replaceChildren(component)');
  const posicion = router.indexOf('this._applyScroll()');
  assert.ok(montaje !== -1 && posicion > montaje, 'primero se monta, después se coloca el scroll');

  // Volver atrás apunta a la posición guardada de la entrada destino.
  assert.ok(router.includes('this._pendingScroll = { key, y: savedY(key) }'));

  // Se cancela si el usuario toca: nunca hay que pelear con el dedo.
  for (const evento of ['wheel', 'touchstart', 'keydown']) {
    assert.ok(memory.includes(`'${evento}'`), `la restauración debe rendirse ante ${evento}`);
  }

  // Sin suavizado: una vuelta atrás tiene que ser instantánea.
  assert.match(css, /\.main \{[^}]*scroll-behavior: auto;/);

  // Tocar la pestaña en la que ya estás sube arriba, como en una app nativa.
  assert.ok(nav.includes('router.scrollToTop()'));
});

test('la telemetría es opt-in y sanea antes de enviar', async () => {
  const telemetry = await readFile(hub('src', 'services', 'telemetry.js'), 'utf8');

  // Opt-in de verdad: sin endpoint no hay fetch ni sendBeacon en el arranque.
  assert.match(telemetry, /const ENDPOINT = import\.meta\.env\.VITE_TELEMETRY_URL;/);
  const antesDeFlush = telemetry.slice(0, telemetry.indexOf('function flush()'));
  for (const bloqueado of ['sendBeacon', 'fetch']) {
    // Solo pueden aparecer dentro de flush(), nunca al importar el módulo.
    assert.doesNotMatch(
      antesDeFlush,
      new RegExp(`\\b${bloqueado}\\s*\\(`),
      `no debe llamarse a ${bloqueado}() antes de flush()`
    );
  }
  assert.ok(telemetry.includes('function flush()'), 'debe existir un envío explícito');
  assert.ok(telemetry.includes('if (!ENDPOINT || buffer.length === 0) return;'), 'flush() aborta sin endpoint');

  // Saneado: nada de correos, tokens ni URLs con credenciales salen nunca.
  assert.match(telemetry, /sanitizeMessage/);
  assert.match(telemetry, /@\[\\w-\]/, 'debe detectar correos');
  assert.match(telemetry, /parece un token/);
  assert.match(telemetry, /credenciales/);
  assert.ok(telemetry.includes('MAX_EVENTS'), 'el buffer debe estar acotado');

  // Y se arranca antes de montar la app para no perder fallos de arranque.
  const main = await readFile(hub('src', 'main.js'), 'utf8');
  assert.ok(main.includes("from './services/telemetry.js'"));
  const posInit = main.indexOf('initTelemetry();');
  const posRouter = main.indexOf('new Router(');
  assert.ok(posInit !== -1 && posInit < posRouter, 'initTelemetry() debe ir antes de crear el Router');
});

test('el README documenta el orden de migraciones y el rollback', async () => {
  const readme = await readFile(projectPath('README.md'), 'utf8');

  for (const s of ['sql/', '017_enabled_autoritativo.sql', '018_push_subscriptions.sql']) {
    assert.ok(readme.includes(s), `el README debe mencionar ${s}`);
  }
  // sql/ es la fuente de verdad; supabase-schema.sql es histórico.
  assert.match(readme, /FUENTE DE VERDAD/i);
  assert.match(readme, /HIST[ÓO]RICA/i);
  // Y no puede recomendar el orden viejo.
  assert.doesNotMatch(readme, /aplicar `supabase-schema\.sql`/i);

  for (const v of ['VITE_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'CRON_SECRET', 'VAPID_PRIVATE_KEY']) {
    assert.ok(readme.includes(v), `el README debe documentar ${v}`);
  }
  assert.ok(/nunca.*cliente|Nunca.*cliente/i.test(readme), 'debe advertir contra filtrar secretos al cliente');
});

test('el catálogo de ánimos es el nuevo y el histórico conserva el antiguo', async () => {
  const { MOODS, QUICK_MOODS, PALETTE_MOODS, LEGACY_MOODS, ALL_MOODS, findMood, resolveMood } = await import('../tamp/src/data/moods.data.js');

  // Atajos de la tarjeta de bienvenida (el quinto botón, «Otras», no es una
  // emoción: abre el catálogo largo).
  assert.deepEqual(QUICK_MOODS.map(m => m.id), ['preocupada', 'enfadada', 'triste', 'carino']);
  assert.deepEqual(QUICK_MOODS.map(m => m.emoji), ['😟', '😡', '🥺', '🤍']);
  assert.deepEqual(QUICK_MOODS.map(m => m.label), ['Preocupada', 'Enfadada', 'Triste', 'Necesito cariño']);
  assert.deepEqual(QUICK_MOODS, MOODS.filter(m => m.quick), 'los atajos salen del mismo catálogo');

  // Catálogo largo: lo que aparece al abrir «Otras», en el orden pedido.
  assert.deepEqual(PALETTE_MOODS.map(m => m.id), [
    'bien', 'emocionada', 'decepcionada', 'molesta', 'miedo', 'asustada',
    'dolor', 'nauseas', 'cansada', 'estresada', 'enferma', 'muyfeliz',
    'te-amo', 'quesito', 'yets'
  ]);
  assert.deepEqual(PALETTE_MOODS.map(m => m.emoji), ['😊', '🤩', '😔', '😤', '👻', '😰', '🤕', '🤢', '😴', '🫩', '🤧', '🥳', '🤍👑', '🧀', '✨']);
  assert.equal(resolveMood({ mood: 'triste', emoji: '🥹' }).emoji, '🥺', 'los registros históricos muestran el emoji nuevo');

  // Escala 0..4 (4 = mejor) para que las medias sigan siendo comparables.
  const scores = MOODS.map(m => m.score);
  assert.equal(Math.max(...scores), 4);
  assert.equal(Math.min(...scores), 0);
  for (const m of MOODS) {
    assert.ok(Number.isInteger(m.score) && m.score >= 0 && m.score <= 4, `${m.id} se sale de la escala 0-4`);
  }

  // El catálogo anterior se conserva para LEER, no para ofrecer.
  assert.equal(LEGACY_MOODS.length, 5);
  for (const legacy of LEGACY_MOODS) {
    assert.ok(legacy.legacy, `${legacy.id} debe ir marcado como antiguo`);
    assert.equal(findMood(legacy.id), null, `${legacy.id} no se puede volver a registrar`);
    assert.equal(MOODS.some(m => m.id === legacy.id), false);
  }
  // Ningún id nuevo pisa a un id antiguo.
  const idsAntiguos = new Set(LEGACY_MOODS.map(m => m.id));
  for (const m of MOODS) assert.ok(!idsAntiguos.has(m.id), `${m.id} colisiona con el catálogo antiguo`);

  // Unificado: primero el vigente, detrás el histórico (orden de las barras).
  assert.equal(ALL_MOODS.length, MOODS.length + LEGACY_MOODS.length);
  assert.deepEqual(ALL_MOODS.slice(0, MOODS.length).map(m => m.id), MOODS.map(m => m.id));
  assert.deepEqual(ALL_MOODS.slice(MOODS.length).map(m => m.id), LEGACY_MOODS.map(m => m.id));
});

test('se pueden elegir varias emociones y caben en una sola fila', async () => {
  const { encodeMood, resolveMood, toggleMoodSelection, makeCustomMood, CUSTOM_MOOD_ID } = await import('../tamp/src/data/moods.data.js');

  // Una sola emoción se guarda EXACTAMENTE como antes: el histórico no cambia.
  assert.deepEqual(encodeMood(['triste']), { mood: 'triste', label: 'Triste', emoji: '🥺', score: 2 });

  // Varias: la fila guarda la lista y el score es la media (escala 0-4).
  const varias = encodeMood(['triste', 'cansada']);
  assert.equal(varias.mood, 'triste|cansada');
  assert.equal(varias.label, 'Triste|Cansada');
  assert.equal(varias.score, 2);

  const back = resolveMood(varias);
  assert.deepEqual(back.ids, ['triste', 'cansada']);
  assert.equal(back.count, 2);
  assert.equal(back.label, 'Triste · Cansada');
  assert.equal(back.emoji, '🥺😴');

  // Sin duplicados y sin inventarse ids que no existen.
  assert.deepEqual(resolveMood(encodeMood(['bien', 'bien', 'no-existe'])).ids, ['bien']);

  // Texto libre: ocupa el id reservado y sustituye al anterior.
  let sel = toggleMoodSelection(['bien'], 'triste');
  sel = toggleMoodSelection(sel, makeCustomMood('  con   sueño '));
  assert.deepEqual(sel.map(i => i.label), ['Bien', 'Triste', 'con sueño']);
  sel = toggleMoodSelection(sel, makeCustomMood('otra cosa'));
  assert.equal(sel.filter(i => i.id === CUSTOM_MOOD_ID).length, 1, 'solo una emoción escrita a mano');
  assert.equal(sel.find(i => i.id === CUSTOM_MOOD_ID).label, 'otra cosa');

  // Tocar la misma emoción la quita, y el separador no se puede colar.
  assert.deepEqual(toggleMoodSelection(['bien'], 'bien'), []);
  assert.equal(makeCustomMood('a|b').label, 'a/b');
  assert.equal(makeCustomMood('   '), null);
});

test('un estado ya registrado se sigue viendo tal cual se puso', async () => {
  const { resolveMood, moodEmoji } = await import('../tamp/src/data/moods.data.js');

  // 1. Fila con etiqueta propia (lo que guarda la tabla moods): manda la fila.
  const conDatos = resolveMood({ mood: 'great', label: 'Muy bieeeen', emoji: '🤍', score: 4 });
  assert.equal(conDatos.label, 'Muy bieeeen');
  assert.equal(conDatos.emoji, '🤍');
  assert.equal(conDatos.legacy, true);

  // 2. Fila sin etiqueta (p.ej. creada por una versión vieja): cae al catálogo
  //    anterior, y NUNCA devuelve null aunque el id ya no exista en MOODS.
  const sinDatos = resolveMood({ mood: 'meh' });
  assert.equal(sinDatos.label, 'Un poquito mal');
  assert.ok(sinDatos.emoji);

  // 3. Id desconocido de verdad: null, no una etiqueta inventada.
  assert.equal(resolveMood({ mood: 'no-existe' }), null);
  assert.equal(resolveMood(null), null);

  // 4. Un estado nuevo se resuelve con el catálogo vigente.
  assert.equal(resolveMood({ mood: 'triste' }).label, 'Triste');
  // Y el emoji nunca sale vacío, que es lo que se pinta en las celdas.
  assert.ok(moodEmoji({ mood: 'love' }));
  assert.equal(moodEmoji(null), '');

  // 5. Si algún día se toca una etiqueta antigua, la fila gana: el histórico
  //    no cambia por retocar el catálogo.
  assert.equal(resolveMood({ mood: 'meh', label: 'Era "un poco mal"' }).label, 'Era "un poco mal"');
});

test('el store de ánimos delega en el módulo de datos', async () => {
  const store = await readFile(hub('src', 'stores', 'mood.store.js'), 'utf8');

  // El catálogo no puede volver a declararse dentro del store.
  assert.ok(store.includes("from '../data/moods.data.js'"));
  assert.doesNotMatch(store, /^const MOODS = \[/m);
  assert.doesNotMatch(store, /^const LEGACY_MOODS = \[/m);
  assert.ok(store.includes('return findMood(id);'), 'getMoodById usa el catálogo vigente');
  assert.ok(store.includes('return resolveMood(entry);'), 'resolveMood delega en la lógica pura');
});

test('el historial guarda la etiqueta, no solo el id, y acepta el formato viejo', async () => {
  const store = await readFile(hub('src', 'stores', 'mood.store.js'), 'utf8');

  // Si se guardara solo el id, cambiar el catálogo dejaría el pasado mudo.
  assert.match(store, /const entry = \{ moodId: stored\.mood, date: today, label: stored\.label, emoji: stored\.emoji, score: stored\.score \};/);
  assert.match(store, /e\.moodId \|\| e\.mood/, 'getHistory debe aceptar mood y moodId');
});

test('el admin no vuelve a declarar el catálogo de ánimos', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // Los tres mapas duplicados que se desincronizaban del store.
  assert.doesNotMatch(admin, /MOOD_EMOJIS/, 'el admin debe leer los emoji del store');
  assert.doesNotMatch(admin, /MOOD_LABELS/, 'el admin debe leer las etiquetas del store');
  assert.doesNotMatch(admin, /MOOD_SCORES/, 'el admin debe leer los scores del store');
  assert.doesNotMatch(admin, /\['great','good','meh','bad','love'\]/, 'el orden fijo de barras quedó obsoleto');

  assert.ok(admin.includes('moodStore.resolveMood'), 'debe usar resolveMood');
  assert.ok(admin.includes('getLegacyMoods()'), 'las barras deben incluir el histórico');

  // Y el CSS tiene una clase por cada estado, para que las barras lleven color.
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');
  for (const id of ['bien', 'carino', 'triste', 'preocupada', 'enfadada']) {
    assert.ok(css.includes(`.moods-bar-fill.mood-${id}`), `falta el color de la barra .mood-${id}`);
  }
});

test('el calendario de ánimos abre el día con todas sus emociones', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // La celda solo cabía tres emojis y un «+N»: el resto de emociones no se
  // podía consultar en ningún sitio, así que el día se abre en detalle.
  assert.match(admin, /data-mood-day="\$\{ds\}"/, 'la celda lleva el día que abre');
  assert.match(admin, /function openMoodDayDetail\(dateStr\)/, 'existe el detalle del día');
  assert.match(admin, /rows\.flatMap\(moodRowItems\)/, 'junta TODAS las emociones de las filas del día');
  assert.match(admin, /openMoodDayDetail\(cell\.dataset\.moodDay\)/, 'tocar el día abre el detalle');
  // Y se puede pasar de día con las flechas, sin cerrar y abrir el modal.
  assert.match(admin, /data-mood-day-prev="\$\{prevStr\}"/, 'flecha al día anterior');
  assert.match(admin, /data-mood-day-next="\$\{nextStr\}"/, 'flecha al día siguiente');
  // Las flechas saltan al día con registro más cercano, no al día contiguo.
  assert.match(admin, /goToNearestMoodDay\(dateStr, -1\)/);
  assert.match(admin, /goToNearestMoodDay\(dateStr, 1\)/);
  assert.match(admin, /db\.getNearestMoodDate\(/);
  // El siguiente se para en hoy: el futuro no tiene registros.
  assert.match(admin, /const canGoNext = nextStr <= todayISO\(\);/);
  // Y hay un atajo para volver al día actual (solo si miras otro día).
  assert.match(admin, /data-mood-day-today/, 'botón «Hoy» en el detalle');
  assert.match(admin, /goToMoodDay\(todayISO\(\)\)/, 'el botón vuelve al día de hoy');
  assert.match(admin, /\$\{isToday \? '' : '<div class="mood-day-tools">/, 'no se muestra si ya estás en hoy');
  // Y las escritas a mano se leen por su texto, no como «Otras».
  assert.match(admin, /const key = moodAggKey\(item\);/);
});

test('el panel de ánimo resume los últimos siete días', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  assert.match(admin, /async function renderMoodWeek\(\)/);
  assert.match(admin, /start\.setDate\(start\.getDate\(\) - 6\)/, 'siete días contando hoy');
  assert.match(admin, /db\.readAdminMoods\(\{ from: startISO, through: today, userId \}\)/);
  assert.ok(admin.includes('counts.set(key, (counts.get(key) || 0) + 1)'),
    'cuenta cada emoción marcada, no cada fila');
  assert.ok(admin.includes('const userId = statsUserId === STATS_ALL ? null : statsUserId;'),
    'respeta el selector de usuario del panel');
  assert.ok(admin.includes('Promise.all([render(), renderMoodWeek()])'), 'se pinta al abrir la sección y se refresca en vivo');
});

test('una serie completada sale de Inicio y las películas se marcan como vistas', async () => {
  const data = await readFile(hub('src', 'services', 'seriesData.js'), 'utf8');
  const detail = await readFile(hub('src', 'pages', 'series', 'detail.js'), 'utf8');
  const cards = await readFile(hub('src', 'pages', 'series', 'cards.js'), 'utf8');

  // getStartedSeries es lo que pinta «Estás viendo» en Inicio: solo las que
  // siguen en marcha; al completarlas dejan de aparecer.
  assert.match(data, /watched > 0 && watched < total/, 'solo series con algo pendiente');
  assert.doesNotMatch(data, /incluidas las completadas/, 'el comentario ya no promete completadas');

  // Las películas no tienen episodios: botón de vista sí / no en su ficha.
  assert.match(data, /export function isMovieWatched/);
  assert.match(data, /export function toggleMovieWatched/);
  assert.match(detail, /id="srDetailSeen"/, 'la ficha de película tiene el botón');
  assert.match(detail, /toggleMovieSeen\(item\.id\)/, 'el botón guarda el estado y su historial');
  assert.match(cards, /series-card-watched/, 'la tarjeta marca las películas ya vistas');
});

test('Biblioteca unifica la colección y conserva filtros de estado y origen', async () => {
  const library = await readFile(hub('src', 'pages', 'series', 'library.js'), 'utf8');
  const data = await readFile(hub('src', 'services', 'seriesData.js'), 'utf8');

  // Los cinco estados del rediseño, aplicados sobre getItemStatus.
  for (const estado of ['sin_empezar', 'pendiente', 'en_curso', 'terminada', 'abandonada']) {
    assert.ok(library.includes(`id: '${estado}'`), `el filtro ${estado} existe`);
  }
  assert.match(library, /getItemStatus\(item\) !== draft\.estado/, 'el filtro usa el estado real del título');
  assert.match(data, /export function getItemStatus/, 'el estado se calcula en la capa de datos');

  // El origen solo filtra: no vuelve a separar los resultados en bloques.
  assert.match(library, /getOrigin\(item\) !== draft\.origen/);
  assert.doesNotMatch(library, /Importados del catálogo|Añadidos manualmente/);
  assert.match(library, /gridCardHTML\(item\)/, 'la cuadrícula sigue usando las fichas originales');
  assert.match(library, /libraryRowHTML\(item\)/, 'la vista de lista sigue usando las mismas fichas');
  assert.match(data, /export function getOrigin/, 'el origen se deriva de tmdbId');
});

test('las tarjetas de Explorar en Sentimientos van de una en una', async () => {
  const css = await readFile(hub('src', 'styles', 'sentimientos.css'), 'utf8');

  // Una sola columna en TODOS los tamaños: ni 2×2 ni 4 en paralelo.
  const rejilla = css.slice(css.indexOf('.sent-cards-grid {'), css.indexOf('.sent-card {'));
  assert.match(rejilla, /grid-template-columns:\s*minmax\(0, 1fr\)/, 'la rejilla es de una columna');
  assert.doesNotMatch(css, /\.sent-cards-grid\s*\{[^}]*repeat\(/, 'no debe volver a una rejilla de varias columnas');

  // Al ocupar el ancho completo, la portada pasa a un cuadro a la izquierda.
  const card = css.slice(css.indexOf('.sent-card {'), css.indexOf('.sent-card-body'));
  assert.match(card, /flex-direction:\s*row/);
  const cover = css.slice(css.indexOf('.sent-card-cover {'), css.indexOf('.sent-card:hover'));
  assert.match(cover, /width:\s*84px/);
  // El alto NO es fijo: la portada se estira con la tarjeta. Con un height
  // fijo, en móvil (título o descripción a dos líneas) la tarjeta crecía y
  // el cuadro se quedaba corto.
  assert.match(cover, /min-height:\s*84px/, 'el alto mínimo mantiene la portada grande');
  assert.match(cover, /align-self:\s*stretch/, 'la portada tiene que cubrir todo el alto de la tarjeta');
  assert.doesNotMatch(cover, /[^-]height:\s*84px/, 'nada de alto fijo: descuadra en móvil');
  // La ilustración propia sustituye al cuadro de color: ni fondo ni borde en
  // el contenedor del icono, que ahora solo centra el SVG.
  assert.doesNotMatch(cover, /background:/, 'el contenedor del icono ya no pinta fondo propio');
  assert.doesNotMatch(cover, /border-right:/, 'el separador vertical sobra con la ilustración');
  assert.match(cover, /width:\s*56px/, 'la ilustración se ve con detalle (56 px)');

  const sent = await readFile(hub('src', 'pages', 'Sentimientos.js'), 'utf8');
  assert.match(
    sent,
    /class="sent-card-art" src="\$\{ART}\/\$\{card\.art\}\.svg"/,
    'cada tarjeta usa su SVG propio'
  );
  // Un SVG por tarjeta, con su dirección artística, no un icono de librería.
  for (const art of ['razones', 'mal-dia', 'open-when', 'calendario', 'menstruacion', 'mis-sorpresas']) {
    const svg = await readFile(hub('public', 'assets', 'icons', 'sentimientos', `${art}.svg`), 'utf8');
    assert.match(svg, /viewBox="0 0 128 128"/, `${art}.svg debe usar el viewBox 0 0 128 128`);
    assert.doesNotMatch(svg, /<image|xlink:href|\.png|\.jpg|base64/i, `${art}.svg debe ser vectorial, sin rasterizar`);
  }
});

test('cambiar de foto llega a la otra cuenta sin recargar', async () => {
  const app = await readFile(hub('src', 'components', 'App.js'), 'utf8');
  const loc = await readFile(hub('src', 'services', 'location.service.js'), 'utf8');
  const pres = await readFile(hub('src', 'services', 'presence.service.js'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  // La foto viaja dentro de la posición y del latido: es la única vía por la
  // que la otra cuenta puede verla (la RLS de `profiles` no le deja leerla).
  assert.ok(loc.includes('export function updateSharedIdentity'), 'falta refrescar la copia de la posición');
  assert.ok(pres.includes('export function updatePresenceIdentity'), 'falta refrescar la copia del latido');

  // Y se refresca al cambiar el perfil, no solo al iniciar sesión.
  assert.ok(app.includes('syncSharedIdentity(profileUser)'), 'el cambio de foto no se propaga');
  assert.ok(app.includes('updateSharedIdentity(next)'));
  assert.ok(app.includes('updatePresenceIdentity(next)'));

  // Las vistas dejan de quedarse con la primera foto que pintaron.
  assert.ok(home.includes('themEl.dataset.identity'), 'el mapa no repinta una foto nueva');
  assert.ok(home.includes('themEl.dataset.identity'), 'Inicio repinta la identidad actualizada');
});

test('Sentimientos integra el calendario del mes sin cifras ni historial aparte', async () => {
  const sent = await readFile(hub('src', 'pages', 'Sentimientos.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'sentimientos.css'), 'utf8');

  // La tarjeta «Nuestro ánimo» es el calendario del mes, dentro de la propia
  // sección: sin barra de cifras ni enlace a una pantalla de historial.
  assert.match(sent, /id="sentMonthCal"/, 'falta el calendario del mes');
  assert.match(sent, /class="card sent-month"/, 'el calendario va en su tarjeta');
  assert.ok(sent.includes('monthCalendar(stateFor(who), month)'), 'reutiliza el calendario mensual');
  assert.ok(
    sent.includes('id="sentMonthPrev"') && sent.includes('id="sentMonthNext"'),
    'faltan las flechas de mes'
  );
  // Sin cifras plegadas ni enlace a una pantalla de historial aparte.
  assert.ok(!sent.includes('sentStatsToggle'));
  assert.ok(!sent.includes('sent-stats'));
  assert.ok(!sent.includes('sentimientos/historial'));
  assert.ok(!css.includes('.sent-stats'));
  assert.ok(!css.includes('.sent-week-days'));
  assert.ok(!css.includes('.sent-week-link'));
});
test('el historial de sentimientos escapa lo que viene de la base de datos', async () => {
  const sent = await readFile(hub('src', 'pages', 'Sentimientos.js'), 'utf8');

  assert.ok(sent.includes("from '../utils/escape.js'"), 'Sentimientos debe importar escapeHtml');
  // La etiqueta y el emoji del historial vienen de Supabase ahora, no del catálogo.
  assert.ok(sent.includes('escapeHtml(mood.label)'), 'la etiqueta del calendario va escapada');
  assert.ok(sent.includes('escapeHtml(mood.emoji)'), 'el emoji del calendario va escapado');
  // Y se resuelve, no se busca por catálogo: así el pasado no depende del actual.
  assert.ok(sent.includes('moodStore.resolveMood(historyMap[dateStr])'));
  assert.equal((sent.match(/getMoodById/g) || []).length, 0, 'el ánimo se resuelve desde la fila guardada, no desde el catálogo');
});

test('el apodo del saludo va en letra elegante, no en la de la interfaz', async () => {
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');
  const nombre = css.slice(css.indexOf('.home-topbar__name {'));

  // Playfair Display es la serif que el proyecto ya carga: sin descargas nuevas.
  assert.match(nombre, /font-family:\s*var\(--font-display/, 'el apodo usa la fuente display');
  assert.match(nombre, /font-style:\s*italic/, 'y en cursiva, que es lo que la hace elegante');
  assert.ok(!nombre.slice(0, nombre.indexOf('}')).includes('--font-ui'), 'no debe caer en la fuente de la interfaz');

  // La fuente elegante solo para el apodo: el resto del saludo sigue siendo Inter.
  const saludo = css.slice(css.indexOf('.home-topbar__greet {'), css.indexOf('.home-topbar__name {'));
  assert.match(saludo, /font-family:\s*var\(--font-ui\)/, 'el saludo conserva la tipografía de la interfaz');
});

test('la migracion 019 cierra la fuga de moods sin poder borrar datos', async () => {
  const sql = await readFile(projectPath('sql', '019_aislamiento_verificado.sql'), 'utf8');

  // La fuga medida: dada (is_admin=false) leia 7 filas de moods de admin.
  // Se corrige sin depender del nombre de la politica sobrante, que no
  // aparece en ningun fichero del repo.
  assert.match(sql, /FROM pg_policies/, 'busca las politicas reales de la tabla');
  assert.match(
    sql,
    /policyname NOT IN \([\s\S]*?'moods_select_policy'[\s\S]*?'moods_delete_policy'/,
    'descarta cualquier politica que no sea una de las cuatro previstas',
  );
  assert.match(sql, /DROP POLICY %I ON public\.moods/, 'borra la sobrante por nombre, en tiempo de ejecucion');

  // Y deja moods con las cuatro correctas, mirando al dueno.
  for (const p of ['select', 'insert', 'update', 'delete']) {
    assert.match(sql, new RegExp(`CREATE POLICY "moods_${p}_policy"`), `moods_${p}_policy debe recrearse`);
  }
  assert.match(sql, /USING \(public\.is_enabled\(\) AND \(user_id::uuid = auth\.uid\(\) OR public\.is_admin\(\)\)\)/);

  // push: api/push.js usa service_role y 018 no le dio permiso. Sin esto
  // el alta de suscripciones push estaba rota.
  assert.match(sql, /GRANT ALL ON public\.push_subscriptions TO service_role/);

  // Guarantee dura: una migracion de seguridad no puede destruir datos.
  const sinComentario = sql
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n');
  assert.doesNotMatch(sinComentario, /\bDROP\s+TABLE\b/i, 'no puede tirar ninguna tabla');
  assert.doesNotMatch(sinComentario, /\bTRUNCATE\b/i, 'no puede vaciar ninguna tabla');
  assert.doesNotMatch(sinComentario, /\bDELETE\s+FROM\b/i, 'no puede borrar filas');
  assert.doesNotMatch(sinComentario, /\bDROP\s+(COLUMN|FUNCTION)\b/i, 'no puede quitar columnas ni funciones');
});

test('los regalos del calendario se recorren con flechas sin cerrar', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const ui = await readFile(hub('src', 'components', 'ui.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // Solo los regalos DEL DÍA: las flechas nosaltan a otra fecha.
  assert.doesNotMatch(cal, /function browseList/, 'la lista era de todo el catálogo y ya no debe existir');
  const open = cal.slice(cal.indexOf('function openExperience'), cal.indexOf('function markGiftSeen'));
  assert.match(open, /const list = dayIds\(dateStr\)/, 'la lista sale de los regalos del día');
  assert.match(open, /\.map\(id => \(\{ gift: giftOf\(id\), dateStr \}\)\)/, 'con el regalo resuelto');
  assert.doesNotMatch(open, /catalog\?\.months|catalog\.months/, 'no debe construir la lista desde los meses');

  // Moverse con las flechas ES mirar el regalo: tiene que quedar como visto.
  const go = open.slice(open.indexOf('const go = (delta)'), open.indexOf('function paint()'));
  assert.match(go, /markGiftSeen\(list\[index\]\.gift\.id\)/, 'navegar marca el regalo como visto');

  // Flechas laterales: dos botones y un contador de posicion.
  assert.match(cal, /exp-browse__arrow--prev/);
  assert.match(cal, /exp-browse__arrow--next/);
  assert.match(cal, /\$\{index \+ 1\} de \$\{list\.length\}/, 'indica en cual de los regalos va');
  assert.match(open, /if \(list\.length < 2\) navEl\.hidden = true/, 'con un solo regalo no hay flechas');

  // Y se puede con el teclado, que es lo que hace comodo recorrerlos.
  assert.match(cal, /event\.key === 'ArrowLeft'/, 'flecha izquierda');
  assert.match(cal, /event\.key === 'ArrowRight'/, 'flecha derecha');
  // Sin secuestrar las flechas mientras se escribe una respuesta.
  assert.match(cal, /const typing = event\.target\.closest\?\.\('input,textarea,select,\[contenteditable\]'\)/);

  // No es ciclico y en los extremos la flecha se desactiva: dar la vuelta
  // de diciembre a agosto confunde mas que ayuda.
  assert.match(cal, /if \(next < 0 \|\| next >= list\.length\) return;/, 'no da la vuelta');
  assert.match(cal, /btnPrev\.disabled = index === 0/);
  assert.match(cal, /btnNext\.disabled = index === list\.length - 1/);

  // Redibuja en el sitio: si cerrara el sheet al cambiar, seria un "_exit"
  // y habria que volver a abrir cada regalo.
  assert.doesNotMatch(cal.slice(cal.indexOf('function openExperience'), cal.indexOf('/** Marca solo el regalo abierto')), /closeSheets\(\)[^)]*\)\s*;\s*\}\s*$/m, 'no cierra el sheet al navegar');

  // El icono de flecha tiene que existir de verdad: icon() cae en silencio
  // a una estrella si el nombre no esta en ICONS.
  for (const name of ['chevron-left', 'chevron-right']) {
    assert.ok(ui.includes(`'${name}':`), `falta el icono ${name} en ICONS`);
  }

  // En movil las flechas bajan a una fila (pulgar); en ancho, a los lados.
  assert.match(css, /\.exp-browse__nav \{ display: flex/, 'fila de flechas en movil');
  assert.match(css, /\.exp-browse__nav \{ display: contents/, 'flechas laterales en ancho');
  assert.match(css, /\.exp-browse__stage \{ padding-inline: 56px/, 'el texto no puede quedar debajo de la flecha');
});

test('cada tipo de regalo se ve distinto, no solo con un color', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // 21 tipos con solo 5 tonos: sin una clase por tipo, una carta y un
  // mensaje se ven iguales. La chapa lleva tono + tipo, y el contenido el tipo.
  assert.match(cal, /kind\.className = `exp-kind is-\$\{tone\} exp-kind--\$\{actual\.gift\.type\}`/);
  assert.match(cal, /stage\.className = `exp-browse__stage exp--\$\{actual\.gift\.type\}`/);
  assert.match(cal, /kindLabel\.textContent = meta\.label/, 'la chapa nombra el tipo');
  assert.match(cal, /kindIcon\.innerHTML = icon\(meta\.icon, 15\)/, 'con su icono');

  // El tono se activa con is-*, que es como los define el fichero: con
  // exp-kind--rose, --tone no resolveria y la chapa saldria gris.
  assert.match(css, /\.is-rose\s*\{ --tone:/, 'los tonos existen como .is-*');
  assert.match(css, /\.exp-kind \{[\s\S]*?var\(--tone-soft/, 'la chapa usa los tokens de tono');

  // Y cada familia tiene forma propia, no solo un color distinto.
  const familias = [
    ['letter', /--font-display/, 'la carta va en tipografia de imprenta'],
    ['riddle', /border: 2px solid var\(--tone/, 'el acertijo va enmarcado'],
    ['polaroid', /rotate\(-0\.7deg\)/, 'la foto va como polaroid'],
    ['memory', /rotate\(0\.7deg\)/, 'el recuerdo va al otro lado'],
    ['video', /background: #000/, 'el video va en negro de cine'],
    ['coupon', /border: 2px dashed/, 'el vale va troceado'],
    ['wishlist', /border: 1px dashed/, 'la lista va con guiones'],
    ['affirmation', /text-align: center/, 'el mensaje va centrado'],
    ['relax', /\.exp--relax \.exp-text \{/, 'la desconexion tiene estilo propio'],
    ['surprise', /\.exp--surprise \.exp-surprise \{/, 'la sorpresa tiene estilo propio'],
    ['craft', /\.exp--craft \.exp-text/, 'la manualidad tiene estilo propio'],
  ];
  for (const [tipo, patron, motivo] of familias) {
    assert.ok(new RegExp(`\\.exp--${tipo}[ ,{]`).test(css), `falta el estilo de ${tipo}`);
    assert.match(css, patron, motivo);
  }
});

test('el sistema de respuestas es alcanzable y el día avisa de lo que falta', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // El fallo de origen: renderAsk exigia data.question, pero el unico campo
  // question del Admin era el de riddle, que renderAsk excluia. Sistema muerto.
  // Ahora la regla es una sola y compartida por todos: tiene question.
  assert.match(cal, /function hasAskBox\(gift\) \{\s*return !!gift\?\.data\?\.question;/,
    'la caja se abre con tener question, sin listas de tipos');
  assert.doesNotMatch(cal, /if \(!question \|\| gift\.type === 'riddle'/, 'ya no se excluye por tipo');
  // Y el que decide si sale la caja es el mismo que decide el sobre y el
  // contador: si se desincronizan, promete una caja que no aparece.
  assert.match(cal, /if \(!hasAskBox\(gift\)\) return null;/);
  assert.match(cal, /const pendingAnswer = \(gift\) => hasAskBox\(gift\)/);
  assert.match(cal, /const preguntas = \(catalog\?\.gifts \|\| \[\]\)\.filter\(hasAskBox\);/);
  assert.match(cal, /\.filter\(hasAskBox\)/);

  // El Admin debe ofrecer el campo en todos los tipos salvo math, que usa
  // `problem` y no pregunta nada.
  assert.match(admin, /if \(type === 'math'\) return baseFields\(type\);/);
  assert.match(admin, /\['question', 'Pregunta para ella \(opcional\) 💌', 'textarea'\]/);

  // loadMyResponses era de modulo y llamaba a paintAll, que vive en el cierre
  // de la pagina: la promesa rechazaba y el catch dejaba la cache vacia, asi
  // que el calendario volvía a decir que habia 65 preguntas pendientes.
  assert.match(cal, /function loadMyResponses\(\) \{\s*return db\.getMyGiftResponses\(\)/,
    'devuelve la promesa y no repinta por su cuenta');
  assert.doesNotMatch(cal.slice(cal.indexOf('function loadMyResponses()'), cal.indexOf('HELPERS DE FECHA')), /paintAll/, 'no puede llamar a paintAll desde el modulo');
  assert.match(
    cal,
    /loadMyResponses\(\)\s*\.then\(loadReceivedResponses\)\s*\.then\(\(\) => \{ if \(pageActive\) paintAll\(\); \}\);/,
    'quien la llama se encarga de repintar solo si la página sigue montada'
  );

  // Y guardar una respuesta tiene que actualizar la cache: si solo se guarda
  // en Supabase, el sobre y el contador seguirian diciendo que falta.
  assert.match(cal, /function setResponse\(/, 'unico punto de escritura');
  assert.match(cal, /setResponse\(gift\.id, text,/, 'renderAsk lo usa');

  // Editable: antes el textarea se bloqueaba para siempre en cuanto enviabas.
  assert.doesNotMatch(cal, /disable\('Respondida ❤'\)/);
  assert.match(cal, /Guardar cambios/, 'el boton pasa a guardar cambios');
});

test('un día a medias se distingue de uno sin abrir', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  assert.match(cal, /const isPartial = \(ids\) => \{[\s\S]*?n > 0 && n < ids\.length/, 'parcial = alguno abierto y alguno no');
  assert.match(cal, /function openState\(dateStr, ids\) \{[\s\S]*?if \(isPartial\(ids\)\) return 'partial';/);
  // El estado se decide en un sitio unico para que la marca y el aria-label
  // no puedan contradecirse.
  assert.match(cal, /return openState\(dateStr, ids\);/, 'ambos caminos pasan por openState');
  assert.match(cal, /if \(state === 'partial'\) classes\.push\('is-partial'\)/);
  assert.match(cal, /state === 'partial' \? `\$\{day\} — \$\{abiertos\} de \$\{count\} regalos abiertos`/, 'y lo dice con palabras');
  assert.match(cal, /\$\{abiertos > 0 \? `<div class="cal-dayprogress\$\{abiertos === ids\.length \? ' is-done' : ''\}"[\s\S]*?` : ''\}/,
    'oculta la barra de progreso en los días sin ningún regalo abierto');
  assert.match(css, /\.cal-day__part \{/, 'con su propia marca, no un punto más');
});

test('la barra de progreso no se lee como una línea negra al pie del calendario', async () => {
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // La barra global ocupa todo el ancho de la tarjeta pegada a su borde
  // inferior. Con pista oscura y el 99% vacía (4 de 393) se leía como una barra
  // negra siempre presente, así que la pista ya no se pinta: solo el relleno.
  const bars = [...css.matchAll(/\.cal-progress__bar,\s*\.cal-dayprogress__bar \{([\s\S]*?)\}/g)];
  assert.ok(bars.length, 'las barras comparten estilo');
  const bar = bars[bars.length - 1][1]; // manda el último bloque: el que gana en cascada
  assert.match(bar, /height: 6px;/, 'la barra es fina, no un bloque oscuro');
  assert.match(bar, /background: transparent;/, 'la pista no se pinta: no hay franja oscura que leer como barra');
  assert.doesNotMatch(css, /\.cal-progress__bar[^{]*\{[^}]*height: 10px;/,
    'ninguna variante reintroduce la barra gruesa');

  // El relleno es lo único visible, y no se desaparece con un avance pequeño.
  // (La regla de reduced-motion comparte selector pero no pinta el relleno.)
  const fills = [...css.matchAll(/\.cal-progress__bar span,\s*\.cal-dayprogress__bar span \{([\s\S]*?)\}/g)]
    .map(m => m[1])
    .filter(body => /height: 100%/.test(body));
  assert.ok(fills.length, 'el relleno de las barras tiene estilo propio');
  const fill = fills[fills.length - 1];
  assert.match(fill, /min-width: 6px;/, 'con avance mínimo el relleno sigue viéndose');

  // Y el pie va separado de la cuadrícula para que lea como bloque y no como línea.
  const foots = [...css.matchAll(/\.cal-progress \{([\s\S]*?)\}/g)];
  assert.ok(foots.length, 'el pie del calendario tiene estilo propio');
  const foot = foots[foots.length - 1][1];
  assert.match(foot, /border-top: 1px solid var\(--border-soft\);/,
    'un filo lo separa de la cuadrícula');
  assert.match(foot, /padding-top: 16px;/, 'con aire para que no toque el borde inferior');

  // La barra del día ya no tira del título hacia arriba con margen negativo.
  assert.match(css, /\.cal-dayprogress \{\s*margin: 0 0 var\(--sp-12\);/,
    'el progreso del día no se solapa con el título de la fecha');
});

test('el calendario muestra los regalos en la cuadrícula y permite cambiar de vista', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  assert.match(cal, /const CALENDAR_VIEWS = \[\s*\{ id: 'month', label: 'Mes' \},\s*\{ id: 'week', label: 'Semana' \}\s*\];/);
  assert.doesNotMatch(cal, /\{ id: 'day', label: 'Día' \}|CALENDAR_VIEW\.DAY|cal-grid--day/, 'solo hay vistas de mes y semana');
  assert.match(cal, /data-calendar-view="\$\{id\}"/);
  assert.match(cal, /const firstCell = new Date\(year, month - 1, 1\)/);
  assert.match(cal, /firstCell\.setDate\(firstCell\.getDate\(\) - mondayIndex\(selectedParts\[0\], selectedParts\[1\], selectedParts\[2\]\)\)/,
    'la semana empieza en lunes');
  assert.doesNotMatch(cal, /cal-event|data-gift-id|data-day-more/, 'la cuadrícula no muestra etiquetas ni listas de regalos');
  assert.match(cal, /state === 'opened' \? `<span class="cal-day__ok"[\s\S]*?state === 'partial' \? `<span class="cal-day__part"/,
    'los días abiertos muestran check y los parciales su progreso');
  assert.match(cal, /count && state !== 'opened' && state !== 'partial'[\s\S]*?cal-day__dot/,
    'los días pendientes y bloqueados muestran solo el punto');
  assert.match(cal, /<button type="button" class="\$\{classes\.join\(' '\)\}" data-date="\$\{dateStr\}" aria-label=.*aria-pressed="\$\{dateStr === selected\}"\$\{adjacent \? ' disabled' : ''\}>/,
    'toda la tarjeta es un boton accesible, y solo se deshabilitan los dias adyacentes');
  assert.match(cal, /host\.querySelectorAll\('\.cal-day\[data-date\]'\)/,
    'el listener cubre la tarjeta completa');
  assert.match(cal, /onclick: \(\) => openExperience\(gift, dateStr\)/,
    'los regalos siguen disponibles en el detalle del día');
  assert.match(cal, /function selectCalendarDate\(dateStr\) \{[\s\S]*?paintDay\(\);\s*page\.querySelector\('#calDay'\)\?\.scrollIntoView\(\{ behavior: 'smooth', block: 'start' \}\);/,
    'al seleccionar un día se muestra automáticamente su agenda');
  assert.match(cal, /page\.querySelector\('#calDay'\)\?\.removeAttribute\('hidden'\)/,
    'el panel del día sigue disponible al seleccionar fechas en Mes o Semana');
  assert.doesNotMatch(css, /\.cal-grid--day/, 'no quedan estilos para la vista diaria eliminada');
  assert.match(css, /\.cal-day \{[\s\S]*?min-height: 80px;/, 'la cuadrícula mensual es compacta en escritorio');
  assert.match(css, /\.cal-grid--week \.cal-day \{ min-height: 128px; \}/, 'la vista semanal evita celdas excesivamente altas');
  assert.match(css, /@media \(max-width: 700px\) \{[\s\S]*?\.cal-day \{ min-height: 96px;/, 'móvil conserva celdas cómodas al tacto');
  assert.doesNotMatch(css, /\.cal-day__select/, 'el número ya no es la única zona clicable');
  assert.match(css, /\.cal-day \{[\s\S]*?cursor: pointer;/, 'la tarjeta comunica que se puede pulsar');
  assert.doesNotMatch(css, /\.cal-event/, 'el calendario no reserva estilos para etiquetas de regalos en la cuadrícula');
  assert.match(css, /\.calendario-page \{\s*width: 100%;\s*max-width: 860px;\s*min-width: 0;\s*margin: 0 auto;/,
    'el calendario queda centrado y acotado en escritorio');
  assert.match(css, /\.content:has\(> \.calendario-page\) \{ max-width: 1680px; \}/,
    'el contenedor conserva su ancho responsive general');
  assert.match(css, /@media \(max-width: 480px\) \{[\s\S]*?\.cal-weekdays, \.cal-grid \{ gap: 4px; \}/,
    'la cuadrícula sigue siendo compacta en móvil');
});

test('el calendario conserva su cabecera y el regalo destacado sobre la cuadrícula', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  assert.match(cal, /\$\{renderHead\(\)\}\s*<div id="calSpot"><\/div>\s*<div id="calMonth"><\/div>/,
    'la cabecera y el regalo destacado van antes del calendario');
  // Fase 3: la cabecera sale del componente compartido, no de marcado a mano.
  assert.match(
    cal,
    /renderPageHeader\(\{\s*title: 'Calendario',\s*subtitle: 'Un regalo cada día, pensado para ti',/,
    'la cabecera del calendario usa renderPageHeader'
  );
  assert.doesNotMatch(cal, /<h1 class="scr-title">Calendario<\/h1>/, 'sin copia manual del título');
  assert.match(cal, /Un regalo cada día, pensado para ti/);
  assert.equal((cal.match(/id="calSearchBtn"/g) || []).length, 1, 'la lupa solo aparece en la cabecera principal');
  assert.equal((cal.match(/id="calAnswersBtn"/g) || []).length, 1, 'el correo solo aparece en la cabecera principal');
  assert.equal((cal.match(/id="calDevBtn"/g) || []).length, 1, 'los ajustes solo aparecen en la cabecera principal');
  assert.doesNotMatch(cal.slice(cal.indexOf('host.innerHTML = `', cal.indexOf('function paintMonth()')), cal.indexOf('host.querySelectorAll(\'.cal-day__select', cal.indexOf('function paintMonth()'))), /cal-head__tools/,
    'la cabecera interior conserva la navegación y las vistas, no duplica acciones');
  assert.match(cal, /function paintSpot\(\)/);
  assert.match(cal, /class="cal-spot__when"/);
  assert.match(cal, /class="cal-spot__title"/);
  assert.match(cal, /class="cal-spot__type"/);
  assert.match(cal, /function paintAll\(\) \{\s*paintHeadBadge\(\);\s*paintSpot\(\);/,
    'el regalo destacado se actualiza al repintar el calendario');
  assert.match(cal, /page\.cleanup = \(\) => \{[\s\S]*?pageActive = false;[\s\S]*?stopSpotRotation\(\);/,
    'se detiene su rotación al salir de la página');
  assert.match(css, /\.cal-spot__body \{/);
});

test('el Admin ya no destruye el texto de las cartas al guardar', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // Las cartas guardan su texto en `message` (43 de 47); el formulario pedía
  // `content`, así que al guardar se perdía. El texto se leía de las dos
  // claves y se escribe en la buena.
  assert.match(admin, /case 'letter':\s*return \[\['message', 'Contenido de la carta'/,
    'la carta se edita sobre la clave que usan los datos');
  assert.match(admin, /data0\[key\] \|\| \(key === 'message' \? data0\.content : ''\)/,
    'y si viene en content, también se muestra');

  // El fallo de raiz: payloadData se armaba desde cero, con lo que el
  // formulario no conociera se perdia. Ahora parte de lo que ya habia.
  assert.match(admin, /const payloadData = \(!isNew && gift && type === gift\.type && gift\.data\)/,
    'parte de los datos existentes en vez de reconstruirlos');
  assert.match(admin, /\? \{ \.\.\.gift\.data \}/, 'copiandolos');
  assert.match(admin, /: \{\};/, 'y si cambia el tipo, empieza de cero');
});

test('la categoría "Reto real" está fusionada con "Reto" y no puede volver', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const expansion = await readFile(hub('src', 'data', 'calendar-expansion.js'), 'utf8');
  const gifts = await readFile(hub('src', 'services', 'gifts.service.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // El tipo desaparece del catalogo, del panel y del generador. Si alguien
  // lo reintroduce, la categoria vuelve a existir y se pueden volver a crear
  // regalos de un tipo que ya no existe en los datos.
  assert.doesNotMatch(cal, /offline:\s*\{ icon:/, 'Calendario no debe declarar el tipo offline');
  assert.doesNotMatch(cal, /offline: '/, 'ni su tono');
  assert.doesNotMatch(admin, /label: 'Reto real'/, 'el Admin no debe ofrecerlo en el desplegable');
  assert.doesNotMatch(admin, /case 'offline'/, 'ni su esquema de campos');
  assert.doesNotMatch(expansion, /type: 'offline'/, 'el generador no debe crearlo');
  assert.doesNotMatch(css, /\.exp--offline/, 'ni sus estilos');

  // Pero los textos no se pierden: viven ahora dentro de los retos.
  assert.match(expansion, /\['Reto real',/, 'los textos de reto real siguen vivos como Reto');
  assert.match(expansion, /\['Reto fuera de la web',/, 'y los de reto fuera de la web');

  // El campo instructions venía del esquema de offline: si disappears al
  // fusionar, abrir y guardar uno de esos retos en el Admin lo borraría.
  assert.match(admin, /case 'challenge':[\s\S]*?'instructions'/, 'Reto conserva el campo instructions');

  // Las copias ya guardadas en el cliente (localStorage, service worker, un
  // movil sin abrir desde el cambio) siguen trayendo type: 'offline'. Sin
  // normalizar al cargar, esos regalos cairian en el tipo por defecto.
  assert.match(gifts, /const LEGACY_TYPES = \{ offline: 'challenge' \}/);
  assert.match(gifts, /normalizeLegacyTypes\(data\);/, 'y se aplica al cargar el catalogo');
});

test('la migracion 020 cierra las politicas permisivas sin romper el panel de admin', async () => {
  const sql = await readFile(projectPath('sql', '020_policies_permisivas.sql'), 'utf8');

  // El fallo era el mismo que en moods: politicas PERMISIVAS que se
  // combinan con OR y anulan las restrictivas. Se barean por pg_policies,
  // sin fiarse del nombre, que es lo que fallo con 016.
  assert.match(sql, /FROM pg_policies/, 'busca las politicas reales de cada tabla');
  assert.match(sql, /policyname NOT IN/, 'solo conserva las de la lista blanca');
  assert.match(sql, /DROP POLICY %I ON public\.%I/, 'las elimina en tiempo de ejecucion');

  // playlists era la fuga grave: read/update/delete con USING (true).
  for (const mala of ['playlists_read_all', 'playlists_write_all', 'playlists_update_all', 'playlists_delete_all']) {
    assert.ok(!new RegExp(`CREATE POLICY "${mala}"`).test(sql), `${mala} no debe recrearse nunca`);
  }
  for (const buena of ['select', 'insert', 'update', 'delete']) {
    assert.match(sql, new RegExp(`CREATE POLICY "playlists_${buena}_owner"`), `playlists_${buena}_owner debe recrearse`);
  }
  assert.match(sql, /WITH CHECK \(public\.is_enabled\(\) AND \(created_by = auth\.uid\(\) OR public\.is_admin\(\)\)\)/);

  // lists blancos completas: si se olvidara una de lectura del admin, el
  // panel se quedaria sin ver la actividad.
  for (const p of ['activity_log_select_admin', 'analytics_visits_select_admin', 'analytics_events_select_admin']) {
    assert.ok(sql.includes(`"${p}"`), `${p} debe seguir en la lista blanca`);
  }
  assert.match(sql, /user_id = auth\.uid\(\)::text/, 'la telemetria se escribe en nombre propio');

  // La auditoria de 019 solo miraba USING y salia null en los INSERT, que
  // se deciden con WITH CHECK. Esta tiene que mirar las dos.
  assert.match(sql, /with_check/, 'la auditoria debe incluir WITH CHECK');
  // Ni una gota de datos.
  const sinComentario = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(sinComentario, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(sinComentario, /\bTRUNCATE\b/i);
  assert.doesNotMatch(sinComentario, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(sinComentario, /\bUPDATE\s+public\./i, 'esta migracion es solo de politicas');
});

test('se puede encontrar un regalo sin recorrer el calendario dia a dia', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // El indice se construye una vez por catalogo, no en cada pulsacion: con
  // 393 regalos, rehacerlo por tecla se notaba.
  assert.match(cal, /if \(searchIndex && searchIndexFor === catalog\) return searchIndex;/);
  assert.match(cal, /searchIndexFor = catalog;/);

  // Se indexa lo que de verdad se busca: titulo, tipo, mes y el texto del
  // regalo. Sin el mes, "diciembre" no encontraba nada.
  for (const campo of ['gift.title', 'metaOf(gift.type).label', 'const mes =', 'data.message', 'data.fact', 'data.question']) {
    assert.match(cal, new RegExp(campo.replace(/[().]/g, (c) => `\\${c}`)), `el indice debe incluir ${campo}`);
  }

  // Varias palabras: todas tienen que aparecer ("carta playa").
  assert.match(cal, /terms\.every\(\(term\) => entry\.texto\.includes\(term\)\)/);
  assert.match(cal, /limit = 60/, 'el resultado se acota para no pintar 393 nodos');
  assert.match(cal, /Mostrando \$\{encontrados\.length\} de \$\{total\} coincidencias\./);

  // Un dia bloqueado NO se abre: la sorpresa no se gasta buscandola. Y el
  // candado va antes de abrir nada, no despues.
  const bloqueado = cal.slice(cal.indexOf('function openSearch'));
  assert.match(bloqueado, /if \(bloqueado\) \{[\s\S]*?toast\([\s\S]*?return;[\s\S]*?\}/,
    'un regalo bloqueado avisa y no se abre');
  assert.ok(
    bloqueado.indexOf('if (bloqueado) {') < bloqueado.indexOf('openExperience(gift, dateStr)'),
    'el bloqueo se comprueba antes de abrir el regalo',
  );

  // Facil de llegar y de usar sin raton.
  assert.match(cal, /event\.key\?\.toLowerCase\(\) === 'k' && \(event\.metaKey \|\| event\.ctrlKey\)/, 'atajo Ctrl/⌘+K');
  assert.match(cal, /event\.key !== '\/'\) return;/, 'atajo "/"');
  assert.match(cal, /if \(enCampo\) return;/, 'no pisa lo que se esta escribiendo');
  assert.match(cal, /document\.addEventListener\('keydown', onShortcut\)/);
  assert.match(cal, /document\.removeEventListener\('keydown', onShortcut\)/, 'y se quita al salir de la pagina');
  assert.match(cal, /if \(event\.key !== 'ArrowDown' && event\.key !== 'ArrowUp'\) return;/, 'se recorre con flechas');
  assert.match(cal, /function searchSuggestions\(\)/, 'ofrece palabras que si devuelven algo');
  assert.match(cal, /onclick: \(\) => \{ searchInput\.value = word;/, 'al pulsar una sugerencia se busca');
  assert.match(css, /\.cal-search__chips\[hidden\] \{ display: none; \}/);
});

test('los tres detalles finos del visor de regalos estan resueltos', async () => {
  const cal = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const ui = await readFile(hub('src', 'components', 'ui.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'calendario.css'), 'utf8');

  // 1) El tirón al cambiar de regalo. El contenido normal anima su altura,
  //    pero video y movimiento reducido usan layout fluido: sus dimensiones
  //    pueden llegar tarde y no debe quedar un recorte sin transitionend.
  assert.match(cal, /const alturaVieja = stage\.offsetHeight;/);
  assert.match(cal, /const animateHeight = actual\.gift\.type !== 'video' && !prefersReducedMotion;/);
  assert.match(cal, /stage\.style\.overflow = animateHeight \? 'hidden' : '';/);
  assert.match(cal, /const alturaNueva = stage\.scrollHeight;/);
  assert.match(cal, /if \(ev\.target !== stage \|\| ev\.propertyName !== 'height'\) return;/);
  assert.match(cal, /stage\.style\.height = '';      \/\/ vuelve a crecer con el contenido/);
  assert.match(css, /transition: height 0\.22s/);
  assert.match(css, /\.exp-media \.ml-video-wrap \{\s*display: block;/, 'el reproductor usa layout fluido');
  assert.match(css, /\.exp-media \.ml-media \{\s*width: 100%;\s*height: auto;/, 'el video conserva su proporcion');
  // Y si el sistema pide menos movimiento, no se interpola.
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.exp-browse__stage \{ transition: none; \}/);

  // 2) El foco se salia del sheet. Ahora Tab queda dentro, en los dos
  //    sentidos, y al cerrar vuelve donde estaba.
  assert.match(ui, /if \(event\.key !== 'Tab'\) return;/);
  assert.match(ui, /if \(event\.shiftKey && actual === first\) \{[\s\S]*?last\.focus/);
  assert.match(ui, /\} else if \(!event\.shiftKey && actual === last\) \{[\s\S]*?first\.focus/);
  assert.match(ui, /if \(!sheetEl\.contains\(actual\)\)/, 'el foco se devuelve si se ha quedado fuera');
  assert.match(ui, /if \(lastFocused && typeof lastFocused\.focus === 'function'\)/, 'al cerrar se recupera el foco');

  // 3) El aria-live esta en el panel entero, que se repinta en cada flecha
  //    (navegar marca el regalo como visto). Ahora solo habla el dia.
  assert.match(cal, /<p class="sr-only" id="calAnnounce" aria-live="polite">/);
  assert.match(cal, /if \(dateStr === lastAnnouncedDay\) return;/, 'no re-anuncia el mismo dia');
  assert.doesNotMatch(cal, /<section id="calDay" aria-live/, 'el panel entero no debe ser region viva');
  // Y solo cuando ya hay catalogo: si no, se quedaria marcado como dicho
  // mientras decia "sin regalo".
  assert.match(cal, /if \(!catalog\) return;/);
});

test('los eventos especiales abren una bienvenida temática única por usuario', async () => {
  const dates = await readFile(hub('src', 'utils', 'specialDates.js'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const moodState = await readFile(hub('src', 'components', 'moodWelcomeState.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  assert.match(dates, /export function specialEventsForDate\(iso = todayISO\(\)\)/);
  assert.match(dates, /\{ id: 'halloween', monthDay: '10-31'/);
  assert.match(dates, /\{ id: 'christmas', monthDay: '12-25'/);
  assert.match(dates, /export const FIXED_IDS = \['anniversary', 'hubStart', 'birthday', 'userBirthday'\]/);
  assert.match(dates, /for \(const event of cfg\.events \|\| \[\]\)/);
  assert.match(dates, /key: `event:\$\{identity\}:\$\{suffix\}`/);
  // La hoja vive en su propio componente: Inicio solo la dispara.
  assert.match(
    home,
    /import \{\s*maybeShowSpecialEvent,\s*previewSpecialEventSheet,\s*replaySpecialEventSheet,?\s*\} from '\.\.\/components\/SpecialEventSheet\.js'/,
    'Inicio solo dispara la hoja; el componente vive aparte'
  );
  assert.match(home, /maybeShowSpecialEvent\(page, router\)/);
  assert.match(sheet, /specialEventsToAnnounce\(\)\.filter\(item => !seen\[item\.key\]\)/);
  assert.match(sheet, /getUserPref\('specialEventsSeen', '\{\}'\)/);
  assert.match(sheet, /setUserPref\('specialEventsSeen', JSON\.stringify\(seen\)\)/);
  assert.match(sheet, /class: `special-event special-event--\$\{template\.id} special-event--composition-\$\{composition\.id} special-event--media-/);
  assert.match(sheet, /Abrir el calendario/);
  assert.match(css, /\.overlay--special-event \.sheet/);
  assert.match(css, /\.special-event__icon/);
  assert.match(css, /\.special-event__kicker/);
  // El check-in de ánimo publica su estado; no hay sondeo ni timeout que
  // pueda abrir la tarjeta mientras la bienvenida sigue pendiente.
  assert.match(moodState, /export function setMoodWelcomeState\(state\)/);
  assert.match(sheet, /onMoodWelcomeStateChange\(state =>/);
  assert.match(sheet, /pendingEventRequests/);
  assert.match(sheet, /getMoodWelcomeState\(\) !== 'clear'/);
  assert.match(moodState, /const DAILY_CHECKIN_OVERLAYS = '\.welcome-overlay, \.sleep-checkin-overlay'/);
  assert.match(moodState, /document\.querySelector\(DAILY_CHECKIN_OVERLAYS\)/);
  assert.doesNotMatch(sheet, /MOOD_WELCOME_MAX_WAIT|setTimeout\(tick/);
});

test('el check-in coordina sus estados y avisa cuando ya se puede abrir el evento', async () => {
  const welcome = await readFile(hub('src', 'components', 'WelcomeScreen.js'), 'utf8');
  const app = await readFile(hub('src', 'components', 'App.js'), 'utf8');
  assert.match(welcome, /ph:mood-welcome-done/,
    'al cerrar el ánimo se libera el día especial');
  assert.match(app, /setMoodWelcomeState\('showing'\)/,
    'el Inicio informa antes de montar el check-in');
  assert.match(app, /setMoodWelcomeState\('clear'\)/,
    'el inicio informa cuando el ánimo ya se respondió o no aplica');
});

// Carga specialDates.js con las dos dependencias externa sustituidas por
// dobles (Supabase y el reloj), para poder ejercitarlo de verdad en Node:
// aquí los fallos se ven, no solo el texto.
// celebration.js no importa nada: se pega dentro del doble tal cual, sin sus
// `export`, para que lo que se prueba sea el código de verdad.
async function celebrationSource() {
  return (await readFile(hub('src', 'utils', 'celebration.js'), 'utf8')).replace(/^export /gm, '');
}

// Limpiar acciones tampoco importa nada: se pega igual, sin sus `export`.
async function eventActionsSource() {
  return (await readFile(hub('src', 'utils', 'event-actions.js'), 'utf8')).replace(/^export /gm, '');
}

// El catálogo de plantillas tampoco importa nada: se pega igual, sin `export`.
async function eventTemplateSource() {
  return (await readFile(hub('src', 'utils', 'event-templates.js'), 'utf8')).replace(/^export /gm, '');
}

async function loadSpecialDates() {
  let src = await readFile(hub('src', 'utils', 'specialDates.js'), 'utf8');
  src = src
    .replace("import { db } from '../services/db.service.js';",
      'const db = { getHubDates: () => Promise.resolve(globalThis.__CFG__) };')
    .replace("import { todayISO } from './format.js';",
      "const todayISO = () => globalThis.__TODAY__;")
    .replace("import { normalizeDecor, normalizeVideoMode, mediaList } from './celebration.js';",
      await celebrationSource())
    .replace("import { cleanEventActions } from './event-actions.js';",
      await eventActionsSource())
    .replace("import { EVENT_TEMPLATE_IDS, EVENT_TEMPLATES } from './event-templates.js';",
      await eventTemplateSource())
    .replace("export { EVENT_COMPOSITIONS, EVENT_TEMPLATE_LIST, EVENT_TEMPLATES, eventTemplateFor, compositionFor } from './event-templates.js';", '');
  const mod = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
  // specialDates() lee de una caché: hay que recargarla con cada config.
  return { ...mod, use: async cfg => { globalThis.__CFG__ = cfg; await mod.loadSpecialDates(); } };
}

test('la bienvenida de un día se puede editar entero desde la config', async () => {
  const { use, specialEventsForDate } = await loadSpecialDates();

  await use({});
  assert.equal(specialEventsForDate('2026-10-31')[0].icon, '🎃', 'sin config, Halloween es el de fábrica');

  // Texto, emoji, foto y color propios en un día temático…
  await use({ seasonal: [{ id: 'halloween', monthDay: '11-01', title: 'Nochevieja', icon: '🥂', type: 'christmas', description: 'Brindamos por nosotros.', image: 'https://x/f.jpg' }] });
  assert.equal(specialEventsForDate('2026-10-31').length, 0, 'al mover la fecha, el día viejo deja de saltar');
  const nochevieja = specialEventsForDate('2026-11-01')[0];
  assert.equal(nochevieja.title, 'Nochevieja');
  assert.equal(nochevieja.icon, '🥂');
  assert.equal(nochevieja.type, 'christmas');
  assert.equal(nochevieja.image, 'https://x/f.jpg');

  // …y apagar un día para que no salga.
  await use({ seasonal: [{ id: 'halloween', enabled: false }] });
  assert.equal(specialEventsForDate('2026-10-31').length, 0, 'un día apagado no salta ni en su fecha');

  // Añadir un temático que no venía de fábrica.
  await use({ seasonal: [{ id: 'sanvalentin', monthDay: '02-14', title: 'San Valentín', icon: '💘', description: 'Nos queremos.' }] });
  assert.equal(specialEventsForDate('2026-02-14')[0].title, 'San Valentín');

  // Los cuatro principales también.
  await use({
    anniversary: '2025-07-03', recurring: { anniversary: true }, titles: { anniversary: 'Nuestro aniversario' },
    looks: { anniversary: { icon: '💍', description: 'Un año más.', type: 'halloween', image: 'https://x/a.jpg' } }
  });
  const anniv = specialEventsForDate('2026-07-03')[0];
  assert.equal(anniv.title, 'Nuestro aniversario');
  assert.equal(anniv.icon, '💍');
  assert.equal(anniv.description, 'Un año más.');
  assert.equal(anniv.image, 'https://x/a.jpg');

  // Un campo vacío devuelve el valor de fábrica, no deja el día sin emoji.
  await use({ anniversary: '2025-07-03', recurring: { anniversary: true }, looks: { anniversary: { icon: '   ' } } });
  assert.equal(specialEventsForDate('2026-07-03')[0].icon, '🤍');

  // Un tipo inventado no puede colarse: rompería el color de la hoja.
  await use({ events: [{ id: 'x', title: 'Viaje', date: '2026-08-08', type: 'inventado', description: 'A la playa' }] });
  assert.equal(specialEventsForDate('2026-08-08')[0].type, 'custom');

  // Varios días el mismo día: el primero es el titular, el resto se listan.
  await use({ anniversary: '2026-07-03', recurring: { anniversary: true }, events: [{ id: 'a', title: 'Cena', date: '2026-07-03' }] });
  const both = specialEventsForDate('2026-07-03');
  assert.equal(both.length, 2);
  assert.ok(both[0].key.startsWith('date:'));
  assert.ok(both[1].key.startsWith('event:'));

  // Reeditar el texto no cambia la clave: la bienvenida no sale dos veces.
  await use({ events: [{ id: 'a', title: 'Cena', date: '2026-08-08', description: 'x' }] });
  const key = specialEventsForDate('2026-08-08')[0].key;
  await use({ events: [{ id: 'a', title: 'Cena', date: '2026-08-08', description: 'otro texto' }] });
  assert.equal(specialEventsForDate('2026-08-08')[0].key, key, 'la clave debe depender del id, no del texto');
});

test('las acciones de un evento solo aceptan texto y un destino válido', () => {
  // saveHubDates y la hoja comparten este saneado: aquí se ve qué pasa de verdad.
  assert.deepEqual(cleanEventActions(null), []);
  assert.deepEqual(cleanEventActions([{ label: '   ', route: '/x' }, { label: 'Sin destino', route: '' }]), []);
  assert.deepEqual(cleanEventActions([{ label: 'Ver', route: '/calendario' }]), [{ label: 'Ver', route: '/calendario' }]);
  // El texto se recorta y se compara sin distinguir mayúsculas: no se repite.
  assert.deepEqual(
    cleanEventActions([{ label: ' Ver ', route: ' https://x.com' }, { label: 'ver', route: '/otro' }]),
    [{ label: 'Ver', route: 'https://x.com' }]
  );
  // '//evil.com' es otro origen disfrazado de ruta y 'javascript:' no es un destino.
  assert.deepEqual(cleanEventActions([{ label: 'Mal', route: '//evil.com' }, { label: 'JS', route: 'javascript:alert(1)' }]), []);
  assert.equal(isExternalAction('https://x.com'), true);
  assert.equal(isExternalAction('/calendario'), false);
  assert.equal(isActionRoute('/calendario'), true);
  assert.equal(isActionRoute('mailto:a@b.c'), false);
  // Nunca más de tres botones por evento.
  const many = Array.from({ length: 6 }, (_, i) => ({ label: 'B' + i, route: '/p' + i }));
  assert.equal(MAX_EVENT_ACTIONS, 3);
  assert.equal(cleanEventActions(many).length, MAX_EVENT_ACTIONS);
});

test('los días hasta una fecha se cuentan sin desfase de huso', async () => {
  const { daysUntilDate } = await loadSpecialDates();
  assert.equal(daysUntilDate('2026-10-06', '2026-10-06'), 0, 'hoy son 0 días');
  assert.equal(daysUntilDate('2026-10-07', '2026-10-06'), 1);
  assert.equal(daysUntilDate('2026-09-30', '2026-10-06'), -6, 'una fecha pasada cuenta en negativo');
  assert.equal(daysUntilDate('31-10', '2026-10-06'), null, 'una fecha inválida no es «hoy»');
  assert.equal(daysUntilDate('2026-02-30', '2026-02-01'), null, 'el 30 de febrero no existe');
});

test('un evento del panel se anuncia unos días antes y vuelve a salir el día real', async () => {
  const { use, specialEventsToAnnounce } = await loadSpecialDates();
  globalThis.__TODAY__ = '2026-10-06';

  // Sin eventos no hay nada que anunciar: la pantalla no aparece.
  await use({ events: [] });
  assert.deepEqual(specialEventsToAnnounce(), []);

  // Dentro de la ventana de aviso: sale, dice cuántos días faltan y lleva una
  // clave propia para no tapar el día real.
  await use({ events: [{ id: 'viaje', title: 'Viaje a la playa', date: '2026-10-13', description: 'Nos vamos' }] });
  const [aviso] = specialEventsToAnnounce();
  assert.equal(aviso.title, 'Viaje a la playa');
  assert.equal(aviso.date, '2026-10-13');
  assert.equal(aviso.days, 7, 'siete días antes ya avisa');
  assert.ok(aviso.key.startsWith('event:viaje:soon:2026-10-13'), 'el aviso lleva su propia clave');
  assert.deepEqual(aviso.actions, [], 'un evento sin acciones no inventa botones');

  // El día real vuelve a salir, con otra clave: haberlo visto antes no lo tapa.
  globalThis.__TODAY__ = '2026-10-13';
  const delDia = specialEventsToAnnounce();
  assert.equal(delDia.length, 1);
  assert.equal(delDia[0].key, 'event:viaje:2026-10-13');
  assert.notEqual(delDia[0].key, aviso.key);
  assert.equal(delDia[0].days, undefined, 'el día real no es un aviso: no lleva «days»');

  // Fuera de la ventana (más de una semana) todavía no se anuncia.
  globalThis.__TODAY__ = '2026-10-06';
  await use({ events: [{ id: 'viaje', title: 'Viaje', date: '2026-11-20' }] });
  assert.deepEqual(specialEventsToAnnounce(), []);

  // Un recurrente que ya pasó este año se proyecta al siguiente.
  await use({ events: [{ id: 'cena', title: 'Cena de año', date: '2025-10-12', recurring: true }] });
  const [recurrente] = specialEventsToAnnounce();
  assert.equal(recurrente.date, '2026-10-12');
  assert.equal(recurrente.days, 6);
  assert.ok(recurrente.key.startsWith('event:cena:soon:2026-10-12'));

  // Las acciones del admin viajan con el evento, hasta la hoja.
  await use({ events: [{ id: 'sorpresa', title: 'Sorpresa', date: '2026-10-08', actions: [{ label: 'Abrir sobre', route: '/calendario' }, { label: 'Vacío', route: '' }] }] });
  assert.deepEqual(specialEventsToAnnounce()[0].actions, [{ label: 'Abrir sobre', route: '/calendario' }]);
});

test('los días temáticos solo salen su día, no se anuncian antes', async () => {
  const { use, specialEventsToAnnounce } = await loadSpecialDates();
  await use({ events: [] });
  globalThis.__TODAY__ = '2026-10-24';
  assert.deepEqual(specialEventsToAnnounce(), [], 'Halloween no se anuncia una semana antes');
  globalThis.__TODAY__ = '2026-10-31';
  assert.equal(specialEventsToAnnounce()[0].title, 'Halloween');
});

test('el evento importante sale con lo que definió el admin y el panel lo pone a la vista', async () => {
  const dates = await readFile(hub('src', 'utils', 'specialDates.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const dbSvc = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');

  // El aviso previo y los días que faltan se calculan en el registro de fechas.
  assert.match(dates, /export function daysUntilDate\(iso, today = todayISO\(\)\)/);
  assert.match(dates, /export function specialEventsToAnnounce\(\)/);
  assert.match(dates, /soon:\$\{occurrence\}/);
  // La hoja pinta las acciones del evento; sin ellas, el botón de siempre.
  assert.match(sheet, /const acciones = Array\.isArray\(event\.actions\) \? event\.actions : \[\]/);
  // El titular dice cuándo es: hoy, dentro de unos días o (solo en la vista
  // previa) una fecha de este año que ya pasó.
  assert.match(sheet, /kicker: 'Próximamente'/);
  assert.match(sheet, /kicker: 'Hoy'/);
  assert.match(sheet, /kicker: 'Ya pasó'/);
  assert.match(sheet, /acciones\.length[\s\S]*?Abrir el calendario/);
  assert.match(sheet, /isExternalAction\(route\)/);
  // El panel escribe y relee esas acciones, y el guardado las sanea.
  assert.match(admin, /actions: readActions\(row\)/);
  assert.match(admin, /data-actions-list/);
  assert.match(admin, /cleanEventActions/);
  assert.match(dbSvc, /actions: cleanEventActions\(event\.actions\)/);
  // El admin entra con la gestión de eventos a la vista, no por debajo del pliegue.
  assert.ok(
    admin.indexOf('config-card config-dates') < admin.indexOf('config-group-label">Del día a día'),
    'las fechas y los eventos van antes que el resto de Configuración'
  );
});

test('guardar sanea los eventos: nada de campos raros ni filas a medias', async () => {
  // saveHubDates es la puerta de entrada: si aquí se cuela un mes-día roto o
  // un evento sin título, la bienvenida sale vacía o no sale.
  let src = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');
  const guardado = [];
  src = src
    .replace("import { supabase } from './supabase.js';", 'const supabase = { from: () => ({ select: () => ({ single: async () => ({ data: null, error: null }) }) }) };')
    .replace("import { auth } from './auth.service.js';", 'const auth = { getUser: () => null, isAdmin: () => true, onAuthChange: () => {}, isReady: () => Promise.resolve() };')
    .replace("import { escapeHtml } from '../utils/escape.js';", 'const escapeHtml = s => s;')
    .replace("import { userPrefKey } from '../utils/userStorage.js';", 'const userPrefKey = k => k;')
    .replace("import { announcePublished } from './announce.service.js';", 'const announcePublished = async () => true;')
    .replace("import { CATEGORIES } from '../data/openwhen-categories.data.js';", 'const CATEGORIES = [];')
    .replace("import { normalizeDecor, normalizeVideoMode, mediaList, MAX_EMOJIS } from '../utils/celebration.js';",
      await celebrationSource())
    .replace("import { cleanEventActions } from '../utils/event-actions.js';",
      await eventActionsSource())
    .replace("await saveContent('hub_dates', clean, snapshot);", 'globalThis.__SAVED__ = clean;');
  const mod = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
  globalThis.__SAVED__ = null;

  const base = { anniversary: '2025-07-03', hubStart: '2024-05-10', birthday: '2012-09-03', userBirthday: '2009-08-03' };
  await mod.db.saveHubDates({
    ...base,
    titles: {}, recurring: {},
    // Basura a propósito: sin título, sin fecha, mes-día inválido, tipo raro.
    events: [
      { id: 'a', title: 'Viaje', date: '2026-08-08', type: 'inventado', icon: '  🏖️  ',
        description: '  Primera vez  ', video: 'no-es-una-url', decor: 'inventado',
        gallery: ['https://x/1.jpg', '  ', 'tampoco-es-url'], emojis: '  🎃 👻  ' },
      { id: 'b', title: '   ', date: '2026-08-09' },
      { id: 'c', title: 'Sin fecha', date: '' }
    ],
    seasonal: [
      { id: 'h', monthDay: '10-31', title: 'Halloween', icon: '🎃', description: 'Sustos' },
      { id: 'malo', monthDay: '31-10', title: 'Invertido' },
      { id: 'vacio', monthDay: '', title: 'Sin día' }
    ],
    looks: {
      anniversary: { icon: '💍', description: 'Un año más.', type: 'halloween', image: '  ' },
      hubStart: { icon: '', description: '  ', type: '', image: '' }
    }
  });

  const saved = globalThis.__SAVED__;
  assert.equal(saved.events.length, 1, 'solo se guarda el evento con título y fecha');
  assert.equal(saved.events[0].description, 'Primera vez', 'el texto se guarda recortado');
  assert.equal(saved.events[0].icon, '🏖️', 'el emoji se guarda recortado');
  assert.equal(saved.events[0].video, '', 'un vídeo que no es URL no se guarda');
  assert.equal(saved.events[0].decor, 'confeti', 'un ambiente inventado cae al de fábrica');
  assert.deepEqual(saved.events[0].gallery, ['https://x/1.jpg'], 'solo quedan las fotos que son URL');
  assert.equal(saved.events[0].emojis, '🎃 👻', 'los emojis que caen se guardan limpios');
  assert.equal(saved.seasonal.length, 1, 'un mes-día invertido o vacío no se guarda');
  assert.equal(saved.seasonal[0].monthDay, '10-31');
  // Un aspecto con contenido se guarda; la foto en blanco queda vacía para
  // que ese día salga sin foto, y un aspecto totalmente vacío se descarta
  // (vuelve a los valores de fábrica).
  assert.deepEqual(saved.looks, {
    anniversary: {
      icon: '💍', description: 'Un año más.', type: 'halloween', image: '',
      video: '', videoMode: 'portada', gallery: [], decor: 'confeti', emojis: ''
    }
  }, 'un aspecto vacío no se guarda y los medios salen limpios');
});

test('el Perfil no borra lo que se editó en el Admin al guardar desde el móvil', async () => {
  const profile = await readFile(hub('src', 'pages', 'Profile.js'), 'utf8');

  // El editor del Perfil solo toca título/fecha/repetición: si no reenvía el
  // resto, cada guardado desde el móvil borraría fotos, textos y temáticos.
  assert.match(profile, /const current = specialDates\(\);/);
  assert.match(profile, /looks: current\.looks \|\| \{\}/);
  assert.match(profile, /seasonal: current\.seasonal \|\| \[\]/);
});

test('el Admin puede editar el aspecto, añadir y quitar días temáticos', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');
  const dbSvc = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');
  const profile = await readFile(hub('src', 'pages', 'Profile.js'), 'utf8');

  // Los tres bloques del panel.
  assert.match(admin, /id="datesLooksList"/, 'editor del aspecto de los cuatro días');
  assert.match(admin, /id="datesSeasonalList"/, 'lista de días temáticos');
  assert.match(admin, /id="addDatesSeasonalBtn"/, 'botón para añadir un temático');
  assert.match(admin, /id="addDatesEventBtn"/, 'botón para añadir un evento');
  // Emoji, color, texto y foto, tanto en eventos como en temáticos.
  assert.match(admin, /\.dates-look-icon/);
  assert.match(admin, /\.dates-look-type/);
  assert.match(admin, /\.dates-look-desc/);
  assert.match(admin, /\.dates-look-image/);
  // El mes-día se valida en vez de descartarse en silencio.
  assert.ok(admin.includes("blockSave('Falta el mes y el día, tipo 10-31', badSeasonal);"), 'un día temático necesita mes-día');
  // Se guarda todo junto.
  assert.match(admin, /db\.saveHubDates\(submitted, datesSnapshot\)/);
  // El guardado sanea lo que llega.
  assert.match(dbSvc, /function cleanEvent\(event\)/);
  assert.match(dbSvc, /function cleanSeasonal\(event\)/);
  assert.match(dbSvc, /const monthDay = text\(event\?\.monthDay\)/, 'el mes-día se recorta y se valida');
  // El Perfil reenvía lo que no edita: si no, al guardar desde el móvil se perdía.
  assert.match(profile, /looks: current\.looks \|\| \{\}/);
  assert.match(profile, /seasonal: current\.seasonal \|\| \[\]/);
  assert.match(css, /\.dates-event-look/);
  assert.match(css, /\.dates-look-preview/);
});

test('la foto de un día sale en la hoja y el emoji si no hay foto', async () => {
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  assert.match(sheet, /!conVideoPortada && portada\s*\n\s*\? h\('div', \{ class: 'special-event__photo' \}/,
    'la foto va antes del emoji y el vídeo de portada la sustituye');
  assert.match(sheet, /class: 'special-event__item-photo'/, 'los días secundarios también llevan su foto');
  assert.match(css, /\.special-event__photo/);
  assert.match(css, /\.special-event__item-photo/);
});

test('un día temático se puede ver antes de que llegue (?evento=)', async () => {
  const dates = await readFile(hub('src', 'utils', 'specialDates.js'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');

  // Alias legibles + fechas sueltas, con año en curso para mes-día.
  assert.match(dates, /export function resolveEventPreview\(value\)/);
  assert.match(dates, /halloween: '10-31'/);
  assert.match(dates, /navidad: '12-25'/);
  assert.match(dates, /test\(raw\) \? raw : null/,
    'una fecha completa se acepta tal cual');
  // La vista previa no marca nada como visto: es mirar, no vivir el día.
  assert.match(sheet, /export function previewSpecialEventSheet\(value, router\)/);
  assert.match(sheet, /openSpecialEventSheet\(events, router, \{ preview: true \}\)/);
  assert.match(sheet, /Vista previa/);
  // Inicio la abre desde la query y limpia el parámetro para no repetirla.
  assert.match(home, /router\?\.currentRoute\?\.query\?\.evento/);
  assert.match(home, /previewSpecialEventSheet\(requested, router\)/);
  assert.match(home, /params\.delete\('evento'\)/);
  assert.match(home, /if \(!previewRequestedEvent\(router\)\) maybeShowSpecialEvent\(page, router\)/);
});

test('la pantalla diaria lee cada dato de su dueño, sin re-derivarlo', async () => {
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const gifts = await readFile(hub('src', 'services', 'gifts.service.js'), 'utf8');
  const store = await readFile(hub('src', 'stores', 'mood.store.js'), 'utf8');

  // Los regalos de hoy los reparte el servicio dueño del catálogo: el Inicio
  // consume su lectura y no vuelve a montar el reparto por su cuenta.
  assert.match(home, /todayCalendarGifts\(\)/);
  assert.doesNotMatch(home, /calendarMapping/, 'Inicio ya no deriva el reparto del día');
  assert.doesNotMatch(home, /giftProgress/, 'ni lee el progreso del calendario por su cuenta');
  assert.doesNotMatch(home, /function todaySurprises/, 'esa derivación se fue al servicio');
  assert.match(gifts, /export function todayCalendarGifts\(\)/);
  assert.match(gifts, /userPrefKey\('giftProgress'\)/, 'el progreso lo lee el dueño del catálogo');
  assert.match(gifts, /pending: ids\.filter\(id => !progress\[id\]\?\.opened\)\.length/);

  // El ánimo se repinta al suscribirse al store, no con temporizadores ni foco.
  assert.match(home, /moodStore\.subscribe\(/);
  assert.match(home, /unsubscribeMood\(\);/);
  assert.doesNotMatch(home, /repaintMood/, 'fuera el repintado por foco/temporizador');
  assert.match(store, /subscribe\(fn\) \{/);
  assert.match(store, /_emitMoodChange\(\);/, 'el store avisa a quien escucha');

  // Primero se muestran ambos estados, luego accesos rápidos y después la fecha.
  const idxMood = home.indexOf('<div class="home-stats">');
  const idxShortcuts = home.indexOf('${shortcutsHTML()}');
  const idxNext = home.indexOf('<div id="homeNextDateSlot">');
  assert.ok(idxMood !== -1 && idxShortcuts !== -1 && idxNext !== -1, 'los tres bloques del día existen');
  assert.ok(idxMood < idxShortcuts && idxShortcuts < idxNext, 'los bloques siguen el orden de la planificación');
  assert.match(home, /Tu estado de hoy/);
  assert.match(home, /Estado de hoy de tu pareja/);
});

test('Inicio conserva solo los atajos pedidos y enfoca sueño o apetito en el registro', async () => {
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const menstruacion = await readFile(hub('src', 'pages', 'Menstruacion.js'), 'utf8');
  const log = await readFile(hub('src', 'pages', 'menstruacion', 'log.js'), 'utf8');
  const sheets = await readFile(hub('src', 'pages', 'menstruacion', 'sheets.js'), 'utf8');

  assert.match(home, /data-route="\/maldia"[\s\S]*?<b>Mal día<\/b>/);
  assert.match(home, /data-route="\/menstruacion"[\s\S]*?<b>Menstruación<\/b>/);
  assert.match(home, /data-route="\/menstruacion\?tab=registro"[\s\S]*?<b>Sueño y apetito<\/b>/);
  assert.match(home, /data-route="\/openwhen"[\s\S]*?<b>Open When<\/b>/);
  assert.match(home, /data-open-widgets/);
  assert.ok(home.lastIndexOf('${widgetsCardHTML()}') > home.indexOf('<section class="home-highlights"'), 'widgets debe quedar al final de Inicio');
  assert.match(menstruacion, /query\?\.focus/);
  assert.match(menstruacion, /requestedFocus === 'sleep' \|\| requestedFocus === 'appetite'/);
  assert.match(log, /renderLogForm\(date, log, \{ focus: ctx\.ui\.focus \}\)/);
  assert.match(log, /data-focus-target="appetite"/);
  assert.match(sheets, /data-quick-sleep/);
});

test('Menstruación ofrece un apartado diario y no devuelve el registro a Inicio', async () => {
  const home = await readFile(hub('src', 'pages', 'menstruacion', 'home.js'), 'utf8');
  const page = await readFile(hub('src', 'pages', 'Menstruacion.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');

  assert.doesNotMatch(home, /cyDailyCheckinTitle|data-action="focus-log"/);
  assert.doesNotMatch(home, /function dailyCheckin/);
  assert.match(page, /\{ id: 'registro', label: 'Hoy', icon: 'edit' \}/);
  assert.match(css, /\.cy-daily-checkin__grid/);
});

test('El registro visual de sueño y apetito reutiliza el registro diario', async () => {
  const sheets = await readFile(hub('src', 'pages', 'menstruacion', 'sheets.js'), 'utf8');
  const data = await readFile(hub('src', 'data', 'cycle.data.js'), 'utf8');
  const shared = await readFile(hub('src', 'pages', 'menstruacion', 'shared.js'), 'utf8');
  const log = await readFile(hub('src', 'pages', 'menstruacion', 'log.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');

  assert.match(data, /export const SLEEP_CHECKINS = \[/);
  assert.match(data, /export const APPETITE_OPTIONS = \[/);
  assert.match(data, /export const APPETITE_CATEGORIES = \[/);
  assert.doesNotMatch(data, /label: 'Pizza'/);
  assert.doesNotMatch(data, /label: 'Helado'/);
  for (const label of [
    'Hamburguesa del Mercadona', 'kebab', 'patatas fritas', 'zumo de naranja', 'kéfir', 'cruasán',
    'salsa con macarrones', 'bocadillo con chorizo', 'El chocolate que sabe a azul', 'un café del mercadona',
    'papitas', 'yatecomo', 'Buldak', 'carne', 'pelmeni', 'frutas', 'verduras', 'bayas', 'chuches',
    'algo dulce', 'algo salado', 'algo picante', 'algo ácido', 'algo rico', 'mi amigo', 'La fideua',
  ]) assert.match(data, new RegExp(`label: '${label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}'`));
  assert.match(sheets, /data-quick-sleep/);
  assert.match(sheets, /data-quick-appetite/);
  assert.match(sheets, /appetites = \[\.\.\.form\.querySelectorAll/);
  assert.match(sheets, /selected\.includes\(item\.id\)/);
  assert.match(sheets, /cy-quick-panel--sleep/);
  assert.match(sheets, /cy-quick-panel--appetite/);
  assert.match(sheets, /cy-appetite-groups/);
  assert.match(sheets, /data-appetite-custom-choice/);
  assert.match(sheets, /name="log_id"/);
  assert.doesNotMatch(sheets, /cy-field--sleep-standard/);
  assert.match(sheets, /type="hidden" name="sleep_quality"/);
  assert.doesNotMatch(sheets, /<h3 id="cyQuickCheckinTitle">Lo de hoy<\/h3>/);
  assert.match(sheets, /aria-label="Registro de hoy"/);
  assert.match(sheets, /data-appetite-custom/);
  assert.match(sheets, /sleep_quality: form\.querySelector/);
  assert.match(sheets, /apetito-/);
  assert.match(shared, /APPETITE_OPTIONS/);
  assert.match(log, /data-new-log/);
  assert.match(css, /\.cy-quick-checkin/);
  assert.match(css, /\.cy-quick-checkin__panels \{[^}]*grid-template-columns:1fr/);
  assert.match(css, /\.cy-log-metric/);
});

test('Energía se presenta como una barra visual de tres niveles', async () => {
  const sheets = await readFile(hub('src', 'pages', 'menstruacion', 'sheets.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');

  assert.match(sheets, /cy-energy-field/);
  assert.match(sheets, /cy-energy-level__icon/);
  assert.match(css, /\.cy-energy-field \.cy-pills/);
  assert.match(css, /\.cy-energy-level__icon/);
});

test('Flujo y síntomas usan la misma redondez que las tarjetas de comida', async () => {
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');
  assert.match(css, /\.menstruacion-page \.cy-flow-option,\.menstruacion-page \.cy-symptom-option \{ border-radius:var\(--r-md,16px\); \}/);
});

test('El día seleccionado tiene una jerarquía visual legible', async () => {
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');
  assert.match(css, /\.cy-selected-day__record \{ display:grid; gap:12px; margin-top:16px/);
  assert.match(css, /\.cy-selected-day__record dl > div \{ display:grid; grid-template-columns:minmax\(74px,86px\)/);
  assert.match(css, /\.cy-selected-day > \.cy-actions \{ margin-top:16px/);
});

test('La tarjeta de ciclo actual separa estado, progreso y próxima fecha', async () => {
  const css = await readFile(hub('src', 'styles', 'menstruacion-refine.css'), 'utf8');
  assert.match(css, /\.cy-cycle-overview__head \{ display:flex; align-items:flex-start/);
  assert.match(css, /\.cy-cycle-overview__copy \{ width:min\(100%,34ch\)/);
  assert.match(css, /\.cy-cycle-next \{ display:grid; grid-template-columns:minmax\(0,1fr\) auto/);
});

test('el catálogo de regalos no consulta Supabase solo por importarse', async () => {
  const gifts = await readFile(hub('src', 'services', 'gifts.service.js'), 'utf8');
  assert.doesNotMatch(gifts, /\nloadGiftsCatalog\(\);\s*\n/, 'la carga debe iniciarse desde una pantalla que la necesita');
  assert.match(gifts, /export function loadGiftsCatalog\(\)/);
});

test('la cabecera y los días juntos mantienen una jerarquía legible', async () => {
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');
  const saludo = css.slice(
    css.indexOf('.home-topbar__greet {'),
    css.indexOf('.home-topbar__name {')
  );
  const contador = css.slice(
    css.indexOf('.home-hero__num {'),
    css.indexOf('.home-hero__label {')
  );

  // El saludo es contextual y el contador el protagonista de la portada.
  assert.match(saludo, /font-size:\s*clamp\(/, 'el saludo se adapta a pantallas estrechas');
  assert.match(contador, /font-size:\s*clamp\(/, 'el contador se adapta a pantallas estrechas');
  assert.match(contador, /font-variant-numeric:\s*tabular-nums/, 'el contador evita saltos visuales al animarse');
});

test('el resumen enseña primero lo de hoy y deja los accesos al final', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');
  const dash = admin.slice(admin.indexOf('async function loadDashboard'), admin.indexOf('async function loadMoods'));

  // Arriba del resumen va lo que se mira al entrar: la tira de «hoy».
  assert.ok(dash.includes('dash-now-card'), 'la tira de hoy está en el resumen');
  assert.ok(dash.includes('Última visita') && dash.includes('Su ánimo hoy'), 'la tira dice lo importante del día');
  assert.match(css, /\.dash-now\b/, 'la tira de hoy tiene su CSS');
  assert.ok(dash.includes('Atajos de gestión'), 'el bloque de atajos sigue en el resumen');
  assert.equal((dash.match(/data-shortcut=/g) || []).length, 1, 'el panel de atajos no debe estar dos veces');
  // El orden es: hoy → gráficos → accesos. Se comparan los puntos donde se
  // pintan, no los comentarios que los nombran.
  const iHoy = dash.indexOf('class="dash-now"');
  const iGrafico = dash.indexOf('id="dashActivityChart"');
  const iAccesos = dash.indexOf('quickActions.map');
  const iAtajos = dash.indexOf('shortcuts.map');
  assert.ok(iHoy !== -1 && iHoy < iGrafico, 'lo de hoy va antes que el gráfico');
  assert.ok(iGrafico < iAccesos, 'los accesos van después del resumen');
  assert.ok(iAccesos < iAtajos, 'los accesos rápidos van antes que los atajos');
  assert.equal((dash.match(/quickActions\.map/g) || []).length, 1, 'los accesos rápidos no deben estar dos veces');
  // La rejilla de métricas desaparece del panel (y su CSS con ella).
  assert.doesNotMatch(dash, /dash-metrics/, 'no debe quedar la rejilla de métricas');
  assert.doesNotMatch(dash, /dash-metric-value/, 'no debe quedar el marcado de las tarjetas');
  assert.doesNotMatch(css, /\.dash-metric\b/, 'el CSS de las tarjetas sobra si no se pintan');
  // Los atajos siguen llevando a su sub-pestaña exacta, no solo a la sección.
  assert.match(dash, /sub: 'regalos'/);
  assert.match(dash, /sub: 'openwhen'/);
  assert.match(dash, /sub: 'razones'/, '"Frases" apunta a Razones');
  assert.match(admin, /\[data-shortcut\]/);
});

test('el menú del admin agrupa las secciones y ninguna queda sin acceso', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');

  // El menú sale de NAV_GROUPS: lo del día a día primero, el resto
  // agrupado pero nunca escondido.
  const nav = admin.slice(admin.indexOf('const NAV_GROUPS = ['), admin.indexOf('];', admin.indexOf('const NAV_GROUPS = [')) + 2);
  const groups = [...nav.matchAll(/label: '([^']+)',\s+hint:/g)].map(m => m[1]);
  assert.deepEqual(groups, ['Principal', 'Personas', 'Herramientas']);
  const navIds = [...nav.matchAll(/id: '([a-z]+)',\s+icon:/g)].map(m => m[1]);
  assert.deepEqual(navIds, ['dashboard', 'contenido', 'multimedia', 'moods', 'usuarios', 'notificaciones', 'recordatorios', 'actividad', 'config']);

  // Toda sección que se puede cargar tiene su entrada en el menú.
  const loaders = admin.slice(admin.indexOf('const loaders = {'), admin.indexOf('};', admin.indexOf('const loaders = {')));
  const sections = [...loaders.matchAll(/(?:^|[\s{,])([a-z]+):\s*load[A-Z]/g)].map(m => m[1]);
  assert.equal(sections.length, navIds.length, 'el menú y los cargadores deben cubrir lo mismo');
  for (const s of sections) {
    assert.ok(navIds.includes(s), `la sección "${s}" no tiene entrada en el menú`);
  }

  // La navegación se mantiene horizontal y desaparece el cajón lateral.
  assert.match(admin, /class="admin-section-tab" data-section=/);
  assert.match(admin, /id="adminSectionNav"/);
  assert.doesNotMatch(admin, /<aside class="admin-sidebar"/);
  assert.doesNotMatch(admin, /adminNavToggle|adminNavScrim/);
  assert.match(css, /\.admin-section-nav__track\s*\{[\s\S]*?overflow-x:\s*auto/);

  // Todas las entradas a una sección pasan por activateNav: así el menú
  // queda marcado, la cabecera pegajosa con el título y el saludo solo en el
  // resumen, venga de dónde venga el clic.
  assert.match(admin, /function loadSection\(section\) \{[\s\S]{0,400}?activateNav\(section\)/);
  assert.match(admin, /topTitle\.innerHTML/);
  assert.match(admin, /welcomeBox\.classList\.toggle\('is-hidden', id !== 'dashboard'\)/);
  assert.match(css, /\.admin-welcome\.is-hidden/);

  // El shell mide las páginas como columna de lectura; el panel pide más ancho
  // al montarse y lo devuelve al navegar.
  assert.ok(css.includes('.app-shell.has-admin .content { max-width: 1180px; }'));
  assert.ok(admin.includes("classList.add('has-admin')"), 'el panel debe pedir más ancho al shell');
  const cleanup = admin.slice(admin.indexOf('page.cleanup = () => {'), admin.indexOf('};', admin.indexOf('page.cleanup = () => {')));
  assert.ok(cleanup.includes("classList.remove('has-admin')"), 'al navegar hay que devolver el ancho al shell');

  // El título de la cabecera solo aparece al hacer scroll, cuando el
  // encabezado de la sección ya no se ve. El scroll lo lleva .main, no la
  // ventana, y no burbujea: se escucha en captura sobre document.
  assert.ok(css.includes('.admin-topbar.is-scrolled .admin-topbar-title'));
  assert.ok(admin.includes("addEventListener('scroll', onTopScroll, { passive: true, capture: true })"));
  assert.ok(admin.includes("page.closest('.main')?.scrollTop"), 'hay que leer el scroll del shell, no el de la ventana');
  assert.ok(admin.includes("removeEventListener('scroll', onTopScroll, true)"), 'el listener de scroll se suelta al navegar');

  // Los bloques fantasma usaban .skeleton-card, que no existía en el CSS:
  // durante la carga se veían huecos en vez de una señal de espera.
  assert.ok(css.includes('.skeleton-card {'));
});

test('la configuración del admin se lee por bloques y las fechas van en pestañas', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');
  const cfg = admin.slice(admin.indexOf('async function loadConfiguracion'), admin.indexOf('async function renderDbStatus'));

  // Grupos con rótulo y tarjetas con su icono: antes era una lista plana de
  // paneles sin orden ni jerarquía.
  assert.ok(cfg.includes('config-group-label'), 'los ajustes van agrupados');
  const grupos = [...cfg.matchAll(/class="config-group-label">([^<]+)</g)].map(m => m[1]);
  assert.deepEqual(grupos, ['Del día a día', 'Sistema']);
  assert.ok((cfg.match(/class="admin-panel config-card/g) || []).length >= 5, 'cada bloque es una tarjeta');

  // La paleta se elige con su propio color, no con botones de texto.
  assert.ok(cfg.includes('config-swatch-dot'), 'las paletas muestran su color');
  assert.ok(cfg.includes("style=\"--swatch:"), 'el color sale de theme.service');
  assert.ok(css.includes('.config-swatch.active .config-swatch-dot'), 'la paleta puesta se distingue');
  assert.ok(css.includes('grid-template-columns: repeat(3, 1fr);'), 'las tres paletas van en fila');
  // Los dos botones de píldora viejos quedaron sin usar y su CSS se fue con ellos.
  assert.equal((admin.match(/admin-seg/g) || []).length, 0);

  // Las cuatro listas de fechas caben en una tarjeta con pestañas y solo se
  // muestra una: con los cuatro editores seguidos la página era un bloque
  // larguísimo sin respiro.
  const tabs = [...cfg.matchAll(/data-config-tab="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['fechas', 'eventos', 'aspecto', 'tematicos']);
  const panes = [...cfg.matchAll(/data-config-pane="([a-z]+)"([^>]*)>/g)].map(m => [m[1], m[2].includes('hidden')]);
  assert.deepEqual(panes, [['fechas', false], ['eventos', true], ['aspecto', true], ['tematicos', true]],
    'solo la primera pestaña arranca abierta');
  assert.match(admin, /function showConfigTab|const showConfigTab = \(id\)/);
  assert.ok(admin.includes("pane.hidden = pane.dataset.configPane !== id"), 'la pestaña decide qué se ve');
  // Guardar fechas queda siempre a la vista, esté en la pestaña en la que estés.
  const save = cfg.indexOf('id="saveDatesBtn"');
  const panesEnd = cfg.lastIndexOf('data-config-pane=');
  assert.ok(save > panesEnd, 'el botón de guardar se queda fuera de las pestañas');

  // Los días temáticos se editan aunque nunca se hayan guardado: la lista
  // arranca de lo que resuelve la app (fábrica + guardado), no solo del
  // guardado, o Halloween y Navidad parecía no existir.
  assert.match(admin, /let editingSeasonal = seasonalEvents\(hubDates\)/);

  // Los ids y clases que usan los editors de fechas se conservan.
  for (const id of ['datesLooksList', 'datesSeasonalList', 'datesEventsList', 'addDatesSeasonalBtn', 'addDatesEventBtn', 'saveDatesBtn']) {
    assert.ok(cfg.includes(`id=\"${id}\"`), `falta #${id}`);
  }
});

test('los cuatro días son tarjetas con interruptor y el pie avisa de cambios sin guardar', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');
  const cfg = admin.slice(admin.indexOf('async function loadConfiguracion'), admin.indexOf('async function renderDbStatus'));

  // Cada día es una tarjeta completa: nombre, título, fecha y su interruptor.
  assert.equal((cfg.match(/class="dates-card"/g) || []).length, 4, 'los cuatro días, una tarjeta cada uno');
  assert.equal((cfg.match(/class="dates-switch"/g) || []).length, 4, 'cada día con su interruptor');
  for (const id of ['dateAnniversary', 'dateHubStart', 'dateBirthday', 'dateUserBirthday']) {
    assert.ok(cfg.includes(`id="${id}Recur"`), `falta el interruptor de ${id}`);
  }
  assert.ok(css.includes('.dates-cards {'), 'las tarjetas del editor de fechas');
  assert.ok(css.includes('.dates-switch input:checked + .dates-switch-track'), 'el interruptor se pinta encendido');
  // La rejilla suelta y la casilla con texto se fueron con el rediseño.
  assert.equal((admin.match(/dates-editor/g) || []).length, 0);
  assert.equal((admin.match(/dates-recur/g) || []).length, 0);

  // Las cuatro pestañas se reparten el ancho de la tarjeta en vez de ser
  // píldoras sueltas colgando de una esquina.
  assert.ok(css.includes('grid-template-columns: repeat(4, 1fr);'));

  // Y el pie dice si lo editado está guardado o no.
  assert.ok(cfg.includes('id="datesSaveState"'), 'el pie dice el estado');
  assert.ok(admin.includes("classList.add('is-dirty')"), 'al editar se marca como pendiente');
  assert.ok(admin.includes("classList.remove('is-dirty')"), 'al guardar se limpia');
  assert.ok(css.includes('.config-save.is-dirty'), 'y el aviso se ve');
});

test('la cabecera de Inicio conserva saludo y apodo en una línea truncable', async () => {
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');

  assert.match(home, /class="home-topbar__greet"/);
  assert.match(home, /class="home-topbar__name"/);
  assert.ok(home.includes("'Peluche'"), 'el apodo se sigue mostrando');

  // El apodo se trunca antes de competir con avatares y ajustes en móvil.
  const baseIni = css.indexOf('.home-topbar__name {');
  assert.notEqual(baseIni, -1, 'el apodo tiene su propia regla');
  const base = css.slice(baseIni, css.indexOf('}', baseIni));
  assert.match(base, /text-overflow:\s*ellipsis/, 'el apodo largo no desborda');
  assert.match(base, /overflow:\s*hidden/, 'el recorte está contenido');
});

test('desde el Admin se ve la bienvenida sin esperar al día', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');

  // La hoja vive en components/, así que el panel la puede abrir sin Home.
  assert.match(admin, /import \{ openSpecialEventSheet[^}]*\} from '\.\.\/components\/SpecialEventSheet\.js';/);
  // Un botón por acción: poner la fecha de hoy y abrir la hoja con lo escrito.
  assert.match(admin, /class="dates-event-today"/, 'los eventos tienen botón «Hoy»');
  assert.match(admin, /class="dates-event-preview"/, 'los eventos se pueden ver');
  assert.match(admin, /class="dates-se-today"/, 'los temáticos también');
  assert.match(admin, /class="dates-se-preview"/);
  // «Hoy» pone hoy: fecha entera en eventos, mes-día en temáticos.
  assert.match(admin, /input\.value = todayISO\(\);/);
  assert.match(admin, /input\.value = todayISO\(\)\.slice\(5\);/);
  // «Ver» es una simulación: no marca el día como visto ni espera al real.
  assert.match(admin, /openSpecialEventSheet\(\[\{/);
  assert.match(admin, /\}\], router, \{ preview: true \}\);/);
  assert.match(css, /\.dates-event-today,/);
  assert.match(css, /\.dates-event-preview,/);
  assert.match(css, /\.dates-when \{/);
});

test('la línea de estado dice si el día sale hoy o por qué no sale', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // Evento con fecha completa: hoy, futuro, pasado con y sin repetición.
  assert.match(admin, /'✓ Sale hoy en el Inicio\.'/);
  assert.match(admin, /`Sale el \$\{readableDate\(date\)\}\.`/);
  assert.match(admin, /`⚠️ La fecha ya pasó \(\$\{readableDate\(date\)\}\): no volverá a salir\.`/);
  assert.match(admin, /repetirá el \$\{readableMonthDay\(date\.slice\(5\)\)\}/);
  // El año no se cuela en el mes-día: si se cuela, el texto sale vacío.
  assert.doesNotMatch(admin, /readableMonthDay\(date\.slice\(5\) \+/);
  // Día temático: apagado, sin formato, hoy, futuro y año ya pasado.
  assert.match(admin, /'Apagado: ese día no saltará\.'/);
  assert.match(admin, /'Pon el mes y el día \(p\. ej\. 10-31\)\.'/);
  assert.match(admin, /`Sale el \$\{cada\}\.`/);
  assert.match(admin, /`Este año ya pasó: el año que viene, el \$\{cada\}\.`/);
  // Y se repinta solo: no hace falta guardar para leerlo.
  assert.match(admin, /list\.addEventListener\('input', refreshWhens\)/);
  assert.match(admin, /list\.addEventListener\('change', refreshWhens\)/);
});

test('un evento con nombre y sin fecha no se pierde en silencio', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // cleanEvent() lo descarta al guardar (así se guarda), así que se avisa antes
  // en lugar de dar un «guardado» que miente.
  assert.ok(admin.includes("if (sinFecha) {"), 'un evento con nombre y sin fecha para el guardado');
  assert.ok(admin.includes("blockSave('Ese evento no tiene fecha', sinFecha);"), 'y se avisa de eso, no de otra cosa');
  assert.ok(admin.includes("blockSave('Falta el mes y el día, tipo 10-31', badSeasonal);"),
    'un día temático sin mes-día también se avisa');
  assert.ok(admin.includes('return;'), 'y en los dos casos no se sigue guardando a medias');
});

test('los textos del panel dicen dónde sale la bienvenida', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // Solo se abre desde el Inicio (maybeShowSpecialEvent vive en Home.js), así
  // que decir «del Perfil» mandaba al sitio equivocado.
  assert.match(admin, /bienvenida del Inicio\./);
  assert.doesNotMatch(admin, /bienvenida del Perfil/);
  assert.doesNotMatch(admin, /Se muestran en el Perfil/);
});
test('la bienvenida de hoy se puede volver a ver desde el Admin', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');

  // Con ♻️ la marca de «visto» es por año (event:<id>:<año>), así que cambiar
  // la fecha del evento no la reseteaba: el día ya visto no volvía a salir en
  // todo el año y no había forma de verlo de nuevo.
  assert.match(sheet, /export function replaySpecialEventSheet/);
  assert.match(sheet, /events\.forEach\(event => \{ delete seen\[event\.key\]; \}\)/);
  // Abre la hoja real (sin el aviso de simulación), no una previsualización.
  assert.match(sheet, /return openSpecialEventSheet\(events, router\);\n\}/);
  assert.doesNotMatch(sheet, /export function replaySpecialEventSheet[\s\S]*?preview: true/);
  // El botón va en la pestaña de Eventos y dice qué sale hoy al lado.
  assert.match(admin, /id="replayWelcomeBtn"/);
  assert.match(admin, /replaySpecialEventSheet\(router\)/);
  assert.match(admin, /Hoy: \$\{hoy\.map\(e => e\.title\)\.join\(' · '\)\}/);
  // La caché global se rellena al abrir Configuración: sin esto el botón
  // decía que hoy no había nada aunque las fechas estuvieran puestas.
  assert.match(admin, /await loadSpecialDates\(\)\.catch\(\(\) => \{\}\);/);
});
test('al abrir la tarjeta cae confeti desde arriba y se retira al cerrar', async () => {
  const cel = await readFile(hub('src', 'components', 'Celebration.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  // El canvas queda dentro de la tarjeta, encima de la decoración y sin robar clics.
  assert.match(cel, /canvas\.className = 'celebration-canvas special-event__celebration'/);
  assert.match(css, /\.special-event__celebration \{[\s\S]*?position: absolute;[\s\S]*?pointer-events: none;/,
    'la celebración queda dentro de la tarjeta y no cubre el check-in de ánimo');
  assert.match(cel, /const host = root \|\| document\.body/);
  assert.match(cel, /host\.appendChild\(canvas\)/);
  assert.match(sheet, /root: eventContent/);
  // Las partículas caen desde arriba de verdad (y negative) y tienen gravedad.
  assert.match(cel, /y: -20 - Math\.random\(\) \* 120/);
  assert.match(cel, /p\.y \+= p\.vy \* dt;/);
  // Se retira sola y al cerrar la hoja, que es cuando deja de fazer falta.
  assert.match(cel, /export function stopCelebration\(\)/);
  assert.match(cel, /if \(canvas\?\.isConnected\) canvas\.remove\(\);/);
  assert.match(sheet, /function stopSheetMedia\(\)[\s\S]*?stopCelebration\(\);/);
  assert.match(sheet, /\}, stopSheetMedia\);/, 'se registra como limpieza de la hoja');
  // Abrir otra celebración no apila una segunda capa de papel.
  assert.ok(cel.includes('if (!info.shape) return stopCelebration();'), '«sin decoración» limpia lo que hubiera');
  assert.ok(cel.includes('stopCelebration();\n\n  const cv = createCanvas(root);'),
    'y se cancela la celebración anterior antes de empezar otra');
  // Con «movimiento reducido» se pinta un cuadro y se acaba: el gesto sí, la animación no.
  assert.match(cel, /prefers-reduced-motion: reduce/);
  assert.match(cel, /if \(prefersStill\(\)\) \{[\s\S]*?setTimeout\(stopCelebration, 1600\);/);
});

test('el ambiente de cada día se elige y «ninguno» no celebra', async () => {
  const cel = await readFile(hub('src', 'utils', 'celebration.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');

  for (const id of ['confeti', 'nieve', 'hojas', 'corazones', 'estrellas', 'emoji', 'ninguno']) {
    assert.ok(cel.includes(`{ id: '${id}'`), `el ambiente ${id} existe`);
  }
  assert.match(cel, /\{ id: 'ninguno'[^}]*shape: null \}/, '«sin decoración» es el único sin partículas');
  // Un ambiente inventado no puede dejar la pantalla muda sin querer.
  assert.match(cel, /return DECORATIONS\.some\(d => d\.id === value\) \? value : 'confeti';/);
  assert.match(sheet, /playCelebration\(\{ \.\.\.celebration,/);
});

test('los emojis que caen son los del día o los de su fiesta', async () => {
  const cel = await readFile(hub('src', 'utils', 'celebration.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const engine = await readFile(hub('src', 'components', 'Celebration.js'), 'utf8');

  // Hay una lista por fiesta: Halloween de calabazas y fantasmas, Navidad de
  // árboles, San Valentín de corazones, y así con el resto.
  for (const tipo of ['halloween', 'christmas', 'birthday', 'anniversary', 'valentine', 'custom']) {
    assert.match(cel, new RegExp(`\\b${tipo}: '`), `${tipo} tiene sus emojis`);
  }
  // Si el día trae los suyos, mandan esos; si no, los de su fiesta.
  assert.match(cel, /return own\.length \? own : \(THEME_EMOJIS\[type\] \|\| THEME_EMOJIS\.custom\)/);
  assert.match(sheet, /const emojis = emojisFor\(event\.emojis, template\.id\);/);
  // Y el canvas sabe pintarlos.
  assert.match(engine, /p\.kind === 'glyph'/);
  assert.match(engine, /if \(glyphs\.length\) p\.glyph = glyphs\[\(Math\.random\(\) \* glyphs\.length\) \| 0\];/);
});

test('la tarjeta lleva vídeo de portada o de fondo, a elegir', async () => {
  const cel = await readFile(hub('src', 'utils', 'celebration.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  assert.match(cel, /export const VIDEO_MODES = \[\s*\{ id: 'portada'/);
  assert.match(cel, /return value === 'fondo' \? 'fondo' : 'portada';/);
  // Fondo: una capa con degradado detrás del texto; portada: reproductor grande.
  assert.match(sheet, /class: 'special-event__film'/);
  assert.match(sheet, /class: 'special-event__scrim'/);
  assert.match(sheet, /class: 'special-event__video'/);
  assert.match(css, /\.special-event__film \{[\s\S]*?position: absolute;/);
  assert.match(css, /\.special-event__scrim \{[\s\S]*?linear-gradient\(/);
  // Con vídeo de portada la foto grande no cabe encima; de fondo, sí.
  assert.match(sheet, /const conVideoPortada = Boolean\(video\) && videoMode === 'portada';/);
  assert.match(sheet, /!conVideoPortada && portada/);
  // muted y playsInline son propiedades: como atributo el vídeo salía con sonido.
  assert.match(sheet, /video\.muted = true;\s*\n\s*video\.defaultMuted = true;\s*\n\s*video\.playsInline = true;/);
  // Una URL muerta no puede dejar un rectángulo negro en medio de la tarjeta.
  assert.match(sheet, /video\.addEventListener\('error',[\s\S]*?\.special-event__film'\)\?\.remove\(\);/);
});

test('las fotos del día hacen una tira que cambia la grande', async () => {
  const cel = await readFile(hub('src', 'utils', 'celebration.js'), 'utf8');
  const sheet = await readFile(hub('src', 'components', 'SpecialEventSheet.js'), 'utf8');
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');

  // Solo http(s) y con tope: una URL rota deja un hueco en la tira.
  assert.match(cel, /export const MAX_GALLERY = 12;/);
  assert.match(cel, /filter\(url => \/\^https\?:\\\/\\\/\/i\.test\(url\)\)/);
  // La primera foto es la grande; el resto, miniaturas que la cambian.
  assert.match(sheet, /const portada = event\.image \|\| gallery\[0\] \|\| '';/);
  assert.match(sheet, /const resto = event\.image \? gallery : gallery\.slice\(1\);/);
  assert.match(sheet, /class: `special-event__gallery special-event__gallery--\$\{composition\.id\}`/);
  assert.match(sheet, /querySelector\('\.special-event__photo img'\)[\s\S]*?\.setAttribute\('src', src\)/);
  // Y el Admin ofrece los campos: vídeo, modo, fotos y emojis.
  assert.match(admin, /class="dates-look-video"/);
  assert.match(admin, /class="dates-look-videomode"/);
  assert.match(admin, /class="dates-look-gallery"/);
  assert.match(admin, /class="dates-look-decor"/);
  assert.match(admin, /class="dates-look-emojis"/);
  assert.match(admin, /decorOptions, videoModeOptions, THEME_EMOJIS/);
});

test('un día temático trae su propio confeti y su lista de emojis', async () => {
  const cel = await readFile(hub('src', 'utils', 'celebration.js'), 'utf8');
  const dates = await readFile(hub('src', 'utils', 'specialDates.js'), 'utf8');
  const db = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');

  // Los medios y la decoración viajan con el día por los tres caminos que hay.
  assert.match(dates, /function mediaFields\(source = \{\}\) \{[\s\S]*?video: pick\(source\.video, ''\),[\s\S]*?gallery: mediaList\(source\.gallery\),[\s\S]*?decor: normalizeDecor\(source\.decor\)/);
  assert.equal((dates.match(/\.\.\.mediaFields\(/g) || []).length, 4,
    'los cuatro días, los eventos y los dos tipos de temáticos');
  // Y al guardar se limpian: nada de URLs inventadas ni ambientes raros.
  assert.match(db, /function cleanMedia\(source\) \{/);
  assert.match(db, /video: \/\^https\?:\\\/\\\/\/i\.test\(video\) \? video : ''/);
  assert.match(db, /gallery: mediaList\(source\?\.gallery\)/);
  assert.match(db, /decor: normalizeDecor\(source\?\.decor\)/);
  assert.match(db, /emojis: text\(source\?\.emojis\)/);
  assert.match(cel, /export const MAX_EMOJIS = 20;/);
});
test('lo escrito en las fechas no se pierde ni si el guardado falla', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');

  // Al escribir se guarda un borrador en este navegador: si Supabase rechaza
  // el guardado o se cierra la pestaña, lo escrito sigue ahí.
  assert.match(admin, /const DRAFT_KEY = 'ph\.draft\.hub_dates';/);
  assert.match(admin, /localStorage\.setItem\(DRAFT_KEY, JSON\.stringify\(\{ at: Date\.now\(\), dates: collectDates\(\) \}\)\)/);
  assert.match(admin, /const markDirty = \(\) => \{[\s\S]*?saveDraft\(\);/,
    'cada cambio marca sucio y guarda');
  assert.match(admin, /const markSaved = \(\) => \{[\s\S]*?clearDraft\(\);/,
    'y guardar bien lo borra');
  // Si el guardado falla, el borrador se refresca y se dice que no se perdió nada.
  assert.match(admin, /catch \(err\) \{[\s\S]*?saveDraft\(\);[\s\S]*?is-blocked/);
  assert.match(admin, /Lo tienes a salvo en este navegador/);
  assert.match(admin, /caducada[\s\S]*?vuelve a iniciar sesi\u00f3n y pulsa Guardar/,
    'y si es la sesi\u00f3n, se dice exactamente qu\u00e9 hacer');
  // Al volver a abrir el panel aparece el aviso con su fecha y dos botones.
  assert.match(admin, /id="datesDraftRow"/);
  assert.match(admin, /id="restoreDraftBtn"/);
  assert.match(admin, /id="discardDraftBtn"/);
  assert.match(admin, /Hay cambios sin subir del/);
  assert.match(admin, /page\.querySelector\('#restoreDraftBtn'\)\?\.addEventListener[\s\S]*?renderDateEvents\(\);[\s\S]*?renderSeasonal\(\);[\s\S]*?renderDateLooks\(\);/,
    'recuperar repinta las tres listas del borrador');
  assert.match(css, /\.config-draft \{/);
});

test('si falta un dato, se señala la fila y se explica cuál', async () => {
  const admin = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'admin.css'), 'utf8');

  // Un aviso suelto en la esquina era lo que hacía que el botón pareciera no
  // funcionar: ahora la fila culpable se marca y la vista va hasta ella.
  assert.match(admin, /const blockSave = \(motivo, row\) => \{[\s\S]*?row\?\.classList\.add\('is-wrong'\);[\s\S]*?row\?\.scrollIntoView\(\{ block: 'center'/);
  assert.match(admin, /saveState\.textContent = `No se puede guardar: \$\{motivo\.toLowerCase\(\)\}`/);
  assert.match(admin, /blockSave\('Ese evento no tiene fecha', sinFecha\);/);
  assert.match(admin, /blockSave\('Falta el mes y el d\u00eda, tipo 10-31', badSeasonal\);/);
  assert.match(css, /\.dates-event-row\.is-wrong \{/);
  assert.match(css, /\.config-save\.is-blocked/);
  // El botón y el borrador comparten una única lectura del panel, para que lo
  // que se recupera sea justo lo que se iba a subir.
  assert.match(admin, /function collectDates\(\) \{[\s\S]*?return \{[\s\S]*?events,[\s\S]*?seasonal,[\s\S]*?looks,/);
  assert.match(admin, /const submitted = \{ anniversary, hubStart, birthday, userBirthday, events, seasonal, looks, titles, recurring \};/);
  assert.match(admin, /db\.saveHubDates\(submitted, datesSnapshot\)/);
});
test('el visor y los filtros de Galería detienen medios al cerrar o repintar', async () => {
  const lightbox = await readFile(hub('src', 'components', 'MediaLightbox.js'), 'utf8');
  const memes = await readFile(hub('src', 'pages', 'rincon', 'memes.js'), 'utf8');
  const rincon = await readFile(hub('src', 'pages', 'Rincon.js'), 'utf8');

  assert.match(lightbox, /if \(!destroyed && video\.paused && autoplay\)/,
    'una carga tardía no vuelve a iniciar un vídeo ya cerrado');
  assert.match(lightbox, /video\.autoplay = false;[\s\S]*?video\.pause\(\);[\s\S]*?querySelectorAll\('source'\)/,
    'destroy detiene y descarga el vídeo activo');
  assert.match(memes, /function rerenderGallery\(\) \{[\s\S]*?closeLightbox\(\);[\s\S]*?pauseSlideshow\(\);[\s\S]*?querySelectorAll\('audio, video'\)/,
    'el re-render limpia el visor, la presentación y medios montados');
  assert.match(memes, /stopGalleryPlayback\(\);[\s\S]*?state\.galeriaFilter = card\.dataset\.album/,
    'abrir un álbum para la reproducción antes de desmontar');
  assert.match(rincon, /page\.querySelectorAll\('audio, video'\)\.forEach\(media => \{[\s\S]*?media\.pause\(\); media\.currentTime = 0/,
    'al salir de la sección se paran audio y vídeo');
});

test('el check-in de ánimo aparece en el primer inicio diario y se reinicia al cambiar el día', async () => {
  const app = await readFile(hub('src', 'components', 'App.js'), 'utf8');
  const welcome = await readFile(hub('src', 'components', 'WelcomeScreen.js'), 'utf8');

  assert.match(app, /if \(!user \|\| !authenticatedRuntime\?\.moodStore\) return false;[\s\S]*?if \(userStore\.isAdmin\) return false;/,
    'solo se ofrece a la princesa, nunca al admin ni a quien cerró sesión');
  assert.match(app, /if \(authenticatedRuntime\.moodStore\.hasSeenToday\(\)\) return false;/,
    'no vuelve a aparecer tras responder o posponerlo ese día');
  assert.match(app, /const nextDayCheck = spainMsOnDate\(nextDayISO\(now\), 0\)/,
    'se vuelve a comprobar a medianoche de España, no a una hora fija de la mañana');
  assert.match(app, /if \(!runtime\.moodStore\.hasSeenToday\(\) && moodDeferredDate !== today\) \{\s+if \(!showWelcome\(\)/,
    'se muestra en el primer inicio en que todavía no se ha registrado el día y no se aplazó');
  assert.match(app, /setMoodWelcomeState\('showing'\)/,
    'la bienvenida anuncia que está visible antes de esperar a que acabe la animación');
  assert.match(app, /scheduleNextDay\(\);/,
    'el check-in se vuelve a comprobar al siguiente día');
  assert.doesNotMatch(app, /8:00 AM|today8AM|tomorrow8AM|testWelcomeHour/,
    'el check-in no queda bloqueado por horario de mañana');
  assert.match(app, /await awaitMoodSync\(\);[\s\S]*?if \(!userStore\.getUser\(\) \|\| userStore\.isAdmin\) \{\s+setMoodWelcomeState\('clear'\);\s+return;/,
    'espera la sincronización del ánimo y excluye admin antes de preguntar');
  assert.match(app, /if \(getUserPref\('welcomeShownDate'\) !== today\) \{/,
    'la notificación local sale solo 1 vez al día; el modal se repite en cada entrada hasta responder');
  assert.match(app, /setUserPref\('welcomeShownDate', today\)/,
    'se evita duplicar el modal en el mismo día');
  assert.match(welcome, /await moodStore\.saveMoods\(selection\)/,
    'la selección (una o varias emociones) guarda el estado de ánimo diario');
  assert.doesNotMatch(welcome, /welcomeSkipBtn|Pregúntame luego|onSkip/,
    'sin opción de posponer: se pregunta cada día hasta que responde');
});

test('registrar el estado de ánimo avisa, y el aviso se puede apagar', async () => {
  const notif = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  const store = await readFile(hub('src', 'stores', 'mood.store.js'), 'utf8');
  const profile = await readFile(hub('src', 'pages', 'Profile.js'), 'utf8');
  const sw = await readFile(hub('public', 'sw.js'), 'utf8');
  const pushApi = await readFile(projectPath('api', 'push.js'), 'utf8');

  // El aviso va en el STORE, no en las pantallas: es el unico punto por el
  // que se escribe un estado, asi que se avisa igual desde Sentimientos, desde
  // el perfil y desde la pantalla de bienvenida.
  assert.match(store, /_notifyMood\(mood\);/, 'saveMood avisa');
  assert.match(store, /this\._notifyMood\(prev\);/, 'y quitarlo tambien avisa del estado que queda');
  assert.match(store, /import \{ notifyMoodSaved, notifyAdminOfMood \} from '\.\.\/services\/notifications\.service\.js';/, 'import estatico: el modulo ya esta en el bundle');
  // El aviso al admin va solo al guardar (quitar el ánimo no avisa): una sola
  // llamada, y con la clase del evento (024: registro, corrección o cambio).
  assert.equal(store.match(/notifyAdminOfMood\(/g)?.length, 1, 'solo saveMood avisa al admin');
  assert.match(store, /notifyAdminOfMood\(adminKind\)\.catch/, 'el aviso al admin no rompe el guardado');
  assert.match(store, /notifyMoodSaved\(mood\)\.catch\(\(\) => \{ \/\* sin notificaciones/, 'un fallo del aviso no rompe el guardado');

  // Interruptor propio: es un aviso mas y se apaga sin apagar los demas.
  assert.match(notif, /moods: true,\s+\/\/ aviso cada vez/);
  assert.match(notif, /if \(!getNotifSettings\(\)\.moods\) return false;/);
  assert.match(profile, /id="notifMoods" \$\{s\.moods \? 'checked' : ''\}/, 'el interruptor existe en el perfil');
  assert.match(profile, /setNotifSettings\(\{ moods: e\.target\.checked \}\)/);

  // Aviso con contenido util: como se siente y donde pulsar.
  assert.match(notif, /const title = mood \? `\$\{mood\.emoji\} \$\{mood\.label\}`/);
  assert.match(notif, /'\/sentimientos', \{ tag: MOOD_TAG, ignoreQuiet: true \}/, 'enlace a Sentimientos y tag propio');
  // Tag propio = los avisos se reemplazan en vez de apilarse.
  assert.match(notif, /const MOOD_TAG = 'mood';/);
  // Una frase por animo, y distinta cada dia pero fija dentro del dia.
  for (const id of ['preocupada', 'enfadada', 'triste', 'bien', 'carino']) {
    assert.match(notif, new RegExp('^  ' + id + ':', 'm'), 'debe haber frases para ' + id);
  }
  assert.match(notif, /const day = Number\(String\(todayISO\(\)\)\.replace/, 'la frase varia con el dia');
  assert.match(notif, /return pool\[day % pool\.length\];/);

  // Aviso al admin: el servidor lo envía con su tag y no avisa al propio admin.
  assert.match(pushApi, /tag: 'admin-mood'/, 'el push al admin lleva su tag propio');
  assert.match(pushApi, /if \(profile\?\.role === 'admin'\)/, 'el admin no se avisa a sí mismo');
  // Horario de silencio: los avisos al admin (todos los `admin-*` desde 024)
  // salen sin sonido ni vibración.
  assert.match(sw, /String\(payload\.tag \|\| ''\)\.startsWith\('admin-'\)[\s\S]*?isQuietHour\(new Date\(\), quiet\)/, 'los avisos del admin respetan el horario de silencio');
  assert.match(sw, /options\.silent = true;/);

  // Y no se promete en el horario de silencio algo que luego no ocurre.
  assert.match(profile, /El de tu estado de ánimo sale siempre\. No hay horario de silencio/,
    'la interfaz comunica que los avisos no se aplazan');
  assert.ok(sw.includes("const appUrl = notificationAppUrl(route);"), 'el aviso abre una URL hash normalizada');
  assert.ok(sw.includes('client.navigate(appUrl)'), 'la pestaña de la app navega al destino aunque el listener no haya arrancado');
});

test('las carreras simultáneas dejan terminar al rival y sincronizan resultados de forma segura', async () => {
  const onlinePage = await readFile(hub('src', 'pages', 'OnlineGame.js'), 'utf8');
  const gamesService = await readFile(hub('src', 'services', 'games.service.js'), 'utf8');
  const inviteCenter = await readFile(hub('src', 'components', 'GameInviteCenter.js'), 'utf8');
  const bridge = await readFile(hub('public', 'games', '_online.js'), 'utf8');
  const raceSql = await readFile(projectPath('sql', '014_carrera_online.sql'), 'utf8');

  // El estado finished del servidor no desmonta el juego del segundo jugador.
  assert.match(onlinePage, /if \(raceAwaitingMyResult\(\)\) \{ renderRacePlay\(\); return; \}/);
  assert.match(onlinePage, /currentFrame && currentFrame === scoreFrame/,
    'la actualización del estado conserva el iframe y su partida en curso');
  assert.match(onlinePage, /El resultado aún puede cambiar|el resultado aún puede cambiar/i);
  assert.match(onlinePage, /pendingRaceResult = \{ score: data\.score, time: data\.time \}/,
    'el resultado queda disponible para reintentar si falla la red');
  assert.match(onlinePage, /retry-race/);
  assert.match(onlinePage, /for \(let attempt = 0; attempt < 3; attempt\+\+\)/,
    'los conflictos optimistas vuelven a leer y reintentar con la revisión vigente');

  // Solo se aceptan mensajes same-origin del iframe esperado y datos acotados.
  assert.match(onlinePage, /event\.origin !== window\.location\.origin/);
  assert.match(onlinePage, /Number\.isSafeInteger\(data\.time\)/);
  assert.match(bridge, /postMessage\(\{ type: 'ph-race'[\s\S]*?PARENT_ORIGIN\)/);
  assert.match(bridge, /postMessage\(\{ type: 'ph-progress'[\s\S]*?PARENT_ORIGIN\)/);
  assert.match(gamesService, /function normalizeRaceProgress\(progress\)/);
  assert.match(gamesService, /payload\.player === 0 \|\| payload\.player === 1/);

  // El RPC admite el segundo tiempo tras el primer cierre y compara ambos.
  assert.match(raceSql, /room\.status = 'finished' AND COALESCE\(room\.result->>'race', 'false'\) = 'true'/);
  assert.match(raceSql, /p_time < rival_time/);
});

test('las notificaciones llevan al regalo o contenido anunciado y nunca caen en Inicio por el formato del enlace', async () => {
  const sw = await readFile(hub('public', 'sw.js'), 'utf8');
  const novelties = await readFile(hub('src', 'services', 'novelties.service.js'), 'utf8');
  const notifications = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  const calendar = await readFile(hub('src', 'pages', 'Calendario.js'), 'utf8');
  const openWhen = await readFile(hub('src', 'pages', 'OpenWhen.js'), 'utf8');
  const pushApi = await readFile(projectPath('api', 'push.js'), 'utf8');

  assert.match(sw, /notificationRoute\(payload\.url \|\| payload\.data\?\.url \|\| '\/'\)/,
    'normaliza el destino de Web Push antes de mostrarlo');
  assert.match(sw, /const appUrl = notificationAppUrl\(route\);/);
  assert.match(sw, /const client = appClients\.find\(item => item\.focused\) \|\| appClients\[0\];/,
    'no deja que una pestaña de un juego aparte capture el clic');
  assert.ok(sw.includes('return clientUrl.origin === self.location.origin'));
  assert.ok(sw.includes("clientUrl.pathname === '/'"));
  assert.ok(sw.includes("clientUrl.pathname === '/index.html'"));

  assert.match(novelties, /getNoveltyNotificationRoute/);
  const routeUtils = await readFile(hub('src', 'utils', 'notification-route.js'), 'utf8');
  assert.ok(routeUtils.includes("item?.section === 'calendario'"));
  assert.ok(routeUtils.includes('return calendarGift?.route'));
  assert.match(novelties, /gift=\$\{encodeURIComponent\(gift\.id\)\}/,
    'el enlace identifica el regalo pendiente exacto');
  assert.match(notifications, /url = getNoveltyNotificationRoute\(items\)/,
    'las novedades múltiples no mandan a Inicio');
  assert.match(notifications, /\/openwhen\?letter=\$\{encodeURIComponent\(fresh\[0\]\.id\)\}/,
    'el aviso de una sola carta apunta a la carta concreta');

  assert.match(calendar, /query\.day/);
  assert.match(calendar, /requestedGiftId/);
  assert.match(calendar, /openRequestedGift\(\)/,
    'el calendario abre automáticamente el regalo indicado por deep link');
  assert.match(openWhen, /requestedLetterId/);
  assert.match(openWhen, /openRequestedLetter\(\)/,
    'Open When entra en la categoría y abre la carta indicada');

  // Abrir una carta deja rastro para las estadísticas, pero como marca aparte:
  // si contara como navegación inflaría secciones, tiempos y horas punta.
  const adminPage = await readFile(hub('src', 'pages', 'Admin.js'), 'utf8');
  const statsMetrics = await readFile(hub('src', 'utils', 'stats-metrics.js'), 'utf8');
  assert.match(openWhen, /db\.trackVisit\(`\$\{OPENWHEN_READ_PREFIX\}\$\{id\}`\)/,
    'abrir una carta la registra para el panel de estadísticas');
  assert.ok(statsMetrics.includes("'/openwhen/leido/'"),
    'la ruta reservada vive en un único sitio, compartida por panel y página');
  assert.match(adminPage, /openWhenReadIds\(visitsList\)/);
  assert.match(adminPage, /isOpenWhenReadVisit\(v\)/, 'las lecturas no cuentan como visitas de navegación');
  assert.ok(pushApi.includes(".from('content')"), 'el cron usa el catálogo dinámico guardado por Admin');
  assert.ok(pushApi.includes(".eq('id', 'gifts')"));

  const calendarPush = calendarPayloadForCatalog({
    gifts: [{ id: 'regalo_hoy', title: 'Sorpresa' }],
    months: { '2026-10': { calendarMapping: { 4: ['regalo_hoy'] } } }
  }, '2026-10-04');
  assert.equal(calendarPush.url, '/calendario?day=2026-10-04&gift=regalo_hoy');
});

test('el centro de invitaciones detecta llegadas nuevas y limpia suscripciones parciales', async () => {
  const inviteCenter = await readFile(hub('src', 'components', 'GameInviteCenter.js'), 'utf8');

  assert.match(inviteCenter, /let invitationsLoaded = false;/);
  assert.match(inviteCenter, /nextInvitations\.some\(item => !invitations\.some\(previous => previous\.id === item\.id\)\)/,
    'avisa de invitaciones nuevas aunque ya hubiera una al iniciar');
  assert.match(inviteCenter, /nextRematches\.some\(item => !rematches\.some\(previous => previous\.id === item\.id\)\)/);
  assert.match(inviteCenter, /try \{ previousUnsub\?\.\(\); \}[\s\S]*?try \{ rematchUnsub\?\.\(\); \}/,
    'limpia ambas suscripciones incluso si falla una de ellas');
  assert.match(inviteCenter, /catch \(error\) \{ console\.warn\('\[games\] No se pudo cerrar el canal de invitaciones:'/);
  assert.match(inviteCenter, /catch \(error\) \{ console\.warn\('\[games\] No se pudo cerrar el canal de revanchas:'/);
  assert.ok(inviteCenter.includes('if (offListen) {'), 'al cambiar de usuario limpia la suscripción de música');
  assert.ok(inviteCenter.includes('offListen = null;'), 'olvida el cleanup de música después de cerrarlo');
});

test('el panel admin conserva una lista parcial local cuando Vite no expone /api/users', async () => {
  const db = await readFile(hub('src', 'services', 'db.service.js'), 'utf8');
  assert.match(db, /async function listUsers\(\{ skipAdminApi = false \} = \{\}\)/);
  assert.match(db, /if \(accessToken && !skipAdminApi\) \{[\s\S]*?fetch\('\/api\/users'/);
  assert.match(db, /if \(import\.meta\.env\.DEV && error\.message === 'El servicio de cuentas no está disponible\.'\) \{[\s\S]*?return \{ rows: await listUsers\(\{ skipAdminApi: true \}\), source: 'local', truncated: true \}/);
  assert.match(db, /if \(adminUsersRequest === request\) adminUsersRequest = null/,
    'libera la promesa compartida también cuando el fallback o la API fallan');
});

test('el resumen distingue carga, ausencia real y error al leer el ánimo de pareja', async () => {
  const { partnerMoodCaption } = await import('../tamp/src/utils/homeMood.js');
  assert.equal(partnerMoodCaption('loading', false), 'Cargando…');
  assert.equal(partnerMoodCaption('ready', false), 'Aún no ha registrado');
  assert.equal(partnerMoodCaption('ready', true), 'Estado de hoy de tu pareja');
  assert.equal(partnerMoodCaption('error', false), 'No disponible');
  assert.equal(partnerMoodCaption('error', true), 'No se pudo actualizar');
});

test('Inicio ofrece un centro de notificaciones con historial por cuenta', async () => {
  const home = await readFile(hub('src', 'pages', 'Home.js'), 'utf8');
  const service = await readFile(hub('src', 'services', 'notifications.service.js'), 'utf8');
  const sw = await readFile(hub('public', 'sw.js'), 'utf8');
  const css = await readFile(hub('src', 'styles', 'home.css'), 'utf8');

  assert.match(home, /data-open-notifications/);
  assert.match(home, /openNotificationCenter/);
  assert.match(home, /Borrar historial/);
  assert.match(service, /export async function listNotificationHistory/);
  assert.match(service, /item\.userId === userId/);
  assert.match(service, /recordNotification\(\{ title, body, url, tag/);
  assert.match(sw, /recordNotificationInHistory/);
  assert.match(css, /\.home-notification-item/);
});
