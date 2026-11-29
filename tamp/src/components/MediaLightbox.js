import { escapeHtml, safeUrl } from '../utils/escape.js';
import { pushOverlayHistory, finalizeOverlayClose } from '../utils/overlayHistory.js';
import { mediaUrl } from '../services/media.service.js';

/* ==========================================
   Personal Hub v2 — Media Lightbox Pro
   Zoom · Fullscreen · Thumbnail strip · Desktop-optimized
   ========================================== */

let state = {
  items: [],
  currentIndex: 0,
  rotation: 0,
  videoEl: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  isPanning: false,
  lastTap: 0
};

// ==========================================
// SLIDESHOW — presentación automática
// ==========================================
let slideshowTimer = null;
let slideshowMs = 5000;
let slideshowActive = false;
let slideshowVideo = null;
let slideshowVideoEnded = null;
let lastFocusedElement = null;
let chromeTimer = null;

/**
 * Oculta la barra al cabo de un rato y la devuelve al primer gesto, como los
 * visores del sistema. Un solo temporizador para todo el visor.
 */
function bumpChrome() {
  const box = document.getElementById('mediaLightbox');
  if (!box?.classList.contains('open')) return;
  box.classList.remove('chrome-hidden');
  if (chromeTimer) clearTimeout(chromeTimer);
  chromeTimer = setTimeout(() => {
    if (document.getElementById('mediaLightbox')?.classList.contains('open')) {
      document.getElementById('mediaLightbox').classList.add('chrome-hidden');
    }
  }, 4000);
}

function clearSlideshowVideoBinding() {
  if (!slideshowVideo) return;
  if (slideshowVideoEnded) slideshowVideo.removeEventListener('ended', slideshowVideoEnded);
  // Fuera de presentación, el visor conserva su comportamiento de repetición.
  slideshowVideo.loop = true;
  slideshowVideo = null;
  slideshowVideoEnded = null;
}

function startSlideshow(ms = 5000) {
  stopSlideshow();
  slideshowMs = Number.isFinite(ms) ? Math.max(0, ms) : 5000;
  slideshowActive = true;
  scheduleSlideshow();
}

function stopSlideshow() {
  if (slideshowTimer) { clearTimeout(slideshowTimer); slideshowTimer = null; }
  slideshowActive = false;
  clearSlideshowVideoBinding();
}

/** Programa el siguiente avance según el tipo de contenido actual. */
function scheduleSlideshow() {
  if (!slideshowActive) return;
  if (!document.getElementById('mediaLightbox')?.classList.contains('open')) {
    stopSlideshow();
    return;
  }
  if (state.items.length <= 1) return;

  if (slideshowTimer) { clearTimeout(slideshowTimer); slideshowTimer = null; }
  const item = getItem();

  if (item?.type === 'video') {
    const video = state.videoEl;
    if (!video) {
      // render() aún no ha terminado de montar el reproductor.
      slideshowTimer = setTimeout(scheduleSlideshow, 50);
      return;
    }
    if (slideshowVideo === video) return;
    clearSlideshowVideoBinding();
    video.loop = false;
    slideshowVideo = video;
    slideshowVideoEnded = () => {
      slideshowVideo = null;
      slideshowVideoEnded = null;
      if (slideshowActive) nextMedia();
    };
    video.addEventListener('ended', slideshowVideoEnded, { once: true });
    return;
  }

  clearSlideshowVideoBinding();
  slideshowTimer = setTimeout(() => {
    slideshowTimer = null;
    if (slideshowActive) nextMedia();
  }, slideshowMs);
}

/** Reinicia la espera tras una navegación manual (el usuario manda). */
function pokeSlideshow() {
  if (slideshowActive) scheduleSlideshow();
}

// ==========================================
// PRELOAD — estilo TikTok: los vecinos ya cargados
// ==========================================
let preloadPool = [];

function clearPreloadPool() {
  preloadPool.forEach(p => {
    if (p && p.tagName === 'VIDEO') { try { p.pause(); p.removeAttribute('src'); p.load(); } catch (e) {} }
  });
  preloadPool = [];
}

/**
 * Precarga imágenes/vídeos vecinos (2 siguientes + 1 anterior) para que
 * al navegar ya estén listos, ahorrando esperas — patrón TikTok.
 */
function preloadAround(idx) {
  clearPreloadPool();
  const items = state.items;
  if (!items?.length) return;
  const targets = [idx + 1, idx + 2, idx - 1];
  targets.forEach(t => {
    const i = ((t % items.length) + items.length) % items.length;
    const item = items[i];
    if (!item || i === idx) return;
    if (item.type === 'video') {
      const v = document.createElement('video');
      v.preload = 'auto';
      v.muted = true;
      const s = document.createElement('source');
      s.src = browserVideoSrc(item.src);
      s.type = detectMime(s.src);
      v.appendChild(s);
      try { v.load(); } catch (e) {}
      preloadPool.push(v);
    } else {
      const img = new Image();
      img.src = lightboxSrc(item.src);
      img.decoding = 'async';
      preloadPool.push(img);
    }
  });
}

// Cloudinary helper: generate optimized URL for lightbox (full quality)
function lightboxSrc(src) {
  // Firma primero (Storage privado) y luego aplica la transformación de
  // Cloudinary, que es un no-op para cualquier otro host.
  const value = mediaUrl(src);
  if (!value) return value;
  if (value.includes('res.cloudinary.com') && value.includes('/image/upload/')) {
    return value.replace('/image/upload/', '/image/upload/q_auto:best,f_auto,dpr_auto,c_limit,w_1920/');
  }
  return value;
}

function detectMime(src) {
  if (/\.webm(\?.*)?$/i.test(src)) return 'video/webm';
  if (/\.mov(\?.*)?$/i.test(src)) return 'video/quicktime';
  return 'video/mp4';
}

/**
 * Asegura que una URL de vídeo de Cloudinary use H.264 (AVC) en vez de
 * HEVC (H.265). Los navegadores desktop/android no decodifican HEVC
 * por defecto, resultando en pantalla negra. Cloudinary sirve H.264
 * al añadir la transformación /f_mp4,vc_h264/ en la URL.
 * Solo se transforman URLs de Cloudinary; el resto se devuelve tal cual.
 */
function browserVideoSrc(src) {
  const value = mediaUrl(src);
  if (!value) return value;
  if (!value.includes('res.cloudinary.com') || !value.includes('/video/upload/')) return value;
  // Si ya tiene la transformación de codec, no duplicar
  if (/vc_h264|f_mp4/.test(value)) return value;
  // Insertar f_mp4,vc_h264 justo después de /video/upload/
  return value.replace('/video/upload/', '/video/upload/f_mp4,vc_h264/');
}

function getItem() { return state.items[state.currentIndex]; }

/** Nombre de archivo razonable para «Guardar» (el original conserva su nombre). */
function mediaFileName(src) {
  try {
    const name = new URL(src, window.location.href).pathname.split('/').pop() || '';
    return name || `personalhub-${Date.now()}.jpg`;
  } catch {
    return `personalhub-${Date.now()}.jpg`;
  }
}

/** Descarga el original: un enlace real, sin fetch (evita CORS y firmas). */
function saveCurrentMedia() {
  const item = getItem();
  if (!item) return;

  const href = lightboxSrc(item.src);
  const a = document.createElement('a');
  a.href = href;
  a.download = mediaFileName(href);
  a.rel = 'noopener';
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Comparte con el sistema; si no hay share, copia el enlace. */
async function shareCurrentMedia() {
  const item = getItem();
  if (!item) return;

  const url = lightboxSrc(item.src);
  const title = item.caption || 'Personal Hub';
  const btn = document.getElementById('mlShareBtn');
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      // Cancelar el diálogo no es un error: no se cae al plan B.
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    btn?.classList.add('is-done');
    if (btn) btn.title = 'Enlace copiado';
    setTimeout(() => { btn?.classList.remove('is-done'); if (btn) btn.title = 'Compartir'; }, 1800);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

// ==========================================
// VIDEO PLAYER — reutilizable (galería + calendario)
// ==========================================
const VIDEO_CTRL_HTML = `
  <button class="ml-vc-btn ml-vc-play" title="Reproducir / Pausar" aria-label="Reproducir">
    <svg class="ml-vc-play-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
    <svg class="ml-vc-pause-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style="display:none"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
  </button>
  <span class="ml-vc-time">0:00</span>
  <div class="ml-vc-progress">
    <div class="ml-vc-progress-track">
      <div class="ml-vc-progress-fill"></div>
      <div class="ml-vc-progress-thumb"></div>
    </div>
  </div>
  <span class="ml-vc-time ml-vc-time--total">0:00</span>
  <button class="ml-vc-btn ml-vc-volume" title="Silenciar" aria-label="Silenciar">
    <svg class="ml-vc-vol-on" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
    <svg class="ml-vc-vol-off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:none"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
  </button>
`;

/**
 * Construye un reproductor de vídeo completo con la barra de control glass
 * (play/pausa, progreso, tiempo, volumen) y overlay de play.
 * El vídeo se reproduce automáticamente con sonido (gesto del usuario).
 * Devuelve { wrap, video, playOverlay }.
 */
export function buildVideoPlayer(opts = {}) {
  const { src: rawSrc = '', poster = '', autoplay = true, loop = true, className = 'ml-media' } = opts;
  const src = browserVideoSrc(rawSrc);
  const wrap = document.createElement('div');
  wrap.className = 'ml-video-wrap';

  const video = document.createElement('video');
  video.className = className;
  video.preload = 'auto';
  video.playsInline = true;
  video.loop = loop;
  video.autoplay = autoplay;
  video.muted = false;
  if (poster) video.poster = mediaUrl(poster);
  const source = document.createElement('source');
  source.src = src;
  source.type = detectMime(src);
  video.appendChild(source);

  const ctrlBar = document.createElement('div');
  ctrlBar.className = 'ml-video-controls';
  ctrlBar.innerHTML = VIDEO_CTRL_HTML;

  const playOverlay = document.createElement('button');
  playOverlay.className = 'ml-video-play-overlay';
  playOverlay.title = 'Reproducir';
  playOverlay.setAttribute('aria-label', 'Reproducir video');
  playOverlay.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
  playOverlay.addEventListener('click', (e) => {
    e.stopPropagation();
    video.play().catch(() => {});
    playOverlay.classList.add('hidden');
  });

  wrap.appendChild(video);
  wrap.appendChild(playOverlay);
  wrap.appendChild(ctrlBar);

  // Mensaje de error si el vídeo no carga (formato no soportado, CORS, etc.)
  const errorMsg = document.createElement('p');
  errorMsg.className = 'ml-video-error';
  errorMsg.textContent = 'No se pudo cargar el vídeo 😔';
  errorMsg.style.cssText = 'display:none;text-align:center;color:rgba(255,255,255,.6);margin:12px 0;font-size:var(--fs-sm);';

  video.addEventListener('error', () => {
    // Solo mostrar si el source tiene un error real (no el estado inicial vacío)
    if (video.error && video.error.code > 2) {
      errorMsg.style.display = '';
      playOverlay.classList.add('hidden');
    }
  });

  // Cuando el vídeo carga, intenta mostrar su primer frame.
  // Si el navegador bloqueó el autoplay, reintenta con sonido una vez
  // el usuario haya interactuado (gesto ya registrado).
  let destroyed = false;
  video.addEventListener('loadeddata', () => {
    // Si el vídeo tiene dimensión pero sigue en negro/pausado,
    // reintenta play (el gesto del usuario ya está registrado).
    if (!destroyed && video.paused && autoplay) {
      video.play().catch(() => {});
    }
  });

  // Reproducción inmediata con sonido (gesto del usuario que abrió el reproductor)
  if (autoplay) {
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {
      // Autoplay bloqueado por el navegador — el overlay de play sigue visible.
      // El evento loadeddata reintentará play una vez el source esté listo.
    });
  }

  bindVideoControls(video, ctrlBar, wrap, playOverlay);
  wrap.appendChild(errorMsg);

  /** Libera el reproductor: pausa, suelta recursos y limpia listeners */
  function destroy() {
    destroyed = true;
    try {
      video.autoplay = false;
      video.removeAttribute('autoplay');
      video.pause();
      video.querySelectorAll('source').forEach(sourceEl => sourceEl.removeAttribute('src'));
      video.removeAttribute('src');
      video.load();
      video.pause();
    } catch (e) {}
    ctrlBar._calCleanupDrag?.();
  }

  return { wrap, video, playOverlay, destroy };
}

// ==========================================
// RENDER
// ==========================================
function render() {
  const box = document.getElementById('mediaLightbox');
  const content = document.getElementById('mlContent');
  const caption = document.getElementById('mlCaption');
  const counter = document.getElementById('mlCounter');
  const thumbs = document.getElementById('mlThumbs');
  const fullscreenBtn = document.getElementById('mlFullscreenBtn');
  if (!box || !content) return;

  const item = getItem();
  if (!item) return;

  const itemActions = document.getElementById('mlItemActions');
  if (itemActions) {
    const actions = Array.isArray(item.actions) ? item.actions : [];
    itemActions.hidden = actions.length === 0;
    itemActions.innerHTML = actions.map((action, index) => `<button type="button" class="ml-item-action${action.danger ? ' is-danger' : ''}" data-item-action="${index}">${escapeHtml(action.label || 'Acción')}</button>`).join('');
  }

  // Favorito opcional — solo se muestra si los items lo soportan
  const favBtn = document.getElementById('mlFavBtn');
  if (favBtn) {
    const supportsFav = typeof item.fav === 'boolean' && typeof item.onToggleFav === 'function';
    favBtn.style.display = supportsFav ? 'flex' : 'none';
    if (supportsFav) {
      favBtn.classList.toggle('is-on', item.fav);
      favBtn.setAttribute('aria-label', item.fav ? 'Quitar de favoritas' : 'Marcar como favorita');
    }
  }

  // Cleanup old video (destruye listeners de arrastre del reproductor anterior)
  if (state._videoDestroy) { try { state._videoDestroy(); } catch(e) {} state._videoDestroy = null; }
  if (state.videoEl) { state.videoEl = null; }
  // Cleanup listeners de arrastre/zoom del render anterior (evita fugas acumuladas)
  if (state._imgCleanup) { try { state._imgCleanup(); } catch(e) {} state._imgCleanup = null; }
  content.replaceChildren();
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  state.rotation = 0;
  box.classList.toggle('is-video', item.type === 'video');

  const updateImageTransform = (img) => {
    img.style.transform = `rotate(${state.rotation}deg) scale(${state.zoom}) translate(${state.panX}px, ${state.panY}px)`;
  };

  if (item.type === 'video') {
    const player = buildVideoPlayer({ src: item.src, poster: item.poster || '', loop: !slideshowActive });
    content.appendChild(player.wrap);
    state.videoEl = player.video;
    state._videoDestroy = player.destroy;
  } else {
    const wrap = document.createElement('div');
    wrap.className = 'ml-image-wrap';

    const img = document.createElement('img');
    img.className = 'ml-media';
    img.src = lightboxSrc(item.src);
    img.alt = item.caption || '';
    img.loading = 'eager';
    img.draggable = false;
    img.addEventListener('load', () => updateImageTransform(img), { once: true });
    img.addEventListener('dblclick', (e) => {
      e.preventDefault();
      toggleZoom(img);
    });

    // Zoom on scroll (desktop)
    img.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.2 : 0.2;
      state.zoom = Math.max(1, Math.min(4, state.zoom + delta));
      updateImageTransform(img);
    }, { passive: false });

    // Pan on drag (when zoomed) — listeners de window se registran una vez por
    // render y se limpian en el siguiente (state._imgCleanup) para no acumular fugas.
    let dragging = false, sx = 0, sy = 0;
    const onMove = (e) => {
      if (!dragging) return;
      state.panX = e.clientX - sx; state.panY = e.clientY - sy;
      updateImageTransform(img);
    };
    const onUp = () => {
      dragging = false; img.style.cursor = state.zoom > 1 ? 'grab' : 'default';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    state._imgCleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    img.addEventListener('mousedown', (e) => {
      if (state.zoom <= 1) return;
      dragging = true; sx = e.clientX - state.panX; sy = e.clientY - state.panY;
      img.style.cursor = 'grabbing';
      e.preventDefault();
    });

    // Touch pinch zoom
    let pinchStartDist = 0, pinchStartZoom = 1;
    img.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchStartZoom = state.zoom;
      }
    }, { passive: true });
    img.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        state.zoom = Math.max(1, Math.min(4, pinchStartZoom * (dist / pinchStartDist)));
        updateImageTransform(img);
      } else if (e.touches.length === 1 && state.zoom > 1) {
        if (!state.isPanning) {
          state.isPanning = true;
          state._touchPan = { x: e.touches[0].clientX - state.panX, y: e.touches[0].clientY - state.panY };
        }
        state.panX = e.touches[0].clientX - state._touchPan.x;
        state.panY = e.touches[0].clientY - state._touchPan.y;
        updateImageTransform(img);
        e.preventDefault();
      }
    }, { passive: false });
    img.addEventListener('touchend', () => {
      pinchStartDist = 0;
      state.isPanning = false;
      state._touchPan = null;
    });

    // Rotate button
    const rotBtn = document.createElement('button');
    rotBtn.className = 'ml-rotate-btn';
    rotBtn.title = 'Girar';
    rotBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>';
    rotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.rotation = (state.rotation + 90) % 360;
      updateImageTransform(img);
    });

    // Zoom buttons
    const zoomInBtn = document.createElement('button');
    zoomInBtn.className = 'ml-zoom-btn ml-zoom-in';
    zoomInBtn.title = 'Acercar';
    zoomInBtn.innerHTML = '+';
    zoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.zoom = Math.min(4, state.zoom + 0.5);
      updateImageTransform(img);
    });

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.className = 'ml-zoom-btn ml-zoom-out';
    zoomOutBtn.title = 'Alejar';
    zoomOutBtn.innerHTML = '−';
    zoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.zoom = Math.max(1, state.zoom - 0.5);
      if (state.zoom === 1) { state.panX = 0; state.panY = 0; }
      updateImageTransform(img);
    });

    const zoomLabel = document.createElement('span');
    zoomLabel.className = 'ml-zoom-label';
    zoomLabel.id = 'mlZoomLabel';
    zoomLabel.textContent = '100%';
    zoomLabel.style.display = 'none';

    const updateZoomLabel = () => {
      zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
      zoomLabel.style.display = state.zoom === 1 ? 'none' : '';
      zoomOutBtn.classList.toggle('is-disabled', state.zoom <= 1);
    };
    zoomInBtn.addEventListener('click', () => setTimeout(updateZoomLabel, 50));
    zoomOutBtn.addEventListener('click', () => setTimeout(updateZoomLabel, 50));
    rotBtn.addEventListener('click', () => setTimeout(updateZoomLabel, 50));

    // Glass control cluster
    const ctrlCluster = document.createElement('div');
    ctrlCluster.className = 'ml-img-controls';
    ctrlCluster.appendChild(rotBtn);
    ctrlCluster.appendChild(zoomInBtn);
    ctrlCluster.appendChild(zoomOutBtn);

    wrap.appendChild(img);
    wrap.appendChild(ctrlCluster);
    wrap.appendChild(zoomLabel);
    content.appendChild(wrap);
  }

  // Update info
  if (caption) caption.textContent = item.caption || '';
  if (counter) counter.textContent = `${state.currentIndex + 1} / ${state.items.length}`;
  const dateEl = document.getElementById('mlDate');
  if (dateEl) {
    dateEl.textContent = item.date || '';
    dateEl.style.display = item.date ? '' : 'none';
  }
  // Fondo: la propia foto muy desenfocada, no un negro plano.
  const bgSrc = item.type === 'video' ? (item.poster || '') : lightboxSrc(item.src);
  if (bgSrc) box.style.setProperty('--ml-photo', `url("${bgSrc}")`);
  else box.style.removeProperty('--ml-photo');

  // Update thumbnail strip
  if (thumbs && state.items.length > 1) {
    thumbs.innerHTML = state.items.map((it, i) => {
      const thumbSrc = it.type === 'video'
        ? (it.src.includes('cloudinary') ? it.src.replace('/video/upload/', '/video/upload/f_jpg,so_auto,c_thumb,w_120/').replace(/\.\w+(\?.*)?$/, '.jpg') : '')
        : (it.src.includes('cloudinary') ? it.src.replace('/image/upload/', '/image/upload/c_thumb,w_120/') : it.src);
      return `<button class="ml-thumb ${i === state.currentIndex ? 'active' : ''}" data-index="${i}" title="${it.caption || ''}">
        ${thumbSrc ? `<img src="${safeUrl(thumbSrc)}" alt="" loading="lazy">` : `<span class="ml-thumb-placeholder">${it.type === 'video' ? '▶' : '🖼'}</span>`}
      </button>`;
    }).join('');

    // Scroll active thumb into view
    const activeThumb = thumbs.querySelector('.ml-thumb.active');
    if (activeThumb) activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    // Bind thumb clicks
    thumbs.querySelectorAll('.ml-thumb').forEach(btn => {
      btn.addEventListener('click', () => {
        state.currentIndex = Number(btn.dataset.index);
        render();
        pokeSlideshow();
      });
    });
  }

  // Precarga de vecinos (TikTok-style) para que navegar sea instantáneo
  preloadAround(state.currentIndex);

  // Nav buttons visibility
  const prevBtn = document.getElementById('mlPrevBtn');
  const nextBtn = document.getElementById('mlNextBtn');
  if (prevBtn) prevBtn.style.display = state.items.length <= 1 ? 'none' : 'flex';
  if (nextBtn) nextBtn.style.display = state.items.length <= 1 ? 'none' : 'flex';

  // Fullscreen button
  if (fullscreenBtn) fullscreenBtn.style.display = item.type === 'video' ? 'flex' : 'flex';

  // La presentación se programa después de montar el medio actual:
  // fotos esperan 5s y vídeos avanzan en su evento "ended".
  scheduleSlideshow();
}

function toggleZoom(img) {
  if (state.zoom > 1) { state.zoom = 1; state.panX = 0; state.panY = 0; }
  else state.zoom = 2.5;
  img.style.transform = `rotate(${state.rotation}deg) scale(${state.zoom}) translate(${state.panX}px, ${state.panY}px)`;
  const zoomLabel = document.getElementById('mlZoomLabel');
  if (zoomLabel) {
    zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
    zoomLabel.style.display = state.zoom === 1 ? 'none' : '';
  }
}

// ==========================================
// VIDEO CONTROLS — Custom bar: play/pause, progress, time, volume
// ==========================================
function bindVideoControls(video, ctrlBar, wrap, playOverlay) {
  const playBtn = ctrlBar.querySelector('.ml-vc-play');
  const playIcon = ctrlBar.querySelector('.ml-vc-play-icon');
  const pauseIcon = ctrlBar.querySelector('.ml-vc-pause-icon');
  const progressTrack = ctrlBar.querySelector('.ml-vc-progress-track');
  const progressFill = ctrlBar.querySelector('.ml-vc-progress-fill');
  const progressThumb = ctrlBar.querySelector('.ml-vc-progress-thumb');
  const timeEl = ctrlBar.querySelector('.ml-vc-time');
  const timeTotalEl = ctrlBar.querySelector('.ml-vc-time--total');
  const volumeBtn = ctrlBar.querySelector('.ml-vc-volume');
  const volOn = ctrlBar.querySelector('.ml-vc-vol-on');
  const volOff = ctrlBar.querySelector('.ml-vc-vol-off');

  let hideTimer = null;
  let isDragging = false;

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  }

  function updatePlayState() {
    const paused = video.paused;
    playIcon.style.display = paused ? '' : 'none';
    pauseIcon.style.display = paused ? 'none' : '';
    playBtn.setAttribute('aria-label', paused ? 'Reproducir' : 'Pausar');
  }

  function updateProgress() {
    if (!video.duration || isDragging) return;
    const pct = (video.currentTime / video.duration) * 100;
    progressFill.style.width = pct + '%';
    progressThumb.style.left = pct + '%';
    timeEl.textContent = formatTime(video.currentTime);
  }

  function seekTo(e) {
    const rect = progressTrack.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (video.duration) video.currentTime = pct * video.duration;
  }

  // Play / Pause
  playBtn.addEventListener('click', () => {
    if (video.paused) { video.play(); }
    else { video.pause(); }
  });

  // Click video to toggle play
  video.addEventListener('click', () => {
    if (video.paused) { video.play(); }
    else { video.pause(); }
  });

  // Show the big play overlay when paused
  video.addEventListener('pause', () => {
    if (playOverlay) playOverlay.classList.remove('hidden');
  });
  video.addEventListener('play', () => {
    if (playOverlay) playOverlay.classList.add('hidden');
  });

  // Progress bar — click
  progressTrack.addEventListener('click', (e) => { seekTo(e); updateProgress(); });

  // Progress bar — drag
  progressTrack.addEventListener('pointerdown', e => {
    isDragging = true;
    seekTo(e);
    updateProgress();
    e.preventDefault();
  });
  progressTrack.addEventListener('touchstart', (e) => {
    isDragging = true;
    seekTo(e.touches[0]);
    updateProgress();
    e.preventDefault();
  }, { passive: false });

  // Volume toggle
  volumeBtn.addEventListener('click', () => {
    video.muted = !video.muted;
    volOn.style.display = video.muted ? 'none' : '';
    volOff.style.display = video.muted ? '' : 'none';
    volumeBtn.setAttribute('aria-label', video.muted ? 'Activar sonido' : 'Silenciar');
  });

  // Keyboard: space for play/pause
  const onKey = (e) => {
    if (!document.getElementById('mediaLightbox')?.classList.contains('open')) return;
    if (e.key === ' ' && e.target === document.body) {
      e.preventDefault();
      if (video.paused) video.play();
      else video.pause();
    }
    if (e.key === 'm' && e.target === document.body) {
      e.preventDefault();
      volumeBtn.click();
    }
  };
  document.addEventListener('keydown', onKey);

  // Auto-hide controls after 3s of inactivity
  function showControls() {
    ctrlBar.classList.add('ml-vc-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => ctrlBar.classList.remove('ml-vc-visible'), 3000);
  }
  wrap.addEventListener('mousemove', showControls);
  wrap.addEventListener('touchstart', showControls);
  showControls();

  // Timeupdate
  video.addEventListener('timeupdate', updateProgress);
  video.addEventListener('play', updatePlayState);
  video.addEventListener('pause', updatePlayState);

  // Set total time when metadata loads
  video.addEventListener('loadedmetadata', () => {
    timeTotalEl.textContent = formatTime(video.duration);
    updateProgress();
  });

  // Cleanup on video swap
  video.addEventListener('emptied', () => {
    document.removeEventListener('keydown', onKey);
  });

  // Cleanup de listeners de arrastre al destruir (evita acumulación)
  const cleanupDrag = () => {
    document.removeEventListener('pointermove', onDragMove);
    document.removeEventListener('pointerup', onDragUp);
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragUp);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('touchend', onTouchEnd);
  };
  function onDragMove(e) { if (!isDragging) return; seekTo(e); updateProgress(); }
  function onDragUp() { isDragging = false; }
  function onTouchMove(e) { if (!isDragging || !e.touches[0]) return; seekTo(e.touches[0]); updateProgress(); }
  function onTouchEnd() { isDragging = false; }
  document.addEventListener('pointermove', onDragMove);
  document.addEventListener('pointerup', onDragUp);
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup', onDragUp);
  document.addEventListener('touchmove', onTouchMove, { passive: true });
  document.addEventListener('touchend', onTouchEnd);
  ctrlBar._calCleanupDrag = () => {
    cleanupDrag();
    clearTimeout(hideTimer);
    document.removeEventListener('keydown', onKey);
  };
}

// ==========================================
// PUBLIC API
// ==========================================
export function openLightbox(items, startIndex = 0, options = {}) {
  if (!items?.length) return;
  const box = document.getElementById('mediaLightbox');
  if (!box) return;
  stopSlideshow();
  clearPreloadPool();
  // Si ya había un render abierto, libera sus listeners antes de resetear
  if (state._videoDestroy) { try { state._videoDestroy(); } catch(e) {} state._videoDestroy = null; }
  if (state._imgCleanup) { try { state._imgCleanup(); } catch(e) {} state._imgCleanup = null; }
  const normalizedItems = items.map(item => ({ ...item, ...(options.poster && item.type === 'video' ? { poster: options.poster } : {}) }));
  state = { items: normalizedItems, currentIndex: Math.max(0, Math.min(startIndex, normalizedItems.length - 1)), rotation: 0, zoom: 1, panX: 0, panY: 0, isPanning: false, lastTap: 0, videoEl: null, _videoDestroy: null, _imgCleanup: null };
  // Atrás cierra el visor en vez de salir de la página. Al reutilizar un
  // visor ya abierto no se empuja otra entrada.
  if (!box.classList.contains('open')) {
    lastFocusedElement = document.activeElement;
    pushOverlayHistory(closeLightbox);
  }
  box.classList.add('open');
  box.setAttribute('aria-hidden', 'false');
  document.body.classList.add('lightbox-open');
  box.classList.remove('chrome-hidden');
  const contentEl = document.getElementById('mlContent');
  if (contentEl) { contentEl.style.transform = ''; contentEl.style.transition = ''; }
  box.style.removeProperty('--ml-drag-opacity');
  bumpChrome();
  document.querySelectorAll('#overlays > .overlay').forEach(overlay => {
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
  });
  render();
  box.querySelector('#mlCloseBtn')?.focus({ preventScroll: true });
}

export function closeLightbox() {
  const box = document.getElementById('mediaLightbox');
  if (!box) return;
  stopSlideshow();
  clearPreloadPool();
  if (state._videoDestroy) { try { state._videoDestroy(); } catch(e) {} state._videoDestroy = null; }
  if (state.videoEl) { state.videoEl = null; }
  if (state._imgCleanup) { try { state._imgCleanup(); } catch(e) {} state._imgCleanup = null; }
  box.classList.remove('open');
  box.classList.remove('is-video');
  box.classList.remove('chrome-hidden');
  box.style.removeProperty('--ml-drag-opacity');
  if (chromeTimer) { clearTimeout(chromeTimer); chromeTimer = null; }
  box.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('lightbox-open');
  document.querySelectorAll('#overlays > .overlay').forEach(overlay => {
    overlay.inert = false;
    overlay.removeAttribute('aria-hidden');
  });
  const content = document.getElementById('mlContent');
  if (content) { content.replaceChildren(); }
  const thumbs = document.getElementById('mlThumbs');
  if (thumbs) thumbs.replaceChildren();
  if (lastFocusedElement?.isConnected) lastFocusedElement.focus({ preventScroll: true });
  lastFocusedElement = null;
  state.items = [];
  state.currentIndex = 0;
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  state.rotation = 0;
  finalizeOverlayClose(closeLightbox);
}

/** Actualiza los metadatos del recuerdo activo sin cerrar el visor. */
export function updateCurrentLightboxItem(patch) {
  const item = getItem();
  if (!item || !patch || typeof patch !== 'object') return;
  Object.assign(item, patch);
  render();
}

export function nextMedia() { if (state.items.length > 1) { state.currentIndex = (state.currentIndex + 1) % state.items.length; render(); pokeSlideshow(); } }
export function prevMedia() { if (state.items.length > 1) { state.currentIndex = (state.currentIndex - 1 + state.items.length) % state.items.length; render(); pokeSlideshow(); } }

/** Presentación automática — fotos 5s y vídeos hasta su evento "ended" */
export function playSlideshow(ms = 5000) { startSlideshow(ms); }
/** Detiene la presentación automática */
export function pauseSlideshow() { stopSlideshow(); }

// ==========================================
// CREATE LIGHTBOX DOM
// ==========================================
export function createLightbox() {
  if (document.getElementById('mediaLightbox')) return;
  const el = document.createElement('div');
  el.id = 'mediaLightbox';
  el.className = 'media-lightbox';
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Visor multimedia');
  el.innerHTML = `
    <div class="ml-backdrop"></div>
    <div class="ml-shell">
      <!-- Top bar -->
      <div class="ml-topbar">
        <div class="ml-topbar-left">
          <span class="ml-topbar-counter" id="mlCounter">1 / 1</span>
          <span class="ml-topbar-date" id="mlDate"></span>
        </div>
        <div class="ml-topbar-right">
          <button class="ml-topbar-btn" id="mlSaveBtn" title="Guardar" aria-label="Guardar en el dispositivo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </button>
          <button class="ml-topbar-btn" id="mlShareBtn" title="Compartir" aria-label="Compartir">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.6" x2="15.4" y2="6.4"/><line x1="8.6" y1="13.4" x2="15.4" y2="17.6"/></svg>
          </button>
          <button class="ml-topbar-btn ml-topbar-fav" id="mlFavBtn" title="Favorita" aria-label="Marcar como favorita" style="display:none">♡</button>
          <button class="ml-topbar-btn" id="mlFullscreenBtn" title="Pantalla completa" aria-label="Pantalla completa">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
          </button>
          <button class="ml-topbar-btn" id="mlCloseBtn" title="Cerrar" aria-label="Cerrar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      <!-- Main stage -->
      <div class="ml-stage">
        <button type="button" class="ml-nav ml-prev" id="mlPrevBtn" aria-label="Anterior">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="ml-content" id="mlContent"></div>
        <button type="button" class="ml-nav ml-next" id="mlNextBtn" aria-label="Siguiente">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>

      <!-- Bottom bar -->
      <div class="ml-bottombar">
        <span class="ml-caption" id="mlCaption"></span>
        <div class="ml-item-actions" id="mlItemActions" hidden></div>
        <div class="ml-thumbs-scroll" id="mlThumbs"></div>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  // Bind events
  el.querySelector('#mlCloseBtn').onclick = closeLightbox;
  el.querySelector('#mlPrevBtn').onclick = prevMedia;
  el.querySelector('#mlNextBtn').onclick = nextMedia;
  el.querySelector('.ml-backdrop').onclick = closeLightbox;
  el.querySelector('#mlItemActions').addEventListener('click', event => {
    const button = event.target.closest('[data-item-action]');
    if (!button) return;
    const action = getItem()?.actions?.[Number(button.dataset.itemAction)];
    if (typeof action?.run === 'function') action.run(getItem());
  });
  el.querySelector('#mlSaveBtn').onclick = () => { bumpChrome(); saveCurrentMedia(); };
  el.querySelector('#mlShareBtn').onclick = () => { bumpChrome(); shareCurrentMedia(); };
  el.querySelector('#mlFavBtn').onclick = () => {
    const item = getItem();
    if (item && typeof item.onToggleFav === 'function') {
      const isFav = item.onToggleFav();
      // Refleja el nuevo estado en el item para que al navegar se mantenga
      item.fav = isFav;
      if (state.items && state.items[state.currentIndex]) state.items[state.currentIndex].fav = isFav;
      const favBtn = el.querySelector('#mlFavBtn');
      if (favBtn) {
        favBtn.classList.toggle('is-on', isFav);
        favBtn.setAttribute('aria-label', isFav ? 'Quitar de favoritas' : 'Marcar como favorita');
      }
    }
  };

  // El contenido que abrió el visor queda inerte hasta cerrarlo.
  // El overlay permanece montado para poder restaurar el foco al origen.
  const fsBtn = el.querySelector('#mlFullscreenBtn');
  const fsIconExpand = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
  const fsIconShrink = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 8 4 3 9 3"/><polyline points="20 16 20 21 15 21"/><line x1="4" y1="3" x2="11" y2="10"/><line x1="20" y1="21" x2="13" y2="14"/></svg>';

  function updateFsIcon() {
    fsBtn.innerHTML = document.fullscreenElement ? fsIconShrink : fsIconExpand;
    fsBtn.title = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
  }

  fsBtn.onclick = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      el.requestFullscreen().catch(() => {});
    }
  };

  el.addEventListener('fullscreenchange', updateFsIcon);
  el.addEventListener('webkitfullscreenchange', updateFsIcon);

  // Click left/right zones on stage
  const stage = el.querySelector('.ml-stage');
  stage.addEventListener('click', (e) => {
    if (e.detail === 0 || e.target !== stage) return;
    const rect = stage.getBoundingClientRect();
    if (e.clientX < rect.left + rect.width * 0.2) prevMedia();
    else if (e.clientX > rect.right - rect.width * 0.2) nextMedia();
    // Tocar el centro muestra u oculta la barra, como en el visor nativo.
    else el.classList.toggle('chrome-hidden');
  });

  // Cualquier gesto devuelve la barra (y reinicia su temporizador).
  el.addEventListener('touchstart', bumpChrome, { passive: true });
  el.addEventListener('mousemove', bumpChrome, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('mediaLightbox')?.classList.contains('open')) bumpChrome();
  });

  // Touch swipe: horizontal para navegar, vertical hacia abajo para cerrar.
  let sx = 0, sy = 0;
  let swipeTarget = null;
  let dragY = 0;
  let draggingDown = false;
  const ignore = '.ml-topbar, .ml-bottombar, .ml-nav, .ml-img-controls, .ml-video-controls, video, .ml-video-play-overlay';

  const resetDrag = () => {
    const content = el.querySelector('.ml-content');
    if (content) {
      content.style.transition = 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)';
      content.style.transform = '';
    }
    el.style.removeProperty('--ml-drag-opacity');
    dragY = 0;
    draggingDown = false;
  };

  el.addEventListener('touchstart', (e) => {
    if (e.target.closest(ignore)) { swipeTarget = null; return; }
    swipeTarget = e.target.closest('.ml-stage');
    if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!swipeTarget || e.touches.length !== 1 || state.zoom > 1) return;
    const dx = e.touches[0].clientX - sx;
    const dy = e.touches[0].clientY - sy;
    if (!draggingDown) {
      if (dy < 12 || Math.abs(dy) < Math.abs(dx)) return;
      draggingDown = true;
    }
    dragY = Math.max(0, dy);
    const shift = Math.min(dragY, 220);
    const content = el.querySelector('.ml-content');
    if (content) {
      content.style.transition = 'none';
      // Resistencia: el contenido acompaña solo una parte del dedo.
      content.style.transform = `translateY(${shift * 0.55}px) scale(${1 - Math.min(shift, 220) / 1800})`;
    }
    el.style.setProperty('--ml-drag-opacity', String(1 - Math.min(shift, 220) / 420));
  }, { passive: true });

  el.addEventListener('touchend', (e) => {
    if (!e.changedTouches.length || !swipeTarget) { resetDrag(); return; }
    if (draggingDown) {
      const dismiss = dragY > 120;
      resetDrag();
      if (dismiss) closeLightbox();
      return;
    }
    if (state.items.length <= 1) return;
    if (e.target.closest(ignore)) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { dx < 0 ? nextMedia() : prevMedia(); }
  }, { passive: true });

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('mediaLightbox')?.classList.contains('open')) return;
    if (e.key === 'Escape' || e.key === 'Tab' || e.target.closest?.('input,textarea,select,[contenteditable]')) {
      if (e.key === 'Escape') closeLightbox();
      return;
    }
    switch (e.key) {
      case 'Escape': closeLightbox(); break;
      case 'ArrowRight': nextMedia(); break;
      case 'ArrowLeft': prevMedia(); break;
      case 'f': el.querySelector('#mlFullscreenBtn')?.click(); break;
      case '+': case '=': {
        const zoomIn = document.querySelector('.ml-zoom-in');
        if (zoomIn) zoomIn.click();
        break;
      }
      case '-': {
        const zoomOut = document.querySelector('.ml-zoom-out');
        if (zoomOut) zoomOut.click();
        break;
      }
      case '0': {
        const img = document.querySelector('.ml-image-wrap img.ml-media');
        if (img) { state.zoom = 1; state.panX = 0; state.panY = 0; img.style.transform = `rotate(${state.rotation}deg) scale(1) translate(0, 0)`; }
        break;
      }
      case 'r': {
        const rotBtn = document.querySelector('.ml-rotate-btn');
        if (rotBtn) rotBtn.click();
        break;
      }
    }
  });
}
