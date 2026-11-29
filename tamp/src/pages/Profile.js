/* ==========================================
   Personal Hub v2 — Profile Page
   Professional uniform layout
   ========================================== */

import '../styles/profile.css';
import { userStore } from '../stores/user.store.js';
import { auth } from '../services/auth.service.js';
import { theme } from '../services/theme.service.js';
import { showToast } from '../components/Toast.js';
import { db } from '../services/db.service.js';
import { getUserPref, setUserPref } from '../utils/userStorage.js';
import { requestEnable, disable, isPushSupported, getPushDeliveryStatus, getNotifSettings, setNotifSettings, notifPermission, sendTestNotification } from '../services/notifications.service.js';
import { getNativePushStatus, registerNativePush } from '../services/native.service.js';
import { escapeHtml } from '../utils/escape.js';
import { icon } from '../components/ui.js';
import { openWidgetsSheet } from '../components/WidgetsSheet.js';
import { specialDates, loadSpecialDates, refreshSpecialDates, daysSinceAnniversary, nextSpecialDate } from '../utils/specialDates.js';
import { togetherBreakdown, readSavedWidget } from '../services/widgets.service.js';
import { getContinueWatching } from '../services/seriesData.js';
import { moodStore } from '../stores/mood.store.js';
import { isValidISO } from '../utils/cycleMath.js';

// ==========================================
// APP — versión y novedades
// ==========================================
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0';

// Changelog real: cada versión con sus novedades (semver: fix → patch,
// función nueva → minor). Al subir una versión nueva solo hay que añadir
// su entrada al principio de la lista y actualizar APP_VERSION.
const WHATS_NEW = [
  {
    version: '2.1.0',
    items: [
      '📍 «Dónde estáis» a pantalla completa: mapa, lugares y ajustes en tres pestañas',
      '👤 Perfil renovado de arriba abajo, con el nuevo lenguaje visual',
      '🎬 Series: buscador de TMDB y fichas que entran al catálogo sin escribirlas a mano',
      '🔔 Confirmación al colocar un widget en la pantalla de inicio',
      '🔧 La app avisa mejor cuando Android pausa el servicio o faltan permisos'
    ]
  },
  {
    version: '2.0.0',
    items: [
      '🚀 Tamp unifica la web, el backend y la APK en un solo proyecto',
      '🔄 La app recupera los archivos nuevos después de cada despliegue',
      '☁️ Publicación de la web y las APIs, con compilación de la APK automatizada'
    ]
  },
  {
    version: '1.7.0',
    items: [
      '🎵 Escuchar juntos sincroniza mejor las invitaciones, los cambios y los controles de reproducción',
      '🖥️ La barra de canción se adapta mejor a pantallas grandes y móviles'
    ]
  },
  {
    version: '1.2.0',
    items: [
      '🔔 Ajustes de notificaciones: elige qué avisos recibir (diario, cartas)',
      '🌙 Horario de silencio: ninguna notificación entre las horas que elijas',
      '📣 Notificación de prueba para comprobar que todo llega bien'
    ]
  },
  {
    version: '1.1.1',
    items: [
      '🖼️ La galería carga las fotos al instante al entrar (antes había que tocar una pestaña)',
      '📁 La carpeta "Momentos" pasó de Memes a la Galería',
      '🎙️ En Audios puedes subir 1 o varios audios a la vez desde el panel Admin',
      '🌧️ Sección Mal Día rediseñada: frases, música y respiración guiada en un mismo lugar',
      '📅 Todos los días del calendario están disponibles para probar los regalos'
    ]
  },
  {
    version: '1.1.0',
    items: [
      '🎮 Juegos multijugador: invita a alguien, espera, juega en tiempo real y pide revancha',
      '🎙️ Nueva sección Audios en El Rincón: la cápsula de nuestros audios del día 3',
      '🎁 Regalos interactivos del calendario con cajita para responder',
      '📅 Calendario completo con juegos y regalos repartidos hasta el 31 de diciembre',
      '📺 Catálogo de series y películas reorganizado',
      '🔗 Escuchar juntos: comparte música con tu persona en tiempo real'
    ]
  },
  {
    version: '1.0.9',
    items: [
      '🐛 Correcciones menores de navegación y animaciones',
      '⚡ La app carga más rápido en el móvil'
    ]
  },
  {
    version: '1.0.8',
    items: [
      '🔍 Buscador de memes'
    ]
  },
  {
    version: '1.0.7',
    items: [
      '🧹 Limpieza de caché desde el perfil',
      '📊 Mejoras de rendimiento en la galería y los vídeos'
    ]
  },
  {
    version: '1.0.6',
    items: [
      '🖼️ Galería renovada: álbumes, favoritas, presentación y fotos subidas por el Admin',
      '😄 Memes organizados en álbumes'
    ]
  },
  {
    version: '1.0.5',
    items: [
      '🔔 Notificaciones diarias de ánimo y novedades',
      '👤 Perfil con avatar y nombre personalizados'
    ]
  },
  {
    version: '1.0.4',
    items: [
      '🌙 Modo oscuro, claro y automático',
      '🔤 Texto grande para que todo se lea mejor'
    ]
  },
  {
    version: '1.0.3',
    items: [
      '📅 Calendario con la sorpresa de cada día',
      '🎁 Regalos diarios desbloqueables'
    ]
  },
  {
    version: '1.0.2',
    items: [
      '🎮 Juegos clásicos: Snake, Buscaminas, Ahorcado y más',
      '🎵 Sección Canciones con la banda sonora de nuestro amor'
    ]
  },
  {
    version: '1.0.1',
    items: [
      '💖 Sección Sentimientos: Razones, Mal Día y Open When',
      '🧸 OsitosWorld: un mundo lleno de aventuras'
    ]
  },
  {
    version: '1.0.0',
    items: [
      '🚀 Lanzamiento de Tamp',
      '🏠 Inicio con el contador de nuestros días juntos',
      '🖼️ El Rincón: galería y memes',
      '📺 Sección Series y películas para seguir juntos'
    ]
  }
];

// ==========================================
// ICONOS — el set compartido de components/ui.js
// ==========================================
const UI = {
  palette: icon('palette', 15),
  sun: icon('sun', 15),
  moon: icon('moon', 15),
  monitor: icon('phone', 15),
  camera: icon('camera', 14),
  edit: icon('edit', 14),
  save: icon('check', 14),
  trash: icon('trash', 14),
  logout: icon('logout', 16),
  settings: icon('gear', 20),
  arrowRight: icon('chev', 16),
  sparkles: icon('spark', 14),
  adminShield: icon('shield', 13),
  heart: icon('heart', 13),
  info: icon('info', 16),
  lock: icon('lock', 16),
  user: icon('user', 16)
};

export function ProfilePage(router) {
  const user = userStore.getUser();

  const page = document.createElement('div');
  page.className = 'profile-page';

  // Paletas del sistema nuevo: la misma estructura visual, tres identidades.
  // Previews con los hex reales de design-tokens.css (fondo, superficie, acento).
  const PALETA_PREVIEW = {
    coral:     { dark: ['#0a0a0c', '#19191d', '#e8735a'], light: ['#f7f2ee', '#ffffff', '#b8432a'] },
    frambuesa: { dark: ['#140a10', '#26151f', '#f06292'], light: ['#f8edf0', '#ffffff', '#c2185b'] },
    azul:      { dark: ['#0b1220', '#16213a', '#3b82f6'], light: ['#f8fafc', '#ffffff', '#2563eb'] },
  };
  const MODOS_META = {
    auto:  { label: 'Auto',   icon: UI.monitor },
    dark:  { label: 'Oscuro', icon: UI.moon },
    light: { label: 'Claro',  icon: UI.sun },
  };
  const paletas = theme.getPaletas();
  const modos = theme.getModos();
  const paletaActual = theme.getPaleta();
  const modoActual = theme.getModo();
  const isUserAdmin = userStore.isAdmin;
  const pushSupported = isPushSupported();

  page.innerHTML = `
    <!-- ===== HEADER ===== -->
    <div class="prof-header">
      <div class="prof-header-bg"></div>
      <div class="prof-header-body">
        <div class="prof-avatar-wrap" id="profileAvatarWrap">
          <div class="prof-avatar" id="profileAvatar">
            ${user?.avatar
              ? `<img src="${escapeHtml(user.avatar)}" alt="Avatar" onerror="this.style.display='none';var f=this.nextElementSibling;if(f){f.style.display='flex'}">`
              : ''
            }
            <span class="prof-avatar-initial" id="profileInitial" style="${user?.avatar ? 'display:none' : 'display:flex'}">${escapeHtml((user?.name || 'U').charAt(0).toUpperCase())}</span>
          </div>
          <span class="prof-avatar-edit">${UI.camera}</span>
          <input type="file" id="profileAvatarInput" accept="image/*" style="display:none">
        </div>
        <div class="prof-user-info">
          <div class="prof-name-row">
            <h1 class="prof-name" id="profileName">${escapeHtml(user?.name || 'Usuario')}</h1>
            <button class="prof-name-edit" id="editNameBtn" aria-label="Editar nombre" title="Editar nombre">${UI.edit}</button>
          </div>
          <div class="prof-name-editor" id="profileNameEditor" hidden>
            <input type="text" id="profileNameInput" class="prof-name-input" maxlength="40" aria-label="Nuevo nombre" autocomplete="off">
            <button type="button" class="prof-btn prof-btn--primary prof-btn--sm" id="profileNameSave">${UI.save} Guardar</button>
            <button type="button" class="prof-btn prof-btn--sm" id="profileNameCancel">Cancelar</button>
          </div>
          <div class="prof-meta">
            <span class="prof-badge">${isUserAdmin ? UI.adminShield + ' Peluche' : UI.heart + ' Princesa'}</span>
            <span class="prof-email">${escapeHtml(user?.email || '')}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- ===== PREFERENCIAS ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('palette', 13)}<span>Preferencias</span></div>
      <div class="prof-card">

        <!-- Theme -->
        <div class="prof-row prof-row--header">
          <span class="prof-row-icon">${UI.palette}</span>
          <div class="prof-row-text">
            <span class="prof-row-title">Apariencia</span>
            <span class="prof-row-sub">Modo de color</span>
          </div>
        </div>
        <div id="paletaOptions" role="radiogroup" aria-label="Paleta de color">
          <div class="prof-theme-grid">
            ${paletas.map(p => `
              <button type="button" role="radio" aria-checked="${p.id === paletaActual}" class="prof-theme-btn ${p.id === paletaActual ? 'active' : ''}" data-paleta="${p.id}">
                <span class="prof-theme-preview" aria-hidden="true">${(PALETA_PREVIEW[p.id]?.[theme.resolveModo() === 'light' ? 'light' : 'dark'] || []).map(c => `<i style="background:${c}"></i>`).join('')}</span>
                ${UI.palette}<span>${p.label}</span>
              </button>
            `).join('')}
          </div>
          <p class="prof-theme-hint" id="paletaHint">${escapeHtml(paletas.find(p => p.id === paletaActual)?.hint || '')}</p>
        </div>

        <div id="modoOptions" class="prof-seg" role="radiogroup" aria-label="Modo de color">
          ${modos.map(m => `
            <button type="button" role="radio" aria-checked="${m.id === modoActual}" class="prof-seg-btn${m.id === modoActual ? ' active' : ''}" data-modo="${m.id}">
              ${MODOS_META[m.id]?.icon || ''}<span>${MODOS_META[m.id]?.label || m.id}</span>
            </button>
          `).join('')}
        </div>

        <div class="prof-divider"></div>

        <!-- Large text -->
        <div class="prof-row">
          <div class="prof-row-text">
            <span class="prof-row-title">Texto grande</span>
            <span class="prof-row-sub">Aumenta el tamaño del texto</span>
          </div>
          <label class="prof-toggle">
            <input type="checkbox" id="toggleLargeText" aria-label="Texto grande">
            <span class="prof-toggle-slider"></span>
          </label>
        </div>

        <!-- Notifications: toggle maestro + botón a los ajustes finos -->
        <div class="prof-row" id="notifSettingsRow" role="button" tabindex="0" aria-label="Ajustes de notificaciones">
          <div class="prof-row-text">
            <span class="prof-row-title">Notificaciones</span>
            <span class="prof-row-sub">Recordatorio diario, cartas y avisos personales <span id="pushStatus"></span></span>
          </div>
          <span aria-hidden="true" style="margin-left:auto;color:var(--theme-text-tertiary);font-size:22px;line-height:1">›</span>
        </div>
        <div class="prof-row">
          <div class="prof-row-text">
            <span class="prof-row-title">Activar notificaciones</span>
            <span class="prof-row-sub">Permiso y push de este dispositivo</span>
          </div>
          <label class="prof-toggle">
            <input type="checkbox" id="toggleNotifications" aria-label="Activar notificaciones">
            <span class="prof-toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>

    <!-- ===== WIDGETS ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('phone', 13)}<span>Pantalla de inicio</span></div>
      <div class="prof-card">
        <button class="prof-app-btn" id="profileWidgetsBtn" type="button">
          ${icon('grid', 17)}
          <span class="prof-app-btn-text">
            <strong>Widgets</strong>
            <small>Configura los widgets de la app</small>
          </span>
          ${UI.arrowRight}
        </button>
      </div>
    </div>

    <!-- ===== DÍAS ESPECIALES ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('heart', 13)}<span>Días especiales</span></div>
      <div class="prof-card">
        <div class="prof-days-head">
          <span class="prof-days-sub">Nuestros días importantes y lo que viene ✨</span>
          ${isUserAdmin ? `<button type="button" class="prof-days-edit" id="editDaysBtn" aria-label="Editar días especiales">${UI.edit} Editar</button>` : ''}
        </div>
        <div class="prof-days" id="profileSpecialDays"></div>
        ${isUserAdmin ? `
        <div class="prof-days-editor" id="profileDaysEditor" hidden>
          <div class="prof-days-field"><span class="prof-days-emoji-label">🤍</span><div class="prof-days-inputs"><input type="text" id="pdAnniversaryTitle" maxlength="40" placeholder="Título" aria-label="Título del aniversario"><input type="date" id="pdAnniversary"></div><label class="prof-days-recur"><input type="checkbox" id="pdAnniversaryRecur"><span>Se repite cada año</span></label></div>
          <div class="prof-days-field"><span class="prof-days-emoji-label">📅</span><div class="prof-days-inputs"><input type="text" id="pdHubStartTitle" maxlength="40" placeholder="Título" aria-label="Título del primer mensaje"><input type="date" id="pdHubStart"></div><label class="prof-days-recur"><input type="checkbox" id="pdHubStartRecur"><span>Se repite cada año</span></label></div>
          <div class="prof-days-field"><span class="prof-days-emoji-label">🎁</span><div class="prof-days-inputs"><input type="text" id="pdBirthdayTitle" maxlength="40" placeholder="Título" aria-label="Título del cumpleaños"><input type="date" id="pdBirthday"></div><label class="prof-days-recur"><input type="checkbox" id="pdBirthdayRecur"><span>Se repite cada año</span></label></div>
          <div class="prof-days-field"><span class="prof-days-emoji-label">🎂</span><div class="prof-days-inputs"><input type="text" id="pdUserBirthdayTitle" maxlength="40" placeholder="Título" aria-label="Título del cumpleaños del admin"><input type="date" id="pdUserBirthday"></div><label class="prof-days-recur"><input type="checkbox" id="pdUserBirthdayRecur"><span>Se repite cada año</span></label></div>
          <div class="prof-days-events">
            <span class="prof-days-events-title">✨ Próximas cosas <small>(marca ♻️ si se repite cada año)</small></span>
            <div id="pdEventsList"></div>
            <button type="button" class="prof-btn prof-btn--sm" id="pdAddEvent">+ Añadir evento</button>
          </div>
          <div class="prof-days-editor-actions">
            <button type="button" class="prof-btn prof-btn--primary" id="pdSave">${UI.save} Guardar</button>
            <button type="button" class="prof-btn" id="pdCancel">Cancelar</button>
          </div>
        </div>` : ''}
      </div>
    </div>

    <!-- ===== ALMACENAMIENTO ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('cloud', 13)}<span>Almacenamiento</span></div>
      <div class="prof-card">
        <div class="prof-storage-bar-wrap">
          <div class="prof-storage-bar" id="storageBar"><div class="prof-storage-bar-fill" id="storageBarFill" style="width:0%"></div></div>
          <div class="prof-storage-info">
            <span class="prof-storage-used" id="storageUsed">Calculando...</span>
            <span class="prof-storage-limit">de ~5 MB disponibles</span>
          </div>
        </div>
        <button class="prof-btn prof-btn--sm" id="clearCacheBtn">${UI.trash} Limpiar caché</button>
      </div>
    </div>

    <!-- ===== APP ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('info', 13)}<span>App</span></div>
      <div class="prof-card">
        <div class="prof-row">
          <div class="prof-row-text">
            <span class="prof-row-title">Versión</span>
            <span class="prof-row-sub">Tamp PWA</span>
          </div>
          <span class="prof-row-value" id="appVersion">${APP_VERSION}</span>
        </div>
        <div class="prof-divider"></div>
        <button class="prof-app-btn" id="noveltiesBtn" type="button">
          ${icon('spark', 17)}
          <span class="prof-app-btn-text">
            <strong>Novedades</strong>
            <small>Qué hay de nuevo en cada versión</small>
          </span>
          ${UI.arrowRight}
        </button>
        <div class="prof-divider"></div>
        <button class="prof-app-btn" id="tmdbCreditsBtn" type="button">
          ${icon('info', 17)}
          <span class="prof-app-btn-text">
            <strong>Créditos y fuentes</strong>
            <small>Datos de películas y series</small>
          </span>
          ${UI.arrowRight}
        </button>
      </div>
    </div>

    <!-- ===== ADMIN ===== -->
    ${isUserAdmin ? `
      <button class="prof-admin-btn" id="adminPanelBtn">
        <span class="prof-admin-icon">${UI.settings}</span>
        <div class="prof-admin-text">
          <strong>Panel de Peluche</strong>
          <small>Gestionar contenido, usuarios y estadísticas</small>
        </div>
        ${UI.arrowRight}
      </button>
    ` : ''}

    <!-- ===== SEGURIDAD ===== -->
    <div class="prof-group">
      <div class="prof-group-label">${icon('shield', 13)}<span>Seguridad</span></div>
      <div class="prof-card">
        <button class="prof-btn prof-btn--danger" id="logoutBtn">${UI.logout} Cerrar sesión</button>
      </div>
    </div>
  `;

  // ===== PALETA Y MODO =====
  const paletaOptsEl = page.querySelector('#paletaOptions');
  paletaOptsEl.querySelectorAll('.prof-theme-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      paletaOptsEl.querySelectorAll('.prof-theme-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
      theme.setPaleta(btn.dataset.paleta);
      const hint = page.querySelector('#paletaHint');
      const chosen = theme.getPaletas().find(p => p.id === btn.dataset.paleta);
      if (hint && chosen) hint.textContent = chosen.hint;
    });
  });

  const modoOptsEl = page.querySelector('#modoOptions');
  modoOptsEl.querySelectorAll('.prof-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      modoOptsEl.querySelectorAll('.prof-seg-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
      theme.setModo(btn.dataset.modo);
    });
  });

  page.querySelector('#profileWidgetsBtn')?.addEventListener('click', () => {
    const savedDays = readSavedWidget('days');
    const savedDistance = readSavedWidget('distance');
    const days = daysSinceAnniversary();
    openWidgetsSheet({
      me: userStore.getUser(),
      partner: savedDistance?.partner || savedDays?.partner || null,
      days,
      breakdown: togetherBreakdown(days),
      km: savedDistance?.text || null,
      kmAt: savedDistance?.at ? Date.parse(savedDistance.at) : null,
      next: nextSpecialDate(),
      mood: moodStore.getTodayMood(),
      cycle: null,
      watch: getContinueWatching()[0],
      gifts: readSavedWidget('gifts'),
    });
  });

  // ===== LARGE TEXT =====
  const largeTextToggle = page.querySelector('#toggleLargeText');
  const isLargeText = getUserPref('largeText', '0') === '1';
  largeTextToggle.checked = isLargeText;
  document.documentElement.setAttribute('data-large-text', isLargeText ? 'true' : 'false');
  largeTextToggle.addEventListener('change', () => {
    setUserPref('largeText', largeTextToggle.checked ? '1' : '0');
    document.documentElement.setAttribute('data-large-text', largeTextToggle.checked ? 'true' : 'false');
  });

  // ===== DÍAS ESPECIALES =====
  function dayBadge(iso, recurring) {
    if (!isValidISO(iso)) return '<span class="prof-day-badge is-review">Revisa la fecha</span>';
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    let target;
    if (recurring) {
      // Se repite cada año: siempre hay una próxima vez (la de este año o la del siguiente).
      const [y, m, d] = iso.split('-').map(Number);
      target = new Date(now.getFullYear(), m - 1, d);
      if (target < now) target = new Date(now.getFullYear() + 1, m - 1, d);
    } else {
      target = new Date(iso + 'T00:00:00');
    }
    const days = Math.round((target - now) / 864e5);
    if (days === 0) return '<span class="prof-day-badge is-today">¡Hoy! 💫</span>';
    if (days > 0) return `<span class="prof-day-badge is-future">En ${days} día${days === 1 ? '' : 's'}</span>`;
    return '<span class="prof-day-badge is-past">Ya pasó</span>';
  }

  function renderSpecialDays() {
    const el = page.querySelector('#profileSpecialDays');
    if (!el) return;
    const d = specialDates();
    const t = d.titles || {};
    const r = d.recurring || {};
    const fmt = (iso) => isValidISO(iso)
      ? new Date(iso + 'T00:00:00').toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'Fecha por revisar';
    const items = [
      { emoji: '🤍', title: t.anniversary || 'Aniversario', date: d.anniversary, recurring: r.anniversary !== false },
      { emoji: '🎁', title: t.birthday || 'Cumpleaños de dada', date: d.birthday, recurring: r.birthday !== false },
      { emoji: '🎂', title: t.userBirthday || 'Tu cumpleaños', date: d.userBirthday, recurring: r.userBirthday !== false },
      { emoji: '📅', title: t.hubStart || 'Primer mensaje', date: d.hubStart, recurring: r.hubStart === true },
      ...(d.events || []).map(e => ({ emoji: '✨', title: e.title, date: e.date, recurring: e.recurring === true }))
    ].filter(it => it.date);
    if (!items.length) {
      el.innerHTML = '<p class="prof-days-empty">Aún no hay días especiales 💭</p>';
      return;
    }
    el.innerHTML = items.map(it => `
      <div class="prof-day">
        <span class="prof-day-emoji">${it.emoji}</span>
        <div class="prof-day-body">
          <span class="prof-day-title">${escapeHtml(it.title)}</span>
          <span class="prof-day-date">${fmt(it.date)}${it.recurring ? '<span class="prof-day-note">· cada año</span>' : ''}</span>
        </div>
        ${dayBadge(it.date, it.recurring)}
      </div>`).join('');
  }

  // Editor (solo admin): edita las 4 fechas principales y las próximas cosas.
  const daysEditor = page.querySelector('#profileDaysEditor');
  const editDaysBtn = page.querySelector('#editDaysBtn');
  let editingDays = [];

  const eventRowHTML = (e) => {
    const uid = e.id || 'ev' + Math.random().toString(36).slice(2, 8);
    return `
      <div class="prof-days-event-row" data-ev-id="${uid}">
        <input type="text" class="prof-days-event-title" placeholder="Qué es (p. ej. Viaje a la playa)" value="${escapeHtml(e.title || '')}" maxlength="60" aria-label="Nombre del evento">
        <input type="date" class="prof-days-event-date" value="${escapeHtml(e.date || '')}" aria-label="Fecha del evento">
        <label class="prof-days-event-recur" title="Se repite cada año"><input type="checkbox" class="prof-days-event-recur-cb" ${e.recurring === true ? 'checked' : ''}><span>♻️</span></label>
        <button type="button" class="prof-days-event-del" aria-label="Quitar evento">✕</button>
      </div>`;
  };

  const renderEventRows = () => {
    const list = daysEditor.querySelector('#pdEventsList');
    if (!list) return;
    list.innerHTML = editingDays.map(eventRowHTML).join('');
    list.querySelectorAll('.prof-days-event-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.prof-days-event-row');
        const idx = editingDays.findIndex(e => (e.id || '') === row.dataset.evId);
        if (idx >= 0) { editingDays.splice(idx, 1); renderEventRows(); }
      });
    });
  };

  function openDaysEditor() {
    const d = specialDates();
    const t = d.titles || {};
    const r = d.recurring || {};
    editingDays = (d.events || []).map(e => ({ ...e }));
    const set = (id, v) => { const el = daysEditor.querySelector(id); if (el) el.value = v || ''; };
    const setCheck = (id, v) => { const el = daysEditor.querySelector(id); if (el) el.checked = !!v; };
    set('#pdAnniversary', d.anniversary); set('#pdAnniversaryTitle', t.anniversary || ''); setCheck('#pdAnniversaryRecur', r.anniversary !== false);
    set('#pdHubStart', d.hubStart); set('#pdHubStartTitle', t.hubStart || ''); setCheck('#pdHubStartRecur', r.hubStart === true);
    set('#pdBirthday', d.birthday); set('#pdBirthdayTitle', t.birthday || ''); setCheck('#pdBirthdayRecur', r.birthday !== false);
    set('#pdUserBirthday', d.userBirthday); set('#pdUserBirthdayTitle', t.userBirthday || ''); setCheck('#pdUserBirthdayRecur', r.userBirthday !== false);
    renderEventRows();
    daysEditor.hidden = false;
    daysEditor.classList.add('prof-days-editor--sheet');
    closeDaysEditorSheet = openSheet({
      title: 'Editar días especiales',
      body: '',
      onClose: () => {
        daysEditor.hidden = true;
        daysEditor.classList.remove('prof-days-editor--sheet');
        page.querySelector('.prof-days-head')?.insertAdjacentElement('afterend', daysEditor);
      },
    });
    document.querySelector('.prof-sheet-overlay .prof-sheet__body')?.append(daysEditor);
  }

  let closeDaysEditorSheet = null;
  if (daysEditor) {
    editDaysBtn?.addEventListener('click', openDaysEditor);
    daysEditor.querySelector('#pdAddEvent')?.addEventListener('click', () => {
      editingDays.push({ id: 'ev' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', date: '' });
      renderEventRows();
    });
    daysEditor.querySelector('#pdSave')?.addEventListener('click', async () => {
      // Este editor solo toca título/fecha/repetición. El aspecto de la
      // bienvenida (emoji, texto, foto), las acciones que definió el Admin y los
      // días temáticos se reenvían tal cual: si no, al guardar desde el móvil se
      // perdían.
      const current = specialDates();
      const previos = new Map((current.events || []).map(e => [e.id, e]));
      const rows = [...daysEditor.querySelectorAll('.prof-days-event-row')].map(row => {
        const id = row.dataset.evId;
        return {
          ...(previos.get(id) || {}),
          id,
          title: row.querySelector('.prof-days-event-title').value.trim(),
          date: row.querySelector('.prof-days-event-date').value,
          recurring: row.querySelector('.prof-days-event-recur-cb')?.checked === true
        };
      });
      const payload = {
        anniversary: daysEditor.querySelector('#pdAnniversary').value,
        hubStart: daysEditor.querySelector('#pdHubStart').value,
        birthday: daysEditor.querySelector('#pdBirthday').value,
        userBirthday: daysEditor.querySelector('#pdUserBirthday').value,
        titles: {
          anniversary: daysEditor.querySelector('#pdAnniversaryTitle').value,
          hubStart: daysEditor.querySelector('#pdHubStartTitle').value,
          birthday: daysEditor.querySelector('#pdBirthdayTitle').value,
          userBirthday: daysEditor.querySelector('#pdUserBirthdayTitle').value
        },
        recurring: {
          anniversary: daysEditor.querySelector('#pdAnniversaryRecur')?.checked === true,
          hubStart: daysEditor.querySelector('#pdHubStartRecur')?.checked === true,
          birthday: daysEditor.querySelector('#pdBirthdayRecur')?.checked === true,
          userBirthday: daysEditor.querySelector('#pdUserBirthdayRecur')?.checked === true
        },
        events: rows,
        looks: current.looks || {},
        seasonal: current.seasonal || []
      };
      if (!payload.anniversary || !payload.hubStart || !payload.birthday || !payload.userBirthday) {
        showToast('Rellena las cuatro fechas principales', 'error');
        return;
      }
      try {
        await db.saveHubDates(payload);
        await refreshSpecialDates().catch(() => {});
        renderSpecialDays();
        showToast('Días especiales guardados', 'success');
        closeDaysEditorSheet?.();
      } catch (err) {
        console.error('[profile] fechas especiales:', err);
        showToast(err?.message || 'No se pudieron guardar', 'error');
      }
    });
    daysEditor.querySelector('#pdCancel')?.addEventListener('click', () => closeDaysEditorSheet?.());
  }

  renderSpecialDays();
  loadSpecialDates().then(() => renderSpecialDays()).catch(() => {});

  // ===== STORAGE =====
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      total += (localStorage.getItem(localStorage.key(i)) || '').length * 2;
    }
    const maxBytes = 5 * 1024 * 1024; // 5 MB reference
    const pct = Math.min(100, (total / maxBytes) * 100);
    const storageEl = page.querySelector('#storageUsed');
    const barFill = page.querySelector('#storageBarFill');
    if (storageEl) {
      storageEl.textContent = total > 1024 * 1024
        ? (total / (1024 * 1024)).toFixed(1) + ' MB usados'
        : (total / 1024).toFixed(1) + ' KB usados';
    }
    if (barFill) barFill.style.width = pct + '%';
  } catch (e) { /* */ }

  page.querySelector('#clearCacheBtn')?.addEventListener('click', () => {
    // Esta acción borra CACHÉS EFÍMERAS (no los datos del usuario: fotos
    // subidas, progreso del calendario, favoritos ni catálogos).
    if (!confirm('¿Limpiar la caché de la app?\n\nSe borrarán duraciones de canciones, proporciones de fotos y datos temporales. Tus fotos, recuerdos y progreso se conservan.')) return;

    if ('caches' in window) {
      caches.keys().then(names => names.forEach(name => caches.delete(name)));
    }
    // Solo claves efímeras regenerables (aisladas por usuario).
    // Se conservan los datos del usuario: fotos, progreso, favoritos…
    const userId = userStore.getUser()?.id;
    ['trackDurations', 'galleryRatios', 'trackCache'].forEach(base => {
      localStorage.removeItem(`ph.${base}`);
      if (userId) localStorage.removeItem(`ph.${base}.${userId}`);
    });
    // Preferencias del sistema que no son contenido
    localStorage.removeItem('ph.theme');
    showToast('Caché limpiada correctamente', 'success');
  });

  // ===== ADMIN =====
  page.querySelector('#adminPanelBtn')?.addEventListener('click', () => {
    router.navigate('/admin');
  });

  // ===== AVATAR =====
  const avatarWrap = page.querySelector('#profileAvatarWrap');
  const avatarInput = page.querySelector('#profileAvatarInput');
  avatarWrap.addEventListener('click', () => avatarInput.click());
  avatarInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Selecciona una imagen válida', 'error');
      return;
    }
    showToast('Subiendo avatar...', 'info');
    try {
      const url = await db.uploadAvatar(file);
      userStore.updateProfile({ avatar: url }, false);
      // Sincroniza también la tabla profiles (best effort): Admin, rivales e
      // invitaciones de juego leen de ahí para mostrar la foto.
      db.saveProfile({ avatar: url }).catch(err => console.warn('[profile] sync avatar:', err?.message));
      const avatarEl = page.querySelector('#profileAvatar');
      if (url && avatarEl) {
        const initial = avatarEl.querySelector('.prof-avatar-initial');
        const existingImg = avatarEl.querySelector('img');
        if (existingImg) existingImg.src = url;
        else {
          avatarEl.insertAdjacentHTML('afterbegin', `<img src="${escapeHtml(url)}" alt="Avatar">`);
        }
        if (initial) initial.style.display = 'none';
      }
      showToast('Avatar actualizado', 'success');
    } catch (err) {
      console.error('[profile] avatar upload error:', err);
      showToast(err?.message || 'Error al subir el avatar', 'error');
    }
  });

  // ===== NOTIFICATIONS =====
  const notifToggle = page.querySelector('#toggleNotifications');
  const notifEnabled = getUserPref('notifications', '0') === '1' && 'Notification' in window && Notification.permission === 'granted';
  if (notifToggle) {
    notifToggle.checked = notifEnabled;
    const pushStatusEl = page.querySelector('#pushStatus');
    if (pushStatusEl) {
      const deliveryStatus = getPushDeliveryStatus();
      if (pushSupported && notifEnabled && deliveryStatus === 'push') {
        pushStatusEl.textContent = '· Push activo';
        pushStatusEl.className = 'prof-push-status prof-push--active';
      } else if (notifEnabled) {
        pushStatusEl.textContent = deliveryStatus === 'unknown' && pushSupported
          ? '· Push sin verificar'
          : '· Solo avisos locales';
        pushStatusEl.className = 'prof-push-status prof-push--fallback';
      }
    }

    notifToggle.addEventListener('change', async (e) => {
      if (e.target.checked) {
        const ok = await requestEnable();
        if (ok) {
          const pushActive = getPushDeliveryStatus() === 'push';
          showToast(pushActive
            ? '🔔 Avisos remotos activados'
            : 'Avisos locales activados; los avisos remotos de pareja no están registrados', pushActive ? 'success' : 'info');
          if (pushStatusEl) {
            pushStatusEl.textContent = pushActive ? '· Push activo' : '· Solo avisos locales';
            pushStatusEl.className = pushActive ? 'prof-push-status prof-push--active' : 'prof-push-status prof-push--fallback';
          }
          // Tras conceder el permiso, invitamos a configurar los avisos.
          openNotifSettingsSheet();
        } else {
          e.target.checked = false;
          if (pushStatusEl) { pushStatusEl.textContent = ''; pushStatusEl.className = 'prof-push-status'; }
          showToast(Notification.permission === 'denied'
            ? 'Permiso de notificaciones denegado'
            : 'No hay un canal de notificaciones disponible en este navegador', 'error');
        }
      } else {
        await disable();
        if (pushStatusEl) { pushStatusEl.textContent = ''; pushStatusEl.className = 'prof-push-status'; }
        showToast('🔕 Recordatorios desactivados', 'info');
      }
    });
  }

  // ===== AJUSTES DE NOTIFICACIONES (estilo habitos-web) =====
  // Toggle por tipo (diario / cartas / ánimo) y notificación de prueba.
  // No se aplica un horario de silencio: los avisos pueden llegar siempre.
  function openNotifSettingsSheet() {
    const s = getNotifSettings();

    const body = `
      <div class="notif-settings">
        <div class="notif-permnote" id="notifPermNote" hidden></div>

        <div class="notif-card">
          <p class="notif-card__hint">El de tu estado de ánimo sale siempre. No hay horario de silencio.</p>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Recordatorio diario</span>
              <span class="prof-row-sub">Bienvenida y novedades cada mañana</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifDaily" ${s.daily ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Cartas Open When</span>
              <span class="prof-row-sub">Aviso cuando llegue una carta nueva</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifLetters" ${s.letters ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Avisos de estado de ánimo</span>
              <span class="prof-row-sub">Cada vez que registres cómo te sientes</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifMoods" ${s.moods ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Recordatorios</span>
              <span class="prof-row-sub">Avisos que te escribe él/ella para una hora concreta</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifReminders" ${s.reminders ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
        </div>

        ${userStore.isAdmin ? `
        <div class="notif-card">
          <p class="notif-card__title">Avisos para ti (admin)</p>
          <p class="notif-card__hint">Lo que ella hace te llega a ti, no a ella. Son los mismos eventos que ves en el panel: apágalos aquí si te suenan de más, cada uno por separado.</p>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Registra su ánimo</span>
              <span class="prof-row-sub">Cada vez que marca cómo está hoy; un mal día se avisa destacado</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifAdminMood" ${s.adminMood ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Cambia de ánimo</span>
              <span class="prof-row-sub">Cuando el ánimo de hoy ya no es el que viste</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifAdminMoodChanges" ${s.adminMoodChanges ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Notas de Mal Día</span>
              <span class="prof-row-sub">Cuando deja una nota escrita para ti</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifAdminNotes" ${s.adminNotes ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Su ciclo</span>
              <span class="prof-row-sub">Cuando registra la menstruación o un día con síntomas</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifAdminCycle" ${s.adminCycle ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
          <div class="prof-row">
            <div class="prof-row-text">
              <span class="prof-row-title">Avisos técnicos</span>
              <span class="prof-row-sub">Si un aviso no se pudo entregar o un dispositivo caducó</span>
            </div>
            <label class="prof-toggle">
              <input type="checkbox" id="notifAdminHealth" ${s.adminHealth ? 'checked' : ''}>
              <span class="prof-toggle-slider"></span>
            </label>
          </div>
        </div>` : ''}

        <button type="button" class="prof-btn prof-btn--primary" id="notifTestBtn">Enviar notificación de prueba</button>
      </div>
    `;

    openSheet({ title: 'Notificaciones', body });

    const root = document.querySelector('.prof-sheet-overlay');
    if (!root) return;
    const $ = (sel) => root.querySelector(sel);

    // Permiso: aviso contextual (bloqueado / sin conceder) o nada si está OK.
    // En el APK manda FCM, no Web Push: aquí se muestra el estado real del
    // dispositivo (sin esto no había forma de saber si quedó registrado).
    const permNote = $('#notifPermNote');
    const drawPerm = async () => {
      const native = await getNativePushStatus();
      if (native) {
        permNote.hidden = false;
        permNote.textContent = '';

        const retry = text => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'prof-btn prof-btn--primary';
          btn.style.marginTop = '10px';
          btn.textContent = text;
          btn.addEventListener('click', async () => {
            btn.disabled = true;
            await registerNativePush();
            drawPerm();
          });
          permNote.append(btn);
        };

        if (!native.plugin) {
          permNote.textContent = 'Esta instalación de la app no incluye notificaciones nativas. Instala la APK con Firebase (hub-widget.apk).';
        } else if (native.permission === 'denied') {
          permNote.textContent = 'Notificaciones bloqueadas en el móvil. Actívalas en Ajustes → Aplicaciones → Hub🧸 → Notificaciones.';
        } else if (native.permission !== 'granted') {
          permNote.textContent = 'La app puede avisarte, pero todavía no has dado el permiso.';
          retry('Activar notificaciones');
        } else if (native.saved) {
          permNote.textContent = '✅ Este móvil está registrado: recibirás los avisos de la app.';
        } else {
          permNote.textContent = `Permiso concedido, pero el servidor aún no tiene el token${native.error ? ` (${native.error})` : ''}.`;
          retry('Reintentar registro');
        }
        return;
      }

      const p = notifPermission();
      if (p === 'unsupported') {
        permNote.hidden = false;
        permNote.textContent = 'Tu navegador no soporta notificaciones. Prueba desde Chrome o Safari actualizado.';
      } else if (p === 'denied') {
        // Bloqueado de verdad: el navegador ya no vuelve a preguntar, así que
        // no se ofrece botón (pulsarlo solo daría otro «sin permiso»).
        permNote.hidden = false;
        permNote.textContent = 'Las notificaciones están bloqueadas para esta web. Pulsa el candado 🔒 junto a la dirección → Notificaciones → Permitir, y recarga la página. En el móvil no hace falta: la app tiene sus propios avisos.';
      } else if (p === 'default') {
        permNote.hidden = false;
        permNote.textContent = 'Concede el permiso para recibir avisos en este dispositivo.';
        const ask = document.createElement('button');
        ask.type = 'button';
        ask.className = 'prof-btn prof-btn--primary';
        ask.style.marginTop = '10px';
        ask.textContent = 'Permitir notificaciones en este navegador';
        ask.addEventListener('click', async () => {
          const ok = await requestEnable();
          if (ok) {
            const pushActive = getPushDeliveryStatus() === 'push';
            showToast(pushActive
              ? '🔔 Avisos remotos activados'
              : 'Avisos locales activados; Push remoto no está registrado', pushActive ? 'success' : 'info');
            drawPerm();
          } else {
            showToast('Permiso denegado. Ábrelo con el candado 🔒 → Notificaciones → Permitir', 'error');
          }
        });
        permNote.append(ask);
      } else {
        permNote.hidden = true;
      }
    };
    drawPerm();

    $('#notifDaily').addEventListener('change', (e) => {
      setNotifSettings({ daily: e.target.checked });
      showToast(e.target.checked ? '🔔 Recordatorio diario activado' : '🔕 Recordatorio diario desactivado', 'success');
    });

    $('#notifLetters').addEventListener('change', (e) => {
      setNotifSettings({ letters: e.target.checked });
      showToast(e.target.checked ? '💌 Aviso de cartas activado' : '🔕 Aviso de cartas desactivado', 'success');
    });

    $('#notifMoods').addEventListener('change', (e) => {
      setNotifSettings({ moods: e.target.checked });
      showToast(e.target.checked ? '💗 Aviso de ánimo activado' : '🔕 Aviso de ánimo desactivado', 'success');
    });

    $('#notifReminders').addEventListener('change', (e) => {
      setNotifSettings({ reminders: e.target.checked });
      showToast(e.target.checked ? '📌 Recordatorios activados' : '🔕 Recordatorios desactivados', 'success');
    });

    // Avisos del admin (024). Solo existen en su cuenta, así que las filas no
    // están cuando el perfil es el de ella.
    const ADMIN_TOGGLES = [
      ['#notifAdminMood', 'adminMood', '🔔 Te aviso cuando registra su ánimo', '🔕 Ya no te aviso de su ánimo'],
      ['#notifAdminMoodChanges', 'adminMoodChanges', '🔔 Te aviso si cambia de ánimo', '🔕 Ya no te aviso de los cambios'],
      ['#notifAdminNotes', 'adminNotes', '💌 Te aviso cuando deja una nota', '🔕 Ya no te aviso de las notas'],
      ['#notifAdminCycle', 'adminCycle', '🌸 Te aviso de su ciclo', '🔕 Ya no te aviso de su ciclo'],
      ['#notifAdminHealth', 'adminHealth', '⚠️ Avisos técnicos activados', '🔕 Avisos técnicos desactivados']
    ];
    for (const [selector, key, on, off] of ADMIN_TOGGLES) {
      $(selector)?.addEventListener('change', (e) => {
        setNotifSettings({ [key]: e.target.checked });
        showToast(e.target.checked ? on : off, 'success');
      });
    }

    $('#notifTestBtn').addEventListener('click', async () => {
      const shown = await sendTestNotification();
      showToast(shown ? '📣 Notificación enviada — búscala fuera de la app' : 'No se pudo mostrar (revisa el permiso)', shown ? 'success' : 'error');
    });
  }

  const notifSettingsRow = page.querySelector('#notifSettingsRow');
  if (notifSettingsRow) {
    notifSettingsRow.addEventListener('click', openNotifSettingsSheet);
    notifSettingsRow.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openNotifSettingsSheet();
      }
    });
  }

  // ===== NAME EDIT (editor inline, sin prompt() nativo) =====
  const editNameBtn = page.querySelector('#editNameBtn');
  const profileNameEl = page.querySelector('#profileName');
  const nameEditor = page.querySelector('#profileNameEditor');
  const nameInput = page.querySelector('#profileNameInput');
  const nameSaveBtn = page.querySelector('#profileNameSave');
  const nameCancelBtn = page.querySelector('#profileNameCancel');

  function openNameEditor() {
    if (!nameEditor || !nameInput) return;
    nameInput.value = userStore.getUser()?.name || '';
    nameEditor.hidden = false;
    nameInput.focus();
    nameInput.select();
  }

  function closeNameEditor() {
    if (nameEditor) nameEditor.hidden = true;
  }

  function commitName() {
    const val = nameInput.value.trim();
    if (!val) {
      showToast('El nombre no puede estar vacío', 'error');
      nameInput.focus();
      return;
    }
    const currentName = userStore.getUser()?.name || '';
    if (val !== currentName) {
      userStore.updateProfile({ name: val }, true);
      // Sincroniza también la tabla profiles: el Admin, las invitaciones de
      // juego y el selector de rivales leen de ahí (best effort, no bloquea).
      db.saveProfile({ name: val }).catch(err => console.warn('[profile] sync nombre:', err?.message));
      if (profileNameEl) profileNameEl.textContent = val;
      const initialEl = page.querySelector('#profileInitial');
      if (initialEl) initialEl.textContent = val.charAt(0).toUpperCase();
      showToast('Nombre actualizado', 'success');
    }
    closeNameEditor();
    // Accesibilidad: devuelve el foco al botón de editar tras guardar
    if (editNameBtn) editNameBtn.focus();
  }

  if (editNameBtn && nameEditor && nameInput) {
    editNameBtn.addEventListener('click', openNameEditor);
    nameSaveBtn?.addEventListener('click', commitName);
    nameCancelBtn?.addEventListener('click', closeNameEditor);
    nameInput.addEventListener('keydown', (e) => {
      // Enter/Escape que confirman un candidato de IME no son «guardar» ni «cerrar».
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter') { e.preventDefault(); commitName(); }
      if (e.key === 'Escape') { e.preventDefault(); closeNameEditor(); }
    });
    nameInput.addEventListener('blur', (e) => {
      // Cierra solo si el foco sale fuera de los controles del editor
      if (!nameEditor.contains(e.relatedTarget)) closeNameEditor();
    });
  }

  // ===== LOGOUT =====
  page.querySelector('#logoutBtn')?.addEventListener('click', async () => {
    try {
      await auth.signOut();
      // replace: tras logout, Atrás no debe volver a la página protegida
      router.replace('/login');
    } catch (err) {
      showToast('Error al cerrar sesión', 'error');
    }
  });

  // ===== APP (versión, novedades) =====
  page.querySelector('#noveltiesBtn')?.addEventListener('click', () => {
    const body = WHATS_NEW.map(v => `
      <div class="prof-novelties__version">
        <div class="prof-novelties__badge">v${escapeHtml(v.version)}</div>
        <ul class="prof-novelties__list">
          ${v.items.map(i => `<li>${escapeHtml(i)}</li>`).join('')}
        </ul>
      </div>
    `).join('');
    openSheet({ title: 'Novedades', body });
  });
  page.querySelector('#tmdbCreditsBtn')?.addEventListener('click', () => {
    openSheet({
      title: 'Créditos y fuentes',
      body: `<div class="prof-tmdb-credits"><a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" aria-label="The Movie Database"><img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg" alt="TMDB"></a><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">themoviedb.org</a></div>`,
    });
  });

  return page;
}

// ==========================================
// SHEET GENÉRICO (modal accesible)
// ==========================================
function openSheet({ title, body, onClose }) {
  // Elimina sheets previos abiertos (evita apilamiento al reabrir)
  document.querySelectorAll('.prof-sheet-overlay').forEach(o => o.remove());

  const overlay = document.createElement('div');
  overlay.className = 'prof-sheet-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', title);
  overlay.innerHTML = `
    <div class="prof-sheet">
      <div class="prof-sheet__header">
        <div class="prof-sheet__title">${title}</div>
        <button type="button" class="prof-sheet__close" aria-label="Cerrar">✕</button>
      </div>
      <div class="prof-sheet__body">${body}</div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-open'));

  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    overlay.classList.remove('is-open');
    setTimeout(() => {
      overlay.remove();
      onClose?.();
    }, 250);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('.prof-sheet__close').addEventListener('click', close);
  const firstFocusable = overlay.querySelector('button');
  if (firstFocusable) firstFocusable.focus();
  return close;
}


