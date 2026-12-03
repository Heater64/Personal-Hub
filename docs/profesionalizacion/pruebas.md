# Matriz de pruebas

**Estado: En progreso.**

### A-97 — diálogos modales de Breakout

El overlay inicial no retenía el foco y Game Over/victoria usaban `role="alert"`; el foco quedaba detrás del resultado. Ahora inicio es `dialog`, fin es `alertdialog`, `.game-container` queda `inert`, el foco entra en Jugar/Reintentar y Tab/Mayús+Tab permanecen en el único botón. Reintentar restablece el foco en el canvas. El contrato falló antes del cambio y pasó después. Chrome efímero con build actualizado confirmó inicio, victoria mediante `window.__breakout.completeLevel()`, y derrota real al perder las tres vidas (48 puntos, 57/60 bloques restantes). Game Over recibió foco en «Reintentar», mantuvo `inert`, y el reintento restauró 3 vidas/foco en canvas. Consola limpia; el contexto aislado no conservó récord. La victoria mediante partida natural queda pendiente.

### A-96 — carga diferida del runtime de sesión

El Login de producción se ejecutó en Chrome de escritorio con caché desactivada, CPU 4× y red emulada a 150 ms/200 kB/s, viewport 390 × 844 CSS px y tres cargas frías. Verificó el formulario y no descargó los chunks de base de datos, regalos ni notificaciones; LCP 1,97–2,44 s, sin overflow ni datos de usuario. No se inició sesión ni se probaron dispositivos físicos. La comparación está detallada en `rendimiento.md`.

### A-95 — objetivos de la biblioteca de Memes

En la biblioteca, ordenar medía 40 px, los menús de álbum 36 × 36 px y el CTA 42 px. Ahora los controles miden al menos 44 px. Regresión roja antes y verde después del CSS. Navegador: controles visibles ≥44 px y sin overflow a 320/390/768/1280 CSS px. No se abrieron álbumes; sin pruebas en móviles físicos.

### A-94 — objetivos interactivos de Minecraft

Minecraft tenía volver a 36 px, pestañas a 40–42 px, Añadir mundo a 42 px y menús de tarjeta de 34 px. Ahora los objetivos visibles miden al menos 44 px. Regresión roja antes y verde después del CSS. Navegador: sin controles menores de 44 px ni overflow a 320/390/768/1280 CSS px. No abrí mundos ni menús; sin pruebas en móviles físicos.

### A-93 — inspección geométrica de Audios

La ruta montó en navegador a 320/390/768/1280 CSS px. Los once controles visibles en el área principal midieron al menos 44 px y no hubo overflow horizontal. No se inició audio ni se activaron acciones; estados y flujos siguen pendientes. Sin pruebas en móviles físicos.

### A-92 — pestañas y búsqueda de Galería

Las pestañas compartidas de Rincón medían 40–42 px y la búsqueda de álbumes de Galería 20 px. Ahora ambos ofrecen 44 px. Regresión roja antes y verde después del CSS. Navegador: medidas de 44 px y sin overflow a 320/390/768/1280 CSS px. No abrí álbumes ni leí su contenido; sin pruebas en móviles físicos.

### A-91 — objetivos interactivos de Sorpresas

En Sorpresas, el botón de opciones y el botón de volver medían 38 px; las pestañas, 38 px; el input, 23 px, y las acciones de tarjetas, entre 34 y 36 px. Ahora todos reservan al menos 44 px y se conserva el icono visual. Regresión roja antes del CSS y verde después. Navegador: controles visibles ≥44 px y sin overflow a 320/390/768/1280 CSS px. No activé controles ni alteré datos; sin pruebas en móviles físicos.

### A-90 — revisión responsive de Mal Día

Se midieron los controles visibles, los encabezados y el ancho del documento en navegador a 320/390/768/1280 CSS px. Los controles medidos alcanzan al menos 44 px y no hay overflow horizontal. No se activaron acciones ni se alteró ningún registro; estados y flujos siguen pendientes. Sin pruebas en móviles físicos.

### A-89 — área activa de los interruptores de Perfil

Los interruptores de Perfil ofrecían un área de 52 × 32 px. El área activa ahora mide 52 × 44 px y la pista visual conserva 32 px de alto. Regresión de estilos fallida antes y correcta después. Navegador: medida confirmada a 320/390/768/1280 CSS px, sin overflow; no cambié preferencias ni se probaron móviles físicos.

### A-88 — objetivos de Sentimientos

En Sentimientos, la cuadrícula de emociones medía 43 px de ancho por acción a 320 CSS px; el desplegable de estadísticas, 42 px de alto, las pestañas de persona 32 px y el acceso semanal 42 px. Se añadieron mínimos de 44 px; se preserva la cuadrícula de cinco columnas. Regresión roja antes del CSS y verde después. Navegador: objetivos ≥44 px y sin overflow a 320/390/768/1280 CSS px. No elegí emociones ni cambié registros. No se probaron móviles físicos.

### A-87 — objetivos del dashboard de Administración

En el dashboard, los selectores de rango medían 31 px, el botón de icono 38 × 38, alternadores de gráfico 28 px, enlaces 26 px y “más” 36 px. Ahora sus objetivos miden al menos 44 px sin cambiar sus acciones. La regresión falló antes del CSS y pasó después. Navegador: no quedan controles visibles menores de 44 px ni overflow a 320/390/768/1280 CSS px. Solo se midieron clases y dimensiones; no se activaron filtros ni acciones y no se expuso el contenido del panel. No se probaron móviles físicos.

### A-86 — área táctil de búsqueda en Música

En Música, el campo de búsqueda medía 20 px y el limpiador 24 × 24 px aunque el contenedor ya medía 44 px. El input ahora reserva 44 px; el limpiador, 44 × 44 px, conservando el icono compacto. La regresión falló antes del CSS y pasó después. Navegador: campo 44 px, contenedor 46 px y sin overflow a 320/390/768/1280 CSS px. El botón de limpieza permanece oculto hasta que haya una consulta; no escribí búsquedas. Solo navegador, sin móviles físicos.

### A-85 — objetivos táctiles de la ficha de Series

En la ficha, Volver medía 38 × 38 px, dos iconos 42 × 42 px y el selector de valoración 34 px; otros controles de episodios y accesos compactos también tenían reglas inferiores a 44 px. Se elevaron a 44 px los objetivos de vuelta, acciones, valoración, paginación, selector de página, accesos comunes y controles compactos, sin cambiar acciones ni datos. La regresión falló antes del CSS y pasó después. Navegador: controles visibles ≥44 px y sin overflow a 320/390/768/1280 CSS px; los cinco controles interactivos visibles tenían nombre accesible. No se pulsaron controles que modifican puntuaciones o progreso y no se probaron móviles físicos. Suite 544/544, build de 271 módulos, ESLint del test y diff check verificados.

### A-84 — búsqueda y favoritos de Biblioteca de Series

El input de búsqueda medía 24 px y los botones de favorito 30 px en escritorio/34 px en viewport estrecho; el resumen de filtros medía 42 px. Ahora el campo y el resumen reservan 44 px, y cada favorito ofrece 44 × 44 px con disco translúcido de 30 × 30 px. La regresión falló antes del cambio y pasó después. En navegador, búsqueda y favoritos midieron 44 px a 320/390/768/1280 CSS px; el resumen midió 44 px a 768 CSS px. Sin overflow; no escribí una consulta ni activé favoritos. Suite 543/543, build de 271 módulos, ESLint del test y diff check de CSS/test correctos. No se hicieron pruebas en móviles físicos.

### A-83 — objetivos de acción en Inicio de Series

En la vista inicial, varios controles visibles medían entre 20 y 42 px: título accionable, botones de progreso/menú, enlace, selector segmentado y acción compacta. Ahora esas áreas reservan al menos 44 px; iconos y texto conservan su tamaño. La regresión falló antes del CSS y pasó después. En navegador, los controles visibles quedaron en ≥44 × 44 px a 320/390/768/1280 CSS px, sin overflow; no se activaron acciones ni se modificaron datos. Suite 542/542, build de 271 módulos, ESLint del test y diff check de CSS/test correctos. No se hicieron pruebas en móviles físicos.

### A-82 — objetivos de la navegación común

La barra inferior midió 61 px de alto a 320 y 390 CSS px; Volver en una ruta hija midió 44 × 76 px y no hubo overflow horizontal. En 768 y 1280 CSS px, Buscar y Cerrar sesión midieron 44 × 211 y 44 × 44 px, y los destinos de sidebar 45 × 211 px. La medición se hizo en navegador con CSS viewports; no representa prueba táctil en teléfono. Sin interacción con destinos ni cambios de datos.

### A-81 — cierre y foco de la búsqueda global

En navegador local, abrir la búsqueda desde su botón enfocó el campo. Escape cerró la hoja y devolvió el foco al botón; reabrirla y usar Atrás del navegador también cerró la hoja sin salir de `#/`. No se escribió una búsqueda ni se eligieron resultados. Es evidencia runtime de escritorio para el ciclo del overlay; Atrás nativo Android sigue pendiente y no se probaron móviles.

### A-80 — salto al contenido desde teclado

La observación anterior en el dominio publicado queda separada del worktree porque allí se mostró otra marca y versión. En la app local, Tab enfocó «Saltar al contenido» y Enter trasladó el foco a `#app-content`; el hash permaneció `#/` y no se mostró diálogo de salida. Prueba runtime de escritorio; no requiere cambios de datos. El comportamiento del despliegue no se verificó ni se publicó.

### A-61 — Memoria y atajos de teclado

La regresión automatizada falló antes del cambio y pasó después. Comprueba que R/N estén limitados a la cuadrícula, que se ignoren los `keydown` repetidos y que la pista de controles y el retorno de foco a la primera carta estén presentes. En navegador local, R desde Nueva partida no alteró el orden de las cartas; R desde la primera carta reinició y devolvió el foco a ella. A 320, 390 y 942 CSS px no hubo overflow; la captura estrecha mostró la pista envuelta en varias líneas sin recortar el tablero. Consola limpia. Suite global: 523/523; build de 271 módulos correcto. No se probaron dispositivos móviles.

### A-62 — 2048 y foco del tablero

La prueba de accesibilidad existente se amplió y falló antes del cambio. Ahora comprueba que el teclado se gestione desde el canvas, que ignore eventos repetidos y que no queden reinicio/pausa en el listener global; la instrucción especifica el foco requerido. En navegador local, P desde Reiniciar no pausó, P desde el canvas sí y una flecha desde Reiniciar no cambió el anuncio del tablero. A 320, 390 y 942 CSS px no hubo overflow ni avisos de consola. Suite 523/523; build de 271 módulos y SHA-256 fuente/dist idéntico. No se probaron dispositivos móviles.

### A-63 — Ahorcado y pulsación sostenida

El test existente de Ahorcado se amplió y falló antes del cambio. El listener de letras ahora ignora `KeyboardEvent.repeat`, manteniendo Escape para cerrar el diálogo. En preview local, Q sostenida 800 ms produjo un solo intento fallido (1/7) y el anuncio indicó que Q no estaba en la palabra; Reiniciar restauró los intentos a 0/7 y la palabra. El contador de eventos internos `repeat` no se expone, por lo que la ejecución automatizada sigue siendo la evidencia directa de esa guardia. A 320, 390 y 942 CSS px no hubo overflow y la consola quedó limpia. Suite 523/523, ESLint, build de 271 módulos y SHA-256 fuente/dist correctos. Sin pruebas en móviles.

### A-64 — Encabezado de Inicio en tablet

La revisión visual encontró el apodo truncado en 768 y 821 CSS px. Se añadió una regla escalonada entre 601 y 840 px y una regresión automatizada. En navegador el nombre completo quedó visible en 601, 768, 821 y 840 px; a 841 y 1024 px también cabe con el estilo normal. A 320 px no hay overflow. La consola quedó limpia. Suite actual: 524/524; build de 271 módulos y ESLint dirigidos correctos. Sin pruebas en móviles físicos.

### A-65 — objetivos táctiles de navegación mensual

Los botones de mes en Calendario, historial de Sentimientos y agenda mensual de Sorpresas medían entre 34 y 40 px. Se normalizaron a 44 × 44 px, al igual que los estilos de navegación mensual en Administración. La prueba automatizada cubre los estilos globales y específicos. En navegador local, las dos flechas de cada uno de los tres recorridos accesibles midieron 44 × 44 px a 320 y 390 CSS px; no hubo overflow horizontal ni errores/avisos de consola. La cuenta disponible es administradora/pareja y no presenta el calendario personal de Menstruación; no se intentó cambiar de perfil. Suite: 525/525; build de 271 módulos y ESLint dirigidos correctos. No se usaron móviles físicos.

### A-66 — objetivos táctiles de Perfil y navegación lateral

La regresión de estilos falló antes del cambio y pasó después. En navegador local, Editar nombre, las opciones segmentadas, Editar días y el botón pequeño visible midieron al menos 44 × 44 px a 390 y 1280 CSS px. En escritorio, Buscar en la app midió 221 × 44 y Cerrar sesión 44 × 44. No hubo overflow; la búsqueda ni el cierre de sesión se activaron. Cero botones visibles quedaron por debajo de 44 px en la vista examinada y la consola no registró errores/avisos. `npm test`: 527/527; build de 271 módulos y ESLint dirigido correctos. No se usaron móviles físicos.

### A-67 — favorito de Ositos

El botón pasó de 30 × 30 a 44 × 44 px; un pseudo-elemento conserva el disco difuminado de 30 px y el SVG de 15 px. Se añadió foco visible y el hover escala el icono, sin agrandar el objetivo. La regresión red/green exige tamaño, disco y contorno de foco. En navegador limpio, cuatro favoritos visibles midieron 44 × 44 px a 320 y 390 CSS px, con disco de 30 px y sin overflow. No se activó ningún favorito ni se modificaron datos; consola sin errores ni avisos. `npm test`: 528/528; build de 271 módulos y ESLint dirigido correctos. Sin pruebas en móviles físicos.

### A-70 — objetivos táctiles de Open When

Se elevaron a 44 px las áreas de reproducir audio, miniaturas de fotos, acciones de editar/eliminar y el botón de gestión “Escribir carta”. Editar/eliminar conservan un círculo visible de 28 px dentro del objetivo mayor y ahora tienen foco visible. El test se ejecutó primero y falló con las medidas anteriores; después pasó. `npm test`: 531/531; build de 271 módulos; ESLint y diff check correctos.

En navegador de escritorio, Open When montó tras el build y la captura confirmó que los círculos de acción mantienen el tamaño visual compacto y las tarjetas no se deforman. No se activaron acciones, ni se midieron dimensiones computadas o viewports estrechos en runtime. Sin móviles físicos.

### A-76 — cartas de Open When apiladas en móvil

La regla responsive de la colección usa una sola columna hasta 520 CSS px; tablet y escritorio conservan sus columnas existentes. La regresión nueva pasó (`tests/web-accessibility.test.js`, 75/75 en la ejecución dirigida), `npm run build` compiló correctamente y ESLint terminó sin errores, con avisos heredados. En navegador local, a 390 CSS px, la cuadrícula calculó `348px`, mostró las 12 cartas una debajo de otra y no presentó overflow horizontal. La consola solo registró errores de conexión HMR durante el reinicio del servidor; no se activaron cartas ni se modificaron datos. Sin móviles físicos.

### A-77 — CTA visible para abrir cartas de Open When

La acción textual de cada carta ahora se presenta como una píldora coral de 44 px de alto, con foco visible heredado del botón padre y estados hover/active. El botón padre sigue abriendo la carta completa, por lo que no se duplica la interacción. La regresión dirigida de Open When pasó (75/75), el build compiló correctamente y ESLint terminó sin errores, con avisos heredados. En navegador local a 473 × 893 CSS px, el CTA calculó 44 px de alto, 76.97 px de ancho y radio completo; no hubo overflow ni se abrió la carta durante la inspección. Sin móviles físicos.

### A-71 — objetivo táctil de reproducción en Those Eyes

Los breakpoints estrechos reducían el botón de reproducción a 42, 38 y 34 px. Ahora conserva 44 × 44 px en los tres. La regresión se ejecutó antes del cambio y falló con 42 px; tras corregir pasó dentro de la suite completa (`npm test`: 532/532). `npm run build` compiló 271 módulos. En navegador de escritorio, el control midió 44 × 44 px a 360 y 320 CSS px; permaneció visible. No se activó la reproducción y no se usaron móviles físicos.

### A-72 — altura de botones compactos compartidos

`btn--sm` elevó su mínimo de 38 a 44 px; la cabecera de Sorpresas tenía una regla propia de 38 px que impedía aplicar el tamaño común, y también se corrigió. La prueba ampliada falló primero en esa excepción. En navegador de escritorio, los botones visibles midieron 44 px en Calendario (320 y 390 CSS px), Sorpresas (320 y 390), Agenda (320) y Audios (320); no hubo overflow horizontal. Suite completa: 533/533; build: 271 módulos; ESLint dirigido y diff check correctos. No se activaron acciones ni se usaron móviles físicos.

### A-73 — acción de cada tarjeta de Agenda

El botón secundario de las tarjetas ofrecía un área de 89 × 30 px. Su mínimo ahora es 44 px. La regresión falló con la regla anterior; después pasó. En navegador de escritorio se midió 89 × 44 px a 320 y 390 CSS px, sin overflow horizontal. Para mostrar la tarjeta solo se seleccionó una fecha; no se editaron ni modificaron registros. `npm test`: 534/534; build: 271 módulos; ESLint dirigido y diff check correctos. Sin pruebas en móviles físicos.

### A-74 — controles de la lista de Canciones

En la vista Explorar, los 67 botones de favorito y los 67 menús de fila medían 34 × 34 px; Cola medía 36 × 36 y las pestañas, 36 px de alto. Los controles pasan a 44 px; también se amplió a 44 px la regla del menú de gestión de playlist y se ajustaron las columnas de fila en escritorio, tablet y ancho estrecho. En navegador de escritorio, las 67 filas conservaron sus dos objetivos de 44 × 44 px, Cola y las pestañas midieron 44 px, y no hubo overflow ni en filas ni en la página a 320/390 CSS px. «Ver todo» conservó el objetivo mínimo aunque su texto se envuelva a 320. No se inició ninguna canción ni se modificaron listas. Regresión roja/verde, `npm test`: 535/535, build: 271 módulos, ESLint y diff check correctos. Sin móviles físicos.

### A-75 — cierre del editor y gestión de playlists

El botón de cerrar del modal de playlist pasa de 32 × 32 a 44 × 44 px. En navegador, el editor se abrió y cerró sin guardar ni introducir datos; a 320 CSS px el cierre midió 44 × 44, el título no se solapó y no hubo overflow. La gestión en tarjetas conserva un disco visual compacto de 30 px dentro de un objetivo de 44 × 44, con foco visible; su regresión CSS pasa, pero no había playlists personalizadas para verificar esa tarjeta en runtime. `npm test`: 537/537; `npm run build`: 271 módulos; ESLint dirigido y diff check correctos. Sin pruebas en móviles físicos.

### A-76 — objetivos de las fechas en Historial emocional

Los botones de fecha se reducían a 32 × 40 px en 320 CSS px y a 42 × 40 px en 390. Ahora conservan 44 px de alto y las fechas interactivas reciben una superficie de puntero de 44 × 44 px, centrada sobre cada día para no cambiar el ancho ni el aspecto de las siete columnas. En navegador, a 320 y 390 CSS px no hubo overflow; las flechas de mes siguieron en 44 × 44 y la consola no registró errores ni avisos. No se abrieron registros ni se modificaron datos. Regresión roja/verde; suite: 538/538; build de 271 módulos, ESLint dirigido y diff check correctos. Sin móviles físicos.

### A-77 — controles de Razones

En navegador, los filtros, los botones de favoritos, las acciones de gestión y «Añadir razón» medían 40, 34, 28 y 36 px de alto, respectivamente. Ahora todos reservan al menos 44 × 44 px; las acciones de icono mantienen círculos visuales compactos. A 320/390 CSS px no hubo overflow y no se activaron filtros, favoritos, edición, borrado ni creación. Regresión roja/verde; suite 539/539; build de 271 módulos y diff check correctos. ESLint dirigido del test sin diagnósticos (la configuración no incluye CSS). Sin móviles físicos.

### A-78 — controles de Curiosidades (registro histórico; sección retirada 2026-11-27)

En Curiosidades, los chips de categoría medían 40 px, favoritos 30, enlaces de sección 20 y el CTA 40; el input medía 23 px dentro de una cápsula de 46. Ahora chips, favoritos, enlaces y CTA reservan al menos 44 px; el área del input es de 44 px dentro de la misma cápsula de 46, y «Limpiar búsqueda» también alcanza 44 × 44 cuando se muestra. El disco de favoritos conserva 30 px. En navegador no hubo overflow a 320/390/768 CSS px; probé una búsqueda local y la limpié, sin alterar otros datos. Regresión roja/verde; suite 540/540; build de 271 módulos, ESLint del test y diff check correctos. Sin móviles físicos.

### A-79 — controles del visor multimedia

Los controles de navegación, barra superior y zoom del visor tenían áreas menores de 44 px en breakpoints estrechos; algunos estilos usaban `transition: all` y faltaba un foco visible común. Ahora reservan 44 × 44 px en viewport móvil, los controles de video ya lo hacían, las transiciones enumeran propiedades y los botones/miniaturas tienen contorno de foco coral. En navegador de escritorio, las áreas montadas del visor cerrado midieron 44 × 44 px a 320 y 390 CSS px; a 768 px las flechas conservaron 52 × 52 px. No se abrió un medio ni se alteraron datos. Zoom/rotación se montan al abrir una imagen y quedan verificados por contrato CSS y regresión automatizada. `npm test`: 541/541; build de 271 módulos y ESLint del test correctos. `git diff --check` sigue señalando finales CRLF en cambios locales preexistentes de otros archivos; no se reformatearon para no alterar ese trabajo. Sin pruebas en móviles físicos.
### A-69 — objetivos táctiles de tabs de Administración

El carril de secciones medía 38 px en la regla base y 36 px en la estrecha. Ambos mínimos ahora son 44 px; el carril mantiene `overflow-x: auto` para conservar acceso a las nueve secciones sin forzar que quepan en una sola fila. La regresión se ejecutó primero y falló con el CSS anterior; después pasó. Suite completa: 530/530; build de 271 módulos; ESLint y diff check correctos.

En navegador de escritorio, `#/admin` montó y la barra siguió desplazable tras recargar. El resumen salió del skeleton y sus paneles se poblaron después de esperar. Persistió el aviso de lista de cuentas: el preview estático de Vite no ejecuta la función de Vercel `api/users.js`; el fallback parcial existente solo funciona con `import.meta.env.DEV`. Por ello este aviso no verifica ni contradice el endpoint del despliegue. No se midieron dimensiones computadas del DOM; los 44 px de la regla estrecha se validan por contrato CSS. Sin móviles físicos.

### A-68 — lecturas de ubicación tras cambio de sesión

Se reprodujo al desmontar Inicio mientras `resolveCoupleId()` seguía pendiente: el refresco volvía a leer `self.coupleId` después de que el servicio limpiara la sesión. El mismo patrón podía afectar a lugares compartidos. Ambas lecturas ahora capturan el propietario y descartan resultados o solicitudes cuando la sesión cambia; la consulta usa el identificador de pareja capturado.

**Verificación:** la regresión automatizada se ejecutó primero y falló porque no existía la guarda; tras el arreglo pasó. `npm test`: 529/529; `npm run build`: 271 módulos; ESLint del test y `git -c core.whitespace=cr-at-eol diff --check`: correctos. No se repitió Inicio en navegador porque puede pedir ubicación y el permiso no está confirmado; no se usaron móviles físicos. La validación en navegador después del arreglo queda pendiente.

### Responsive de Inicio — navegador de escritorio

Mediciones con CSS viewport confirmaron ausencia de overflow a 320, 360, 390, 768, 1024 y 1280 px. La navegación inferior aparece hasta 390 px; la barra lateral está presente desde 768 px. La cuadrícula principal usa dos columnas a 768 px y tres a 1024/1280 px. En una sesión ya autenticada, Inicio se revisó solo en lectura; no se activaron permisos ni se modificaron datos.

### Smoke local de juegos HTML — 2026-11-26

En el navegador de escritorio, las 25 páginas independientes cargaron con `document.readyState=complete` y encabezado esperado a 942 px de ancho. Ninguna tuvo overflow horizontal; consola sin errores ni avisos. Esto acredita carga/ancho en ese viewport, no el funcionamiento de cada control/estado. No se usaron dispositivos móviles.

| Área                                          | Evidencia / comando                                                                     | Resultado actual                                                                                                                                    | Estado                                       |
| --------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Build web                                     | `npm run build` · 2026-11-27 (tras A-97)                                                | Exit 0, Vite emitió 272 módulos                                                                                                                     | Verificada                                   |
| Suite automatizada                            | `npm test` · 2026-11-27 (tras A-97)                                                     | 552 pasaron, 0 fallaron                                                                                                                             | Verificada                                   |
| Lint enfocado                                 | `npx eslint tamp/src/utils/imageReveal.js tests/web-accessibility.test.js` · 2026-11-26 | Exit 0, sin diagnósticos                                                                                                                            | Verificada                                   |
| Lint de navegación inferior                   | `npx eslint tamp/src/components/BottomNav.js` · 2026-11-26                              | Exit 0, sin diagnósticos                                                                                                                            | Verificada                                   |
| Android JVM/Robolectric                       | `android\gradlew.bat testDebugUnitTest --offline` · 2026-11-26                          | Gradle `BUILD SUCCESSFUL`; 95 pruebas, 0 fallos y 0 errores                                                                                         | Verificada en host; dispositivo pendiente    |
| Recarga visual tras A-08                      | Navegador integrado, escritorio                                                         | Rincón e Inicio montaron tras recarga con sesión ya existente; sin reproducción visible del error de `.style` nulo                                  | Verificada parcialmente; lectura solamente   |
| Inicio responsive                             | Navegador integrado · CSS viewport 320/360/390/768/1024/1280 px · 2026-11-26             | Sin overflow; navegación inferior en 320–390, sidebar desde 768; grilla principal 2 columnas a 768 y 3 a 1024/1280. Sesión existente solo lectura; consola limpia | Verificada para layout; flujos parciales |
| Historial de ruta Rincón → Juegos → Atrás      | Navegador integrado · localhost:5175 · 2026-11-26                                        | Desde `#/rincon` se abrió `#/juegos`; Atrás volvió a `#/rincon` y dejó Rincón activo. Consola sin errores ni avisos; no se modificaron datos.               | Verificada para este flujo                    |
| Smoke estable de rutas SPA                  | Navegador de escritorio · CSS viewport 390 px · 2026-11-26                                     | 23/23 rutas autenticadas incluidas montaron con el título esperado y sin overflow horizontal; rutas de login, datos dinámicos, ubicación/mapa y rutas privadas excluidas. Durante el barrido apareció un TypeError asociado a A-68 y tres avisos no investigados. | Verificada para montaje y geometría; no flujos |
| Perfil responsive                             | Navegador integrado · escritorio y 390 × 844 · 2026-11-26                               | Secciones de perfil visibles y desplazables; navegación inferior presente en móvil; ninguna preferencia ni acción fue activada                      | Verificada parcialmente; solo lectura        |
| Minijuegos HTML: carga y ancho responsive     | Chrome headless aislado · viewports 390 × 844, 360 × 844 y 320 × 740 · 2026-11-26           | 25/25 páginas cargaron sin excepciones JavaScript ni desbordamiento horizontal en los tres anchos; perfil temporal eliminado al cerrar Chrome     | Verificada para carga y ancho                 |
| Ahorcado                                       | Chrome headless aislado · viewport 320 × 844 · 2026-11-26                                | Categorías, sonido, anuncios, foco y derrota/Escape verificados; victoria de palabra abrió `alertdialog`, inhabilitó el fondo y enfocó Jugar otra vez; reinicio devolvió foco a una letra y reactivó el juego | Verificada parcialmente                        |
| Inicio web sin sesión                         | Chrome headless aislado · localhost:5182/5185 · 2026-11-26                                | `/login`: campos etiquetados y sin overflow en 320, 360, 390, 768 y 1280 px; a 320 × 640 formulario y pie caben. El aviso PWA no cubre el pie; toggle 44 × 44 px con foco visible y nombre alternado. Consola limpia; no se enviaron credenciales | Parcial; autenticación pendiente             |
| Recuperación de acceso                        | Chrome headless aislado · localhost:5183 · 2026-11-26                                      | `?recovery=1#/login` muestra solo el formulario de recuperación, sin overflow a 320 × 640, 360 × 640, 390 × 844 y 1280 × 900. Contraseñas ficticias diferentes activan la alerta y generan 0 solicitudes durante el envío; consola limpia. Captura 320 × 640 revisada | Verificada parcialmente; token real pendiente |
| Tablero 2048                                  | Navegador integrado · localhost:5175 · 2026-11-26                                         | En escritorio, el estado del tablero aparece en el árbol accesible, aunque queda oculto visualmente; una flecha actualizó las filas y fichas anunciadas. Captura confirma que no desplaza el layout. No se usaron móviles. | Verificada para estado inicial y movimiento |
| Tablero Conecta 4                             | Navegador integrado · localhost:5173 · 2026-11-26                                         | Árbol accesible con 42 casillas; seis movimientos llenaron una columna, el siguiente intento anunció el error y reiniciar anunció partida nueva. Marcadores 0–0–0 al terminar. Victoria/empate cubiertos por regresión estática. | Verificada parcialmente                     |
| Buscaminas                                     | Navegador integrado · localhost:5173 · 2026-11-26                                         | Cuadrícula 8×8 accesible; primer revelado seguro, flecha movió el foco, B+Enter marcó una bandera. Al revelar una mina apareció la alerta «¡Boom!»; «Reintentar» reinició y devolvió el foco a fila 1, columna 1. | Verificada para teclado y reinicio |
| Tres en Raya                                  | Navegador integrado · localhost:5175 · 2026-11-26                                         | Flechas desplazaron la selección, Enter colocó X, la IA respondió con O y el anuncio reflejó el tablero y el turno. R dejó partida nueva y el marcador en 0–0–0. | Verificada para teclado y respuesta de IA |
| Breakout                                      | Chrome efímero · `vite preview` · 2026-11-27                                               | Inicio y victoria alternan overlays correctamente; al jugar, el canvas recibe foco. Flecha derecha movió la paleta (x interna 445→700); observó 12 puntos, 3 vidas y «Bloque destruido». Pausa detuvo el estado; P fuera del canvas no actuó y P mantenida alternó una vez. Inicio/victoria retienen foco y fondo inerte; reintentar enfoca canvas. Sin overflow a 320/390/768/1280 CSS px, consola limpia y sin récord persistido. Derrota real pendiente. | Verificada parcialmente |
| Pong                                          | Navegador integrado · localhost:5175 · 2026-11-26                                         | Marcador inicial 0–0; un punto de CPU fue anunciado, pausa anunció su estado y el reinicio seguido de pausa dejó el marcador 0–0 y racha 0. No se realizaron pruebas en móviles. | Verificada para marcador y pausa |
| Simon Dice                                    | Navegador integrado · localhost:5175 · 2026-11-26                                         | Ronda 1 y récord 0 visibles; el estado anunció «Tu turno. Repite la secuencia de 1 colores». La prueba estática comprueba emisión de cada color y controles 1–4; la captura accesible no alcanzó el instante de cada color. No se respondió a la secuencia ni cambió el récord. | Verificación parcial |
| Nonogramas                                     | Navegador integrado · localhost:5175 · 2026-11-26                                         | Se leyeron pistas de filas/columnas; Tab alcanzó el canvas, flecha derecha movió la selección, X marcó y Enter rellenó la casilla. R dejó el puzle vacío, errores 0, tiempo 0 y mejor «—». No se completó el puzle. | Verificada para teclado y reinicio |
| Laberinto                                      | Navegador integrado · localhost:5175 · 2026-11-26                                         | Mapa 9×9 con leyenda, posición y direcciones abiertas en árbol accesible; en el canvas, flecha avanzó y anunció posición; una pared anunció el bloqueo; con foco en Reiniciar, las flechas ya no movieron el jugador. Reinicio dejó nivel 1, tiempo 0 y mejor «--». | Verificada para mapa, movimiento y foco |
| Navegación con sesión Peluche                 | Navegador integrado, escritorio                                                         | Inicio, Rincón, Sentimientos y Series visibles; Atrás volvió a Rincón, scroll de Rincón se restauró y Biblioteca persistió al volver a Series       | Verificada parcialmente; solo lectura        |
| Volver desde ruta hija directa                 | Navegador integrado · 390 × 844 CSS px · 2026-11-26                                      | `/juegos` regresó al padre `/rincon`; consola sin errores                                                                                           | Verificada parcialmente; solo lectura        |
| Rutas con rol admin                           | Evidencia heredada en `tasks/plan.md`                                                   | 23 rutas visitadas en auditoría previa                                                                                                              | Parcial; controles/estados incompletos       |
| Perfil no-admin                               | Sesión actual                                                                           | No se dispuso de sesión de Princesa                                                                                                                 | Bloqueada                                    |
| Navegación visual responsive                  | Navegador integrado                                                                     | Inicio capturado con 360/390/768 px configurados; contenido móvil visible. El ancho CSS efectivo del último caso no es verificable desde la captura | Parcial; tablet pendiente                    |
| Juegos: legibilidad responsive                | Navegador integrado · 390 × 844 CSS px · 2026-11-26                                      | Lista en dos columnas, sin desbordamiento horizontal; pie con texto secundario y opacidad completa, consola sin errores                              | Verificada parcialmente; solo lectura        |
| OsitosWorld: pestañas responsive              | Navegador integrado · 390 × 844 CSS px · 2026-11-26                                      | Las cuatro pestañas ocupan dos filas completas con texto de 12 px; documento sin desbordamiento horizontal y consola sin errores                    | Verificada parcialmente; solo lectura        |
| Those Eyes: carga y área del reproductor      | Navegador integrado · 320/360/390 CSS px · 2026-11-26                                    | Botón habilitado al cargar y de 44 × 44 px a 320/360; no se inició la reproducción audible                                                         | Verificada parcialmente; audio pendiente       |
| Android físico                                | Estado comunicado por la usuaria · 2026-11-26                                            | Los móviles ya no están conectados; no se realizaron ni se realizarán pruebas en ellos durante esta etapa                                           | Pendiente; validación visual desde navegador |
| APK local y ciclo de vida                     | Configuración Capacitor + `.env`                                                        | `CAP_SERVER_URL` remoto; staging/producción no documentado; no instalada ni abierta para evitar sincronizar o escribir datos sin saber el entorno   | Bloqueada por entorno seguro                 |
| Ubicación, notificaciones, widgets, servicios | Suite de contratos + evidencia previa                                                   | Contratos automatizados; runtime actual no probado                                                                                                  | Pendiente dispositivo                        |
| Rendimiento de Login en navegador              | Chrome headless, `vite preview`, 390 × 844 CSS px, CPU 4×, red emulada · 2026-11-27     | 3 cargas frías; LCP 1,97–2,44 s; JS principal 40,3 kB transferidos; CLS ~0,00003                                                                   | Verificada sintéticamente                   |
| Rendimiento en Android/dispositivo             | Sin prueba física; móviles desconectados según indicación                               | No se ejecutó ni se ejecutará en móviles durante esta etapa                                                                                          | Fuera de alcance por instrucción             |

## Reglas de evidencia

- Registrar comando/flujo, fecha, entorno, rol, ruta, resultado y limitación.
- No etiquetar como verificado el mero análisis de código o una compilación.
- Probar ambos perfiles con sesiones legítimas; no cambiar datos reales ni permisos en una auditoría visual.
- Para creación/edición/eliminación en backend real, usar solo datos de prueba reversibles acordados; falta definir entorno de staging seguro.
- Repetir casos afectados tras cada corrección importante.

# Regresión de estados de ánimo en Inicio

Se añadieron pruebas para los estados de carga, lectura correcta con/sin dato y error con/sin dato previo. La consulta de fecha ahora propaga el error hasta la pantalla; el lector general de historial conserva su comportamiento anterior para los paneles que lo usan.

**Resultado:** `npm test` — 483/483; `npm run build:tamp` — correcto; ESLint focalizado — 0 errores (11 avisos existentes, fuera del cambio funcional). La validación remota no se hizo para evitar abrir una sesión con el backend configurado en `.env` cuyo entorno no está documentado como aislado.

# Calendario compartido — encabezado móvil

Se comprobó la vista de Calendario a 390 × 844 CSS px, se aplicó el apilado responsive de título/acciones y se volvió a comprobar la composición. No se activaron “Nuevo plan”, Papelera, selector de mes ni navegación de fechas.

**Resultado:** `npm test` — 483/483; `npm run build:tamp` — correcto (271 módulos). La inspección visual no equivale a validar la creación o sincronización de planes.

# Sorpresas — cambio a Agenda

Se seleccionó Agenda en la ruta `/sorpresas` desde un navegador local con viewport 390 × 844 CSS px. La pestaña quedó seleccionada y mostró su propio contenido; Regalos dejó de estar en el cuerpo. En una pestaña recién abierta, la consola no registró errores.

**Resultado:** `npm test` — 484/484; `npm run build:tamp` — correcto (271 módulos). La regresión automatizada cubre los dos usos del formateador mensual. No se activaron acciones de escritura ni se usaron móviles.

# Juegos — legibilidad del pie

Se revisó la lista en el navegador a 390 × 844 CSS px. La cuadrícula conserva dos columnas y el documento no desborda el viewport. El pie pasó de texto terciario atenuado a `--theme-text-secondary` sin opacidad extra y se volvió a ver al final de la lista; la consola quedó sin errores. No se activaron juegos, favoritos ni invitaciones.

**Resultado:** `npm test` — 485/485; `npm run build:tamp` — correcto (271 módulos); ESLint dirigido — 0 errores, con un aviso existente en `Juegos.js` (parámetro `router` sin uso). Las reglas de CSS no forman parte del lint configurado.

# OsitosWorld — pestañas en viewport estrecho

Se comprobó Inicio en navegador a 390 × 844 CSS px. Las cuatro pestañas ahora se presentan completas en dos columnas y el texto mantiene 12 px; el documento no desborda el viewport y no hubo errores de consola. No se activaron Biblioteca, Personajes, Favoritos ni acciones del juego.

**Resultado:** prueba dirigida de regresión correcta; suite completa `npm test` — 486/486; `npm run build:tamp` — correcto (271 módulos). No se usaron teléfonos.

# Those Eyes — disponibilidad tras cargar la pista

La pista local terminó de cargar en el navegador (`readyState=4`, sin error), pero el botón seguía deshabilitado por el estado de error anterior. Ahora el evento `canplay` limpia `aria-disabled` y el título de error, y habilita el control. A 390 × 844 se confirmó el estado disponible, el aviso oculto, ausencia de desbordamiento y consola sin errores. No se pulsó Reproducir; el audio audible sigue pendiente.

**Resultado:** regresión dirigida; suite completa `npm test` — 487/487 en 3,51 s; `npm run build` — correcto (271 módulos); ESLint dirigido — 0 errores ni avisos.

# Acceso — recuperación de contraseña y anuncio de error

Se ocultó el formulario de inicio de sesión normal mientras la ruta lleva `recovery=1`. El contenedor compartido de error tiene ahora `role="alert"` y `aria-atomic="true"`. En el navegador local, el árbol accesible mostró solo el formulario de recuperación; dos contraseñas de prueba diferentes mostraron “Las contraseñas no coinciden.” No se llamó al servicio de autenticación ni se usaron credenciales.

**Resultado:** regresiones dirigidas 2/2; `npm test` — 489/489 en 4,01 s; `npm run build` — correcto (271 módulos); ESLint dirigido — 0 errores ni avisos. Revisión responsive de la ruta y flujo con un token real de recuperación pendientes.

# Acceso — nombre accesible del botón de contraseña

Al mostrar la contraseña, el control ahora se nombra “Ocultar contraseña”; al ocultarla, vuelve a “Mostrar contraseña”. Ambos estados se confirmaron en el árbol accesible del navegador sin introducir un valor en el campo ni enviar el formulario.

**Resultado:** regresión dirigida correcta; suite completa `npm test` — 490/490 en 4,17 s; `npm run build` — correcto (271 módulos); ESLint dirigido — 0 errores ni avisos.

# Acceso — contraste y transiciones

El texto del pie cambió de terciario a `--text-secondary`. El contraste calculado sobre el fondo plano `#0a0a0c` pasa de 3,51:1 a 8,45:1; el gradiente decorativo no se incluye en esa cifra. Las transiciones del campo y del botón ahora enumeran las propiedades que cambian.

**Resultado:** regresión CSS correcta; suite completa `npm test` — 491/491 en 3,85 s; `npm run build` — correcto (271 módulos); ESLint del test y `git diff --check` — correctos. Captura del navegador posterior legible; CSS viewport sin medir.

# Acceso — validación nativa de campos

En el navegador se intentó continuar con un correo de formato inválido, con el correo vacío y con la contraseña vacía. La validación del navegador mostró sus mensajes y enfocó el primer campo inválido; los intentos no llegaron al manejador JS de autenticación y no se enviaron credenciales.

**Resultado:** verificado en navegador local. El viewport CSS no se pudo medir; la respuesta del backend de autenticación sigue pendiente.

# Hallazgo A-29 — Match-3 capturaba teclas fuera del tablero

Las flechas y Espacio se manejaban en `document`, así que podían interferir con la navegación de controles fuera del juego. El canvas tampoco exponía la gema bajo el cursor ni anunciaba sus cambios.

**Corrección:** los controles de flecha, Espacio y R solo se procesan con el canvas enfocado; las flechas y Espacio ya no desplazan la página mientras se juega. Se añadió foco visible y una región `status` que informa fila, columna, gema, selección y puntuación. Reiniciar devuelve el cursor a la primera casilla.

**Verificación:** regresión automatizada, suite completa 501/501, build de 271 módulos, ESLint dirigido y diff check correctos. Navegador de escritorio comprobó que ArrowDown con Reiniciar enfocado no mueve el cursor; Tab al canvas y ArrowDown movieron la selección de fila 1 a fila 2; el árbol anunció coordenada/color y Espacio informó la gema seleccionada. Reiniciar devolvió el cursor a fila 1/columna 1. Puntuación y récord permanecieron en 0. No se realizaron pruebas en móviles.

# Hallazgo A-30 — Snake capturaba el teclado fuera del canvas

Los controles por flechas/WASD, Espacio, R y M estaban instalados en `document` sin comprobar el foco. Por eso podían cancelar teclas o mover, reiniciar y silenciar el juego mientras se usaban otros controles. Las actualizaciones de puntuación, pausa y partida no tenían un anuncio accesible; además, la partida acaba en pocos segundos si no se cambia la dirección.

**Corrección:** todos los atajos del juego requieren que el canvas esté enfocado y las instrucciones lo explican. Jugar enfoca el tablero; estado vivo anuncia inicio, comida, pausa y reanudación. El diálogo final tiene alerta asertiva, enfoca Reintentar después de que `_postgame.js` reorganiza sus botones, y Escape lo cierra devolviendo foco a Jugar.

**Verificación:** regresión automatizada, suite completa 502/502 en 6,02 s, build de 271 módulos, ESLint dirigido y diff check correctos. En navegador de escritorio se confirmó inicio con foco en canvas, pausa por Espacio, que R no altera la partida desde el botón Pausa, y Game Over con puntuación/récord 0; el foco pasó a Reintentar y Escape cerró el diálogo y volvió a Jugar. No se probaron móviles.

**Cobertura parcial:** la rama de anuncio de comida tiene regresión estática; no se recogió una pieza en navegador, para mantener puntuación y récord en 0. Los eventos de inicio/pausa/fin y el flujo de foco sí se verificaron en runtime.

# Hallazgo A-31 — Flappy: inicio, teclado y anuncios

La partida ahora espera una acción en el canvas, los atajos de teclado solo responden cuando ese canvas tiene foco y el botón Pausa queda inactivo hasta iniciar. Se añadieron anuncios vivos de inicio, puntos y pausa, y alerta con gestión de foco para Game Over. El encabezado se separó de la navegación contextual para que el título quede visible.

**Verificación:** `npm test` — 503/503 en 3,80 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git -c core.whitespace=cr-at-eol diff --check` — correctos. Chrome headless aislado a 390 × 844 confirmó espera, guardia de foco, inicio/pausa, Game Over como alerta con foco en Reintentar y reinicio al canvas; no hubo overflow ni excepciones. El punto y su anuncio no se comprobaron en runtime. No se usaron móviles físicos.

# Hallazgo A-32 — Tetris: teclado, anuncios y foco

Se limitó el teclado al canvas enfocado para evitar que las flechas cancelen la navegación o que P/Escape afecten controles ajenos. El canvas tiene foco visible, Jugar lo enfoca y el juego anuncia inicio, líneas completadas, pausa y fin. Game Over se expone como alerta, mueve el foco a Reintentar y admite Escape para volver a Jugar.

**Verificación:** `npm test` — 504/504 en 6,68 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git -c core.whitespace=cr-at-eol diff --check` — correctos. En navegador se confirmó estado inicial, inicio con foco en el canvas, pausa desde botón, que P no actúa con el botón Reanudar enfocado y que sí pausa con el canvas enfocado. El estado se reinició; puntos y récord permanecieron en 0. Game Over y anuncio de líneas no se ejecutaron en runtime.

# Hallazgo A-33 — Asteroides: teclado, avisos y foco

Los atajos se limitan al canvas enfocado; al perderlo, se liberan las teclas para prevenir controles atascados. La página expone un foco visible e instrucciones ligadas al tablero. El estado vivo anuncia impactos que cambian puntuación/vidas, pausa y fin; Game Over es alerta y lleva el foco a Reintentar.

**Verificación:** `npm test` — 505/505 en 7,09 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git -c core.whitespace=cr-at-eol diff --check` — correctos. En navegador se confirmó el estado inicial, la pausa por botón, que P no afecta la partida con foco en el botón Reanudar y que P sí reanuda con el canvas enfocado. La sesión quedó pausada con puntuación/récord 0; los anuncios de impacto y Game Over no se ejecutaron en runtime. No se probaron móviles físicos.

# Hallazgo A-34 — Dino Run: inicio, teclado y puntuación

La partida queda inactiva hasta el primer salto o clic; pausa está deshabilitada mientras espera. Los atajos requieren el canvas enfocado. La región viva anuncia inicio, puntos cada diez unidades, pausa y fin; Game Over es alerta y enfoca Reintentar. El acumulador de distancia conserva fracciones entre frames.

**Verificación:** regresión dirigida; `npm test` — 506/506 en 8,00 s; `npm run build` — correcto (271 módulos); ESLint dirigido y diff check — correctos. La sesión anterior en el navegador personal terminó con el récord local en 288; restaurarlo al valor previo requiere autorización y no se volvió a tocar. Chrome headless en perfil efímero confirmó espera inicial, P sin efecto con foco externo, inicio/pausa, Game Over como alerta, foco en Reintentar y reinicio; el perfil efímero se descartó. No se probaron móviles físicos.

# Hallazgo A-35 — Invasores: foco, teclado y anuncios

Se limitaron flechas, disparo y pausa al canvas enfocado; al perderlo se limpian las teclas mantenidas. El juego expone foco visible e instrucciones, anuncia puntos, vidas, pausa y fin, y el Game Over enfoca Reintentar.

**Verificación:** regresión estática dirigida; `npm test` — 554/554; `npm run build` — correcto (272 módulos); ESLint dirigido — correcto. En preview de navegador con origen temporal aislado, P y Escape no hicieron nada con foco en Jugar; el diálogo siguió abierto. Jugar inició la ronda y enfocó el canvas; P/Escape alternaron pausa/reanudación y anunciaron ambos estados. A-51 mantuvo P durante 900 ms dos veces y Espacio durante 900 ms dos veces; P alternó una vez y Espacio produjo un impacto por pulsación. La sesión de disparo quedó con 3 vidas, marcador/récord local 40 y consola limpia; el origen fue temporal y separado del perfil de usuario. No se probaron móviles.

# Hallazgo A-36 — Pong capturaba atajos fuera del tablero

Los controles globales de Espacio y movimiento podían actuar mientras el foco estaba en otro control de la página. Además, el mensaje final no tenía semántica de alerta y las teclas mantenidas no se limpiaban al perder foco.

**Corrección:** los atajos ahora requieren que el canvas esté enfocado; al desenfocarlo se limpian las teclas. El mensaje final usa una alerta accesible y las instrucciones explican el requisito de foco.

**Verificación:** Chrome aislado a 390 × 844 confirmó que W y ↑ con el foco en Pausa no mueven ninguna pala (posición inicial y final y=141); al enfocar el canvas, ambas llegaron a y=6. Espacio pausó y reanudó con anuncios correctos; consola limpia y sin overflow. `npm test` — suite actual 516/516; build y ESLint dirigidos correctos. No se probaron móviles físicos.

# Hallazgo A-37 — Agujero Negro capturaba el teclado fuera del juego

Las flechas, WASD y P cancelaban el comportamiento normal de la página aunque el foco estuviera en otro control. Las teclas mantenidas no se limpiaban al salir del canvas y el juego no anunciaba masa, nivel, pausa ni final.

**Corrección:** los atajos requieren foco en el canvas y las teclas se limpian al desenfocarlo. Se añadieron foco visible, instrucciones explícitas, anuncios de partida/progreso/pausa, semántica de diálogo/alerta y gestión del foco al iniciar y terminar.

**Verificación:** regresión dirigida correcta; `npm test` — 508/508 en 3,92 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git diff --check` correctos. Chrome aislado a viewport 390 × 844 confirmó espera modal, guardia de foco, inicio, pausa/reanudación y ancho sin overflow, sin excepciones. En una partida prolongada con aleatoriedad fijada solo en el perfil temporal, se observaron anuncios de masa/nivel hasta «Masa 5920. Nivel 395.»; no se alcanzó Game Over (la captura final no mostró el diálogo). No se probaron móviles físicos.

# Hallazgo A-38 — Algunas hojas de Series no tenían nombre accesible

La videoteca abre hojas con `openSheet('', ...)` y genera un encabezado dentro de su contenido. El componente común conservaba `aria-label=""`, así que lectores de pantalla recibían un diálogo sin nombre.

**Corrección:** si `openSheet` no recibe título, asocia el diálogo al primer encabezado presente; si no hay ninguno, asigna el nombre «Panel de opciones». Los sheets con título explícito mantienen ese título como nombre.

**Verificación:** regresión dirigida correcta; `npm test` — 509/509 en 6,08 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git diff --check` correctos. En preview local, la hoja Editar información fue expuesta como diálogo con nombre «Dragon Ball Super», asociado a su encabezado. La vista Descubrir mostró «El servidor no devolvió datos de TMDB», así que no fue posible abrir y verificar la hoja de ficha externa. No se guardaron cambios. Sin pruebas en móviles físicos.

# Hallazgo A-39 — Doodle Jump iniciaba sin interacción

Doodle Jump empezaba a moverse al abrir la pantalla y podía escribir un nuevo récord aunque nadie hubiera pulsado Jugar. Flechas y P/Escape también afectaban a la página con el foco en otros controles, y al perder el canvas podían quedar teclas activas.

**Corrección:** ahora espera al botón Jugar, mantiene inactiva la pausa antes de iniciar, limita el teclado al canvas y limpia el movimiento al desenfocarlo. Se añadieron foco visible, avisos de altura/pausa/fin, diálogos modales con foco y reintento accesible.

**Verificación:** regresión dirigida correcta; `npm test` — 510/510 en 6,86 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git diff --check` correctos. Chrome headless aislado confirmó diálogo inicial, inicio, pausa, Game Over como alerta modal, foco en Reintentar y reinicio al canvas. En una partida de navegador con plataformas deterministas (Math.random fijado solo en el perfil efímero), la puntuación llegó a 51 y el estado vivo anunció «Altura: 50.» sin errores ni overflow. No se probaron móviles físicos.

# Hallazgo A-40 — Invasores iniciaba la oleada al abrir la pantalla

Los invasores avanzaban sin interacción y podían alcanzar la base mientras la persona aún estaba leyendo las instrucciones. El tablero no ofrecía un paso explícito para iniciar.

**Corrección:** la pantalla muestra un diálogo inicial y espera a Jugar; Pausa queda deshabilitada hasta entonces. Los diálogos vuelven inerte el tablero, gestionan el foco y conservan los anuncios accesibles existentes.

**Verificación:** regresión dirigida correcta; `npm test` — 511/511 en 3,87 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git diff --check` correctos. Chrome aislado confirmó diálogo inicial, inicio y pausa; una derrota natural abrió `alertdialog`, anunció fin de partida, hizo inerte el fondo y enfocó Reintentar. Reintentar cerró el diálogo, reactivó el juego y devolvió el foco al canvas. En partida posterior, flecha movió la nave y disparos destruyeron aliens: el marcador/estado vivo llegó a 120 y reflejó el récord. Sin overflow ni excepciones JavaScript. El récord de prueba quedó en el contexto temporal y se descartó al cerrarlo; no se usaron móviles físicos.

# Hallazgo A-41 — Asteroides consumía vidas antes de empezar

Asteroides movía la nave y las rocas al cargar; tras terminar la invulnerabilidad inicial, podía perder vidas sin acción de la persona.

**Corrección:** el tablero queda preparado pero detenido hasta Jugar. Pausa está deshabilitada en la espera y al terminar; el diálogo inicial y el de Game Over gestionan el foco y hacen inerte el fondo.

**Verificación:** regresiones dirigidas correctas; `npm test` — 512/512 en 5,57 s; `npm run build` — correcto (271 módulos); ESLint dirigido y `git diff --check` correctos. Chrome aislado confirmó diálogo inicial, inicio y pausa; una derrota natural abrió `alertdialog`, anunció fin de partida, inhabilitó el fondo y enfocó Reintentar. Reintentar cerró el diálogo, reactivó el juego y devolvió el foco al canvas. En partida normal, giro, empuje y disparos destruyeron asteroides: 278 puntos anunciados, tres vidas y cero errores/overflow. El récord se guardó solo en el perfil temporal y se descartó al cerrarlo; no se usaron móviles físicos.

# Hallazgo A-42 — Torre repetía colocaciones y escuchaba teclas fuera del tablero

Espacio y P funcionaban desde cualquier parte de la página; mantener Espacio podía colocar varios bloques. El cuadro final tampoco tenía semántica de diálogo ni gestionaba el foco.

**Corrección:** los atajos requieren foco en el canvas e ignoran eventos repetidos; las instrucciones explican el alcance del teclado. Game Over ahora expone un diálogo de alerta modal, vuelve inerte el tablero y enfoca Reintentar; al reiniciar, el foco vuelve al canvas.

**Verificación:** prueba dirigida correcta; `npm test` — 513/513 en 6,01 s; `npm run build` — correcto (271 módulos); ESLint dirigido, sintaxis del script inline y Chrome headless con perfil efímero correctos. El navegador confirmó P inactivo fuera del canvas, pausa/reanudación con foco, repetición de Espacio ignorada, Game Over como diálogo modal con foco en Reintentar, y retorno del foco/reactivación al reiniciar; consola sin errores. El récord generado durante la partida quedó en el almacenamiento efímero y se descartó al cerrar el contexto. No se usaron móviles.

# Hallazgo A-43 — Tetris dejaba activo el tablero durante Game Over

El cuadro de fin enfocaba Reintentar y anunciaba el resultado, pero no se exponía como diálogo modal ni se impedía interactuar con el tablero de fondo. Escape lo cerraba sin reactivar expresamente la superficie.

**Corrección:** Game Over ahora usa un `alertdialog` modal con título y descripción enlazados; el fondo queda inerte. Escape devuelve el foco a Jugar y Reintentar reinicia el tablero y devuelve el foco al canvas.

**Verificación:** Chrome headless con perfil efímero confirmó estado inicial detenido, inicio, pausa, Game Over tras jugar con teclado, foco/semántica modal, salida con Escape y reinicio con foco; consola limpia. `npm test` — 513/513 en 3,43 s; `npm run build` — correcto (271 módulos); ESLint del archivo de pruebas, sintaxis inline y diff check correctos. No se usaron móviles.

# Hallazgo A-44 — Ahorcado perdía el foco y no anunciaba el progreso

Al elegir una letra se recreaba todo el teclado y se perdía la posición de foco. Los cambios de intento/pista no se anunciaban, las categorías no indicaban selección y el cuadro final no bloqueaba el fondo ni gestionaba el foco.

**Corrección:** el teclado desactiva letras usadas y mueve el foco a la siguiente letra disponible; las letras y pistas actualizan una región `status`. Las categorías usan `aria-pressed`, el control de sonido expone su estado y el cuadro final es un `alertdialog` modal con foco/reinicio. En móvil estrecho las seis categorías se ven en una cuadrícula de dos filas.

**Verificación:** Chrome headless aislado a 320 × 844 confirmó todas las categorías visibles, ancho sin overflow, cambio de categoría/sonido, guardia de teclado, pista/letra anunciada, conservación de foco, derrota modal, Escape y reinicio; consola limpia. Una partida determinista en el perfil temporal ganó «mulan»: el `alertdialog` enfocó «Jugar otra vez», el fondo quedó inerte y el reinicio restauró el foco a una letra y reactivó la superficie. `npm test` — 514/514 en 7,33 s; `npm run build` — correcto (271 módulos); ESLint, sintaxis de scripts inline y diff check correctos. No se usaron móviles.

# Hallazgo A-45 — Cuatro juegos desbordaban a 320 px

En la comprobación responsive de los 25 juegos, Agujero Negro, Tiro con Arco, Torre y Memoria tenían entre 1 y 3 px de desbordamiento horizontal. En los tres primeros la barra superior sobresalía del relleno estrecho del contenedor; en Memoria ocurría lo mismo con su barra superior.

**Corrección:** se ajustaron los márgenes laterales de la barra superior en los tres juegos al relleno de 8 px y en Memoria al de 9 px. También se quitó el margen negativo del carrusel de categorías de Memoria a ≤360 px para evitar desbordamientos secundarios.

**Verificación:** Chrome headless aislado recorrió 25/25 páginas a 320 × 740: cero desbordamientos y cero excepciones JavaScript. La ronda inicial había detectado los cuatro casos; el perfil efímero se descartó al cerrar. No se usaron móviles físicos. La suite automatizada y build registrados corresponden al cambio A-44 anterior; este ajuste CSS se verificó en navegador.

# Hallazgo A-46 — El toggle de contraseña era difícil de tocar

El botón de mostrar/ocultar contraseña tenía el tamaño del icono más 4 px de relleno, un objetivo aproximado de 26 × 26 px.

**Corrección:** el botón ahora mide 44 × 44 px, mantiene el foco visible y el campo reserva 56 px a la derecha para que el texto no quede bajo el icono.

**Verificación:** la regresión dirigida falló antes del cambio; Chrome aislado a 320 × 640 y 390 × 844 midió 44 × 44 px, foco visible y padding de 56 px. Mostrar/ocultar conservó `type=text` y el nombre «Ocultar contraseña», sin errores. `npm test` — 515/515 tras A-46.

# Hallazgo A-47 — El aviso de conexión cubría el pie del acceso

El toast PWA reservaba 90 px para la navegación inferior incluso en Inicio de sesión, que no tiene esa barra. A 320 × 640 se superponía con el pie mientras mostraba «Conectado».

**Corrección:** cuando `/login` está presente, el toast baja a 16 px más el inset seguro inferior; el resto de rutas conserva el margen de la navegación.

**Verificación:** Chrome aislado observó el aviso durante su presentación a 320 × 640, 390 × 844 y 1280 × 640: no se solapó con el pie (a 320 px quedó entre y=581–624, mientras el pie terminaba en y=545). Sin overflow ni excepciones. `npm test` — 516/516; `npm run build` — correcto (271 módulos); ESLint del archivo de pruebas y diff check correctos. No se probaron móviles.

# Hallazgo A-48 — La prueba de navegación omitía cinco rutas

La matriz `PATHS` del contrato de navegación no incluía `/sentimientos/historial`, `/sorpresas`, `/agenda`, `/juntos` ni `/mapa`, aunque las cinco rutas estaban registradas y presentes en el inventario de pantallas.

**Corrección:** se añadieron esos destinos y sus expectativas de sección, retroceso y cabecera. Una aserción nueva compara los casos representativos con el registro completo, normalizando la ruta dinámica de juego online, para que una futura ruta no quede fuera silenciosamente.

**Verificación:** el test nuevo falló primero en `/sentimientos/historial`; tras completar los casos pasó junto con los 10 casos existentes. `npm test` — 517/517 en 4,67 s; ESLint de `tests/routes-registry.test.js` sin diagnósticos. Es cobertura de contrato estática, no sustituye la navegación runtime en navegador. No se usaron móviles.

# Hallazgo A-49 — El control de quitar foto era demasiado pequeño

El botón superpuesto sobre cada foto medía 26 × 26 px, aunque era una acción táctil frecuente dentro de la hoja compartida por Inicio y Juntos.

**Corrección:** el objetivo de interacción mide 44 × 44 px, conserva un disco visible de 28 px para no tapar más foto, usa `touch-action: manipulation` y muestra foco con un contorno coral. El icono usa `--on-accent`.

**Verificación:** la regresión dirigida falló antes de la corrección y pasó después; ESLint dirigido correcto; `npm test` — 518/518 en 6,03 s; `npm run build` — correcto (271 módulos). Inspección visual runtime pendiente: el navegador local devolvió «Sin conexión» y no se abrieron archivos `file://`. No se probaron móviles.

# Hallazgo A-50 — El cierre del bottom sheet tenía un área pequeña

El botón de cierre compacto (`mini-btn`) medía 34 × 34 px en todas las hojas compartidas.

**Corrección:** el objetivo ahora mide 44 × 44 px y presenta un contorno coral visible al recibir foco de teclado.

**Verificación:** la regresión dirigida falló antes del cambio y pasó después; ESLint dirigido correcto; `npm test` — 519/519 en 4,83 s; `npm run build` — correcto (271 módulos). La revisión visual de la cabecera de la hoja queda pendiente en navegador. No se probaron móviles.

# Hallazgo A-51 — Invasores repetía acciones al mantener teclas

El navegador envía `keydown` repetidos cuando se mantiene una tecla. En Invasores, mantener P podía alternar pausa varias veces y mantener Espacio disparaba repetidamente, aunque las instrucciones presentan esas acciones como pulsaciones.

**Corrección:** el manejador ignora `KeyboardEvent.repeat` tras comprobar que el canvas conserva el foco. El primer `keydown` sigue actualizando el estado de movimiento; los eventos repetidos no repiten disparos ni alternan la pausa.

**Verificación:** la aserción de regresión falló antes del cambio y pasó después; `npm test` — 554/554; `npm run build` — correcto (272 módulos). En preview aislado, P mantenida 900 ms alternó la pausa una sola vez en ambos sentidos. Espacio mantenido 900 ms produjo un impacto por pulsación en dos intentos, con un alien menos cada vez; la sesión final mostró 3 vidas y 40 puntos/récord en el origen temporal separado. Consola limpia. El foco externo se verificó en A-35; no se probaron móviles.

# Hallazgo A-52 — Breakout procesaba teclado fuera del canvas

Breakout tenía dos manejadores globales: P alternaba la pausa sin comprobar el foco y las flechas movían la paleta aunque el usuario estuviese en otro control. Si el canvas perdía el foco durante una pulsación, el estado de movimiento podía quedar activo.

**Corrección:** se unificaron los manejadores en uno que exige el canvas enfocado, ignora la repetición de P para la alternancia, y limpia las teclas mantenidas al desenfocarse.

**Verificación:** el test falló antes del cambio por los dos manejadores; pasó tras la corrección. `npm test` — 519/519; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview aislado de escritorio, P con un botón externo enfocado no pausó; P tras enfocar el canvas sí pausó y el estado accesible lo anunció. Una partida terminó durante la comprobación; Reintentar devolvió el foco al canvas y permitió confirmar la pausa. Sin cambios en datos reales ni pruebas móviles.

# Hallazgo A-53 — Dino alternaba la pausa con keydown repetidos

Mantener P o Escape producía eventos `keydown` repetidos que podían alternar la pausa varias veces durante una sola pulsación.

**Corrección:** el juego sigue cancelando la acción de teclado y solo alterna la pausa en el primer evento, ignorando la repetición automática del navegador.

**Verificación:** la regresión falló antes del cambio y pasó después. `npm test` — 519/519; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local visible, tras iniciar con el canvas, P mantenida 900 ms dejó el estado accesible en pausa; una segunda P mantenida reanudó. La partida terminó durante una comprobación posterior, por lo que el árbol accesible no permite contar cuántas alternancias hubo dentro de cada pulsación; el comportamiento repetido queda parcialmente acreditado por el contrato automatizado. El récord quedó en el origen local de prueba `localhost:4174`, sin afectar datos reales. No se probaron móviles.

# Hallazgo A-54 — Cuchillos respondía al teclado fuera de la diana

El manejador global lanzaba un cuchillo con Espacio y alternaba la pausa con P sin comprobar el foco. Mantener Espacio repetía lanzamientos; las instrucciones no explicaban que el teclado requiere enfocar la diana.

**Corrección:** ambos atajos requieren la diana enfocada; los eventos repetidos no vuelven a lanzar ni a alternar la pausa. Se actualizó el nombre accesible de la diana y la indicación visible.

**Verificación:** la regresión dirigida falló antes del cambio y pasó después; `npm test` — 520/520; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local de escritorio, Espacio con foco externo no lanzó; al hacer clic en la diana, el contador pasó de 0 a 1. Después pausé con el botón, cambié el foco al control de sonido y P no reanudó; el nombre del botón siguió siendo «Reanudar». Espacio sostenido 900 ms terminó con un choque y una vida menos, sin aumentar aciertos; no pude contar el total de eventos de teclado. No se probaron móviles.

# Hallazgo A-55 — Meteoritos capturaba el teclado globalmente

Las flechas/WASD podían mover la nave y Espacio/P alternar pausa con el foco fuera del juego. Los `keydown` repetidos también volvían a alternar pausa; al salir del canvas podía quedar una dirección mantenida. Iniciar o reanudar con los botones no trasladaba el foco al campo de juego.

**Corrección:** los controles requieren el canvas enfocado; se previenen los desplazamientos de página para flechas/Espacio, se ignoran eventos repetidos, se limpian teclas y estado táctil al perder foco, y el foco vuelve al canvas al iniciar o reanudar. Las instrucciones visibles y el nombre accesible identifican cómo usar el teclado.

**Verificación:** regresión dirigida falló antes y pasó después; `npm test` — 521/521; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local, P con el diálogo inicial enfocado no inició la partida; Jugar llevó el foco al canvas. P pausó; P desde el control de sonido no reanudó; Reanudar devolvió el foco al canvas y P volvió a pausar. Una pulsación de Flecha izquierda desplazó visualmente la nave hacia la izquierda con el canvas enfocado. Durante la prueba se produjeron impactos aleatorios; la puntuación y el récord permanecieron en 0. No se verificó la limpieza de teclas al desenfocar. Sin pruebas móviles.

# Hallazgo A-56 — Conecta 4 atendía atajos fuera del tablero

Reiniciar, pausar y soltar fichas con 1–7 funcionaba aunque el foco estuviera en cualquier otro control. Mantener una tecla también podía repetir la acción. Las instrucciones no indicaban que los atajos requieren el tablero enfocado.

**Corrección:** el handler ignora eventos fuera del canvas y `keydown` repetidos; se actualizaron el nombre accesible del tablero y las instrucciones visibles con los atajos y el requisito de foco.

**Verificación:** la regresión estática dirigida falló antes y pasó después; `npm test` — 521/521; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local, P y 1 desde fuera del canvas dejaron el tablero vacío y la partida activa. Al enfocar el canvas, un clic soltó una ficha en columna 4; la tecla 2 soltó la siguiente en columna 2. P sostenida 800 ms dejó el juego pausado; una segunda pulsación sostenida reanudó. Reiniciar dejó el tablero vacío y marcador 0–0. La API no expone el total de eventos `repeat` internos. No se probaron móviles.

# Hallazgo A-57 — Tres en Raya aceptaba atajos fuera del tablero

R y 1–9 podían reiniciar y jugar aunque el foco estuviera en otro control. Las pulsaciones repetidas podían reiterar las acciones; tras reiniciar desde el botón, el foco tampoco volvía al tablero.

**Corrección:** los atajos requieren el canvas enfocado; se ignoran las repeticiones para reinicio, selección numérica y jugadas con Enter/Espacio. El botón Reiniciar devuelve el foco al canvas y las instrucciones visibles explican los atajos.

**Verificación:** la regresión dirigida falló antes del cambio y pasó después; `npm test` — 521/521; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local, 1–9 con el foco fuera del canvas no cambiaron el tablero. Una jugada con clic fue respondida por la IA; Reiniciar dejó el tablero vacío y devolvió el foco al canvas. La tecla 1 enfocada produjo una X en la casilla 1, la IA respondió con O y el turno volvió al jugador. Mantener 1 durante 800 ms no produjo jugadas repetidas visibles; el contador de eventos `repeat` no se expone en runtime. No se probaron móviles.

# Hallazgo A-58 — Simon Dice atendía entradas fuera del tablero

R reiniciaba y 1–4 podían repetir colores con el foco en otros controles. Mantener una tecla numérica podía registrar varias respuestas. Tras reiniciar con botones, el foco no volvía a la rueda.

**Corrección:** R y 1–4 requieren la rueda enfocada; se ignoran `keydown` repetidos. Reiniciar y volver a jugar devuelven el foco al canvas. Las instrucciones conservan el mapa de colores y explican el requisito de foco.

**Verificación:** la regresión dirigida falló antes del cambio y pasó después; `npm test` — 521/521; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local, 1 con foco fuera del tablero no actuó; tras enfocar el canvas, 1 completó la ronda 1 y el anuncio indicó secuencia correcta. Reiniciar devolvió el foco al canvas. La repetición sostenida y la entrada de varios colores quedan pendientes. El récord 1 quedó guardado en el almacenamiento local del preview. No se probaron móviles.

# Hallazgo A-59 — Buscaminas capturaba B y R fuera de la cuadrícula

Los atajos globales podían cambiar el modo bandera o empezar un tablero nuevo con el foco en controles ajenos a la cuadrícula. Al mantener la tecla, B podía alternar varias veces; reiniciar con el botón no devolvía el foco a una casilla.

**Corrección:** los atajos ahora se escuchan en la cuadrícula y se ignoran eventos repetidos. El reinicio con R o con el botón devuelve el foco a la primera casilla. La indicación de controles explica el requisito de foco y R.

**Verificación:** el contrato dirigido falló antes del cambio y pasó después; `npm test` — 521/521; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview, B con foco fuera de la cuadrícula dejó el modo bandera desactivado; con una casilla enfocada lo activó. Mantener B 800 ms produjo un solo cambio. R reinició la partida y el botón Nuevo juego devolvió el foco a la primera casilla. No se probaron móviles.

# Hallazgo A-60 — Battleship cerraba el pase de turno con Enter global

Al mostrar el pase hot-seat, cualquier Enter cerraba el aviso aunque el foco estuviera en otro control. El fondo seguía interactivo para teclado/lectores de pantalla y el reinicio podía activarse globalmente.

**Corrección:** el pase es un diálogo modal etiquetado; vuelve inerte el juego, enfoca «Siguiente» y mantiene el foco dentro del diálogo hasta activarlo. El botón cierra el diálogo y devuelve el foco al tablero. El fin de partida usa un `alertdialog` modal con foco en «Jugar otra vez». R reinicia solo con el tablero enfocado y sin repetición.

**Verificación:** test dirigido falló antes y pasó después; `npm test` — 522/522; `npm run build` — correcto (271 módulos); ESLint dirigido — correcto. En preview local, disparar en la cuadrícula rival abrió el pase para el siguiente jugador y enfocó «Siguiente»; Tab mantuvo el foco en el diálogo y Enter lo cerró devolviendo foco al tablero. R desde el control de sonido no reinició. El segundo pase, tras otro disparo, también se mostró correctamente. Game Over y repetición sostenida quedan pendientes. No se probaron móviles.

# Hallazgo A-98 — Favicon ausente en juegos

**Verificación:** el contrato de ICO falló antes de crear el recurso y pasó después. `npm test` — 553/553; `npm run build` — correcto (272 módulos); ESLint dirigido — cero errores (11 avisos preexistentes en el archivo). Preview respondió HTTP 200 para `/favicon.ico` con `image/x-icon` y para Simon Dice; el navegador abrió el juego sin errores de consola. Todo se comprobó desde navegador de escritorio, sin móviles.

# Hallazgo A-99 — Flappy generaba huecos fuera del tablero

**Regresión:** límites del hueco en los extremos de aleatoriedad, separación de 40 px al suelo y conexión del helper con `spawnPipe()`.

**Verificación:** la regresión falló antes de implementar `flappy-physics.js` y pasó después; suite completa 554/554, build 272 módulos y ESLint del test sin errores. En preview del navegador, el juego cargó sin errores de consola. Una captura en pausa confirmó un hueco aleatorio de 165 px dentro del tablero; la partida no cruzó la tubería y la puntuación sigue pendiente. No se probaron móviles.

# Hallazgo A-100 — Rincón perdía el punto de lectura al cambiar de pestaña

Al bajar por Rincón, abrir Inicio y volver a Rincón, la página aparecía arriba. `restoreTabScroll()` hacía una aplicación síncrona mientras se construía el componente; como el scroller aún aceptaba ese valor, la función daba por completada su restauración. Después, el router montaba la ruta y `_applyScroll()` la reiniciaba a cero.

**Corrección:** la primera pasada de `restoreTabScroll()` queda en el intervalo de reintento, posterior al montaje síncrono de la página y al posicionamiento inicial del router. Así no se declara completa antes de que el contenido nuevo esté en el scroller.

**Verificación:** `tests/scroll-memory.test.js` reprodujo el orden de la factory y `_applyScroll()`: falló antes del cambio y pasó después. Suite completa 555/555; build 271 módulos correcto; ESLint con 0 errores y 105 avisos en el proyecto. Preview local en navegador: al bajar por Rincón, visitar Inicio y volver, la captura conservó la zona de Entretenimiento. Solo navegador; no se probaron móviles ni se activaron acciones de escritura.

### Retirada de Curiosidades — 2026-11-27

Verificación en navegador local: a 390×844 y 1280×900 CSS px, El Rincón muestra una sola tarjeta en Recuerdos y el fallback de portadas tolera la falta de elemento vecino, sin overflow horizontal ni referencias visibles a Curiosidades. `/curiosidades?cat=spb` termina en `#/rincon`; `?tab=curiosidades` también se normaliza a Rincón por el helper probado en la suite. Las pruebas cubren el catálogo de rutas, la ausencia de estilos y componentes activos y el archivo local conservado. `npm test`: 557/557; `npm run build`: correcto. No se usaron móviles físicos. No se aplicó ninguna migración ni se modificó la base remota; el esquema inspeccionado no tiene tabla/colección de Curiosidades, y los datos de la sección eran catálogos estáticos locales.

### Recuperación de identidades de OsitosWorld — 2026-11-27

Las ocho identidades confirmadas quedan visibles en la colección. Si el catálogo remoto ya contiene un registro archivado/borrador con el mismo ID, se mantiene tal cual y la app agrega una ficha publicada separada con nombre e imagen, sin copiar descripciones ni narraciones. La regresión verifica ocho identidades públicas y conserva el texto original archivado. En navegador, el árbol accesible mostró los ocho nombres; no se modificó la base remota.

### Cuadrícula de OsitosWorld — 2026-11-27

La revisión a 906 px encontró nombres partidos en cuatro columnas. El breakpoint ahora usa tres columnas hasta 1100 px y dos hasta 850 px. La prueba de contrato CSS falló antes y pasó tras el cambio; el navegador mostró la cuadrícula de tres columnas con «Rey Esqueleto» legible. No se probaron móviles físicos.

### A-101 — Seek accesible y audio bajo demanda — 2026-11-27

El control de progreso de Just The Way You Are es un slider con nombre, rango y valor accesibles, con objetivo de 44 px y riel visible de 3 px. Las flechas cambian cinco segundos; Inicio/Fin mueven al inicio/final. La duración real se anuncia al cargar los metadatos y el reproductor no inicia audio al entrar. La regresión de `tests/web-accessibility.test.js` falló antes del cambio y pasó después. En el navegador local de escritorio (906 × 893 CSS px), el teclado movió el audio a 5 s, 220,08 s y 0 s; `aria-valuetext` reflejó posición/duración, el árbol accesible mostró “Posición de reproducción”, el foco fue visible y `aria-pressed=false`. El audio permaneció pausado, la consola no mostró errores y el documento no tuvo overflow horizontal. Suite completa: 569/569; build: 273 módulos; lint: 0 errores y 94 avisos; `git -c core.whitespace=cr-at-eol diff --check` en los archivos del incremento pasó sin hallazgos. No se probó en teléfonos ni se pulsó Reproducir.

Como comprobación responsive de navegador aislado, Login cargó sin overflow ni errores a 320, 360, 390, 412, 768, 1024 y 1440 CSS px. Just The Way You Are requiere sesión; el perfil aislado fue redirigido a Login, por lo que no se probaron en ese perfil sus breakpoints. No se copiaron tokens ni datos de la sesión personal.

La línea de base sintética de Login también se midió en Edge headless aislado, en tres contextos fríos a 390 × 844 con CPU 4× y red 150 ms/200 kB/s. LCP: 1,792–1,812 s; CLS: 0; transferencia: 124.775 B por contexto; se observaron dos tareas largas por carga (máximo 188 ms). Las solicitudes externas se bloquearon. No es RUM ni prueba de rendimiento Android.

### A-102 — Foco inmediato en campos de Login — 2026-11-27

Al probar teclado en Edge aislado a 320 × 640, “Saltar al contenido” movió el foco a `#app-content`; el siguiente Tab enfocó `#loginEmail`. La sombra coral del campo aparecía tras su transición, por lo que se añadió un contorno coral de 2 px a `:focus-visible` sin transición. Revisión runtime confirmó el contorno en el mismo evento de foco, `:focus-visible=true`, URL sin cambios y documento sin overflow. Regresión roja/verde; suite completa 570/570, build 273 módulos, lint 0 errores y 94 avisos. No se introdujeron credenciales y se bloquearon solicitudes externas.

### Privacidad de medias y avisos del ciclo — 2026-11-27

Se restauró el panel plegado de estadísticas del ciclo: el número medio y la duración estimada del sangrado solo aparecen tras activar «Más información». Las regresiones del panel y del consentimiento de avisos pasaron. El selector de avisos ya previsto en Ajustes ahora se guarda correctamente; la API solo procesa avisos cuando compartir y el consentimiento independiente de notificaciones están activos. Los dos permisos empiezan apagados. Suite final `npm test`: 567/567; `npm run build`: 272 módulos, correcto; `npm run lint`: 0 errores y 94 avisos preexistentes. No se abrió Menstruación en el navegador ni se leyeron datos de salud reales. La migración SQL 049 permanece local y no se aplicó a Supabase.

### Preservación de personajes y campos heredados de OsitosWorld — 2026-11-27

La prueba de modelo comprueba que las ocho identidades confirmadas siguen disponibles y que registros archivados conservan sus textos. Se amplió la normalización para mantener también campos desconocidos en mundo, personajes, historias, capítulos, sagas, lugares y colecciones adicionales; esto evita descartarlos al guardar desde el Estudio. No se escribió en la base remota. Suite completa: 571/571; build: 273 módulos, correcto; lint: 0 errores y 94 avisos. Las comprobaciones visuales anteriores en navegador de escritorio mostraron los ocho nombres (cuatro con ilustración). Sin pruebas en móviles.

### A-103 — Atrás restaura la subvista previa de OsitosWorld — 2026-11-27

Reproducción antes del cambio: desde Personajes, abrir Batón Gordito y usar Volver devolvía a Mundo. Causa: el estado nuevo de `history.pushState()` describía la vista que se dejaba. Se registra ahora el destino y se conserva la vista anterior en la entrada que se desapilará. La prueba `tests/ositos-world-navigation.test.js` falló antes y pasó después. Tras recompilar, el navegador confirmó el retorno a Personajes tanto con Volver como con `tab.back()` (Atrás de historial). También se verificó que Favoritos muestra solo a Rey Esqueleto, la búsqueda de Bolita devuelve una coincidencia y al limpiar vuelve la lista de ocho; Historias presenta un vacío con acción de admin. El Estudio enumera nueve registros porque mantiene una Princesa Bruma archivada y una identidad publicada separada; no se editó ninguno. No hubo modificaciones remotas. Suite: 573/573; build: 274 módulos; lint: 0 errores y 94 avisos; diff check limpio. No se probaron móviles físicos.

### A-104 — Nombres accesibles de interruptores en Perfil — 2026-11-27

El árbol accesible exponía sin nombre los checkbox `toggleLargeText` y `toggleNotifications`: sus textos estaban fuera de la etiqueta que contiene cada control. Se añadieron `aria-label` «Texto grande» y «Activar notificaciones». La regresión de `tests/profile-page.test.js` falló antes y pasó después; Edge integrado confirmó ambos nombres en el árbol accesible. Los dos controles permanecieron apagados y no se modificaron ajustes. Suite completa 574/574; build 274 módulos; lint 0 errores y 94 avisos. No se usaron móviles físicos.


### Restauración de contenido de OsitosWorld — 2026-11-27

Tras el reporte de que los personajes habían desaparecido, se recuperaron los datos narrativos originales (descripción, personalidad, rol, detalle, lugar y amistades) desde el catálogo que ya existía en el repositorio. La proyección completa campos ausentes en fichas publicadas y mantiene intactos documentos archivados; no hizo escrituras remotas. En el navegador local se vieron los ocho personajes y la ficha de Batón Gordito con su contenido. Prueba de modelo cubre campos conservados, archivados y ficha pública previa; suite completa 574/574, build 274 módulos, ESLint 0 errores/94 avisos y diff check correcto. No se usaron móviles.

### Borrador de Sentimientos y ubicación del mapa — 2026-11-29

**Sentimientos.** El borrador (atajos, «Otras» y texto libre) se vacía tras un guardado correcto; el estado guardado sigue visible en «Hoy te sientes» y en el calendario. Si falla la red, el borrador se conserva para reintentar. La prueba de navegador aislado cubre apertura con ánimo guardado, envío correcto, siguiente guardado sin duplicar, respuesta lenta que no borra una selección nueva, fallo de red, texto escrito mientras el envío está pendiente y doble envío de la misma emoción escrita (la sustituye en vez de desmarcarla). Resultado: 10/10 a 320/390/1280 CSS px; sin errores de página.

**Mapa.** Las posiciones viejas ya no producen «Juntos» ni una distancia actual; un fix nuevo reencuadra el mapa si la persona no lo ha movido; los mensajes distinguen un fallo propio de la petición a la pareja. El botón Actualizar y activar Compartir pasan `promptOwn` para que el diálogo de permiso pueda abrirse con gesto, mientras la apertura automática sigue sin preguntar. La tarjeta del móvil y Ajustes usan el mismo umbral de 15 min que el mapa, para no presentar como actual una posición que el mapa ya marca desactualizada. La prueba `location-service-runtime.test.js` falló antes (0 lecturas) y pasó después (1 lectura y una escritura) para el caso «prompt». `location-map.browser.test.js`: 6/6 a 320/390/768/1280; sin overflow ni errores. Usa fixtures: no se abrió la app con datos reales ni se concedió permiso real.

**APK Android.** `cap sync` actualizó los assets y `./gradlew.bat testDebugUnitTest assembleDebug --offline` generó `apks/Tamp1.9-ubicacion.apk` (debug, versionCode 10/versionName 1.9; SHA-256 `cff1d3428b73e00a6377481bad26d94cf0336a404e348545ce9602f356d5d4a3`). 97/97 pruebas JVM, 0 fallos; `DeviceStatusServiceLocationTest` 2/2. No se instaló ni se abrió; `CAP_SERVER_URL` remoto sigue configurado y la validación física sigue pendiente.

**Suite y límites.** `npm test`: 588/588; `npm run build`: 274 módulos; ESLint dirigido: sin diagnósticos; `git diff --check` con `cr-at-eol` en los archivos del incremento: correcto. No se usaron móviles físicos. La migración 050 sigue sin aplicar, así que el trigger de orden no está activo en remoto. La corrección Android de `requestFreshLocation` tiene evidencia JVM de esta compilación (97/97), no una ejecución en dispositivo. La APK generada no se instaló.

### A-105 — Accesos rápidos de Inicio para sueño y apetito — 2026-11-30

Se retiró Open When del grupo visual de accesos rápidos y se conservaron Mal día y Menstruación. Se añadieron Sueño y Apetito con enlaces al registro diario; cada enlace usa `focus` para desplazar el formulario a calidad del sueño o al síntoma de apetito. El campo de notas existente permite escribir qué comida apetece sin crear una segunda fuente de datos ni aplicar migraciones remotas.

La captura del navegador local confirmó las cuatro tarjetas en una fila, con nombres accesibles y sin cambios de datos. La prueba específica y `npm test` pasan (589/589); `npm run build` y `npm run lint` pasan con 0 errores. Persisten 94 avisos heredados de ESLint. No se probaron móviles físicos ni se escribieron datos reales.

### A-106 — Apartado diario y registro de Princesa en Menstruación — 2026-11-30

Menstruación incorpora la pestaña «Hoy» y un apartado breve «Lo de hoy» con tarjetas de Sueño y Qué te apetece. Ambas reutilizan el registro diario existente: la primera enfoca calidad del sueño y la segunda el síntoma de apetito y las notas opcionales. Se corrigió el catálogo de pestañas para que la vista `registro` no fuese restablecida a «Inicio» al cargar; antes de la corrección ese reinicio impedía llegar al formulario desde el perfil de Princesa.

En el navegador local, con «Mi princesa», se confirmó «Lo de hoy», la pestaña «Hoy» y el formulario completo de registro sin guardar cambios. Sentimientos mostró sus controles de ánimo y el estado guardado de la cuenta. Prueba específica 114/114 y suite completa 590/590; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se usaron móviles físicos ni se escribieron datos reales.

### A-107 — Check-ins visuales de sueño y apetito — 2026-11-30

Los accesos de Inicio abren tarjetas visuales dentro de «Hoy»: Sueño ofrece cinco estados con emojis (incluida Pesadilla) y sincroniza el valor existente de calidad del sueño; Apetito ofrece Pizza y Helado como catálogo inicial y una entrada libre para añadir otra comida. El apetito se guarda en el mismo registro diario mediante los síntomas existentes, sin migración remota. Energía y sueño ahora tienen métricas destacadas en las tarjetas de registros recientes.

En el navegador local, con «Mi princesa», se observaron las cinco opciones de sueño, Pizza, Helado y el campo «Otra cosa»; se seleccionó Pizza solo para comprobar el estado visual y después se recargó sin guardar. La consola no mostró errores. Prueba específica 115/115 y suite completa 591/591; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se usaron móviles físicos ni se escribieron datos reales.

### A-108 — Barra visual de energía — 2026-11-30

Energía dejó de mostrarse como tres píldoras independientes y ahora usa una barra segmentada con tres niveles, iconos 🪫/🔋/⚡, estado activo coral y foco visible. Mantiene los ids `low`, `normal` y `high`, por lo que no cambia el contrato de guardado.

La captura del navegador local confirmó la barra dentro de «Registro diario» y las métricas destacadas en «Últimos registros», sin seleccionar ni guardar cambios. Prueba específica 116/116 y suite completa 592/592; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se usaron móviles físicos ni se escribieron datos reales.

### A-109 — Sueño y apetito visibles juntos — 2026-11-30

El foco recibido desde Inicio ya no decide qué tarjeta se pinta. La tarjeta «Lo de hoy» muestra siempre los dos paneles —Sueño y Apetito—; `focus` solo coloca el cursor inicial en el panel elegido. Así se puede registrar una cosa, la otra o ambas en el mismo registro diario.

En el navegador local, al entrar desde el acceso de Sueño con «Mi princesa», se confirmaron las dos secciones, las cinco opciones de sueño y Pizza, Helado y «Otra cosa». Suite completa 592/592; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-110 — Paneles de Sueño y Apetito apilados — 2026-11-30

Los paneles de «Lo de hoy» pasan a una sola columna en todos los anchos. Cada tarjeta ocupa el ancho disponible y conserva su foco, opciones y campo libre, evitando que los emojis y las etiquetas se compriman o se solapen.

La captura del navegador local confirmó primero Sueño y debajo Apetito, con sus controles legibles. Suite completa 592/592; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-111 — Categorías de apetito — 2026-11-30

Las opciones de «¿Qué te apetece?» se agrupan visualmente en Comida rápida, Platos, Desayuno y bebidas, Fresco, Antojos y Otros. Se conservan los textos proporcionados, la selección única, el registro existente y la entrada libre «Otra cosa».

La vista local confirmó las seis categorías y que la opción personalizada permanece dentro del panel de apetito, separada del panel de Sueño. Suite completa 592/592; `npm run build` pasa y ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-112 — Selección múltiple y registros del mismo día — 2026-11-30

El apetito permite seleccionar varias opciones a la vez y conservarlas en el mismo registro. El formulario también ofrece «Añadir otro registro de este día» cuando ya existe una entrada; cada nueva entrada se identifica por su `id` para no sobrescribir las anteriores. La migración `sql/051_ciclo_registros_multiples_dia.sql` retira la unicidad histórica por día, pero queda pendiente de aplicación remota.

La vista local confirmó las opciones de apetito agrupadas y el guardado compatible con el esquema antiguo. Prueba específica 116/116, suite completa 592/592 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales ni se aplicó la migración remota.

### A-113 — Redondez de Flujo y Síntomas — 2026-11-30

Las tarjetas de «Flujo menstrual» y «Síntomas» usan ahora el mismo radio medio de 16px que las tarjetas de comida, en lugar de la forma de píldora completa. Se mantienen sus rejillas, estados activos, foco visible y controles de selección.

Prueba específica 117/117 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. El cambio es visual y no escribe datos.

### A-114 — Tarjeta de día seleccionado — 2026-11-30

La tarjeta del día seleccionado en el calendario ahora separa visualmente la cabecera, el estado menstrual, el registro diario, las métricas y las acciones. La nota tiene mejor lectura, los síntomas se agrupan sin confundirse con los datos y el ciclo aparece como una etiqueta independiente.

Prueba específica 118/118, suite completa 594/594 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-123 — Cabecera principal de Open When — 2026-12-03

La portada de Open When sustituye el banner de bienvenida por una composición compacta con flecha, acción `+` condicionada al permiso admin, título editorial, sobre parcialmente visible con sello de corazón, tres contadores reales y separador antes de «¿Qué necesitas hoy?». Las categorías y «Mis borradores» conservan sus nodos y contratos; la animación interior del sobre no se modifica.

La prueba dirigida confirma el nuevo contrato, los contadores derivados de cartas disponibles/sin abrir/leídas y la conservación de categorías y borradores. `npm run build` pasa con 286 módulos y ESLint no tiene errores; el navegador autenticado disponible en 5175 sigue sirviendo una versión anterior tras recarga, por lo que no se registra como verificación visual del nuevo markup. No se escribieron datos ni se abrió el editor. No se usaron móviles físicos.

### A-125 — Creación de categorías personalizadas en Open When — 2026-12-03

El editor admin incorpora «Nueva categoría» con nombre obligatorio, emoji y descripción opcionales. La categoría se prepara dentro del formulario y solo se persiste al guardar la carta; cancelar no escribe nada. El contenido compartido `openwhen_letters` acepta ahora `{ letters, categories }` y los lectores antiguos que solo manejan `{ letters }` conservan las categorías existentes.

Las pruebas nuevas cubren normalización, ids únicos, mezcla con categorías integradas y contrato visual del editor. `npm test`: 657/657; `npm run build`: 287 módulos; ESLint: 0 errores y 96 avisos heredados. No se creó una categoría real durante la revisión para evitar modificar contenido personal.

### A-122 — Rediseño temático de tarjetas Open When — 2026-12-03

Se añadió un resolver visual automático por título/categoría con variantes de luna, nubes, sol, corazón, noche, naturaleza y una variante predeterminada. Las tarjetas conservan el contenido y la persistencia de lectura existentes, pero ahora muestran sobre cerrado o abierto, sello intacto o separado, papel oculto o visible y decoraciones propias; se retiró el tick verde y el CTA naranja. Toda la tarjeta abre la carta, mientras que el menú de tres puntos queda aislado.

La prueba dirigida cubre el resolver, los estados visuales, el modo de movimiento reducido y la interacción de controles. En navegador autenticado, a 390 × 844 CSS px, se observaron 12 cartas apiladas, 348 px de cuadrícula, cero overflow, cero `.ow-card__go`, cero `.ow-card__seen` y sobres temáticos. La verificación de escritorio queda respaldada por la regla responsive y el build; no se pudo cambiar el viewport de la misma sesión autenticada a 1024 px sin perder su override. No se usaron datos reales ni se abrieron cartas durante la revisión. No equivale a una prueba táctil en Android físico.

### A-121 — Centro de notificaciones en Inicio — 2026-11-30

Se sustituyó el acceso de Ajustes de la cabecera de Inicio por un botón de Notificaciones. El centro muestra los avisos guardados en este dispositivo, los filtra por cuenta, permite marcar la bandeja como leída y borrar el historial local. El service worker también conserva los avisos push recibidos con la aplicación cerrada.

Prueba específica 120/120, suite completa 596/596 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-116 — Tarjeta de ciclo actual — 2026-11-30

La tarjeta «Tu ciclo actual» ahora separa con más claridad el estado y su badge, el día del ciclo, la explicación de fase, la próxima menstruación y la información estimada. Usa paneles internos, mejor contraste y una composición adaptable para anchos pequeños.

Prueba específica 119/119, suite completa 595/595 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.

### A-117 — Atajos combinados y sección de widgets en Inicio — 2026-11-30

Inicio vuelve a mostrar «Open When» y reúne Sueño y Apetito en un único acceso a «Hoy», ya que ambos se registran en la misma pantalla. También se restauró la tarjeta «Añadir widgets», que abre la hoja de widgets con sus vistas previas y opciones de colocación.

Prueba específica 119/119, suite completa 595/595 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos personales ni se colocaron widgets durante la revisión.

### A-118 — Widgets al final de Inicio — 2026-11-30

La tarjeta «Añadir widgets» se movió al final del contenido de Inicio, después de las fechas, distancia, seguimiento y destacados. Conserva el mismo acceso a la hoja de widgets.

Prueba específica 119/119, suite completa 595/595 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos ni se colocaron widgets.

### A-119 — Tarjeta combinada de Sueño y Apetito — 2026-11-30

El acceso combinado de Inicio se compactó visualmente con dos mini-iconos separados y el texto «Sueño + apetito», evitando que la etiqueta se amontone en anchos estrechos. Mantiene la descripción accesible completa y la navegación al registro diario.

Prueba específica 119/119, suite completa 595/595 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos.

### A-120 — Iconos del acceso «Sueño y apetito» — 2026-11-30

Se conserva el texto visible «Sueño y apetito» y se mejora el icono combinado: la luna queda como elemento principal y la taza aparece como distintivo superpuesto, con separación, contraste y foco sin cambiar la navegación.

Prueba específica 119/119, suite completa 595/595 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos.

### A-115 — Retirada del bloque «Lo de hoy» en Inicio — 2026-11-30

Se eliminó de la vista Inicio de Menstruación el bloque duplicado «Lo de hoy», incluidos sus accesos de Sueño y Apetito. Se conserva «Tu registro de hoy», el historial y el formulario completo de la pestaña «Hoy».

### A-121 — Cabecera de categorías Open When — 2026-12-03

La regresión estática cubre la cabecera única, el hero emocional, el selector de columnas, la persistencia mediante `userStorage`, el feedback háptico opcional, el sticky de navegación/controles y el respeto de movimiento reducido. `tests/web-accessibility.test.js` pasa 78/78 y la suite completa pasa 643/643. `npm run build` y ESLint dirigido pasan. No se activaron cartas ni controles que cambiasen datos personales; la verificación visual autenticada de la categoría queda pendiente porque el servidor aislado local no tenía sesión.

Prueba específica 118/118, suite completa 594/594 y `npm run build` pasan; ESLint queda en 0 errores/94 avisos heredados. No se escribieron datos reales.
### A-124 — Animación física de apertura de Open When — 2026-12-03

El controlador de sobre cubre las cinco fases visuales, reduced motion, fallback sin `Element.animate`, skip/cancel/destroy idempotentes y finalización única. La integración mantiene la lectura pendiente hasta `reading`, restaura el foco del lector, cancela al volver atrás y usa una variante corta para cartas ya abiertas.

`tests/openwhen-envelope-animation.test.js` y la regresión de accesibilidad pasan; suite completa `npm test`: 652/652. `npm run build` y ESLint dirigido pasan. En navegador local autenticado se comprobó la escena, su transición al lector y el retorno a la categoría. No se probó un dispositivo Android físico.

### A-125 — Rediseño inicial de Mis sorpresas — 2026-12-03

Se comprobó en navegador local autenticado a 390 CSS px la cabecera editorial de Regalos, tabs integradas, estadísticas reales, búsqueda/filtros, Personas y Agenda. La verificación no activó creación, edición, borrado ni cambios de estado para no escribir datos reales durante la auditoría visual.

`npm test`: 662/662; `npm run build` y ESLint dirigido pasan. `git diff --check` conserva avisos de finales CRLF en bloques locales de `tests/web-accessibility.test.js`; no se reformateó el archivo completo. Pendientes: revisión de escritorio/tema claro, formularios y prueba Android física.

### A-126 — Desplazamiento lateral de Horarios — 2026-12-03

La vista Horarios conserva `overflow-x: auto` en la cuadrícula semanal y las reglas de móvil exponen `touch-action: pan-x pan-y` y `-webkit-overflow-scrolling: touch`, de modo que sus siete columnas pueden recorrerse con el dedo sin perder el scroll vertical. La vista Día no fuerza ancho sobrante. La consola no mostró errores.

`tests/schedules.test.js`: 663/663; `npm run build` y ESLint dirigido pasan. No se usaron datos reales ni se escribieron actividades. El viewport de navegador no sustituye una prueba táctil física en Android.

### A-127 — Vistazo actual de horarios en Inicio — 2026-12-03

Inicio se comprobó en viewport móvil con datos visibles de horarios: el bloque muestra «NUESTRO DÍA · AHORA», una fila para «Tú» y otra para «Tu pareja». La fila propia mostró «Sin actividad ahora» y la de la pareja mostró la actividad real vigente y su intervalo; no se generaron datos ficticios. La consola no mostró errores.

La prueba dirigida de Inicio, `npm run build` y ESLint pasan. El bloque se refresca cada 30 segundos y se limpia con `page.cleanup()`.
