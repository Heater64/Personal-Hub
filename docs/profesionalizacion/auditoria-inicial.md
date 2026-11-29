# Auditoría inicial UX/UI

**Estado: Fase de auditoría cerrada como línea de base documentada, con cobertura parcial explícita** · Actualizada: 2026-11-27 · Línea de base: 2026-11-26

## Alcance y método

- Inspección estática de las rutas registradas, shell, navegación inferior/lateral, router, tokens, estilos globales, integración de Capacitor y actividad Android.
- Arranque local mediante Vite (`http://127.0.0.1:5176/`) e inspección visual/accesible de Inicio, Rincón, Sentimientos y Series con sesión existente; inicio de sesión también inspeccionado sin introducir credenciales.
- Revisión de la auditoría reciente ya guardada en `tasks/plan.md` y `tasks/todo.md`; se reutiliza como evidencia anterior, no como sustituto de la revisión en curso.
- Build y suite automatizada ejecutados el 2026-11-26 como línea base. Los resultados están en [Rendimiento](rendimiento.md) y [Matriz de pruebas](pruebas.md).

## Cierre de la fase

La auditoría queda cerrada como **línea de base priorizada para guiar las siguientes fases**. El registro contiene 30 hallazgos clasificados (4 P1, 25 P2 y 1 P3), con evidencia y estado por hallazgo; el inventario de `pantallas.md` cubre las 28 rutas registradas y distingue la navegación automatizada de la inspección visual y los recorridos interactivos. Los hallazgos corregidos conservan su verificación individual en esta tabla y en `pruebas.md`.

Este cierre no afirma cobertura exhaustiva de todos los estados. Quedan explícitamente fuera de la evidencia disponible:

- Segundo perfil: solo se pudo revisar la sesión admin existente; no se inició sesión ni se alteró información para cambiar de usuario.
- Android nativo y móviles físicos: no se realizaron pruebas. El usuario confirmó que los móviles ya no están conectados; la validación pendiente se limita al navegador.
- Rutas y vistas protegidas sin acceso, escrituras de datos personales, permisos, notificaciones y servicios nativos: se inspeccionaron estáticamente o se dejaron sin activar.
- Flujos dependientes de servicios externos: algunos estados no cargaron durante la sesión y se anotan en el inventario como parciales o bloqueados.
- Responsive: los viewports CSS del navegador aportan evidencia de las pantallas indicadas en `pantallas.md`; no representan validación en un teléfono Android.

La siguiente fase puede tomar este registro como backlog priorizado. Las limitaciones de perfil y Android se mantienen visibles para retomarlas solo si se dispone de acceso seguro al segundo perfil o a un entorno Android apropiado.

## Evidencia observada

| ID   | Severidad | Hallazgo                                                                                                                                                                                                                                            | Estado/evidencia                                                                                                                                                                                                                                           |
| ---- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | P1        | La carga inicial mostró `/login`; al recuperar el estado de la pestaña integrada apareció una sesión ya autenticada de Peluche. No se introdujeron credenciales.                                                                                    | Mitigado para inspección de lectura del perfil admin: Inicio, Rincón, Sentimientos y Series se vieron en navegador de escritorio. Perfil no-admin y dispositivo siguen pendientes.                                                                         |
| A-02 | P1        | Solo se detectó un Redmi Note 9S por ADB de red (Android 12/API 31); no se halló el segundo equipo ni conexión USB. La app instalada es Tamp 1.9.                                                                                                   | No se generó/instaló ni abrió otra APK: `.env` apunta a un entorno remoto cuyo carácter staging/producción no está documentado; podría haber sincronización/escrituras reales. Prueba Android de runtime pendiente.                                        |
| A-03 | P2        | El comentario de `BottomNav.js` describía cinco secciones y sustituía Inicio por Admin, mientras que `BOTTOM_NAV_PATHS` registra cuatro y la navegación visual mostró Inicio también con Peluche/admin.                                             | Comentario corregido para reflejar que las cuatro pestañas y sus etiquetas salen del registro de rutas en ambos roles. Verificado contra código, árbol accesible y captura responsive del navegador; ESLint focalizado sin errores.                       |
| A-04 | P2        | La auditoría anterior reporta 23 rutas visitadas con el rol admin y deja controles y responsive incompletos. El inventario actual registra 28 rutas y separa inspección estática, revisión responsive y recorridos runtime. | La línea de base está consolidada en `pantallas.md`; la cobertura es parcial y se detallan los bloqueos al cierre. No equivale a haber ejercitado todos los estados ni a revisar dos perfiles. |
| A-05 | P2        | El build divide el código por pantalla; aun así, algunos chunks diferidos son grandes (Admin 210,84 kB, Canciones 226,73 kB, Supabase 223,48 kB antes de gzip).                                                                                     | Tamaños de artefacto confirmados; impacto en tiempo de uso real no medido.                                                                                                                                                                                 |
| A-06 | P2        | La shell usa un registro de rutas centralizado, memoria de scroll, historial de overlays, safe areas, reduced-motion y manejo nativo de Atrás.                                                                                                      | Existe en código; comportamiento aún requiere recorridos visuales y dispositivo.                                                                                                                                                                           |
| A-07 | P3        | En la tarjeta de continuación de Series dentro de Rincón, la zona de imagen de Dragon Ball Super se veía como un bloque vacío; la portada sí cargaba dentro de la videoteca.                                                                        | Tras corregir el manejo de error de imagen, Rincón y la pantalla Inicio se recargaron y montaron correctamente. El caso visual quedó mitigado; no se cambió contenido.                                                                                     |
| A-08 | P2        | El listener global de error retiraba imágenes durante la fase de captura, antes de que corrieran manejadores inline que accedían al elemento hermano; el acceso nulo podía lanzar una excepción y dejar el fallback vacío.                          | Corregido en `tamp/src/utils/imageReveal.js`: la retirada se aplaza hasta el fin del evento, y fallbacks conocidos se muestran directamente. Regresión añadida a `tests/web-accessibility.test.js`; suite completa y recarga visual posteriores correctas. |
| A-09 | P2        | Inicio cambiaba sus tarjetas destacadas a tres/cuatro columnas desde 768 px aunque la sidebar fija reduce el área útil en tablet.                                                                                                                   | Umbral elevado a 1024 px en `tamp/src/styles/home.css`; build y suite correctos, Vite sirve la regla nueva. La captura configurada a 768 px queda parcial porque no se pudo leer el ancho CSS efectivo en la herramienta.                                  |
| A-13 | P1        | Al abrir Agenda desde Sorpresas, la pestaña se marcaba activa pero seguía visible el contenido de Regalos. `monthShort()` recibía `YYYY-MM-DD` aunque construye una fecha añadiendo `-01`, lo que lanzaba `RangeError` y detenía el repintado. | Corregidas ambas llamadas para pasar `YYYY-MM`. Regresión automatizada, suite y build correctos; navegación visual verificada en navegador local a 390 × 844, con Agenda seleccionada, contenido propio y consola limpia.                          |
| A-14 | P2        | El pie de Juegos combinaba el token de texto terciario (38 % de blanco) con `opacity: 0.6`, lo que reducía más la legibilidad de su texto a 390 px.                                                     | Cambiado a `--theme-text-secondary` sin opacidad adicional. Contraste revisado visualmente en navegador; suite, build y lint focalizado sin errores.                                                                                              |
| A-15 | P2        | En OsitosWorld, la pestaña Favoritos quedaba truncada a 390 px y el scroll horizontal no tenía un indicador visible.                                                                                              | Bajo 460 px, las cuatro pestañas se distribuyen en dos columnas con tipografía de 12 px. Regresión automatizada, viewport 390 × 844 y consola limpia verificados.                                                                              |
| A-16 | P1        | En Those Eyes, el audio local alcanzaba `readyState=4` sin error, pero el botón seguía deshabilitado y anunciaba “Audio no disponible” por un error previo que `canplay` no limpiaba.                                | `canplay` ahora habilita el botón y limpia `aria-disabled`/`title`. Regresión, estado en navegador a 390 × 844, aviso oculto, consola limpia, suite y build verificados. No se pulsó Reproducir; reproducción audible pendiente.       |
| A-17 | P2        | La ruta de recuperación de contraseña mostraba simultáneamente el formulario normal de acceso y el de recuperación; los errores del contenedor no se anunciaban con semántica de alerta.                       | El modo recuperación oculta el formulario normal y el error usa `role="alert"`/`aria-atomic`. Navegador confirmó solo el formulario de recuperación y mostró el error local por discrepancia; no hubo llamada de autenticación. Suite 489/489, build correcto. |
| A-18 | P2        | El botón de mostrar la contraseña conservaba el nombre accesible “Mostrar contraseña” después de revelar el campo.                                                                                                       | El nombre alterna a “Ocultar contraseña” y vuelve al ocultar. Ambos estados se verificaron en el árbol accesible del navegador; regresión, suite 490/490, build y ESLint dirigidos correctos. No se introdujeron credenciales.                       |
| A-19 | P2        | El pie del acceso usaba texto terciario de 12 px (contraste calculado 3,51:1 sobre `surface-0`); campos y botón tenían `transition: all`.                                                                                | Pie elevado a `--text-secondary` (8,45:1 calculado sobre `surface-0`); transiciones limitadas a color/borde/sombra/fondo o transform según el control. Captura de navegador legible; suite 491/491 y build correctos.                         |
| A-21 | P2        | Conecta 4 dibujaba sus 42 casillas solo en canvas; el lector de pantalla podía consultar el turno, pero no qué jugador ocupaba cada posición ni el resultado de un movimiento.                                       | Región etiquetada con las seis filas y siete columnas; el movimiento, columna llena, reinicio, victoria y empate tienen anuncios. Movimiento/error/reinicio verificados en navegador; finales cubiertos por regresión estática. Suite 493/493. |
| A-22 | P2        | Buscaminas exponía casillas como `div` con interacción de ratón: la cuadrícula no aparecía en el árbol accesible ni se podía jugar con teclado. | Cuadrícula semántica 8×8, etiquetas de fila/columna/estado, foco móvil, flechas, Enter/Espacio, modo bandera con B y alerta de fin. Navegador verificó el foco tras Reintentar. Suite 494/494. |
| A-23 | P2        | Tres en Raya se representaba solo en canvas y requería clic; su árbol accesible no contenía el tablero ni el estado de las casillas. | Selección por teclado con flechas y resaltado visual, jugada con Enter/Espacio, instrucciones visibles y anuncio vivo del tablero, selección y turno. IA verificada en navegador. Suite 495/495. |
| A-24 | P2        | Breakout no daba foco de teclado al canvas y sus cambios de puntuación/vidas no se anunciaban; las instrucciones solo describían mouse/touch. | Canvas enfocable con foco visible; instrucciones para flechas; estado vivo para puntos, vidas, pausa e inicio/fin. Chrome efímero confirmó inicio, foco, movimiento de paleta, anuncio de bloque/puntuación/vidas y pausa/reanudación. Sin overflow a 320/390/768/1280 CSS px; no se escribió récord persistente. Game Over real verificado; victoria natural pendiente. Suite actual 552/552. |
| A-25 | P2        | Pong tenía un canvas enfocable y controles de teclado, pero los cambios de tanteo y pausa no se comunicaban. | Región `status` anuncia marcador, racha, pausa y saque; la pantalla final es alerta. Navegador verificó punto de CPU, anuncio de pausa y reinicio a 0–0. Suite 497/497. |
| A-26 | P2        | Simon Dice dependía de estímulos visuales y sonido; los atajos de teclado 1–4 no estaban descritos y el estado de la ronda no se anunciaba. | Región `status` anuncia cada color durante la secuencia, progreso, turno y derrota; instrucciones numéricas y foco visible. Browser comprobó ronda/turno; anuncio de color individual queda pendiente de verificación runtime. Suite 498/498. |
| A-27 | P2        | Nonogramas solo aceptaba ratón/toque; las pistas se pintaban en canvas sin texto accesible. Además, `modeFill` empezaba indefinido, así que la primera acción de «Rellenar» marcaba X. | Pistas de filas/columnas en texto, selección de casilla visible con teclado, Space/Enter rellena, X marca, M cambia modo y el botón expone `aria-pressed`. El navegador verificó ambos estados y el reset; suite 499/499. |
| A-28 | P2        | Laberinto mostraba el mapa solo en canvas; además, flechas/WASD movían al jugador incluso cuando el foco estaba en otro botón. | Mapa textual con leyenda, posición actual y caminos abiertos; status anuncia avance/bloqueo y final como alerta. El control por teclado se limita al canvas enfocado. Navegador confirmó posición, pared y foco; no se completó el nivel. Suite 500/500. |
| A-29 | P2        | Match-3 gestionaba flechas/Espacio en `document`, interfiriendo potencialmente con otros controles; el canvas no anunciaba la casilla activa ni la selección. | Teclado limitado al canvas enfocado, evita scroll de flechas/Espacio, cursor y selección anunciados con texto, foco visible y reinicio del cursor. Navegador confirmó guardia, selección y cursor inicial tras reinicio; suite 501/501 y build correctos. |
| A-30 | P2        | Snake cancelaba flechas y Espacio y manejaba R/M en todo el documento, lo que interfería con navegación y controles ajenos al juego; la puntuación y pausa carecían de anuncios vivos. El fin de partida tampoco gestionaba foco del diálogo. | Atajos limitados al canvas enfocado; anuncios para inicio/comida/pausa; fin como alerta con foco en Reintentar y salida por Escape. Navegador confirmó inicio, pausa, protección de R fuera del canvas y foco/cierre del modal; puntuación/récord permanecieron a 0. Suite 502/502 y build de 271 módulos correctos. |
| A-31 | P2        | Flappy iniciaba la partida al cargar, aunque la interfaz indicaba que esperaba interacción; su teclado global interfería con controles ajenos y no anunciaba cambios de estado. | Espera hasta interacción con el canvas, atajos condicionados al foco, anuncios vivos y alerta/foco para Game Over. Chrome aislado a 390 × 844 confirmó espera, inicio, pausa, Game Over/foco y reinicio; punto y anuncio pendientes. Suite 503/503 y build correctos. |
| A-32 | P2        | Tetris cancelaba flechas y manejaba pausa desde cualquier foco del documento; no anunciaba inicio, pausa ni líneas completadas, y el fin de partida no gestionaba el foco. | Teclas condicionadas al foco del canvas; avisos vivos; alerta final y foco en Reintentar; salida por Escape. Navegador confirmó estado inicial, inicio/foco, pausa y que P desde el botón no activa el atajo. Game Over y líneas pendientes en runtime. Suite 504/504 y build de 271 módulos correctos. |
| A-33 | P2        | Asteroides cancelaba flechas, disparaba y pausaba desde cualquier foco; tampoco anunciaba impactos al marcador, pérdida de vidas ni pausa. | Teclas limitadas al canvas enfocado; se limpian teclas al perder foco, se anuncian puntuación/vidas/pausa/fin y el Game Over mueve foco a Reintentar. Navegador confirmó estado inicial, pausa y que P desde un botón no activa el atajo pero sí funciona con canvas enfocado. Puntos/récord permanecieron en 0. Suite 505/505 y build de 271 módulos correctos. |
| A-100 | P2        | Rincón perdía el punto de lectura al cambiar a Inicio y volver; la restauración terminaba antes de que el router montara la ruta y la reiniciara arriba. | Restauración aplazada tras el montaje. Regresión roja/verde; navegador confirmó Rincón → Inicio → Rincón manteniendo la zona de Entretenimiento. Suite 555/555, build 271 módulos. |

## Evaluación de la pantalla pública observada

- Acceso oscuro con acento coral, marca y jerarquía clara; campos rotulados y botón para mostrar/ocultar contraseña presentes en el árbol accesible.
- El texto de marca se lee correctamente y no se observó desbordamiento en la captura de escritorio.
- Se verificó el orden de foco por teclado y un error local en recuperación; el token real de recuperación, los errores de autenticación y el recorrido responsive con viewport CSS medido siguen pendientes.
- El navegador bloquea un correo con formato inválido y campos obligatorios vacíos, muestra su mensaje nativo y enfoca el primer campo pendiente; no se llegó a enviar el formulario.

## Recorridos de lectura en navegador

- La vista de Inicio autenticada y las secciones Rincón, Sentimientos y Series montaron en escritorio.
- Al desplazarse al final de Rincón, cambiar a Inicio y volver a Rincón, la posición de scroll se restauró.
- El botón Atrás del navegador volvió de Sentimientos a Rincón.
- La pestaña Biblioteca de Series permaneció seleccionada después de navegar a Rincón y volver a Series.
- Tras la corrección del listener de imágenes, Rincón y luego Inicio se recargaron correctamente en la sesión existente; ya no se observó el fallo de acceso a `.style` del fallback. La revisión visual posterior no cubrió todas las imágenes fallidas ni estados de red.
- Inicio se capturó con tamaños solicitados de 360, 390 y 768 px. En 360/390 se ve la navegación inferior y en la captura de 768 la lateral; la imagen de tablet se escala y no demuestra por sí sola el ancho CSS efectivo ni el breakpoint de cuadrícula.
- Perfil se revisó en escritorio y a 390 × 844; se recorrieron visualmente sus grupos de preferencias, días especiales, almacenamiento, información de app y seguridad. No se activaron botones, radios o interruptores; los estados que requieren edición siguen pendientes.
- Galería se revisó en escritorio y a 390 × 844. En móvil las cuatro pestañas cabían parcialmente fuera del viewport; tras compactar padding/gap/tamaño de letra en ≤400 px, una nueva captura mostró los cuatro destinos completos. El grid permanece en dos columnas; controles de álbum y edición no se activaron.
- Calendario compartido se revisó en escritorio y a 390 × 844. La captura inicial mostró el encabezado comprimido por los botones de acción; tras apilar las acciones en móvil, la descripción quedó en dos líneas y los botones en una fila propia. No se crearon ni editaron planes.
- Mal Día se comprobó a 390 × 844 porque comparte el encabezado de Agenda; conserva la descripción legible y la acción debajo. Solo se leyó la pantalla; no se modificó el registro existente.
- No se probaron acciones que escriban datos, controles de permisos, ni formularios con información personal.

## Fuentes de auditoría anterior

`tasks/plan.md` registra correcciones concretas sobre Sentimientos/calendario, Perfil, Mal Día, Galería y `/agenda`, además de una compilación. `tasks/todo.md` marca como pendientes la sesión real del segundo perfil, controles detallados y responsive completo. Se debe preservar ese trabajo y reconciliarlo con los resultados nuevos antes de dar por cerradas pantallas.

## Prioridad inicial

1. Conseguir una sesión legítima de prueba de cada perfil y recorrer pantallas/acciones sin cambiar permisos ni contenido real.
2. Mantener la validación visual en navegador responsive. Los móviles no están conectados y no se harán pruebas en dispositivos físicos en esta etapa.
3. Mapear estados de carga, error, vacío y datos reales en cada pantalla.
4. Corregir hallazgos confirmados en incrementos pequeños y anotar evidencia después de cada cambio.

# Hallazgo A-10 — La tarjeta de ánimo confundía error con ausencia

La lectura compartida de Inicio usaba `getAllMoods()`, que convierte fallos de red o permisos en una lista vacía. Así, una consulta fallida podía mostrarse como “Aún no ha registrado”. Además, el primer pintado trataba la lectura pendiente como ausencia confirmada.

**Corrección:** `getMoodsForDate()` conserva el error de lectura para que Inicio pueda mostrar un estado “No disponible”; mientras carga muestra “Cargando…”, y solo una lectura correcta sin fila muestra la ausencia. Si una actualización falla tras obtener un dato, este sigue visible y la tarjeta indica que no pudo actualizar.

**Verificación:** pruebas unitarias de las cinco combinaciones de estado/carga, `npm test` (483/483), `npm run build:tamp` y ESLint dirigido (sin errores; avisos heredados en archivos existentes). No se inició una sesión contra el backend remoto para forzar fallos.

# Hallazgo A-11 — Pestañas del Rincón recortadas en móviles estrechos

En Galería, a 390 × 844 CSS px, el cuarto destino de la navegación horizontal quedaba cortado y no se veía completo el nombre “Minecraft”. El patrón compartido ocultaba la barra de desplazamiento, haciendo poco clara la continuación.

**Corrección:** hasta 400 px se redujeron el gap, el padding y la escala tipográfica únicamente en `.rincon-tabs`; la nueva captura mostró las cuatro pestañas completas. La fila sigue siendo desplazable si el ancho es menor. No se cambió la navegación ni su destino.

**Verificación:** navegador local, viewport 390 × 844, captura visual y árbol accesible con los cuatro botones; build y suite ejecutados después del cambio.

# Hallazgo A-12 — Encabezado de Calendario comprimido en móvil

En el calendario compartido, el encabezado colocaba título, descripción y acciones en una sola fila flexible. A 390 px, los botones reducían demasiado el ancho del texto y la descripción se partía en muchas líneas.

**Corrección:** hasta 560 px, el título/descripción ocupan la primera fila y las acciones quedan debajo, alineadas al final. La regla afecta a Calendario y Mal Día mediante el patrón compartido `.ag-page`.

**Verificación:** navegador local, viewport 390 × 844, capturas de Calendario y Mal Día; se confirmó el encabezado legible y las acciones disponibles. `npm test` (483/483) y `npm run build:tamp` (271 módulos) ejecutados después del cambio. No se activaron las acciones.

# Hallazgo A-17 — La recuperación mostraba dos formularios y no anunciaba errores

Al abrir `/login?recovery=1`, el navegador mostraba simultáneamente el formulario habitual y el formulario para cambiar la contraseña. El contenedor del mensaje de error tampoco tenía semántica de alerta para tecnologías de asistencia.

**Corrección:** en modo de recuperación se oculta el formulario de acceso; el mensaje compartido de error usa `role="alert"` y `aria-atomic="true"`.

**Verificación:** navegador local, ruta `/?recovery=1#/login`: el árbol accesible dejó solo el formulario de recuperación. Dos valores de prueba distintos activaron “Las contraseñas no coinciden.” sin llamar a `auth.updatePassword`; el mensaje quedó visible y en el árbol accesible. No se usaron credenciales ni móviles. Regresión, suite `npm test` (489/489), build (271 módulos) y ESLint dirigido correctos. Viewport CSS sin medir.

# Hallazgo A-18 — El nombre accesible del botón no seguía la visibilidad de la contraseña

Después de activar el control de visibilidad, el campo cambiaba a texto visible y el icono se actualizaba, pero el nombre accesible permanecía como “Mostrar contraseña”.

**Corrección:** el nombre accesible pasa a “Ocultar contraseña” cuando el contenido está visible y vuelve a “Mostrar contraseña” al ocultarlo.

**Verificación:** ambos estados se recorrieron en el navegador y el árbol accesible mostró el nombre correspondiente en cada uno. Regresión, suite `npm test` (490/490), build (271 módulos), ESLint dirigido y `git diff --check` correctos. No se introdujeron datos de acceso ni se probaron móviles.

# Hallazgo A-19 — Contraste bajo y transiciones genéricas en el acceso

El texto del pie usaba `--text-3`, cuyo alfa del 38 % produce 3,51:1 sobre `#0a0a0c` (sin incluir el gradiente decorativo). Los campos y el botón principal declaraban `transition: all` aunque solo cambian propiedades concretas.

**Corrección:** el pie usa `--text-secondary`, con 8,45:1 calculado sobre el mismo fondo; se enumeraron las propiedades que transicionan en los campos y en el botón.

**Verificación:** la nueva captura del navegador confirma que el pie se lee y conserva la composición de la pantalla. Regresión CSS, suite `npm test` (491/491), build (271 módulos), ESLint del test y `git diff --check` correctos. El contraste numérico corresponde al fondo plano `surface-0`, no al gradiente; no se realizaron pruebas en móviles.

# Hallazgo A-20 — El tablero de 2048 no exponía sus fichas a lectores de pantalla

El minijuego dibuja el tablero únicamente en un `<canvas>`. El árbol accesible ofrecía una descripción estática de los controles, pero no permitía consultar los valores ni sus posiciones; el texto alternativo no cambiaba al mover las fichas.

**Corrección:** se añadió una región `status` con anuncio cortés y atómico que representa tamaño, filas y valores de las casillas. Se sincroniza con cada dibujo y omite actualizaciones repetidas. Como esta página independiente no carga el utilitario `.sr-only` de la aplicación, se agregó su regla de ocultamiento local.

**Verificación:** navegador de escritorio en localhost: el árbol accesible incluyó el tablero inicial y se actualizó después de pulsar una flecha; la captura confirmó que la región permanece visualmente oculta y no altera el diseño. Regresión focalizada, `npm test` (492/492), `npm run build` (271 módulos) y `git -c core.whitespace=cr-at-eol diff --check` correctos. No se realizaron pruebas en móviles.

# Hallazgo A-21 — Conecta 4 no exponía la cuadrícula dibujada en canvas

El canvas tenía una descripción estática y el turno actual se anunciaba aparte; las fichas colocadas y sus posiciones no estaban disponibles para lectores de pantalla.

**Corrección:** una región etiquetada conserva el estado completo de las seis filas y siete columnas. Una región `status` breve anuncia la ficha, jugador y posición de cada movimiento, un intento en columna llena, el inicio de una nueva partida y el resultado final (victoria o empate). La descripción se vuelve a sincronizar al dibujar el tablero y el CSS local la oculta visualmente.

**Verificación:** navegador de escritorio en localhost: el árbol accesible mostró el tablero vacío y, tras seis movimientos, las fichas en sus posiciones; la columna llena anunció el error y el reinicio reemplazó ese mensaje por “Partida nueva”. La puntuación quedó en 0–0–0. Las ramas de victoria y empate se comprobaron con regresión estática, no mediante una partida completa. `npm test` (493/493), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-22 — Buscaminas no exponía las casillas ni permitía jugar con teclado

El tablero de 8×8 se componía de elementos `div` con interacción de ratón. Las casillas no aparecían en el árbol accesible; tampoco existía navegación por flechas, selección con teclado ni una instrucción visible para jugar sin ratón.

**Corrección:** cada fila y celda usa semántica de cuadrícula; las etiquetas describen fila, columna y estado de la casilla. Se implementó foco móvil, navegación con flechas, revelado con Enter/Espacio y modo bandera con B; el mensaje de fin de partida es una alerta. Al usar «Reintentar», el foco vuelve a la primera casilla.

**Verificación:** navegador de escritorio en localhost: el árbol mostró las 64 casillas; el primer revelado fue seguro, una flecha movió el foco y B+Enter marcó una bandera. Al revelar una mina se anunció «¡Boom!»; «Reintentar» dejó el tablero limpio y el foco en fila 1, columna 1. Suite completa `npm test` (494/494), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-23 — Tres en Raya no exponía el estado del tablero ni la selección

El canvas solo ofrecía clic y un nombre accesible genérico. Las teclas 1–9 podían jugar, pero no mostraban qué casilla se elegiría; tampoco se anunciaban las fichas y el turno de la IA.

**Corrección:** las flechas recorren una selección con borde visible; Enter/Espacio juega la casilla, y las teclas 1–9 conservan el atajo existente. Una región `status` anuncia las nueve posiciones, la selección y el turno; las instrucciones indican los controles. El foco del canvas tiene indicador visible.

**Verificación:** navegador de escritorio en localhost: Tab alcanzó el canvas; flecha derecha movió la selección a fila 2, columna 3; Enter colocó X, la IA respondió con O y el lector vio el estado de ambas fichas y el turno. R reinició la partida sin modificar el marcador (0–0–0). `npm test` (495/495), `npm run build` (271 módulos), ESLint dirigido y `git -c core.whitespace=cr-at-eol diff --check` correctos. No se realizaron pruebas en móviles.


# Hallazgo A-24 — Breakout no enfocaba el canvas ni anunciaba cambios de partida

El canvas no era enfocable y el rótulo visible hablaba solo de mouse/touch, aunque el juego ya escucha flechas a nivel de documento. Puntuación y vidas cambiaban sin un anuncio para lectores de pantalla.

**Corrección:** se añadió `tabindex`, nombre accesible, foco visible e instrucciones claras. Una región `status` anuncia puntuación, vidas, inicio, pausa y fin; el botón de inicio transfiere el foco al canvas. El diálogo de fin se marca como alerta.

**Verificación:** en navegador de escritorio, «Jugar» ocultó el inicio, enfocó el canvas y anunció «Partida iniciada. Puntuación: 0. Vidas: 3 de 3». La partida se completó durante la captura antes de revisar flechas o cambios de marcador; el anuncio final se mostró. Se restauró el récord local de prueba a 0 y se confirmó desde la página. Regresión estática, suite `npm test` (496/496), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-25 — Pong no anunciaba puntos ni pausa

El juego ya permitía jugar con teclado y el canvas tenía nombre accesible, pero el tanteo, la racha y la pausa cambiaban sin anunciarse.

**Corrección:** se agregó una región `status` con marcador, racha y estado; al puntuar anuncia quién marcó, al pausar/reanudar anuncia el cambio y la pantalla final se expone como alerta. El canvas ahora nombra todos los controles con claridad y conserva foco visible.

**Verificación:** navegador de escritorio: estado inicial 0–0, un punto de la CPU se reflejó en el status, la pausa cambió el nombre del botón a «Reanudar» y anunció el marcador 0–1. Reiniciar y pausar dejó el marcador 0–0 y racha 0. `npm test` (497/497), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-26 — Simon Dice no exponía la secuencia a lectores de pantalla

El juego mostraba cuatro colores y reproducía tonos en canvas, pero el árbol accesible no indicaba qué color aparecía ni qué hacer al terminar. Aunque existían teclas 1–4, no se explicaba su correspondencia.

**Corrección:** el canvas nombra los controles; se agregaron instrucciones con el mapa 1–4, un foco visible y una región `status` que anuncia cada color durante la secuencia, el número de aciertos, el turno y la derrota. La separación entre colores creció a 900 ms para dar tiempo a escuchar el anuncio.

**Verificación:** navegador de escritorio mostró ronda 1, récord 0 e instrucción de repetir un color; no se ingresó una respuesta, así que el récord no cambió. La instantánea accesible no capturó el mensaje individual del color; la regresión estática comprueba que cada paso lo escribe en la región viva. `npm test` (498/498), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-27 — Nonogramas no exponía las pistas ni el tablero al teclado

El canvas requería clic o toque; ni las pistas de filas/columnas ni el estado de la casilla estaban disponibles en texto. El modo interno de entrada no se inicializaba, por lo que la primera acción de «Rellenar» podía marcar X.

**Corrección:** las pistas ahora se ofrecen en una región accesible; el canvas enfocable expone la casilla seleccionada y sus pistas. Las flechas mueven el resaltado, Espacio/Enter rellena, X marca una X y M cambia el modo; el botón refleja el estado con `aria-pressed`. `modeFill` inicia en rellenar. El resultado del puzle se anuncia como alerta.

**Verificación:** navegador de escritorio mostró las pistas del Corazón; Tab llevó al canvas, flecha derecha movió la selección, X marcó la casilla y Enter la rellenó sin incrementar errores. R reinició el puzle y dejó errores 0, tiempo 0 y récord «—». No se completó el juego. `npm test` (499/499), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.


# Hallazgo A-28 — Laberinto no exponía su mapa ni respetaba el foco de teclado

El canvas mostraba el laberinto sin representación textual y el manejador global respondía a flechas aunque el usuario estuviera enfocado en otro control. Esto podía mover al personaje al intentar navegar por la página.

**Corrección:** se añadió una región con mapa ASCII, leyenda, jugador, salida y coordenadas; el nombre accesible del canvas anuncia posición y caminos disponibles. Cada movimiento y pared bloqueada se anuncian; la salida se presenta como alerta. Las flechas y WASD solo controlan el juego cuando el canvas tiene foco; el foco visible permanece en él.

**Verificación:** navegador de escritorio mostró el mapa 9×9; con foco en Reiniciar, una flecha ya no movió al jugador. Al enfocar el canvas, flecha abajo avanzó al sur y anunció fila 3/columna 2; otro movimiento contra pared anunció el bloqueo. El botón Reiniciar devolvió nivel 1, tiempo 0 y mejor «--». No se completó el nivel ni cambió el récord. `npm test` (500/500), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. No se realizaron pruebas en móviles.

# Hallazgo A-34 — Dino Run: inicio, teclado y puntuación

Dino Run avanzaba y podía alterar el récord al visitar la pantalla pese al mensaje «Salta para empezar». Además, el redondeo de distancia por frame descartaba los incrementos fraccionarios a frecuencia normal.

**Corrección:** ahora espera al primer salto o clic, limita los atajos al canvas enfocado, deshabilita Pausa mientras espera, anuncia inicio/puntos/pausa/fin y enfoca Reintentar al terminar. Un acumulador conserva las fracciones de distancia entre frames.

**Verificación:** regresión automatizada; `npm test` (506/506), `npm run build` (271 módulos), ESLint dirigido y diff check correctos. En el navegador personal, la sesión previa cambió el récord de prueba a 288; no se restauró porque requiere autorización ni se volvió a tocar. Chrome headless en perfil efímero confirmó espera, guardia de foco, inicio, pausa, Game Over y foco/reinicio; se descartó el perfil temporal.

# Hallazgo A-35 — Invasores capturaba el teclado fuera del tablero

Las flechas, Espacio y P/Escape estaban manejados globalmente y podían cancelar la navegación o pausar mientras se usaban otros controles. El marcador, los impactos y la pérdida de vidas tampoco se anunciaban.

**Corrección:** los atajos responden solo con el canvas enfocado; al perder foco se limpian teclas mantenidas. Se añadieron foco visible, instrucciones, avisos de puntuación/vidas/pausa/fin y gestión de foco en Game Over.

**Verificación:** suite 554/554 y build de 272 módulos correctos. En navegador aislado, P/Escape con foco en Jugar no iniciaron ni pausaron la partida; tras empezar, P/Escape con el canvas enfocado reanudaron y pausaron y el estado vivo anunció ambos cambios. A-51 comprobó P y Espacio mantenidas durante 900 ms: cada pulsación alternó pausa o produjo un impacto una sola vez. Consola limpia; ronda de Espacio terminó con 3 vidas y marcador 40 en el origen temporal. Sin pruebas en móviles.

# Hallazgo A-36 — Pong capturaba atajos fuera del tablero

Pong manejaba Espacio y las teclas de movimiento aunque el foco estuviera en otra parte de la página. Las teclas mantenidas tampoco se limpiaban al perder foco.

**Corrección:** los controles de teclado requieren foco en el canvas; al desenfocarlo se vacía el estado de teclas. El aviso final se marca como alerta y las instrucciones aclaran el foco requerido.

**Estado:** regresión dirigida, suite 507/507, build de 271 módulos, ESLint y diff check correctos. Pendiente verificación interactiva en navegador; no se probaron móviles físicos.

# Hallazgo A-37 — Agujero Negro capturaba el teclado fuera del juego

Las flechas/WASD cancelaban el desplazamiento de la página y P podía pausar aunque el foco estuviera en un control externo. El estado de teclas mantenidas podía sobrevivir al cambio de foco; el progreso y el final tampoco se anunciaban.

**Corrección:** los atajos responden solo con el canvas enfocado y `blur` limpia el estado. Se añadieron instrucciones/foco visible, anuncios de masa/nivel/pausa, diálogo inicial con foco en Jugar y alerta final con foco en Reintentar.

**Estado:** regresión dirigida, suite 508/508, build de 271 módulos, ESLint y diff check correctos. Chrome aislado a 390 × 844 confirmó espera modal, foco, guardia de teclado, inicio, pausa y ancho sin overflow; Game Over y anuncios quedan pendientes. No se probaron móviles físicos.

# Hallazgo A-38 — Algunas hojas de Series no tenían nombre accesible

Las hojas de ficha externa y edición de Series se construyen sin título común, aunque su contenido sí tiene un `h2`. El diálogo anunciaba un `aria-label` vacío.

**Corrección:** `openSheet` usa el primer encabezado del contenido como nombre del diálogo cuando no recibe un título; para hojas sin encabezado aplica un nombre de respaldo.

**Estado:** regresión dirigida, suite 509/509, build de 271 módulos, ESLint y diff check correctos. Verificación interactiva pendiente; no se probaron móviles físicos.

# Hallazgo A-39 — Doodle Jump iniciaba sin interacción

Al abrir la página, Doodle Jump comenzaba automáticamente y podía mover el personaje y actualizar su récord local. Los atajos de teclado se capturaban fuera del canvas.

**Corrección:** queda en espera hasta Jugar; pausa está inactiva durante la espera, teclado condicionado al canvas y limpieza de teclas al perder foco. Se añadieron anuncios y foco en los diálogos de inicio y fin.

**Estado:** regresión dirigida, suite 510/510, build de 271 módulos, ESLint y diff check correctos. Chrome aislado confirmó diálogo inicial, inicio, pausa, Game Over modal y retorno del foco; anuncios de altura pendientes. No se probaron móviles físicos.

# Hallazgo A-40 — Invasores iniciaba la oleada al abrir la pantalla

La oleada avanzaba sin que la persona hubiera iniciado y podía consumir vidas antes de que entendiera los controles.

**Corrección:** se añadió un diálogo de inicio con foco inicial en Jugar; el juego espera esa acción, deshabilita Pausa antes de empezar y vuelve inerte el fondo durante los diálogos.

**Estado:** regresión dirigida, suite 511/511, build de 271 módulos, ESLint y diff check correctos. Chrome aislado confirmó espera, inicio, foco y pausa; Game Over pendiente. No se probaron móviles físicos.

# Hallazgo A-41 — Asteroides consumía vidas antes de empezar

La nave y las rocas se movían desde la carga; sin interacción podían consumirse vidas una vez terminado el periodo inicial de invulnerabilidad.

**Corrección:** estado inicial detenido hasta Jugar, Pausa deshabilitada durante la espera, y foco/inercia de fondo correctos para los diálogos de inicio y fin.

**Estado:** regresiones dirigidas, suite 512/512, build de 271 módulos, ESLint y diff check correctos. Chrome aislado confirmó diálogo inicial, fondo inerte, inicio, foco y pausa; Game Over pendiente. No se probaron móviles físicos.

# Hallazgo A-42 — Torre repetía colocaciones y escuchaba teclas fuera del tablero

Espacio y P funcionaban desde cualquier parte de la página; mantener Espacio podía colocar varios bloques. El cuadro final tampoco tenía semántica de diálogo ni gestionaba el foco.

**Corrección:** los atajos requieren foco en el canvas e ignoran eventos repetidos; las instrucciones explican el alcance del teclado. Game Over ahora expone un diálogo de alerta modal, vuelve inerte el tablero y enfoca Reintentar; al reiniciar, el foco vuelve al canvas.

**Estado:** suite 513/513, build web de 271 módulos, ESLint dirigido y sintaxis del script inline correctos. Chrome headless aislado confirmó teclado, Game Over, semántica modal y gestión de foco; consola limpia. Se cerró el perfil efímero y no se hicieron pruebas en móviles.

# Hallazgo A-43 — Tetris dejaba activo el tablero durante Game Over

El cuadro final anunciaba el resultado y movía el foco, pero no estaba expuesto como diálogo modal ni bloqueaba la superficie de juego.

**Corrección:** Game Over se expone como `alertdialog` modal con nombre y descripción; el juego queda inerte hasta salir. Escape devuelve foco a Jugar y Reintentar restaura el foco en el canvas.

**Estado:** Chrome aislado verificó espera, inicio, pausa, Game Over con teclado, modalidad, foco y las dos salidas; consola limpia. Suite 513/513, build 271 módulos, ESLint, sintaxis inline y diff check correctos. Pruebas en móviles no realizadas.

# Hallazgo A-44 — Ahorcado perdía el foco y no anunciaba el progreso

Al elegir una letra se reconstruía el teclado y el foco se perdía. Pistas, intentos y categorías no se anunciaban de forma accesible; el cuadro final no bloqueaba el tablero ni gestionaba el foco.

**Corrección:** categorías con estado `aria-pressed`, teclado con letras usadas deshabilitadas y foco transferido a la siguiente tecla disponible, estado vivo para letras/pistas y sonido con nombre/estado. El cuadro final usa `alertdialog`, vuelve inerte el fondo y permite reiniciar con foco visible. En viewport estrecho, las seis categorías se distribuyen en dos filas.

**Estado:** Chrome headless aislado a 320 × 844 verificó categoría/sonido, guarda de teclado, pistas/letras anunciadas, foco, derrota modal, Escape y reinicio; sin overflow ni excepciones. La victoria natural de «mulan» abrió `alertdialog`, volvió inerte el fondo y enfocó «Jugar otra vez»; el reinicio devolvió el foco al teclado virtual. Suite 514/514, build web de 271 módulos, ESLint, sintaxis inline y diff check correctos. No se usaron móviles.

# Hallazgo A-97 — Los diálogos de Breakout dejaban el foco detrás del overlay

Al abrir el juego, Tab podía alcanzar «Juegos» mientras la pantalla «Jugar» cubría la página. Tras la victoria, el foco seguía en el canvas detrás del resultado y `gameMessage` solo exponía `role="alert"`.

**Corrección:** la pantalla inicial ahora es un diálogo modal y la pantalla de resultado un diálogo de alerta modal. La superficie del juego queda `inert`; el foco empieza en «Jugar», pasa a «Reintentar» al mostrar resultado, queda dentro del único botón con Tab/Mayús+Tab y vuelve al canvas al reiniciar.

**Verificación:** regresión roja antes del cambio y verde después; `npm test` 552/552, build web de 272 módulos y ESLint del test sin errores. Chrome efímero verificó inicio, foco, Tab en ambas direcciones, victoria mediante `window.__breakout.completeLevel()`, y derrota real al perder tres vidas. Game Over enfocó Reintentar, dejó la superficie inerte y restauró el tablero/foco en canvas al reintentar; consola limpia. La victoria natural queda pendiente. No se conservó récord ni se probaron móviles.

# Hallazgo A-98 — Los juegos solicitaban un favicon inexistente

Las rutas estáticas de juegos provocaban solicitudes a `/favicon.ico`, que respondían 404 y ensuciaban la consola del navegador.

**Corrección:** se añadió un contenedor ICO válido con el PNG de 192 px que ya usa Personal Hub. No cambia el icono ni introduce dependencias.

**Verificación:** regresión del encabezado ICO y firma PNG, seguida de respuesta HTTP en preview y navegación en navegador; sin pruebas en móviles.

# Hallazgo A-99 — Flappy generaba huecos fuera de la zona jugable

El cálculo de `spawnPipe()` restaba el margen inferior al espacio entre lienzo y suelo: `H - groundY - 300` era `-220` con el tablero actual. Esto situaba huecos fuera del lienzo y podía hacer imposible atravesar tuberías.

**Corrección:** se extrajo el cálculo a `flappy-physics.js`, que distribuye el hueco entre 120 px y `groundY - alturaHueco - 40 px`, con el hueco siempre dentro del tablero.

**Verificación:** la regresión falló antes del cambio y pasó después. Suite 554/554, build de 272 módulos y ESLint del test sin errores. Flappy cargó en preview aislado con consola limpia; una captura pausada mostró el hueco aleatorio de 165 px contenido en el tablero. La partida no cruzó la tubería, por lo que el punto y su anuncio quedan pendientes. No se probaron móviles.
