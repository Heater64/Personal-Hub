/* ==========================================
   Videoteca Tamp — Biblioteca
   Una colección unificada con filtros rápidos y avanzados.
   ========================================== */

import { escapeHtml } from '../../utils/escape.js';
import { closeSheets, icon, openSheet } from '../../components/ui.js';
import {
  getItemStatus,
  getOrigin,
  getProgressPosition,
  normalizeSeriesText
} from '../../services/seriesData.js';
import { state, isAdmin, toggleFavorite } from './store.js';
import { bookmarkIcon, emptyHTML, gridCardHTML, libraryRowHTML } from './cards.js';

const TYPE_FILTERS = [
  { id: 'todo', label: 'Todos' },
  { id: 'serie', label: 'Series' },
  { id: 'pelicula', label: 'Películas' }
];

const STATUS_FILTERS = [
  { id: 'todos', label: 'Todos los estados' },
  { id: 'sin_empezar', label: 'Sin empezar' },
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'en_curso', label: 'En curso' },
  { id: 'terminada', label: 'Vistos' },
  { id: 'abandonada', label: 'Abandonados' }
];

const ORIGIN_FILTERS = [
  { id: 'todas', label: 'Todos los orígenes' },
  { id: 'api', label: 'TMDB' },
  { id: 'manual', label: 'Manual' }
];

const SORTS = [
  { id: 'recent', label: 'Recientes' },
  { id: 'az', label: 'Título A–Z' },
  { id: 'progress', label: 'Más avanzados' },
  { id: 'rating', label: 'Mejor valorados' },
  { id: 'year', label: 'Año de estreno' }
];

function applyFilters(catalog, draft = state.library) {
  const query = normalizeSeriesText(draft.q);
  const list = catalog.filter(item => {
    if (draft.tipo !== 'todo' && item.tipo !== draft.tipo) return false;
    if (draft.estado !== 'todos' && getItemStatus(item) !== draft.estado) return false;
    if (draft.origen !== 'todas' && getOrigin(item) !== draft.origen) return false;
    if (draft.favoritas && !state.favorites.has(item.id)) return false;
    if (!query) return true;
    const haystack = [
      item.titulo,
      item.descripcion,
      item.anio,
      ...(Array.isArray(item.generos) ? item.generos : [])
    ].map(normalizeSeriesText).join(' ');
    return haystack.includes(query);
  });

  const sorters = {
    recent: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    az: (a, b) => String(a.titulo || '').localeCompare(String(b.titulo || ''), 'es', { sensitivity: 'base' }),
    progress: (a, b) => getProgressPosition(b).percent - getProgressPosition(a).percent,
    rating: (a, b) => (Number(b.valoracion) || 0) - (Number(a.valoracion) || 0),
    year: (a, b) => (parseInt(b.anio, 10) || 0) - (parseInt(a.anio, 10) || 0)
  };
  return [...list].sort(sorters[draft.sort] || sorters.recent);
}

function activeFilterCount() {
  return (state.library.tipo !== 'todo' ? 1 : 0)
    + (state.library.estado !== 'todos' ? 1 : 0)
    + (state.library.origen !== 'todas' ? 1 : 0)
    + (state.library.favoritas ? 1 : 0);
}

function filterChips(items, active, attr) {
  return items.map(item => `
    <button type="button" class="sx-chip${active === item.id ? ' is-on' : ''}" ${attr}="${item.id}" aria-pressed="${active === item.id}">${escapeHtml(item.label)}</button>
  `).join('');
}

function libraryContentHTML(list) {
  if (!list.length) {
    if (!state.catalog.length) {
      return emptyHTML({
        title: 'Tu biblioteca está vacía',
        text: 'Añade títulos o descubre algo para vuestra colección.',
        actionLabel: isAdmin() ? 'Añadir título' : 'Descubrir títulos',
        actionAttr: isAdmin() ? 'data-add-first' : 'data-go-discover'
      });
    }
    return emptyHTML({
      title: 'No hay coincidencias',
      text: 'Prueba con otra búsqueda o limpia los filtros para ver toda la colección.',
      actionLabel: 'Limpiar búsqueda y filtros',
      actionAttr: 'data-clear-filters'
    });
  }

  return state.library.view === 'list'
    ? `<div class="sx-rows">${list.map(item => libraryRowHTML(item)).join('')}</div>`
    : `<div class="sx-grid">${list.map(item => gridCardHTML(item)).join('')}</div>`;
}

function filterPanelHTML({ mobile = false } = {}) {
  return `
    <section class="sx-lib-filter-panel" aria-label="Filtros avanzados">
      <header class="sx-lib-panel-head">
        <h2>Filtros</h2>
        ${mobile ? `<button type="button" class="sx-icon-btn" data-close-filter aria-label="Cerrar filtros">${icon('x', 18)}</button>` : ''}
      </header>
      <label class="sx-lib-select-field">
        <span>Estado</span>
        <select data-lib-status>
          ${STATUS_FILTERS.map(option => `<option value="${option.id}"${state.library.estado === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
        </select>
      </label>
      <label class="sx-lib-select-field">
        <span>Procedencia</span>
        <select data-lib-origin>
          ${ORIGIN_FILTERS.map(option => `<option value="${option.id}"${state.library.origen === option.id ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
        </select>
      </label>
      <footer class="sx-lib-panel-actions">
        <button type="button" class="sx-btn" data-reset-advanced>Restablecer</button>
        <button type="button" class="sx-btn sx-btn--primary" data-apply-advanced>Ver resultados</button>
      </footer>
    </section>
  `;
}

function managementPanelHTML({ mobile = false } = {}) {
  return `
    <section class="sx-lib-manage-panel" aria-label="Gestionar biblioteca">
      ${mobile ? `
        <header class="sx-lib-panel-head">
          <h2>Gestionar biblioteca</h2>
          <button type="button" class="sx-icon-btn" data-close-manage aria-label="Cerrar menú">${icon('x', 18)}</button>
        </header>
      ` : '<h2>Gestionar biblioteca</h2>'}
      <button type="button" class="sx-lib-manage-action" data-library-link>
        ${icon('link', 18)}
        <span><strong>Vincular con TMDB</strong><small>Completar fichas manuales</small></span>
      </button>
      <button type="button" class="sx-lib-manage-action" data-library-duplicates>
        ${icon('copy', 18)}
        <span><strong>Duplicados y pendientes</strong><small>Revisar títulos que requieren atención</small></span>
      </button>
    </section>
  `;
}

function sheetContent(className, content) {
  const host = document.createElement('div');
  host.className = `sx-sheet-host ${className}`;
  host.innerHTML = content;
  return host;
}

export function renderLibrary(root, ctx) {
  root.innerHTML = `
    <div class="sx-library">
      <header class="sx-library-head">
        <div class="sx-library-title-group">
          <h1 class="sx-title">Biblioteca</h1>
          <p class="sx-sub" data-library-meta></p>
        </div>
        ${isAdmin() ? `
          <div class="sx-library-actions">
            <div class="sx-lib-manage-slot">
              <button type="button" class="sx-icon-btn" data-open-library-menu aria-label="Gestionar biblioteca" aria-expanded="false">${icon('more', 20)}</button>
            </div>
            <button type="button" class="sx-btn sx-btn--primary sx-library-add" data-add-title>${icon('plus', 18)}<span>Añadir</span></button>
          </div>
        ` : ''}
      </header>

      <div class="sx-series-nav" data-series-nav></div>

      <div class="sx-library-explorer">
        <div class="sx-library-tools">
          <label class="sx-search">
            ${icon('search', 19)}
            <input type="search" id="sxLibrarySearch" placeholder="Buscar en la biblioteca" autocomplete="off" value="${escapeHtml(state.library.q)}" aria-label="Buscar por título, género o año">
            <button type="button" class="sx-search-clear" data-clear-search aria-label="Limpiar búsqueda"${state.library.q ? '' : ' hidden'}>${icon('x', 16)}</button>
          </label>
          <div class="sx-lib-filter-slot">
            <button type="button" class="sx-lib-filter-button${activeFilterCount() ? ' is-active' : ''}" data-open-library-filters aria-expanded="false">
              ${icon('filter', 18)}<span>Filtros</span>
              <span class="sx-filters-count" data-filter-count${activeFilterCount() ? '' : ' hidden'}>${activeFilterCount()}</span>
            </button>
          </div>
        </div>

        <div class="sx-lib-quick-filters" role="group" aria-label="Filtros rápidos">
          <div class="sx-lib-types">${filterChips(TYPE_FILTERS, state.library.tipo, 'data-lib-tipo')}</div>
          <span class="sx-lib-filter-divider" aria-hidden="true"></span>
          <button type="button" class="sx-chip sx-chip--fav${state.library.favoritas ? ' is-on' : ''}" data-lib-fav aria-pressed="${state.library.favoritas}">${icon('star', 15)} Favoritos</button>
        </div>
      </div>

      <div class="sx-lib-results-toolbar">
        <p data-results-count aria-live="polite"></p>
        <div class="sx-lib-results-controls">
          <label class="sx-select">
            <span class="sr-only">Ordenar por</span>
            <select id="sxLibrarySort" aria-label="Ordenar por">
              ${SORTS.map(sort => `<option value="${sort.id}"${state.library.sort === sort.id ? ' selected' : ''}>${sort.label}</option>`).join('')}
            </select>
          </label>
          <div class="sx-view-toggle" role="group" aria-label="Presentación de la colección">
            <button type="button" class="${state.library.view === 'grid' ? 'is-on' : ''}" data-lib-view="grid" aria-label="Cuadrícula" aria-pressed="${state.library.view === 'grid'}">${icon('grid', 17)}</button>
            <button type="button" class="${state.library.view === 'list' ? 'is-on' : ''}" data-lib-view="list" aria-label="Lista" aria-pressed="${state.library.view === 'list'}">${icon('list', 17)}</button>
          </div>
        </div>
      </div>

      <div id="sxLibraryResults" class="sx-library-results"></div>
    </div>
  `;

  const library = root.querySelector('.sx-library');
  const results = library.querySelector('#sxLibraryResults');
  const searchInput = library.querySelector('#sxLibrarySearch');
  const clearSearchButton = library.querySelector('[data-clear-search]');
  const filterButton = library.querySelector('[data-open-library-filters]');
  const managementButton = library.querySelector('[data-open-library-menu]');
  let searchTimer = null;
  let filterPopover = null;
  let managePopover = null;

  const updateHeaderMeta = () => {
    const total = state.catalog.length;
    const favorites = state.favorites.size;
    const meta = library.querySelector('[data-library-meta]');
    if (meta) meta.textContent = `${total} ${total === 1 ? 'título' : 'títulos'} · ${favorites} ${favorites === 1 ? 'favorito' : 'favoritos'}`;
  };

  const updateFilterState = () => {
    const count = activeFilterCount();
    const badge = library.querySelector('[data-filter-count]');
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }
    filterButton?.classList.toggle('is-active', count > 0);
    library.querySelectorAll('[data-lib-tipo]').forEach(button => {
      const active = button.dataset.libTipo === state.library.tipo;
      button.classList.toggle('is-on', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const favButton = library.querySelector('[data-lib-fav]');
    if (favButton) {
      favButton.classList.toggle('is-on', state.library.favoritas);
      favButton.setAttribute('aria-pressed', String(state.library.favoritas));
    }
  };

  const updateResultCount = list => {
    const count = library.querySelector('[data-results-count]');
    if (!count) return;
    const hasFilters = Boolean(normalizeSeriesText(state.library.q)) || activeFilterCount() > 0;
    count.textContent = hasFilters
      ? `${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}`
      : `${list.length} ${list.length === 1 ? 'título' : 'títulos'}`;
  };

  const bindResults = () => {
    results.querySelectorAll('[data-open]').forEach(element => {
      element.addEventListener('click', event => {
        if (event.target.closest('button')) return;
        ctx.openDetail(element.dataset.open);
      });
      element.addEventListener('keydown', event => {
        if (event.target.closest('button')) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          ctx.openDetail(element.dataset.open);
        }
      });
    });
    results.querySelectorAll('[data-fav]').forEach(button => {
      button.addEventListener('click', event => {
        event.stopPropagation();
        const isOn = toggleFavorite(button.dataset.fav);
        const card = button.closest('.sx-card, .sx-row');
        if (state.library.favoritas && !isOn) {
          paint();
        } else {
          button.classList.toggle('is-on', isOn);
          button.setAttribute('aria-pressed', String(isOn));
          button.setAttribute('aria-label', isOn ? 'Quitar de favoritas' : 'Añadir a favoritas');
          button.innerHTML = bookmarkIcon(isOn);
          card?.classList.toggle('is-fav', isOn);
          updateResultCount(applyFilters(state.catalog));
        }
        updateHeaderMeta();
      });
    });
    results.querySelector('[data-clear-filters]')?.addEventListener('click', clearFilters);
    results.querySelector('[data-add-first]')?.addEventListener('click', () => ctx.openEditor(null));
    results.querySelector('[data-go-discover]')?.addEventListener('click', () => ctx.goTab('descubrir'));
  };

  function paint() {
    const list = applyFilters(state.catalog);
    results.innerHTML = libraryContentHTML(list);
    updateResultCount(list);
    bindResults();
  }

  function clearFilters() {
    state.library = {
      ...state.library,
      q: '',
      tipo: 'todo',
      estado: 'todos',
      origen: 'todas',
      favoritas: false
    };
    searchInput.value = '';
    clearSearchButton.hidden = true;
    updateFilterState();
    paint();
    searchInput.focus();
  }

  const attachAdvancedPanel = (panel, close) => {
    if (!panel) return;
    let draft = { estado: state.library.estado, origen: state.library.origen };
    const syncDraft = () => {
      const status = panel.querySelector('[data-lib-status]');
      const origin = panel.querySelector('[data-lib-origin]');
      if (status) status.value = draft.estado;
      if (origin) origin.value = draft.origen;
    };
    panel.querySelector('[data-lib-status]')?.addEventListener('change', event => { draft.estado = event.target.value; });
    panel.querySelector('[data-lib-origin]')?.addEventListener('change', event => { draft.origen = event.target.value; });
    panel.querySelector('[data-reset-advanced]')?.addEventListener('click', () => {
      draft = { estado: 'todos', origen: 'todas' };
      syncDraft();
    });
    panel.querySelector('[data-close-filter]')?.addEventListener('click', closeSheets);
    panel.querySelector('[data-apply-advanced]')?.addEventListener('click', () => {
      state.library.estado = draft.estado;
      state.library.origen = draft.origen;
      close();
      updateFilterState();
      paint();
    });
  };

  const closeFilterPopover = (restoreFocus = false) => {
    filterPopover?.remove();
    filterPopover = null;
    filterButton?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) filterButton?.focus();
  };

  const openAdvancedFilters = () => {
    if (window.matchMedia('(max-width: 760px)').matches) {
      filterButton?.setAttribute('aria-expanded', 'true');
      const overlay = openSheet('', sheet => {
        sheet.append(sheetContent('sx-library-sheet', filterPanelHTML({ mobile: true })));
        return null;
      }, () => filterButton?.setAttribute('aria-expanded', 'false'));
      const panel = overlay?.querySelector('.sx-lib-filter-panel');
      attachAdvancedPanel(panel, closeSheets);
      return;
    }

    if (filterPopover) { closeFilterPopover(true); return; }
    filterPopover = document.createElement('div');
    filterPopover.className = 'sx-library-filter-popover';
    filterPopover.innerHTML = filterPanelHTML();
    library.querySelector('.sx-lib-filter-slot').append(filterPopover);
    filterButton?.setAttribute('aria-expanded', 'true');
    attachAdvancedPanel(filterPopover, () => closeFilterPopover(true));
  };

  const closeManagePopover = () => {
    managePopover?.remove();
    managePopover = null;
    managementButton?.setAttribute('aria-expanded', 'false');
  };

  const bindManagementActions = panel => {
    panel?.querySelector('[data-close-manage]')?.addEventListener('click', closeSheets);
    panel?.querySelector('[data-library-link]')?.addEventListener('click', () => {
      if (panel.closest('.sx-library-sheet')) closeSheets();
      else closeManagePopover();
      ctx.openLinkTool();
    });
    panel?.querySelector('[data-library-duplicates]')?.addEventListener('click', () => {
      if (panel.closest('.sx-library-sheet')) closeSheets();
      else closeManagePopover();
      ctx.openManageTool();
    });
  };

  const openManagement = () => {
    if (!isAdmin()) return;
    if (window.matchMedia('(max-width: 760px)').matches) {
      managementButton?.setAttribute('aria-expanded', 'true');
      const overlay = openSheet('', sheet => {
        sheet.append(sheetContent('sx-library-sheet', managementPanelHTML({ mobile: true })));
        return null;
      }, () => managementButton?.setAttribute('aria-expanded', 'false'));
      bindManagementActions(overlay?.querySelector('.sx-lib-manage-panel'));
      return;
    }
    if (managePopover) { closeManagePopover(); return; }
    managePopover = document.createElement('div');
    managePopover.className = 'sx-library-manage-popover';
    managePopover.innerHTML = managementPanelHTML();
    library.querySelector('.sx-lib-manage-slot').append(managePopover);
    managementButton?.setAttribute('aria-expanded', 'true');
    bindManagementActions(managePopover.querySelector('.sx-lib-manage-panel'));
  };

  const clearSearch = () => {
    state.library.q = '';
    clearSearchButton.hidden = !state.library.q;
    searchInput.value = state.library.q;
    paint();
    searchInput.focus();
  };

  searchInput.addEventListener('input', () => {
    state.library.q = searchInput.value;
    clearSearchButton.hidden = !state.library.q;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(paint, 140);
  });
  clearSearchButton.addEventListener('click', clearSearch);
  filterButton?.addEventListener('click', openAdvancedFilters);
  managementButton?.addEventListener('click', openManagement);

  library.querySelectorAll('[data-lib-tipo]').forEach(button => {
    button.addEventListener('click', () => {
      state.library.tipo = button.dataset.libTipo;
      updateFilterState();
      paint();
    });
  });
  library.querySelector('[data-lib-fav]')?.addEventListener('click', () => {
    state.library.favoritas = !state.library.favoritas;
    updateFilterState();
    paint();
    library.querySelector('[data-lib-fav]')?.focus();
  });
  library.querySelector('#sxLibrarySort')?.addEventListener('change', event => {
    state.library.sort = event.target.value;
    paint();
  });
  library.querySelectorAll('[data-lib-view]').forEach(button => {
    button.addEventListener('click', () => {
      state.library.view = button.dataset.libView;
      library.querySelectorAll('[data-lib-view]').forEach(other => {
        const active = other === button;
        other.classList.toggle('is-on', active);
        other.setAttribute('aria-pressed', String(active));
      });
      paint();
    });
  });
  library.querySelector('[data-add-title]')?.addEventListener('click', () => ctx.openEditor(null));

  library.addEventListener('click', event => {
    if (filterPopover && !event.target.closest('.sx-lib-filter-slot')) closeFilterPopover();
    if (managePopover && !event.target.closest('.sx-lib-manage-slot')) closeManagePopover();
  });
  library.addEventListener('keydown', event => {
    if (event.key === 'Escape' && filterPopover) closeFilterPopover(true);
    if (event.key === 'Escape' && managePopover) closeManagePopover();
  });

  updateHeaderMeta();
  updateFilterState();
  paint();
}

/** Número de títulos totales por origen (para otras vistas). */
export function originCounts() {
  return state.catalog.reduce((acc, item) => {
    const origin = getOrigin(item);
    acc[origin] = (acc[origin] || 0) + 1;
    return acc;
  }, { api: 0, manual: 0 });
}
