/* ==========================================
   Personal Hub v2 — App Shell
   Layout principal con sidebar (desktop) y bottom-nav (móvil)
   Oculta navegación en login y en OsitosWorld
   ========================================== */

import { userStore } from '../stores/user.store.js';
import { auth } from '../services/auth.service.js';
import { BottomNav } from './BottomNav.js';
import { Sidebar } from './Sidebar.js';
import { renderPageIcon } from './PageHeader.js';
import {
  isChromeHidden,
  isMobileRoot,
  mobileTopbarMeta,
  mobileBackTarget,
  homePathFor,
  isVisibleTo,
  roleFor,
} from '../routes.js';
import { setMoodWelcomeState } from './moodWelcomeState.js';
import { initPWA, isStandalone } from '../services/pwa.service.js';
import {
  initNativeApp,
  initNativePush,
  initDeepLinks,
  registerNativePush,
} from '../services/native.service.js';
import { closeLightbox } from './MediaLightbox.js';
import { installGlobalSearch } from './GlobalSearch.js';
import { showToast } from './Toast.js';
import {
  getUserPref,
  setUserPref,
  removeUserPref,
  cleanupLegacyKeys,
  migrateUserPref,
  getUserId,
} from '../utils/userStorage.js';
import { todayISO, hourInSpain, spainMsOnDate, nextDayISO } from '../utils/format.js';

let authenticatedRuntimePromise = null;
let authenticatedRuntime = null;

function loadAuthenticatedRuntime() {
  if (!authenticatedRuntimePromise) {
    authenticatedRuntimePromise = Promise.all([
      import('../services/db.service.js'),
      import('../services/cycle.service.js'),
      import('../services/widgets.service.js'),
      import('../services/notifications.service.js'),
      import('../services/listenTogether.service.js'),
      import('../services/player.service.js'),
      import('../services/realtime.service.js'),
      import('../services/presence.service.js'),
      import('../services/location.service.js'),
      import('../services/device.service.js'),
      import('../stores/mood.store.js'),
      import('./GameInviteCenter.js'),
      import('./NowPlayingBar.js'),
      import('./WelcomeScreen.js'),
      import('./SleepCheckinScreen.js'),
    ]).then(([dbModule, cycle, widgets, notifications, listenTogether, player, realtime, presence, location, device, mood, inviteCenter, nowPlaying, welcome, sleep]) => {
      authenticatedRuntime = {
        db: dbModule.db,
        cycle,
        widgets,
        notifications,
        listenTogether,
        player: player.player,
        realtime,
        presence,
        location,
        device,
        moodStore: mood.moodStore,
        GameInviteCenter: inviteCenter.GameInviteCenter,
        NowPlayingBar: nowPlaying.NowPlayingBar,
        WelcomeScreen: welcome.WelcomeScreen,
        SleepCheckinScreen: sleep.SleepCheckinScreen,
      };
      return authenticatedRuntime;
    }).catch(error => {
      authenticatedRuntimePromise = null;
      throw error;
    });
  }
  return authenticatedRuntimePromise;
}

export function AppShell(router) {
  const app = document.getElementById('app');
  app.className = 'app-shell';

  // Skip link: permite saltar la navegación con teclado (WCAG 2.4.1)
  // Usa click handler con preventDefault: un href="#app-content" alteraría
  // location.hash y dispararía el hash-router.
  const skipLink = document.createElement('a');
  skipLink.className = 'skip-link';
  skipLink.href = '#app-content';
  skipLink.textContent = 'Saltar al contenido';
  skipLink.addEventListener('click', e => {
    e.preventDefault();
    contentEl.focus({ preventScroll: false });
  });
  app.appendChild(skipLink);

  // Barra superior móvil: una flecha persistente y contextual se siente más
  // nativa que obligar a buscar un enlace de vuelta al final de cada página.
  const mobileTopBar = document.createElement('header');
  mobileTopBar.className = 'mobile-topbar';
  mobileTopBar.setAttribute('aria-label', 'Navegación de página');
  app.appendChild(mobileTopBar);

  // Motivos estáticos y no interactivos: la capa vive por encima de cada ruta,
  // sin meterse en tarjetas, navegación ni páginas inmersivas. Los emojis
  // coloreados (corazones, osos, estrellas) conservan su color propio; los
  // neutros (✦ ✿) heredan el tono del tema vía `color: currentColor`.
  const ambientDecor = document.createElement('div');
  ambientDecor.className = 'ambient-decor';
  ambientDecor.setAttribute('aria-hidden', 'true');
  ambientDecor.innerHTML = [
    ['🤍', 'heart-white'],
    ['⭐', 'star'],
    ['🧸', 'bear'],
    ['❤️', 'heart-red'],
    ['✨', 'sparkle'],
    ['🐻', 'bear'],
    ['🌸', 'flower'],
    ['💗', 'heart-pink'],
    ['✧', 'sparkle'],
    ['🌟', 'star'],
    ['🌷', 'flower'],
    ['🤍', 'heart-white'],
    ['🧸', 'bear'],
    ['💫', 'sparkle'],
    ['❤️', 'heart-red'],
    ['⭐', 'star'],
  ]
    .map(([ch, tone]) => `<span class="${tone}">${ch}</span>`)
    .join('');
  app.appendChild(ambientDecor);

  // Contenido: el router monta dentro de .shell > .main > .content.
  // Estructura del sistema nuevo (habitos-web): la sidebar ocupa su
  // columna fija y el contenido scrollea por su cuenta en escritorio.
  const shellEl = document.createElement('div');
  shellEl.className = 'shell';

  const mainEl = document.createElement('main');
  mainEl.className = 'main';

  const contentEl = document.createElement('div');
  contentEl.className = 'content';
  contentEl.id = 'app-content';
  contentEl.tabIndex = -1;

  mainEl.appendChild(contentEl);
  shellEl.appendChild(mainEl);
  app.appendChild(shellEl);

  // Point the router at the content container
  router.setContainer(contentEl);

  // Sidebar (escritorio) — dentro del shell, antes del contenido
  const sidebar = Sidebar(router);
  shellEl.prepend(sidebar);

  // Bottom nav (móvil)
  const bottomNav = BottomNav(router);
  app.appendChild(bottomNav);

  // Búsqueda global: Ctrl/⌘ + K en cualquier sitio y el botón «Buscar» del
  // menú lateral en escritorio (ya no hay botón flotante). No se añade
  // ninguna ruta: busca entre los módulos que ya existen.
  installGlobalSearch({ router, isAdmin: () => userStore.isAdmin });

  let nowPlayingBar = null;
  let gameInviteCenter = null;
  let listenTogetherReady = false;
  function startAuthenticatedShellFeatures(runtime) {
    if (!nowPlayingBar) {
      nowPlayingBar = runtime.NowPlayingBar(router);
      app.appendChild(nowPlayingBar);
    }
    if (!gameInviteCenter) {
      gameInviteCenter = runtime.GameInviteCenter(router);
      app.appendChild(gameInviteCenter);
    }
    if (listenTogetherReady) return;
    listenTogetherReady = true;
    runtime.listenTogether.initListenTogether();

    // El estado de reproducción compartido solo se suscribe durante una
    // sesión iniciada; en Login no necesita abrir canales ni cargar servicios.
    runtime.listenTogether.onListenTogether(({ type, payload }) => {
      if (type === 'state') {
        const state = runtime.listenTogether.getListenTogetherState();
        if (state.active) runtime.listenTogether.initListenStateRealtime();
        else runtime.listenTogether.stopListenStateRealtime();
        return;
      }
      if (type !== 'listen' || !payload?.song_key) return;
      import('../pages/Canciones.js')
        .then(mod => {
          const song = mod.findSongByKey(payload.song_key);
          if (!song) return;
          runtime.player.setInfo({ title: song.title, artist: song.artist || '', cover: song.cover || '' });
          if (runtime.player.audio.src !== song.audio) {
            runtime.player.audio.src = song.audio;
            runtime.player.audio.currentTime = 0;
          }
          if (Number.isFinite(payload.position) && payload.position > 0
            && Math.abs(runtime.player.audio.currentTime - payload.position) > 2) {
            runtime.player.audio.currentTime = payload.position;
          }
          if (payload.playing === true && runtime.player.audio.paused) {
            runtime.player.audio.play().catch(() => {});
          } else if (payload.playing === false && !runtime.player.audio.paused) {
            runtime.player.audio.pause();
          }
        })
        .catch(() => {});
    });
  }

  // Qué rutas llevan barra de vuelta, cómo se llama cada una, sin navegación
  // y hacia dónde vuelve el botón Atrás: todo sale del registro de rutas
  // (src/routes.js), que es la única lista de pantallas de la aplicación.
  function updateMobileTopBar(path) {
    const role = roleFor(userStore.isAdmin);
    const basePath = path.split('?')[0];
    const shouldShow = !isChromeHidden(path) && !isMobileRoot(basePath, role);

    mobileTopBar.classList.toggle('is-visible', shouldShow);
    if (!shouldShow) {
      mobileTopBar.replaceChildren();
      return;
    }

    const meta = mobileTopbarMeta(basePath);
    mobileTopBar.innerHTML = `
      <button type="button" class="mobile-topbar__back" aria-label="Volver">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        <span>Volver</span>
      </button>
      <h1 class="mobile-topbar__title">
        <span class="mobile-topbar__icon">${renderPageIcon(meta.icon, 'mobile-topbar__icon-svg')}</span>
        <span class="mobile-topbar__title-text">${meta.label}</span>
      </h1>
      <span class="mobile-topbar__spacer" aria-hidden="true"></span>
    `;
    mobileTopBar.querySelector('.mobile-topbar__back').addEventListener('click', () => {
      router.back(mobileBackTarget(path, role));
    });
  }

  // Store ref to remove welcome overlay on route change
  let currentWelcomeOverlay = null;
  let currentSleepOverlay = null;
  let moodTimer = null;
  let moodCheckGeneration = 0;
  let moodDeferredDate = null;
  let moodSyncPromise = null; // resolves once today's mood has been synced with the server
  let moodNotifCleanup = null; // unsubscribe del aviso de ánimo al admin (sólo admin)

  // Toast al Admin cuando la usuaria registra su ánimo (Realtime + polling).
  // El aviso de sistema llega por push desde el servidor (notify-admin), así
  // que llegue o no la web abierta. Filtra los propios ánimos del admin.
  const attachAdminMoodListener = () => {
    const onMood = e => {
      const mood = e?.detail;
      if (!mood) return;
      if (mood.user_id === getUserId()) return; // no avisar por el propio admin
      // La fila puede traer varias emociones codificadas: el aviso habla en
      // lenguaje normal, no en el formato de almacenamiento.
      const parsed = authenticatedRuntime?.moodStore.resolveMood({
        mood: mood.mood,
        label: mood.label,
        emoji: mood.emoji,
        score: mood.score,
      });
      showToast(`${parsed?.emoji || '🫶'} ${parsed?.label || 'Ánimo registrado'}`, 'info', 4000);
    };
    window.addEventListener('ph:mood-changed', onMood);
    return () => window.removeEventListener('ph:mood-changed', onMood);
  };

  /** Controla la visibilidad de la navegación según la ruta actual */
  function updateNavigation(path) {
    const shouldHide = isChromeHidden(path);
    app.classList.toggle('no-nav', shouldHide);
    // has-sidebar = hay navegación lateral visible (lo usan la barra del
    // reproductor y las vistas inmersivas para alinearse al contenido).
    app.classList.toggle('has-sidebar', !shouldHide);
  }

  // Wait for auth restoration before guarding routes
  const authReady = auth.isReady();

  // Techo entre revalidaciones de la cuenta (rol + enabled) en el guard.
  const ACCOUNT_CHECK_TTL_MS = 60_000;
  let lastAccountCheck = 0;

  // Redirect to login if not authenticated
  router.beforeEach(async (path, currentRoute) => {
    // Make sure auth state has been restored before deciding
    await authReady;

    // Revalida el estado de la cuenta (profiles.role + profiles.enabled)
    // con un techo de 60 s. Así una cuenta deshabilitada con la pestaña
    // abierta pierde el acceso en la siguiente navegación, en vez de
    // mantenerlo hasta que caduque el JWT. La decisión real de seguridad
    // está en la RLS (is_enabled) y en /api/*; esto es la capa de UX.
    if (userStore.isLoggedIn) {
      const last = lastAccountCheck;
      if (!last || Date.now() - last > ACCOUNT_CHECK_TTL_MS) {
        lastAccountCheck = Date.now();
        await auth.refreshAccount();
      }
    }

    const isLoggedIn = userStore.isLoggedIn;

    // Update navigation visibility
    updateNavigation(path);
    updateMobileTopBar(path);

    // Remove any lingering welcome overlay
    if (currentWelcomeOverlay) {
      currentWelcomeOverlay.remove();
      currentWelcomeOverlay = null;
      setMoodWelcomeState('clear');
      window.dispatchEvent(new CustomEvent('ph:mood-welcome-done'));
    }
    if (currentSleepOverlay) {
      currentSleepOverlay.remove();
      currentSleepOverlay = null;
      setMoodWelcomeState('clear');
    }

    document.body.style.overflow = '';

    // Close lightbox if open when navigating between pages
    closeLightbox();

    // Check route protection
    const route = router.matchRoute(path);

    // Protect all routes except login
    // NOTA: se usa router.replace() para que el redirect no acumule una
    // entrada de historial — si se usara push, el botón Atrás volvería a la
    // ruta protegida y provocaría un bucle infinito de redirects.
    if (!isLoggedIn && path !== '/login') {
      router.replace('/login');
      return false;
    }

    // If logged in and on login page, go home
    // Durante una recuperación Supabase crea una sesión temporal para poder
    // cambiar la contraseña: no la desviamos a Inicio antes de mostrar el form.
    const isPasswordRecovery = currentRoute?.query?.recovery === '1'
      || new URLSearchParams(window.location.search).get('recovery') === '1';
    if (isLoggedIn && path === '/login' && !isPasswordRecovery) {
      router.replace('/');
      return false;
    }

    // Admin-only routes
    if (route?.adminOnly) {
      // El rol definitivo vive en la DB (profiles): con sesión fría aún no ha
      // llegado y isAdmin se decide solo con la lista de emails de respaldo.
      // Refréscalo antes de decidir para no expulsar a un admin real al
      // recargar /admin (deep link o F5).
      await auth.refreshAccount();
      if (!userStore.isAdmin) {
        router.replace('/');
        return false;
      }
    }

    // Cada rol entra por donde le toca: la pantalla diaria ('/') es de la
    // usuaria, así que el admin aterriza en su casa, el panel, donde gestiona
    // los eventos importantes. Se usa replace para no apilar una entrada de
    // historial que vuelva a redirigir.
    const navRole = roleFor(userStore.isAdmin);
    if (!isVisibleTo(path, navRole)) {
      router.replace(homePathFor(navRole));
      return false;
    }

    return true;
  });

  // Update navigation on route change
  router.afterEach(path => {
    updateNavigation(path);
    updateMobileTopBar(path);
    scheduleMoodCheck();
    hideBootSplash();
    // Registro de actividad (analítica): con qué secciones pasa más tiempo
    // cada usuario y su última conexión. Fire-and-forget: nunca bloquea la
    // navegación. Se omite la pantalla de login (no aporta señal útil).
    const visitUser = userStore.getUser();
    if (path && path !== '/login' && visitUser) {
      void loadAuthenticatedRuntime().then(runtime => {
        if (userStore.getUser()?.id !== visitUser.id) return;
        return runtime.db.trackVisit(path);
      }).catch(() => {});
    }
  });

  // Oculta el splash de arranque (index.html) en la primera vista montada.
  // Failsafe: si el render tarda demasiado, se retira solo a los 8s para no
  // dejar una pantalla bloqueada.
  let splashRemoved = false;
  function hideBootSplash() {
    if (splashRemoved) return;
    splashRemoved = true;
    const splash = document.getElementById('boot-splash');
    if (!splash) return;
    splash.classList.add('boot-splash--hide');
    setTimeout(() => splash.remove(), 500);
  }
  setTimeout(hideBootSplash, 8000);

  // Wait for any in-progress mood sync before deciding whether to show the welcome screen
  async function awaitMoodSync() {
    if (moodSyncPromise) {
      try {
        await moodSyncPromise;
      } catch (e) {
        /* ignore */
      }
    }
  }

  // ==========================================
  // Check-in diario de ánimo en el primer inicio del día
  // (la fecha cambia a medianoche en Europe/Madrid).
  // ==========================================
  function shouldShowWelcome() {
    const user = userStore.getUser();

    if (!user || !authenticatedRuntime?.moodStore) return false;
    if (userStore.isAdmin) return false;
    // Already showing?
    if (currentWelcomeOverlay || currentSleepOverlay || document.querySelector('.welcome-overlay, .sleep-checkin-overlay')) return false;
    // Don't show on login page
    if (window.location.hash === '#/login') return false;
    // Already answered/skipped today?
    if (authenticatedRuntime.moodStore.hasSeenToday()) return false;
    return true;
  }

  function showWelcome() {
    if (!shouldShowWelcome()) return false;

    const today = todayISO();

    // Prevent double-show if a welcome is already displayed
    if (currentWelcomeOverlay || currentSleepOverlay || document.querySelector('.welcome-overlay, .sleep-checkin-overlay')) return false;

    // El overlay se pregunta en cada entrada hasta que se responde (lo filtra
    // shouldShowWelcome). El aviso de sistema sí sale sólo 1 vez al día.
    if (getUserPref('welcomeShownDate') !== today) {
      setUserPref('welcomeShownDate', today);
      // Notificación local (app abierta) con el saludo según la hora española.
      // Respeta el interruptor «Recordatorio diario»: es su texto («Bienvenida
      // y novedades»), así que apagarlo tiene que apagar también este aviso, no
      // solo las novedades y el push del servidor.
      if (authenticatedRuntime.notifications.getNotifSettings().daily) {
        const hour = hourInSpain();
        const greeting =
          hour < 12 ? '¡Buenos días! ☀️' : hour < 19 ? '¡Buenas tardes! 🌤️' : '¡Buenas noches! 🌙';
        authenticatedRuntime.notifications.showDailyNotification(
          greeting,
          '¿Cómo te sientes hoy? Abre Tamp para registrarlo.'
        );
        // Marca el día para que el SW (app cerrada) no la duplique: 1 vez/día
        authenticatedRuntime.notifications.markWelcomeShownToday();
      }
    }

    const ws = authenticatedRuntime.WelcomeScreen({
      onDone: ({ deferred = false } = {}) => {
        currentWelcomeOverlay = null;
        if (deferred) moodDeferredDate = todayISO();
        // La pregunta de sueño es independiente y puede abrirse al cerrar
        // esta bienvenida; mantiene en espera las hojas de eventos especiales.
        setMoodWelcomeState('pending');
        scheduleMoodCheck();
      },
    });
    currentWelcomeOverlay = ws;
    // Al body y no a #app: el shell pone `position: relative` a sus hijos y
    // eso dejaba la bienvenida desplazada y recortada en vez de a pantalla
    // completa. El overlay ya se crea suelto por el mismo motivo.
    document.body.appendChild(ws);
    setMoodWelcomeState('showing');
    return true;
  }

  function showSleepCheckin() {
    if (currentWelcomeOverlay || currentSleepOverlay || document.querySelector('.welcome-overlay, .sleep-checkin-overlay')) return false;
    if (!authenticatedRuntime) return false;
    currentSleepOverlay = authenticatedRuntime.SleepCheckinScreen({
      onDone: () => {
        currentSleepOverlay = null;
        setMoodWelcomeState('pending');
        scheduleMoodCheck();
      },
    });
    setMoodWelcomeState('showing');
    return true;
  }

  async function scheduleMoodCheck() {
    clearTimeout(moodTimer);
    const generation = ++moodCheckGeneration;
    // Invalida el estado anterior (también al cambiar el día): hasta terminar
    // la sincronización no se debe abrir un evento con el ánimo aún pendiente.
    const user = userStore.getUser();
    setMoodWelcomeState(user && !userStore.isAdmin ? 'pending' : 'clear');

    // Make sure we have the latest server state before deciding
    await awaitMoodSync();
    if (generation !== moodCheckGeneration) return;

    if (!user) {
      setMoodWelcomeState('clear');
      return;
    }
    const currentUser = userStore.getUser();
    if (!currentUser) {
      setMoodWelcomeState('clear');
      return;
    }
    const runtime = await loadAuthenticatedRuntime();
    if (generation !== moodCheckGeneration || userStore.getUser()?.id !== currentUser.id) return;

    // Novedades diarias (la dedupe interna evita repetir; es barato si ya se notificó)
    runtime.notifications.notifyTodayNovelties();
    // Cartas nuevas de Open When sin abrir (dedupe: 1 aviso por carta)
    runtime.notifications.notifyNewOpenWhenLetters();

    const now = new Date();
    if (!userStore.getUser() || userStore.isAdmin) {
      setMoodWelcomeState('clear');
      return;
    }

    // Se muestra en el primer inicio del día de la princesa, a cualquier hora.
    // El próximo check se arma a medianoche de España para el día siguiente.
    const nextDayCheck = spainMsOnDate(nextDayISO(now), 0);
    const scheduleNextDay = () => {
      moodTimer = setTimeout(scheduleMoodCheck, Math.max(1000, nextDayCheck - Date.now()));
    };

    const today = todayISO();
    if (moodDeferredDate !== today) moodDeferredDate = null;
    if (!runtime.moodStore.hasSeenToday() && moodDeferredDate !== today) {
      if (!showWelcome()) {
        setMoodWelcomeState(document.querySelector('.welcome-overlay, .sleep-checkin-overlay') ? 'showing' : 'clear');
      }
    } else {
      const deferredOnThisDevice = getUserPref('sleepPromptDismissedDate') === today;
      if (!deferredOnThisDevice) {
        let checkin;
        try {
          checkin = await runtime.cycle.getSleepCheckinStatus(today);
        } catch (error) {
          console.warn('[sueño] No se pudo comprobar el registro diario:', error?.message || error);
          showToast(error?.message || 'No se pudo revisar el registro diario de sueño', 'error');
          setMoodWelcomeState('clear');
          scheduleNextDay();
          return;
        }
        if (generation !== moodCheckGeneration) return;
        if (!checkin.completed) {
          if (!showSleepCheckin()) {
            setMoodWelcomeState(document.querySelector('.welcome-overlay, .sleep-checkin-overlay') ? 'showing' : 'clear');
          }
        } else {
          setMoodWelcomeState('clear');
        }
      } else {
        setMoodWelcomeState('clear');
      }
    }
    scheduleNextDay();
  }

  // Los temporizadores pueden quedar suspendidos cuando Android/WebView duerme.
  // Recalcular al volver al primer plano cubre el cambio de día durante la pausa.
  const recheckDailyCheckins = () => {
    if (document.visibilityState === 'visible') scheduleMoodCheck();
  };
  document.addEventListener('visibilitychange', recheckDailyCheckins);
  window.addEventListener('focus', recheckDailyCheckins);
  window.addEventListener('personalhub:native-resume', recheckDailyCheckins);

  // ── Navegación desde notificaciones ──
  // El SW envía { type: 'NAVIGATE', url } al tocar una notificación
  // (el click en la notificación abre la sección correspondiente).
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      const data = event.data || {};
      if (data.type === 'NAVIGATE' && data.url) {
        router.navigate(data.url);
      }
    });
  }

  // ── Nombre y foto compartidos ──
  // Los latidos de posición y presencia llevan una copia del nombre y de la
  // foto: son la única vía por la que la otra cuenta puede verlos, porque la
  // RLS de `profiles` no le deja leer la fila del otro. Esa copia se tomaba al
  // iniciar sesión y no se refrescaba nunca, así que un avatar nuevo no
  // llegaba al otro dispositivo hasta recargar. Aquí se actualiza y se escribe.
  let sharedIdentity = null;
  function syncSharedIdentity(user) {
    if (!user) {
      sharedIdentity = null;
      return;
    }
    const next = { name: user.name || '', avatar: user.avatar || '' };
    if (
      sharedIdentity &&
      sharedIdentity.name === next.name &&
      sharedIdentity.avatar === next.avatar
    ) {
      return;
    }
    sharedIdentity = next;
    authenticatedRuntime?.location.updateSharedIdentity(next);
    authenticatedRuntime?.presence.updatePresenceIdentity(next);
  }

  // Re-evaluate schedule whenever the user state changes
  let legacyKeysCleaned = false;
  let schedulePending = false;
  let authenticatedExtensionsStarted = false;
  // onChange se invoca una vez al suscribirse, antes de que auth termine de
  // restaurar la sesión. Ese null inicial no es un logout y no debe borrar
  // la configuración persistente del servicio nativo.
  let hadAuthenticatedUser = Boolean(userStore.getUser());
  let nativePushSessionId = null;
  userStore.onChange(async () => {
    // Al reautenticar, congela la bienvenida temática hasta conocer el ánimo
    // sincronizado de esta cuenta (evita que una sesión previa dé vía libre).
    setMoodWelcomeState(userStore.getUser() && !userStore.isAdmin ? 'pending' : 'clear');

    // Clean up old global localStorage keys once per session now that
    // these preferences are stored per-user.
    if (userStore.getUser() && !legacyKeysCleaned) {
      cleanupLegacyKeys();
      // Migra (preservando datos) las claves legacy de Canciones/Home a su clave por-usuario.
      // No están en LEGACY_KEYS a propósito: ahí se borrarían antes de poder migrarse.
      migrateUserPref('favSongs');
      migrateUserPref('continueTrack');
      legacyKeysCleaned = true;
    }

    // Sync today's mood with the server so the welcome screen doesn't ask
    // again if it was already answered on another device.
    if (userStore.getUser()) {
      hadAuthenticatedUser = true;
      const sessionUserId = userStore.getUser().id;
      const runtimePromise = loadAuthenticatedRuntime();
      moodSyncPromise = runtimePromise.then(runtime => {
        if (userStore.getUser()?.id !== sessionUserId) return;
        return runtime.moodStore.fetchTodayMood();
      }).catch(() => {});
      const runtime = await runtimePromise;
      if (userStore.getUser()?.id !== sessionUserId) return;
      startAuthenticatedShellFeatures(runtime);
      if (!authenticatedExtensionsStarted) {
        runtime.widgets.initMoodWidgetSync();
        runtime.widgets.initWidgetSync();
        runtime.device.startDeviceMonitor();
        authenticatedExtensionsStarted = true;
      }
      // Tiempo real: los cambios del Admin se propagan a todos los usuarios
      // (Realtime + polling). Se inicia al loguearse y se detiene al salir.
      runtime.realtime.initRealtime();
      // Presencia real (quién está conectado): la usa el chat de Mal Día.
      const profileUser = userStore.getUser();
      runtime.presence.startPresence({
        userId: profileUser.id,
        isAdmin: userStore.isAdmin,
        name: profileUser.name || '',
        avatar: profileUser.avatar || '',
      });
      // Si acaba de cambiar su foto en Perfil, las copias que lee la otra
      // cuenta se refrescan aquí (y se escriben en el acto).
      syncSharedIdentity(profileUser);
      // Seguimiento del móvil: si ya estaba activo, se refrescan las
      // credenciales para que el servicio nativo pueda seguir enviando.
      void runtime.device.syncBackgroundTracking();
      // Aviso al Admin cuando la usuaria registra su estado de ánimo.
      // Sólo el admin escucha: el usuario ya se avisa a sí mismo en el store.
      if (userStore.isAdmin && !moodNotifCleanup) {
        moodNotifCleanup = attachAdminMoodListener();
      }
      // Preferencias de avisos (023): se adoptan las del servidor si allí son
      // más recientes y DESPUÉS se pasan al service worker, que lee el
      // silencio de IndexedDB — al revés se quedaría con el horario viejo.
      runtime.notifications.syncNotifPrefs().finally(() => runtime.notifications.syncReminderState());
      runtime.notifications.resyncPushSubscription();
      // En la app Android el canal es FCM: el alta se reintenta con cada inicio de sesión.
      const pushUserId = userStore.getUser()?.id || null;
      const newPushSession = !!pushUserId && pushUserId !== nativePushSessionId;
      nativePushSessionId = pushUserId;
      registerNativePush({ activateSession: newPushSession });
      // Notificación diaria de novedades (dedupe 1/día + puerta 8 AM)
      runtime.notifications.notifyTodayNovelties();
      // Cartas nuevas de Open When sin abrir (dedupe: 1 aviso por carta)
      runtime.notifications.notifyNewOpenWhenLetters();
    } else {
      nativePushSessionId = null;
      moodSyncPromise = null;
      syncSharedIdentity(null);
      // Logout: desactiva todo (incluida la sincronización en tiempo real)
      authenticatedRuntime?.realtime.stopRealtime();
      authenticatedRuntime?.presence.stopPresence();
      // Solo parar al pasar de una sesión real a logout. El null inicial
      // mientras se restaura Auth no debe desactivar el seguimiento guardado.
      if (hadAuthenticatedUser) {
        hadAuthenticatedUser = false;
        void authenticatedRuntime?.device.disableBackgroundTracking();
      }
      authenticatedRuntime?.notifications.syncReminderState();
      if (moodNotifCleanup) {
        moodNotifCleanup();
        moodNotifCleanup = null;
      }
    }

    // Debounce: avoid scheduling multiple checks when onChange fires rapidly
    if (!schedulePending) {
      schedulePending = true;
      // Small delay to let auth state settle before deciding
      setTimeout(() => {
        schedulePending = false;
        scheduleMoodCheck();
      }, 200);
    }
  });

  // Debug helpers para testear la bienvenida (solo en desarrollo)
  if (import.meta.env.DEV) {
    window.__resetMoodDate = () => {
      const user = userStore.getUser();
      if (user) {
        localStorage.removeItem(`ph.moodDate.${user.id}`);
        localStorage.removeItem(`ph.mood.${user.id}`);
      } else {
        localStorage.removeItem('ph.moodDate');
        localStorage.removeItem('ph.mood');
      }
      removeUserPref('welcomeShownDate');
      scheduleMoodCheck();
    };
    window.__showWelcomeNow = () => {
      const user = userStore.getUser();
      if (user) {
        localStorage.removeItem(`ph.moodDate.${user.id}`);
        localStorage.removeItem(`ph.mood.${user.id}`);
      } else {
        localStorage.removeItem('ph.moodDate');
      }
      removeUserPref('welcomeShownDate');
      showWelcome();
    };
  }

  // Initial navigation state
  updateNavigation(router.getCurrentPath());
  updateMobileTopBar(router.getCurrentPath());

  // ── Inicializar capa nativa (Capacitor) ──
  // No-op en el navegador: allí no se descarga ningún paquete @capacitor/*.
  initNativeApp();
  // Tocar un widget abre su pantalla (personalhub://juntos).
  initDeepLinks(router);
  // Notificaciones de la app Android: tocar un aviso abre su sección.
  initNativePush({ onNavigate: url => router.navigate(url) });

  // ── Inicializar PWA ──
  // Pequeño delay para no bloquear la carga inicial
  setTimeout(() => {
    initPWA();
  }, 1000);

  // ── Añadir clase standalone si corresponde ──
  if (isStandalone()) {
    document.documentElement.classList.add('is-standalone');
  }

  return app;
}
