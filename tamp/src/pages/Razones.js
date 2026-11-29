/* ==========================================
   Razones — colección de dedicatorias
   Estructura vertical: encabezado, razón de hoy,
   colección, filtros y lista.

   - Razones con fecha → se desbloquean ese día
   - "Nuevas" = desbloqueadas sin leer
   - La razón de hoy: la que se desbloquea hoy o, si no hay,
     la elegida por la fecha (la misma para las dos cuentas)
   - Admin edita texto + fecha de desbloqueo desde un menú
     contextual, nunca con botones permanentes en cada fila
   - Lectura en una vista propia con navegación entre razones
   ========================================== */

import '../styles/razones.css';
import { h, icon, openSheet, closeSheets, toast } from '../components/ui.js';
import { db } from '../services/db.service.js';
import { escapeHtml } from '../utils/escape.js';
import { userPrefKey } from '../utils/userStorage.js';
import { todayISO } from '../utils/format.js';
import { onContentChange } from '../services/realtime.service.js';
import { userStore } from '../stores/user.store.js';
import { renderPageHeader } from '../components/PageHeader.js';
import { reasonOfDay } from '../utils/pro-insights.js';
import { saveReasonWidget } from '../services/widgets.service.js';
import { pushOverlayHistory, finalizeOverlayClose } from '../utils/overlayHistory.js';

const FAV_KEY = () => userPrefKey('razonesFavoritas');
const READ_KEY = () => userPrefKey('razonesRead');

// Contenido por defecto (primer arranque, hasta que Admin guarde su lista)
const DEFAULT_RAZONES = [
  'Por lo lista, lo hermosa y lo increíble que eres.',
  'Por todo lo que me has enseñado y lo que me sigues enseñando cada día.',
  'Por toda la paciencia que tienes conmigo.',
  'Por lo mucho que me cuidas y te preocupas por mí.',
  'Por lo cariñosa que eres en cada momento.',
  'Por lo divertida y graciosa que eres.',
  'Por cómo me miras, como si fuera lo más especial del mundo.',
  'Porque contigo cualquier plan es el mejor plan.',
  'Por cómo haces que los días grises se vuelvan coloridos.',
  'Por tu forma de ser, única e irrepetible.',
  'No son las únicas razones pero así te obligaré a entrar de vez en cuando para ver las nuevas jsjsj',
];

const MONTHS_SHORT = [
  '',
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

// "Hoy" en España (Europe/Madrid), igual que el calendario y los ánimos.
function todayStr() {
  return todayISO();
}

function formatDate(s) {
  const [y, m, d] = (s || '').split('-');
  if (!y || !m || !d) return s || '';
  return `${parseInt(d, 10)} ${MONTHS_SHORT[parseInt(m, 10)]}`;
}

function loadJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

function loadFavs() {
  return loadJson(FAV_KEY());
}
function loadRead() {
  return loadJson(READ_KEY());
}

function saveFavs(favs) {
  try {
    localStorage.setItem(FAV_KEY(), JSON.stringify(favs));
  } catch {
    /* sin almacenamiento: queda solo en memoria */
  }
}
function saveRead(ids) {
  try {
    localStorage.setItem(READ_KEY(), JSON.stringify(ids));
  } catch {
    /* sin almacenamiento: queda solo en memoria */
  }
}

/* «01», «02»… a partir del índice 0. */
function pad2(index) {
  return String(index + 1).padStart(2, '0');
}

function excerpt(text, max = 90) {
  const clean = String(text || '').trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

export function RazonesPage() {
  const page = document.createElement('div');
  page.className = 'razones-page';

  let razones = []; // [{ id, text, date }]
  let favoritos = loadFavs(); // ids
  let readIds = loadRead(); // ids leídos
  let currentFilter = 'todas';
  let loadFailed = false;

  let reader = null; // { el, queue, pos, trigger, keyHandler }
  let rowMenu = null; // { el, trigger, cleanup }

  const isFav = id => favoritos.includes(id);

  // ==========================================
  // ESTADOS DE RAZÓN
  // ==========================================
  function reasonState(r) {
    if (r.date && r.date > todayStr()) return 'locked';
    if (r.date && !readIds.includes(r.id)) return 'new';
    return 'open';
  }
  const newCount = () => razones.filter(r => reasonState(r) === 'new').length;
  const hasDated = () => razones.some(r => !!r.date);

  // ==========================================
  // CARGA DE DATOS (db con fallback estático)
  // ==========================================
  async function loadRazones() {
    loadFailed = false;
    let raw = [];
    try {
      const r = await db.getReasons();
      if (Array.isArray(r) && r.length) raw = r;
    } catch {
      loadFailed = true;
    }

    // Normaliza y descarta basura (p. ej. objetos sin texto real que
    // renderizarían como "[object Object]")
    const normalized = raw
      .map((r, i) => {
        if (typeof r === 'string') return { id: `r${i}`, text: r.trim(), date: '' };
        return {
          id: r?.id || `r${i}`,
          text: String(r?.text || r?.reason || '').trim(),
          date: r?.date || '',
        };
      })
      .filter(r => r.text);

    // La semilla por defecto SOLO aplica la primera vez (nunca se ha
    // guardado nada). Si el Admin borra TODAS las razones, no deben
    // reaparecer al recargar.
    const everSaved = localStorage.getItem('ph.config.razones') !== null;
    if (!normalized.length && !everSaved) {
      razones = DEFAULT_RAZONES.map((text, i) => ({ id: `r${i}`, text, date: '' }));
    } else {
      razones = normalized;
    }

    // Migra favoritos guardados por índice (formato legacy) a ids
    const migrated = favoritos.map(f =>
      (typeof f === 'number' || /^\d+$/.test(String(f))) && razones[+f] ? razones[+f].id : String(f)
    );
    // Un favorito de una razón que ya no existe solo inflaría el contador.
    favoritos = [...new Set(migrated)].filter(id => razones.some(r => r.id === id));
    saveFavs(favoritos);
  }

  // ==========================================
  // FAVORITAS ENTRE DISPOSITIVOS
  // Mismo patrón que las favoritas de Series: la fila de la cuenta manda; si
  // todavía no existe, se sube la copia local (primera vez en esta cuenta).
  // ==========================================
  async function hydrateFavs() {
    const remote = await db.getRazonesFavorites().catch(() => null);
    if (Array.isArray(remote)) {
      favoritos = [...new Set(remote.map(String))].filter(id => razones.some(r => r.id === id));
      saveFavs(favoritos);
    } else if (favoritos.length) {
      db.saveRazonesFavorites(favoritos).catch(() => {
        /* sin red: queda local */
      });
    }
  }

  function pushFavs() {
    db.saveRazonesFavorites(favoritos).catch(() => {
      // La copia local manda mientras no haya conexión; el aviso es honesto
      // y no revierte el corazón que la persona acaba de tocar.
      toast('Sin conexión: el cambio quedó guardado en este dispositivo.');
    });
  }

  // ==========================================
  // RAZÓN DE HOY (protagonista única)
  // Antes había dos tarjetas que competían: una pintaba la razón con fecha de
  // hoy y la otra una razón del día elegida por la fecha. Ahora es una sola:
  // manda la razón que se desbloquea hoy; si no hay, la del día (la misma
  // para las dos cuentas) y, si todo está bloqueado, la próxima en llegar.
  // La elección sigue alimentando el widget de Android.
  // ==========================================
  function pickDaily() {
    const abiertas = razones.filter(r => reasonState(r) !== 'locked');
    const pick = reasonOfDay(abiertas, todayISO());
    if (!pick) {
      const locked = razones
        .filter(r => reasonState(r) === 'locked')
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      return locked.length
        ? { item: locked[0], locked: true, index: razones.indexOf(locked[0]) }
        : null;
    }
    const todayItem = abiertas.find(r => r.date === todayStr());
    const item = todayItem || pick.item;
    // El widget de Android conserva su selección de siempre (la elegida por
    // la fecha), aunque la tarjeta prefiera la razón que se desbloquea hoy.
    saveReasonWidget({ text: pick.item.text, date: todayISO() });
    return { item, index: razones.indexOf(item), locked: false };
  }

  function renderHero() {
    const wrap = page.querySelector('#razonDelDia');
    if (!wrap) return;
    const pick = pickDaily();

    if (!pick) {
      wrap.innerHTML = `
        <article class="razon-hero is-empty" aria-labelledby="razonHeroLabel">
          <p class="razon-hero__label" id="razonHeroLabel">La razón de hoy</p>
          <p class="razon-hero__empty">Todavía no hay ninguna razón guardada.</p>
        </article>`;
      return;
    }

    const { item, locked } = pick;
    const idx = pick.index;
    const dateText = formatDate(locked ? item.date : todayISO());

    const openBtn = h(
      'button',
      {
        class: 'razon-hero__open',
        type: 'button',
        'aria-label': locked ? 'Razón todavía bloqueada' : 'Abrir la razón de hoy',
      },
      h(
        'span',
        { class: 'razon-hero__label', id: 'razonHeroLabel' },
        locked ? 'La próxima razón' : 'La razón de hoy'
      ),
      h('span', { class: 'razon-hero__date' }, locked ? `Se desbloquea el ${dateText}` : dateText),
      h(
        'span',
        { class: 'razon-hero__text' },
        locked ? `Una razón especial llegará el ${dateText}` : item.text
      ),
      locked
        ? null
        : h(
            'span',
            { class: 'razon-hero__cta' },
            'Abrir la razón ',
            h('span', { html: icon('chev', 16), 'aria-hidden': 'true' })
          )
    );

    const card = h('article', { class: 'razon-hero' }, openBtn);
    if (!locked) card.append(favButton(item, { size: 21, className: 'razon-hero__fav' }));
    wrap.replaceChildren(card);

    openBtn.addEventListener('click', () => openReader(idx));
  }

  // ==========================================
  // LISTA
  // ==========================================
  function filteredIndexes() {
    if (currentFilter === 'favoritas') {
      return razones
        .map((r, i) => ({ r, i }))
        .filter(({ r }) => favoritos.includes(r.id))
        .map(({ i }) => i);
    }
    if (currentFilter === 'nuevas') {
      return razones
        .map((r, i) => ({ r, i }))
        .filter(({ r }) => reasonState(r) === 'new')
        .map(({ i }) => i);
    }
    return razones.map((_, i) => i);
  }

  function renderGrid() {
    const grid = page.querySelector('#razonesGrid');
    if (!grid) return;
    grid.setAttribute('aria-busy', 'false');
    const idxs = filteredIndexes();

    if (!idxs.length) {
      grid.replaceChildren(emptyFor(currentFilter));
      updateStatus(0);
      return;
    }

    const list = h('div', { class: 'razones-listbox' });
    const frag = document.createDocumentFragment();
    idxs.forEach(idx => frag.append(reasonRow(idx)));
    list.append(frag);
    grid.replaceChildren(list);
    updateStatus(idxs.length);
  }

  function updateStatus(count) {
    const status = page.querySelector('#razonesStatus');
    if (!status) return;
    const label = count === 1 ? '1 razón' : `${count} razones`;
    status.textContent = `${currentFilter === 'todas' ? 'Mostrando' : 'Mostrando en este filtro:'} ${label}.`;
  }

  function reasonRow(idx) {
    const r = razones[idx];
    const st = reasonState(r);

    if (st === 'locked') {
      return h(
        'div',
        { class: 'razon-row is-locked' },
        h(
          'div',
          { class: 'razon-row__open is-static' },
          h('span', { class: 'razon-row__num' }, pad2(idx)),
          h(
            'span',
            { class: 'razon-row__locked' },
            h(
              'span',
              { class: 'razon-row__locked-title' },
              h('span', { html: icon('lock', 15), 'aria-hidden': 'true' }),
              h('b', null, 'Razón por llegar')
            ),
            h('span', { class: 'razon-row__sub' }, `Se desbloquea el ${formatDate(r.date)}`)
          )
        )
      );
    }

    const isNew = st === 'new';
    const open = h(
      'button',
      {
        class: 'razon-row__open',
        type: 'button',
        'data-id': r.id,
        'aria-label': `Abrir razón ${idx + 1}${isNew ? ', nueva' : ''}`,
      },
      h(
        'span',
        { class: 'razon-row__num' },
        pad2(idx),
        isNew ? h('span', { class: 'razon-row__dot', 'aria-hidden': 'true' }) : null
      ),
      h('span', { class: 'razon-row__text' }, r.text)
    );
    open.addEventListener('click', () => openReader(idx));

    const actions = h('div', { class: 'razon-row__actions' }, favButton(r, { size: 19 }));

    if (userStore.isAdmin) {
      const menuBtn = h('button', {
        class: 'razon-menu-btn',
        type: 'button',
        'aria-label': `Opciones de la razón ${idx + 1}`,
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        html: icon('more', 20),
      });
      menuBtn.addEventListener('click', event => {
        event.stopPropagation();
        openRowMenu(menuBtn, r);
      });
      actions.append(menuBtn);
    }

    return h('div', { class: `razon-row${isNew ? ' is-new' : ''}` }, open, actions);
  }

  function emptyFor(filter) {
    const conf = {
      favoritas: [
        'heart',
        'Ninguna guardada todavía',
        'Cuando una razón te llegue especialmente, guárdala con el corazón y la encontrarás aquí.',
      ],
      nuevas: [
        'mail',
        'No tienes razones nuevas',
        'Cuando se desbloquee una razón nueva aparecerá aquí para que la descubras.',
      ],
      todas: [
        'spark',
        'Aún no hay razones',
        'La colección está vacía. Las razones que se añadan aparecerán aquí.',
      ],
    }[filter];
    const box = document.createElement('div');
    box.className = 'razones-empty';
    box.innerHTML = `<span class="razones-empty__ic">${icon(conf[0], 24)}</span><b>${escapeHtml(
      conf[1]
    )}</b><p>${escapeHtml(conf[2])}</p>`;

    if (filter === 'todas') {
      if (userStore.isAdmin) {
        const add = h(
          'button',
          { class: 'btn btn-primary', type: 'button' },
          'Añadir la primera razón'
        );
        add.addEventListener('click', () => openReasonEditor(null));
        box.append(add);
      }
    } else {
      const all = h(
        'button',
        { class: 'btn btn-secondary', type: 'button' },
        'Ver todas las razones'
      );
      all.addEventListener('click', () => setFilter('todas'));
      box.append(all);
    }
    return box;
  }

  // ==========================================
  // FAVORITOS
  // ==========================================
  function favButton(r, { size = 19, className = '' } = {}) {
    const on = isFav(r.id);
    const label = on ? 'Quitar de favoritas' : 'Guardar entre tus favoritas';
    const btn = h('button', {
      class: `razon-fav${className ? ` ${className}` : ''}${on ? ' is-on' : ''}`,
      type: 'button',
      'data-fav-id': r.id,
      'aria-pressed': String(on),
      'aria-label': label,
      title: label,
      html: icon('heart', size),
    });
    btn.addEventListener('click', event => {
      event.stopPropagation();
      toggleFav(r.id);
    });
    return btn;
  }

  function toggleFav(id) {
    const wasFav = favoritos.includes(id);
    favoritos = wasFav ? favoritos.filter(i => i !== id) : [...favoritos, id];
    saveFavs(favoritos);
    pushFavs();
    syncFavButtons();
    updateMeta();
    if (currentFilter === 'favoritas') renderGrid();
    toast(wasFav ? 'Eliminada de tus favoritas' : 'Guardada entre tus favoritas ♥');
  }

  function syncFavButtons() {
    document.querySelectorAll('[data-fav-id]').forEach(btn => {
      const on = favoritos.includes(btn.dataset.favId);
      const label = on ? 'Quitar de favoritas' : 'Guardar entre tus favoritas';
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', label);
      btn.title = label;
    });
  }

  // ==========================================
  // LECTURA (marca nuevas como leídas)
  // ==========================================
  function markRead(idx) {
    const r = razones[idx];
    if (!r?.date || readIds.includes(r.id)) return;
    readIds.push(r.id);
    saveRead(readIds);
    updateMeta();
    if (currentFilter === 'nuevas') {
      // En el filtro Nuevas el item debe salir de la lista → re-render
      renderGrid();
    } else {
      // Quita el punto "Nueva" del item EN SITIO (sin re-animar la lista)
      [...page.querySelectorAll('.razon-row__open[data-id]')]
        .filter(el => el.dataset.id === r.id)
        .forEach(el => {
          const row = el.closest('.razon-row');
          if (!row) return;
          row.classList.remove('is-new');
          row.querySelector('.razon-row__dot')?.remove();
        });
    }
  }

  // ==========================================
  // META / CONTADORES
  // ==========================================
  function updateMeta() {
    const meta = page.querySelector('#razonesMeta');
    if (meta) meta.textContent = `${razones.length} ${razones.length === 1 ? 'razón' : 'razones'}`;

    const total = page.querySelector('#razonesTotal');
    if (total) total.textContent = String(razones.length);

    renderTabCounts();
  }

  function renderTabCounts() {
    const tabNuevas = page.querySelector('#tabNuevas');
    const dated = hasDated();
    if (tabNuevas) {
      tabNuevas.hidden = !dated;
      const count = tabNuevas.querySelector('.razones-chip__count');
      if (count) count.textContent = newCount();
    }
    if (!dated && currentFilter === 'nuevas') {
      currentFilter = 'todas';
      syncFilterChips();
    }
    const favCount = page.querySelector('#tabFavs .razones-chip__count');
    if (favCount) favCount.textContent = favoritos.length;
  }

  function syncFilterChips() {
    page.querySelectorAll('.razones-chip').forEach(chip => {
      const on = chip.dataset.filter === currentFilter;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
  }

  function setFilter(filter) {
    currentFilter = filter;
    syncFilterChips();
    renderGrid();
  }

  // ==========================================
  // ESTADO DE CARGA / ERROR DE CONEXIÓN
  // ==========================================
  function renderLoadNote() {
    const note = page.querySelector('#razonesLoadNote');
    if (!note) return;
    if (!loadFailed) {
      note.hidden = true;
      note.replaceChildren();
      return;
    }
    note.hidden = false;
    const retry = h('button', { class: 'btn btn-secondary', type: 'button' }, 'Reintentar');
    retry.addEventListener('click', () => reloadAll(retry));
    note.replaceChildren(
      h('span', null, 'No se pudieron actualizar las razones. Se muestra lo último guardado.'),
      retry
    );
  }

  async function reloadAll(button) {
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    }
    try {
      await loadRazones();
      await hydrateFavs();
      renderAll();
      if (!loadFailed) toast('Razones actualizadas');
    } finally {
      if (button?.isConnected) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }
  }

  function renderSkeleton() {
    const wrap = page.querySelector('#razonDelDia');
    if (wrap)
      wrap.innerHTML = '<div class="razon-hero razon-hero--skeleton" aria-hidden="true"></div>';
    const grid = page.querySelector('#razonesGrid');
    if (grid) {
      grid.setAttribute('aria-busy', 'true');
      grid.innerHTML = `<div class="razones-listbox razones-listbox--skeleton" aria-hidden="true">${'<div class="razon-skel"></div>'.repeat(5)}</div><span class="sr-only">Cargando razones…</span>`;
    }
  }

  // ==========================================
  // VISTA DE LECTURA
  // ==========================================
  function buildReader() {
    const el = document.createElement('div');
    el.className = 'razon-reader';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'razonReaderPos');
    el.innerHTML = `
      <header class="razon-reader__bar">
        <button type="button" class="razon-reader__back" data-reader-back aria-label="Volver a la lista">
          ${icon('chevron-left', 22)}
        </button>
        <p class="razon-reader__pos" id="razonReaderPos" aria-live="polite"></p>
        ${
          userStore.isAdmin
            ? `<button type="button" class="razon-reader__menu" data-reader-menu aria-label="Opciones de la razón" aria-haspopup="menu">${icon(
                'more',
                20
              )}</button>`
            : '<span class="razon-reader__spacer" aria-hidden="true"></span>'
        }
      </header>
      <div class="razon-reader__scroll">
        <article class="razon-reader__card">
          <p class="razon-reader__kicker">Una de mis razones</p>
          <blockquote class="razon-reader__quote">
            <span class="razon-reader__mark" aria-hidden="true">&ldquo;</span>
            <p data-reader-text></p>
          </blockquote>
          <p class="razon-reader__meta" data-reader-meta hidden></p>
          <div class="razon-reader__actions" data-reader-actions></div>
        </article>
      </div>
      <nav class="razon-reader__nav" aria-label="Navegar entre razones">
        <button type="button" class="razon-reader__nav-btn" data-reader-prev>
          ${icon('chevron-left', 18)}<span>Anterior</span>
        </button>
        <span class="razon-reader__count" data-reader-count></span>
        <button type="button" class="razon-reader__nav-btn" data-reader-next>
          <span>Siguiente</span>${icon('chevron-right', 18)}
        </button>
      </nav>`;
    return el;
  }

  function paintReader({ animate = false } = {}) {
    if (!reader) return;
    const idx = reader.queue[reader.pos];
    const r = razones[idx];
    if (!r || reasonState(r) === 'locked') {
      closeReader({ restoreFocus: false });
      return;
    }
    markRead(idx);

    const el = reader.el;
    const num = pad2(idx);
    const total = String(razones.length).padStart(2, '0');

    el.querySelector('#razonReaderPos').textContent = `Razón ${num} de ${total}`;
    el.querySelector('[data-reader-text]').textContent = r.text;

    const meta = el.querySelector('[data-reader-meta]');
    if (r.date) {
      meta.hidden = false;
      meta.innerHTML = `${icon('calendar', 14)}<span>Se desbloqueó el ${escapeHtml(formatDate(r.date))}</span>`;
    } else {
      meta.hidden = true;
      meta.replaceChildren();
    }

    const actions = el.querySelector('[data-reader-actions]');
    const copy = h('button', { class: 'razon-reader__copy', type: 'button' }, 'Copiar');
    copy.addEventListener('click', () => copyText(r.text));
    actions.replaceChildren(favButton(r, { size: 22, className: 'razon-reader__fav' }), copy);

    el.querySelector('[data-reader-prev]').disabled = reader.pos <= 0;
    el.querySelector('[data-reader-next]').disabled = reader.pos >= reader.queue.length - 1;
    el.querySelector('[data-reader-count]').textContent = `${num} / ${total}`;

    if (animate) {
      const card = el.querySelector('.razon-reader__card');
      card.classList.remove('is-in');
      void card.offsetWidth;
      card.classList.add('is-in');
      el.querySelector('.razon-reader__scroll').scrollTop = 0;
    }
  }

  function readerQueueFor(idx, queue) {
    let list = (Array.isArray(queue) ? queue : filteredIndexes()).filter(
      i => reasonState(razones[i]) !== 'locked'
    );
    if (!list.includes(idx)) {
      list = razones.map((_, i) => i).filter(i => reasonState(razones[i]) !== 'locked');
    }
    return list;
  }

  function openReader(idx, queue) {
    const r = razones[idx];
    if (!r) return;
    if (reasonState(r) === 'locked') {
      toast(`Se desbloquea el ${formatDate(r.date)}`);
      return;
    }
    const list = readerQueueFor(idx, queue);
    if (!list.length) return;

    if (reader) closeReader({ restoreFocus: false });

    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = buildReader();
    document.body.append(el);

    const keyHandler = event => readerKeys(event);
    document.addEventListener('keydown', keyHandler);

    reader = { el, queue: list, pos: Math.max(0, list.indexOf(idx)), trigger, keyHandler };

    el.querySelector('[data-reader-back]').addEventListener('click', () => closeReader());
    el.querySelector('[data-reader-prev]').addEventListener('click', () => goReader(-1));
    el.querySelector('[data-reader-next]').addEventListener('click', () => goReader(1));
    el.querySelector('[data-reader-menu]')?.addEventListener('click', event => {
      const current = razones[reader.queue[reader.pos]];
      if (current) openRowMenu(event.currentTarget, current);
    });

    // El botón Atrás de Android cierra la lectura, no la pantalla.
    pushOverlayHistory(closeReader);
    paintReader();
    el.querySelector('[data-reader-back]')?.focus({ preventScroll: true });
  }

  function closeReader({ restoreFocus = true } = {}) {
    if (!reader) return;
    const { el, trigger, keyHandler } = reader;
    reader = null;
    closeRowMenu();
    document.removeEventListener('keydown', keyHandler);
    el.remove();
    finalizeOverlayClose(closeReader);
    if (restoreFocus) {
      const target =
        trigger && trigger.isConnected ? trigger : page.querySelector('.razon-row__open[data-id]');
      target?.focus?.({ preventScroll: true });
    }
  }

  function goReader(delta) {
    if (!reader) return;
    const next = reader.pos + delta;
    if (next < 0 || next >= reader.queue.length) return;
    reader.pos = next;
    paintReader({ animate: true });
  }

  function readerKeys(event) {
    if (!reader) return;
    // Una hoja abierta encima (editor, opciones) o un menú desplegable
    // gestionan sus propias teclas.
    if (rowMenu || document.querySelector('.overlay')) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeReader();
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goReader(1);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goReader(-1);
      return;
    }
    if (event.key !== 'Tab') return;

    const items = [...reader.el.querySelectorAll('button:not([disabled])')].filter(
      node => node.offsetParent !== null
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!reader.el.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  async function copyText(text) {
    const done = () => toast('Razón copiada');
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? done() : toast('No se pudo copiar');
      } catch {
        toast('No se pudo copiar');
      }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  // ==========================================
  // MENÚ CONTEXTUAL (solo administración)
  // En escritorio, desplegable anclado al botón; en móvil, hoja inferior
  // con el mismo patrón que el resto de PersonalHub.
  // ==========================================
  function openRowMenu(trigger, reason) {
    if (!userStore.isAdmin) return;
    closeRowMenu();
    trigger.setAttribute('aria-expanded', 'true');

    if (!window.matchMedia('(min-width: 768px)').matches) {
      openRowActionsSheet(trigger, reason);
      return;
    }

    const menu = h('div', {
      class: 'razon-menu',
      role: 'menu',
      'aria-label': 'Opciones de la razón',
    });
    const edit = h('button', { class: 'razon-menu__item', type: 'button', role: 'menuitem' });
    edit.innerHTML = `${icon('edit', 18)}<span>Editar razón</span>`;
    const del = h('button', {
      class: 'razon-menu__item is-danger',
      type: 'button',
      role: 'menuitem',
    });
    del.innerHTML = `${icon('trash', 18)}<span>Eliminar razón</span>`;
    menu.append(edit, del);
    document.body.append(menu);

    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    let left = rect.right - width;
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - height - gap);
    }
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    const onPointerDown = event => {
      if (menu.contains(event.target) || trigger.contains(event.target)) return;
      closeRowMenu();
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRowMenu({ restoreFocus: true });
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const items = [...menu.querySelectorAll('.razon-menu__item')];
      const at = items.indexOf(document.activeElement);
      const next =
        event.key === 'ArrowDown'
          ? (at + 1 + items.length) % items.length
          : (at - 1 + items.length) % items.length;
      items[next]?.focus();
    };
    const onScroll = event => {
      if (!menu.contains(event.target)) closeRowMenu();
    };
    const onResize = () => closeRowMenu();

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);

    rowMenu = {
      el: menu,
      trigger,
      cleanup: () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('scroll', onScroll, true);
        window.removeEventListener('resize', onResize);
      },
    };

    edit.addEventListener('click', () => {
      closeRowMenu();
      openReasonEditor(reason);
    });
    del.addEventListener('click', () => {
      closeRowMenu();
      openDeleteConfirm(reason);
    });
    edit.focus({ preventScroll: true });
  }

  function closeRowMenu({ restoreFocus = false } = {}) {
    if (!rowMenu) return;
    const { el, trigger, cleanup } = rowMenu;
    rowMenu = null;
    cleanup();
    el.remove();
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
  }

  function openRowActionsSheet(trigger, reason) {
    trigger.setAttribute('aria-expanded', 'false');
    openSheet('Opciones de la razón', () => {
      const view = h('div', { class: 'razon-sheet-view' });
      const list = h('div', { class: 'razon-sheet-actions' });
      const edit = h('button', { class: 'razon-sheet-action', type: 'button' });
      edit.innerHTML = `${icon('edit', 20)}<span>Editar razón</span>`;
      edit.addEventListener('click', () => {
        swapSheetView(view, buildReasonForm(reason), 'Editar razón');
      });
      const del = h('button', { class: 'razon-sheet-action is-danger', type: 'button' });
      del.innerHTML = `${icon('trash', 20)}<span>Eliminar razón</span>`;
      del.addEventListener('click', () => {
        swapSheetView(view, buildDeleteConfirm(reason), 'Eliminar razón');
      });
      list.append(edit, del);
      view.append(list);
      return view;
    });
  }

  function swapSheetView(view, node, title) {
    const sheet = view.closest('.sheet');
    const heading = sheet?.querySelector('.sheet-head h2');
    if (heading && title) heading.textContent = title;
    view.replaceChildren(node);
    sheet?.scrollTo?.({ top: 0 });
  }

  // ==========================================
  // GESTIÓN (ADMIN): crear, editar, eliminar
  // ==========================================
  function openReasonEditor(reasonToEdit = null) {
    if (!userStore.isAdmin) return;
    openSheet(reasonToEdit ? 'Editar razón' : 'Nueva razón', () => buildReasonForm(reasonToEdit));
  }

  function openDeleteConfirm(reason) {
    if (!userStore.isAdmin) return;
    openSheet('Eliminar razón', () => buildDeleteConfirm(reason));
  }

  function buildDeleteConfirm(reason) {
    const wrap = h('div', { class: 'razon-confirm' });
    wrap.innerHTML = `<p>Esta razón se eliminará de la colección para siempre.</p><blockquote>${escapeHtml(
      excerpt(reason.text, 120)
    )}</blockquote>`;
    const actions = h('div', { class: 'razon-confirm__actions' });
    const cancel = h('button', { class: 'btn btn-secondary', type: 'button' }, 'Cancelar');
    cancel.addEventListener('click', closeSheets);
    const del = h('button', { class: 'btn btn-danger', type: 'button' }, 'Eliminar razón');
    del.addEventListener('click', () => deleteReason(reason, del));
    actions.append(cancel, del);
    wrap.append(actions);
    return wrap;
  }

  function buildReasonForm(reasonToEdit = null) {
    const isNew = !reasonToEdit;
    const body = document.createElement('div');
    body.className = 'ow-editor-form razon-editor-form';
    body.innerHTML = `
      <div class="ow-form-field">
        <label for="razonText">Texto de la razón</label>
        <textarea id="razonText" rows="4" placeholder="Por tu sonrisa, por cómo me cuidas…" required>${escapeHtml(
          reasonToEdit?.text || ''
        )}</textarea>
        <p class="razon-form__error" id="razonTextError" role="alert" hidden>Escribe el texto de la razón.</p>
      </div>
      <div class="ow-form-field">
        <label for="razonDate">Fecha de desbloqueo <span class="razon-form__optional">(opcional)</span></label>
        <input type="date" id="razonDate" value="${escapeHtml(reasonToEdit?.date || '')}" />
        <small>Si la dejas vacía, la razón estará disponible de inmediato. Con una fecha futura aparecerá bloqueada hasta ese día.</small>
      </div>
      <p class="razon-form__error" id="razonSaveError" role="alert" hidden></p>
      <div class="ow-editor-actions">
        <button type="button" class="btn btn-secondary" id="razonCancelBtn">Cancelar</button>
        <button type="button" class="btn btn-primary" id="razonSaveBtn">${
          isNew ? 'Guardar razón' : 'Guardar cambios'
        }</button>
      </div>`;

    const textarea = body.querySelector('#razonText');
    const dateInput = body.querySelector('#razonDate');
    const saveBtn = body.querySelector('#razonSaveBtn');
    const cancelBtn = body.querySelector('#razonCancelBtn');
    const textError = body.querySelector('#razonTextError');
    const saveError = body.querySelector('#razonSaveError');
    let saving = false;

    cancelBtn.addEventListener('click', () => {
      if (!saving) closeSheets();
    });
    textarea.addEventListener('input', () => {
      if (textarea.value.trim()) textError.hidden = true;
    });

    saveBtn.addEventListener('click', async () => {
      if (saving) return;
      const text = textarea.value.trim();
      const date = dateInput.value;
      textError.hidden = true;
      saveError.hidden = true;

      if (!text) {
        textError.hidden = false;
        textarea.focus();
        return;
      }

      const id =
        reasonToEdit?.id || 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const updatedReason = { id, text, date };

      const nextRazones = [...razones];
      if (isNew) {
        nextRazones.push(updatedReason);
      } else {
        const idx = nextRazones.findIndex(x => x.id === id);
        if (idx >= 0) nextRazones[idx] = updatedReason;
        else nextRazones.push(updatedReason);
      }

      saving = true;
      const originalLabel = saveBtn.textContent;
      saveBtn.disabled = true;
      cancelBtn.disabled = true;
      saveBtn.setAttribute('aria-busy', 'true');
      saveBtn.textContent = 'Guardando…';

      try {
        await db.saveReasons(nextRazones);
        razones = nextRazones;
        saving = false;
        closeSheets();
        renderAll();
        if (reader) {
          const current = razones[reader.queue[reader.pos]];
          if (!current || reasonState(current) === 'locked') closeReader({ restoreFocus: false });
          else paintReader();
        }
        toast(isNew ? 'Razón añadida' : 'Razón actualizada');
      } catch {
        // La hoja sigue abierta con lo escrito: no se pierde el texto.
        saveError.hidden = false;
        saveError.textContent = 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.';
        toast('No se pudo guardar la razón');
      } finally {
        saving = false;
        if (saveBtn.isConnected) {
          saveBtn.disabled = false;
          cancelBtn.disabled = false;
          saveBtn.removeAttribute('aria-busy');
          saveBtn.textContent = originalLabel;
        }
      }
    });

    // Al abrir una razón nueva, el teclado va directo al texto.
    requestAnimationFrame(() => {
      if (textarea.isConnected) textarea.focus({ preventScroll: true });
    });
    return body;
  }

  async function deleteReason(reason, button) {
    if (!userStore.isAdmin || !reason) return;
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Eliminando…';
    }
    try {
      const nextRazones = razones.filter(x => x.id !== reason.id);
      await db.saveReasons(nextRazones);
      razones = nextRazones;
      favoritos = favoritos.filter(id => id !== reason.id);
      saveFavs(favoritos);
      readIds = readIds.filter(id => id !== reason.id);
      saveRead(readIds);
      pushFavs();
      closeSheets();
      if (reader) closeReader({ restoreFocus: false });
      renderAll();
      toast('Razón eliminada');
    } catch {
      toast('No se pudo eliminar la razón');
      if (button?.isConnected) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.textContent = 'Eliminar razón';
      }
    }
  }

  // ==========================================
  // RAZÓN ALEATORIA (botón de destellos)
  // ==========================================
  function openRandom() {
    const unlocked = razones.map((_, i) => i).filter(i => reasonState(razones[i]) !== 'locked');
    if (!unlocked.length) {
      toast(razones.length ? 'Todavía no hay razones desbloqueadas' : 'Aún no hay razones');
      return;
    }
    openReader(unlocked[Math.floor(Math.random() * unlocked.length)], unlocked);
  }

  // ==========================================
  // RENDER
  // ==========================================
  page.innerHTML = `
    ${renderPageHeader({
      title: 'Razones',
      subtitleId: 'razonesMeta',
      actionsClassName: 'head-actions razones-head-actions',
      actions: `
        ${
          userStore.isAdmin
            ? `<button type="button" class="razones-admin-btn" id="newRazonBtn" aria-label="Añadir razón">${icon(
                'plus',
                16
              )}<span class="razones-admin-btn__label">Añadir razón</span></button>`
            : ''
        }
        <button type="button" class="icon-btn razon-random-btn" id="randomBtn" aria-label="Abrir una razón al azar" title="Razón al azar">${icon(
          'spark',
          19
        )}</button>
      `,
    })}

    <section id="razonDelDia" class="razon-hero-slot" aria-labelledby="razonHeroLabel"></section>

    <div class="razones-collection">
      <div class="razones-collection__head">
        <h2 class="razones-collection__title">Todas nuestras razones</h2>
        <span class="razones-collection__count" id="razonesTotal">0</span>
      </div>

      <div class="razones-seg" role="group" aria-label="Filtrar razones">
        <button type="button" class="razones-chip is-active" data-filter="todas" aria-pressed="true">Todas</button>
        <button type="button" class="razones-chip" data-filter="nuevas" aria-pressed="false" id="tabNuevas" hidden>Nuevas <span class="razones-chip__count">0</span></button>
        <button type="button" class="razones-chip" data-filter="favoritas" aria-pressed="false" id="tabFavs">Favoritas <span class="razones-chip__count">0</span></button>
      </div>

      <p class="razones-note" id="razonesLoadNote" role="status" hidden></p>
      <section id="razonesGrid"></section>
      <p class="sr-only" id="razonesStatus" role="status" aria-live="polite"></p>
    </div>
  `;

  // ==========================================
  // EVENTOS
  // ==========================================
  page.querySelectorAll('.razones-chip').forEach(chip => {
    chip.addEventListener('click', () => setFilter(chip.dataset.filter));
  });

  page.querySelector('#randomBtn').addEventListener('click', openRandom);
  page.querySelector('#newRazonBtn')?.addEventListener('click', () => openReasonEditor(null));

  function renderAll() {
    updateMeta();
    renderHero();
    renderGrid();
    renderLoadNote();
  }

  // Carga de datos y primer render
  renderSkeleton();
  loadRazones()
    .catch(() => {
      razones = DEFAULT_RAZONES.map((text, i) => ({ id: `r${i}`, text, date: '' }));
    })
    .then(hydrateFavs)
    .then(renderAll);

  // Tiempo real: si el Admin edita las razones, se recargan al instante.
  // (Si hay una lectura o una hoja abierta, no se interrumpe.)
  const offContent = onContentChange(['razones'], async () => {
    if (reader || document.querySelector('.overlay')) return;
    await loadRazones();
    renderAll();
  });

  page.cleanup = () => {
    offContent();
    closeRowMenu();
    closeReader({ restoreFocus: false });
    closeSheets();
  };

  return page;
}
