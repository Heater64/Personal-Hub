# Arquitectura de navegación

**Estado: En progreso.**

## Arquitectura encontrada

- `tamp/src/router.js`: router SPA con fragmentos hash, `pushState`/`popstate`, cargas diferidas, guardas y render de ruta.
- `tamp/src/routes.js`: catálogo de rutas, roles, secciones, padres, grupos de sidebar y reglas de chrome.
- `tamp/src/components/App.js`: shell, guardas de auth/rol y actualización de navegación.
- `BottomNav.js` y `Sidebar.js`: navegación inferior móvil y lateral de escritorio derivadas del registro.
- `scrollMemory.js` y `overlayHistory.js`: utilidades para conservar scroll y coordinar capas con Atrás.
- `native.service.js`: botón Atrás Android, reanudación, enlaces profundos y navegación desde push.

## Reglas existentes observadas

- Cinco pestañas principales compartidas: Inicio, Rincón, Sentimientos, Planes y Perfil.
- Algunas pantallas hijas tienen padre explícito; otras (por ejemplo Juntos y Mapa) se abren a pantalla completa desde widgets/enlaces internos.
- Overlay history añade estado de historial para que Atrás cierre capas antes de abandonar la ruta.
- Tocar de nuevo la pestaña activa desplaza la pantalla al inicio.

## Verificación observada

- En navegador de escritorio, Atrás regresó de Sentimientos a Rincón.
- La posición de scroll de Rincón volvió al mismo tramo después de visitar Inicio.
- La pestaña Biblioteca de Series se conservó al salir de Series y regresar.
- Rincón ahora conserva el punto de lectura al alternar a Inicio y volver. La primera comprobación reprodujo que volvía arriba: `restoreTabScroll()` actuaba desde la factory antes de que el router montase la nueva ruta y ejecutase su propio reset. Se aplazó la primera pasada al intervalo posterior al montaje; el recorrido se repitió en el preview recompilado y una captura mostró de nuevo la zona de Entretenimiento.
- En viewport responsive 390 × 844, abrir directamente `/juegos` y usar Volver regresó a su padre `/rincon`; consola limpia.
- En navegador local de escritorio, desde `#/rincon` se abrió Juegos desde la barra lateral (`#/juegos`); Atrás del navegador restauró `#/rincon` con Rincón activo. Consola sin errores ni avisos; sesión autenticada en modo de solo lectura.
- El enlace «Saltar al contenido» se verificó localmente con teclado: Tab lo enfoca y Enter enfoca `#app-content`; la URL permanece en `#/` y no se abre un diálogo. Esto confirma el worktree, no la versión distinta observada en el dominio publicado.
- La búsqueda global abierta desde su botón se cerró con Escape y con Atrás del navegador; ambos casos mantuvieron `#/`, retiraron la hoja y devolvieron el foco al botón de búsqueda al cerrarla.
- La navegación común se midió en navegador: botones inferiores de 61 px de alto a 320/390 CSS px; Volver de la cabecera hija, 44 × 76 px; a 768/1280 CSS px, búsqueda y salida lateral de 44 × 211 y 44 × 44 px, y destinos laterales de 45 × 211 px. Sin overflow a 320/390.
- El contrato automatizado cubre de forma representativa las 28 rutas registradas, además del mapeo completo entre el registro y `main.js` (`npm test`: 517/517). Esto verifica metadatos y correspondencia estática, no flujos runtime.

### OsitosWorld — historial de vistas internas — 2026-11-27

Al abrir una ficha desde Personajes, «Volver» restauraba Mundo porque `history.pushState()` registraba la vista de origen en la nueva entrada. La entrada nueva ahora guarda su destino; al desapilarla, la entrada anterior conserva la lista que estaba abierta. En el preview compilado se verificaron `Personajes → ficha de Batón Gordito → Volver` y el retorno con Atrás del navegador: ambos dejaron seleccionada Personajes y los ocho nombres siguieron en la lista. No se tocaron favoritos, formularios ni datos remotos. Suite completa 573/573 y build 274 módulos correctos. La inspección de consola no está disponible en este tab de IAB; no se atribuye resultado de consola a esta pasada.

## Discrepancia observada en la web publicada

- En `https://web-habitos.vercel.app/` (marca visible «DailyHub»), Tab enfoca «Saltar al contenido» con anillo visible. Al activarlo con Enter, el URL cambia a `/#app` y aparece un diálogo «¿Salir de DailyHub?». Se canceló el diálogo y el foco regresó al enlace. Observación reproducida una vez en navegador de escritorio; la página publicada no coincide visualmente con PersonalHub del worktree, así que no se atribuye este comportamiento al código actual.
- El worktree implementa el salto con `preventDefault()` y foco en `#app-content` para evitar que el hash-router interprete el enlace; el flujo quedó comprobado con teclado en navegador local (A-80).
- La ruta publicada `/games/2048.html` devuelve la pantalla de Vercel `404 NOT_FOUND`. En el worktree, `npm run build` termina correctamente y genera `tamp/dist/games/2048.html` y `tamp/dist/games/invaders.html`; queda pendiente determinar si el dominio observado apunta a este proyecto/despliegue y verificar la ruta tras una publicación autorizada. No se hizo ningún despliegue.

## Verificación pendiente

- Camino completo con diálogo/hoja: pestaña → pantalla hija → diálogo/hoja → Atrás del navegador → pestaña original. El Atrás del sistema/gesto sigue pendiente en dispositivo Android, que no está disponible.
- Conservación del punto de lectura comprobada para Rincón; faltan las demás rutas con memoria por pestaña, el estado completo de las pestañas, rutas con query (`/canciones?v=…`) y el segmento dinámico de partida.
- Enlaces profundos desde app cerrada/abierta, notificaciones y widgets.
- Diferencias de navegación por rol, recarga directa de hash y retorno desde segundo plano.
- Medir si el chrome (barra inferior/cabecera) cambia donde corresponde en móvil/tablet/escritorio.

## Riesgos por confirmar

- El registro de rutas y `BottomNav.js` comparten cinco secciones principales: Inicio, Rincón, Sentimientos, Planes y Perfil. Planes es una raíz propia, no una pantalla hija de Rincón.
- No afirmar que el historial restaura estado visual completo hasta probar varios cambios de pestaña en una sesión autenticada y Android.
