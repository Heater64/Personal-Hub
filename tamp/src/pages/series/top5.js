/* ==========================================
   Videoteca Tamp — Top 5
   Rankings personales, clasificación conjunta y coincidencias.
   ========================================== */

import { escapeHtml } from '../../utils/escape.js';
import { icon, openSheet, closeSheets } from '../../components/ui.js';
import { showToast } from '../../components/Toast.js';
import { state, catalogById } from './store.js';
import { savePodioAndSync } from '../../services/seriesData.js';

const KEY_FOR = { series: 'series', movies: 'movies' };
const TYPE_FOR = { series: 'serie', movies: 'pelicula' };

function sorted(list) {
  const seen = new Set();
  const unique = [];
  [...(Array.isArray(list) ? list : [])]
    .sort((a, b) => Number(a.position) - Number(b.position))
    .forEach(entry => {
      if (!entry?.itemId || seen.has(String(entry.itemId)) || unique.length >= 5) return;
      seen.add(String(entry.itemId));
      unique.push({ ...entry, position: unique.length + 1 });
    });
  return unique;
}

function resolveEntry(entry) {
  const item = catalogById(entry.itemId);
  return {
    id: entry.itemId,
    titulo: item?.titulo || entry.titulo || 'Sin título',
    portada: item?.portada || entry.portada || item?.banner || '',
    anio: item?.anio || entry.anio || '',
    tipo: item?.tipo || TYPE_FOR[state.topTipo],
    exists: !!item
  };
}

function posterHTML(item, className) {
  return `<span class="${className}" aria-hidden="true">${item.portada
    ? `<img src="${escapeHtml(item.portada)}" alt="" loading="lazy">`
    : icon('film', 18)}</span>`;
}

function metaText(item) {
  const year = String(item.anio || '').match(/\d{4}/)?.[0];
  const kind = item.tipo === 'pelicula' ? 'Película' : 'Serie';
  return year ? `${kind} · ${year}` : kind;
}

function jointFor(type) {
  const mine = sorted(state.podio[type]);
  const theirs = sorted(state.partnerPodio?.[type]);
  if (!mine.length || !theirs.length) return [];
  const scores = new Map();
  const entries = new Map();
  // Reglas conservadas: 5, 4, 3, 2 y 1 punto por puesto; los empates
  // conservan el orden estable de la primera aparición en los rankings.
  [mine, theirs].forEach(list => {
    list.forEach(entry => {
      if (!entry?.itemId) return;
      const points = 6 - Number(entry.position);
      scores.set(entry.itemId, (scores.get(entry.itemId) || 0) + points);
      if (!entries.has(entry.itemId)) entries.set(entry.itemId, entry);
    });
  });
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([itemId, points], index) => ({ ...entries.get(itemId), itemId, position: index + 1, points }));
}

function commonFor(type) {
  const mine = sorted(state.podio[type]);
  const minePositions = new Map(mine.map(entry => [String(entry.itemId), entry.position]));
  const theirEntries = sorted(state.partnerPodio?.[type]);
  const theirPositions = new Map(theirEntries.map(entry => [String(entry.itemId), entry.position]));
  return mine
    .filter(entry => theirPositions.has(String(entry.itemId)))
    .map(entry => ({
      ...resolveEntry(entry),
      myPosition: minePositions.get(String(entry.itemId)),
      theirPosition: theirPositions.get(String(entry.itemId))
    }));
}

function partnerMessage() {
  if (!state.partner) return 'Cuando se conecte la segunda cuenta, podréis comparar vuestros favoritos.';
  if (state.partnerError === 'sin-permiso') return 'El Top 5 de la otra cuenta todavía no está disponible. Tu ranking sigue guardándose con normalidad.';
  if (state.partnerError === 'sin-red') return 'No se pudo cargar el otro ranking. Comprueba la conexión e inténtalo de nuevo.';
  return `${state.partner.name} todavía no ha creado un ranking para este tipo.`;
}

function rankingRows(list, { emptyTitle, emptyText, canCreate = false } = {}) {
  if (!list.length) {
    return `<div class="sx-rank-empty">
      <span class="sx-rank-empty-icon">${icon('film', 18)}</span>
      <div><strong>${escapeHtml(emptyTitle || 'Aún no hay títulos')}</strong><p>${escapeHtml(emptyText || '')}</p></div>
      ${canCreate ? '<button type="button" class="sx-link" data-edit-top>Crear ranking</button>' : ''}
    </div>`;
  }
  return `<ol class="sx-rank">
    ${list.map((entry, index) => {
      const item = resolveEntry(entry);
      const first = index === 0;
      return `<li class="sx-rank-row${first ? ' is-first' : ''}">
        <button type="button" class="sx-rank-open" ${item.exists ? `data-open="${escapeHtml(item.id)}" aria-label="Abrir ${escapeHtml(item.titulo)}, puesto ${index + 1}"` : 'disabled'}>
          <span class="sx-rank-pos" aria-label="Puesto ${index + 1}">${String(index + 1).padStart(2, '0')}</span>
          ${posterHTML(item, 'sx-rank-poster')}
          <span class="sx-rank-copy">
            ${first ? '<span class="sx-rank-favorite">Favorita nº 1</span>' : ''}
            <strong class="sx-rank-name">${escapeHtml(item.titulo)}</strong>
            <span class="sx-rank-meta">${escapeHtml(metaText(item))}</span>
          </span>
        </button>
      </li>`;
    }).join('')}
  </ol>`;
}

function personalPanel({ title, owner, list, emptyTitle, emptyText, canEdit = false }) {
  return `<section class="sx-personal-panel" aria-label="${escapeHtml(title)}">
    <header class="sx-personal-head">
      <div><p class="sx-personal-owner">${escapeHtml(owner)}</p><h2>${escapeHtml(title)}</h2></div>
      <span class="sx-rank-count">${list.length} de 5</span>
      ${canEdit && list.length ? '<button type="button" class="sx-btn sx-btn--compact" data-edit-top>Editar</button>' : ''}
    </header>
    ${rankingRows(list, { emptyTitle, emptyText, canCreate: canEdit })}
  </section>`;
}

function jointHTML(list) {
  if (!state.partner || state.partnerError || !state.partnerPodio) {
    return `<div class="sx-top5-status"><span class="sx-top5-status-icon">${icon('user', 18)}</span><p>${escapeHtml(partnerMessage())}</p></div>`;
  }
  if (!list.length) {
    return `<div class="sx-top5-status"><span class="sx-top5-status-icon">${icon('star', 18)}</span><p>El conjunto aparecerá cuando los dos tengáis títulos en este ranking.</p></div>`;
  }
  return `<ol class="sx-joint-grid" aria-label="Clasificación conjunta">
    ${list.map((entry, index) => {
      const item = resolveEntry(entry);
      return `<li class="sx-joint-item">
        <button type="button" class="sx-joint-open" ${item.exists ? `data-open="${escapeHtml(item.id)}" aria-label="Abrir ${escapeHtml(item.titulo)}, puesto ${index + 1}"` : 'disabled'}>
          <span class="sx-joint-poster-wrap">${posterHTML(item, 'sx-joint-poster')}<span class="sx-joint-number">${index + 1}</span></span>
          <strong>${escapeHtml(item.titulo)}</strong><span class="sx-joint-meta">${escapeHtml(metaText(item))}</span>
        </button>
      </li>`;
    }).join('')}
  </ol>`;
}

function commonHTML(list, hasBoth) {
  if (!hasBoth) {
    return `<div class="sx-top5-status sx-top5-status--common"><p>${escapeHtml(partnerMessage())}</p></div>`;
  }
  if (!list.length) return '<p class="sx-common-empty">Todavía no coincidís en ningún título.</p>';
  return `<ul class="sx-common-list">
    ${list.map(item => `<li>
      <button type="button" class="sx-common-open" data-open-common="${escapeHtml(item.id)}" aria-label="Abrir ${escapeHtml(item.titulo)}">
        ${posterHTML(item, 'sx-common-poster')}
        <span class="sx-common-copy"><strong>${escapeHtml(item.titulo)}</strong><span>Tu posición: ${item.myPosition} · Su posición: ${item.theirPosition}</span></span>
        ${icon('chevron-right', 16)}
      </button>
    </li>`).join('')}
  </ul>`;
}

function commonPendingMessage(mine, theirs) {
  if (!state.partner || state.partnerError) return partnerMessage();
  if (!mine.length) return 'Crea tu ranking para descubrir qué favoritos compartís.';
  if (!theirs.length) return `${state.partner.name} aún no ha creado un ranking de este tipo.`;
  return 'Cuando estén los dos rankings, aquí veréis qué favoritos compartís.';
}

function bindOpenRows(root, ctx) {
  root.querySelectorAll('[data-open]').forEach(row => {
    row.addEventListener('click', () => ctx.openDetail(row.dataset.open));
  });
}

export function renderTop5(root, ctx) {
  const key = KEY_FOR[state.topTipo] || 'series';
  const mine = sorted(state.podio[key]);
  const theirs = sorted(state.partnerPodio?.[key]);
  const joint = jointFor(key);
  const common = commonFor(key);
  const bothReady = !!state.partner && !state.partnerError && !!state.partnerPodio;
  const comparisonReady = bothReady && mine.length > 0 && theirs.length > 0;
  const contentType = key === 'series' ? 'series' : 'películas';

  root.innerHTML = `<div class="sx-top5">
    <header class="sx-top5-head">
      <div><h1>Top 5</h1><p>Nuestras historias favoritas</p></div>
      <div class="sx-top5-segment" role="group" aria-label="Tipo de ranking">
        <button type="button" class="${key === 'series' ? 'is-on' : ''}" aria-pressed="${key === 'series'}" data-top-tipo="series">Series</button>
        <button type="button" class="${key === 'movies' ? 'is-on' : ''}" aria-pressed="${key === 'movies'}" data-top-tipo="movies">Películas</button>
      </div>
    </header>
    <div class="sx-series-nav" data-series-nav></div>

    <section class="sx-top5-section" aria-labelledby="sx-personal-title">
      <div class="sx-top5-section-head"><div><p class="sx-top5-eyebrow">Vuestros rankings</p><h2 id="sx-personal-title">Cada uno elige sus favoritos</h2></div></div>
      <div class="sx-personal-grid">
        ${personalPanel({ title: 'Mi Top 5', owner: 'Tu selección', list: mine, canEdit: true,
          emptyTitle: 'Crea tu Top 5', emptyText: `Elige tus ${contentType} favoritas y ordénalas a tu manera.` })}
        ${personalPanel({ title: 'Su Top 5', owner: state.partner?.name || 'La otra cuenta', list: theirs,
          emptyTitle: 'Aún no hay ranking', emptyText: partnerMessage() })}
      </div>
    </section>

    <section class="sx-top5-section sx-top5-joint" aria-labelledby="sx-joint-title">
      <header class="sx-top5-section-head"><div><p class="sx-top5-eyebrow">Una clasificación compartida</p><h2 id="sx-joint-title">Top 5 conjunto</h2><p>Vuestros favoritos en una sola clasificación.</p></div></header>
      ${jointHTML(joint)}
    </section>

    <section class="sx-top5-section sx-top5-common" aria-labelledby="sx-common-title">
      <header class="sx-top5-section-head"><div><p class="sx-top5-eyebrow">Coincidencias reales</p><h2 id="sx-common-title">Gustos en común</h2><p>${comparisonReady ? `${common.length} ${common.length === 1 ? 'título aparece' : 'títulos aparecen'} en ambos rankings.` : commonPendingMessage(mine, theirs)}</p></div>${comparisonReady ? `<span class="sx-section-count" aria-label="${common.length} coincidencias">${common.length}</span>` : ''}</header>
      ${comparisonReady ? commonHTML(common, true) : ''}
    </section>
  </div>`;

  root.querySelectorAll('[data-top-tipo]').forEach(button => {
    button.addEventListener('click', () => {
      state.topTipo = button.dataset.topTipo === 'movies' ? 'movies' : 'series';
      const tabs = root.querySelector('.sx-series-nav .sx-tabs');
      renderTop5(root, ctx);
      if (tabs) root.querySelector('[data-series-nav]')?.append(tabs);
    });
  });
  root.querySelectorAll('[data-edit-top]').forEach(button => button.addEventListener('click', () => openTop5Editor(ctx)));
  bindOpenRows(root, ctx);
  root.querySelectorAll('[data-open-common]').forEach(button => {
    button.addEventListener('click', () => ctx.openDetail(button.dataset.openCommon));
  });
}

function openTop5Editor(ctx) {
  const key = KEY_FOR[state.topTipo] || 'series';
  const tipo = TYPE_FOR[key];
  const catalog = state.catalog.filter(item => item.tipo === tipo);
  let items = sorted(state.podio[key]).map(entry => ({ ...entry }));
  const initialOrder = items.map(entry => String(entry.itemId)).join('|');
  let query = '';
  let saving = false;
  let saved = false;
  let discardConfirmed = false;
  let focusBeforeDiscard = null;

  const overlay = openSheet(items.length ? 'Editar mi Top 5' : 'Crear mi Top 5', sheet => {
    const wrap = document.createElement('div');
    wrap.className = 'sx-top5-editor';
    wrap.innerHTML = `<p class="sx-top5-editor-intro">Selecciona y ordena tus títulos favoritos.</p>
      <div class="sx-top5-editor-progress"><strong data-top5-count>0 de 5</strong><span>Solo se guarda en tu cuenta.</span></div>
      <ol class="sx-top5-slots" data-top5-list aria-label="Tus posiciones"></ol>
      <label class="sx-top5-search"><span class="sr-only">Buscar en Biblioteca</span><span class="sx-top5-search-icon">${icon('search', 18)}</span><input type="search" data-top5-search placeholder="Buscar ${tipo === 'serie' ? 'una serie' : 'una película'} en Biblioteca…" autocomplete="off"></label>
      <div class="sx-top5-results-head"><strong>Desde Biblioteca</strong><span data-top5-available></span></div>
      <ul class="sx-top5-results" data-top5-results></ul>
      <p class="sx-top5-error" data-top5-error role="alert" hidden></p>
      <div class="sx-top5-discard" data-top5-discard role="status" aria-live="polite" hidden><div><strong>¿Descartar los cambios?</strong><p>El ranking volverá a su estado anterior.</p></div><button type="button" class="sx-btn sx-btn--compact" data-top5-keep>Seguir editando</button><button type="button" class="sx-btn sx-btn--compact sx-btn--primary" data-top5-discard-confirm>Descartar</button></div>
      <div class="sx-top5-editor-actions"><button type="button" class="sx-btn" data-top5-cancel>Cancelar</button><button type="button" class="sx-btn sx-btn--primary" data-top5-save>Guardar ranking</button></div>`;
    sheet.append(wrap);
  }, null, () => {
    if (saving) return false;
    if (saved || discardConfirmed || items.map(entry => String(entry.itemId)).join('|') === initialOrder) return true;
    const prompt = overlay?.querySelector('[data-top5-discard]');
    if (prompt) {
      focusBeforeDiscard = document.activeElement;
      prompt.hidden = false;
      prompt.querySelector('[data-top5-keep]')?.focus({ preventScroll: true });
    }
    return false;
  });

  if (!overlay) return;
  overlay.querySelector('.sheet')?.classList.add('sx-sheet--top5');
  const listHost = overlay.querySelector('[data-top5-list]');
  const search = overlay.querySelector('[data-top5-search]');
  const resultsHost = overlay.querySelector('[data-top5-results]');
  const saveButton = overlay.querySelector('[data-top5-save]');
  const errorHost = overlay.querySelector('[data-top5-error]');
  const discardPrompt = overlay.querySelector('[data-top5-discard]');

  const paint = () => {
    const used = new Set(items.map(entry => String(entry.itemId)));
    const filtered = catalog.filter(item => !used.has(String(item.id)) &&
      String(item.titulo || '').toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')));
    overlay.querySelector('[data-top5-count]').textContent = `${items.length} de 5`;
    overlay.querySelector('[data-top5-available]').textContent = `${5 - items.length} ${5 - items.length === 1 ? 'posición libre' : 'posiciones libres'}`;
    listHost.innerHTML = Array.from({ length: 5 }, (_, index) => {
      const entry = items[index];
      const item = entry ? catalogById(entry.itemId) : null;
      if (!entry) return `<li class="sx-top5-slot is-empty"><span class="sx-top5-slot-number">${index + 1}</span><span>Posición disponible</span></li>`;
      const resolved = resolveEntry(entry);
      return `<li class="sx-top5-slot" data-index="${index}"><span class="sx-top5-slot-number">${index + 1}</span>${posterHTML(resolved, 'sx-top5-slot-poster')}<strong title="${escapeHtml(item?.titulo || entry.titulo || '')}">${escapeHtml(item?.titulo || entry.titulo || 'Sin título')}</strong>
        <div class="sx-top5-slot-actions"><button type="button" class="sx-mini" data-move="up" aria-label="Subir ${escapeHtml(item?.titulo || '')}" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" class="sx-mini" data-move="down" aria-label="Bajar ${escapeHtml(item?.titulo || '')}" ${index === items.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="sx-mini" data-remove aria-label="Quitar ${escapeHtml(item?.titulo || '')}">${icon('x', 15)}</button></div>
      </li>`;
    }).join('');

    resultsHost.innerHTML = filtered.length
      ? filtered.map(item => `<li><span class="sx-top5-result-poster">${item.portada ? `<img src="${escapeHtml(item.portada)}" alt="" loading="lazy">` : icon('film', 16)}</span><span class="sx-top5-result-copy"><strong>${escapeHtml(item.titulo || 'Sin título')}</strong><span>${escapeHtml(item.anio || (tipo === 'serie' ? 'Serie' : 'Película'))}</span></span><button type="button" class="sx-btn sx-btn--compact" data-add="${escapeHtml(item.id)}" aria-label="Añadir ${escapeHtml(item.titulo || 'título')}" ${items.length >= 5 ? 'disabled' : ''}>Añadir</button></li>`).join('')
      : `<li class="sx-top5-no-results">${catalog.length ? 'No hay títulos disponibles para esta búsqueda.' : `Añade ${tipo === 'serie' ? 'series' : 'películas'} a Biblioteca para empezar.`}</li>`;

    saveButton.disabled = saving;
    saveButton.textContent = saving ? 'Guardando…' : 'Guardar ranking';
  };

  listHost.addEventListener('click', event => {
    const row = event.target.closest('[data-index]');
    if (!row) return;
    const index = Number(row.dataset.index);
    const move = event.target.closest('[data-move]')?.dataset.move;
    if (move) {
      const target = move === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= items.length) return;
      [items[index], items[target]] = [items[target], items[index]];
      paint();
      listHost.querySelector(`[data-index="${target}"] [data-move="${move}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (event.target.closest('[data-remove]')) {
      items.splice(index, 1);
      paint();
    }
  });

  resultsHost.addEventListener('click', event => {
    const button = event.target.closest('[data-add]');
    if (!button || items.length >= 5) return;
    const item = catalogById(button.dataset.add);
    if (!item || item.tipo !== tipo || items.some(entry => String(entry.itemId) === String(item.id))) return;
    items.push({ itemId: item.id, position: items.length + 1, titulo: item.titulo, portada: item.portada || '', anio: item.anio || '' });
    errorHost.hidden = true;
    paint();
  });

  search.addEventListener('input', () => { query = search.value; paint(); });
  overlay.querySelector('[data-top5-cancel]')?.addEventListener('click', closeSheets);
  overlay.querySelector('[data-top5-keep]')?.addEventListener('click', () => {
    discardPrompt.hidden = true;
    if (focusBeforeDiscard?.isConnected) focusBeforeDiscard.focus({ preventScroll: true });
  });
  overlay.querySelector('[data-top5-discard-confirm]')?.addEventListener('click', () => {
    discardConfirmed = true;
    closeSheets();
  });
  saveButton.addEventListener('click', async () => {
    if (saving) return;
    saving = true;
    errorHost.hidden = true;
    paint();
    const next = { ...state.podio, [key]: items.map((entry, index) => ({ ...entry, position: index + 1 })) };
    try {
      await savePodioAndSync(next);
      saved = true;
      state.podio = next;
      closeSheets();
      showToast('Top 5 guardado', 'success');
      ctx.refresh();
    } catch {
      saving = false;
      errorHost.textContent = 'No se pudo guardar. Tus cambios siguen aquí; comprueba la conexión y vuelve a intentarlo.';
      errorHost.hidden = false;
      paint();
    }
  });

  paint();
  if (!catalog.length) {
    overlay.querySelector('[data-top5-error]').textContent = `No hay ${tipo === 'serie' ? 'series' : 'películas'} en Biblioteca. Añade alguna antes de crear el ranking.`;
    overlay.querySelector('[data-top5-error]').hidden = false;
  }
}
