# Rendimiento y fluidez

**Estado: Línea base verificada; diagnóstico de campo pendiente.**

## Build base · 2026-11-26

Comando `npm run build` (Vite 8.3.8), exit code 0.

| Artefacto emitido    |    Tamaño |     Gzip | Nota                                                         |
| -------------------- | --------: | -------: | ------------------------------------------------------------ |
| Entrada JS `index-*` | 254,15 kB | 77,40 kB | No incluye todos los chunks que podrían cargarse al arrancar |
| CSS global `index-*` | 106,68 kB | 20,19 kB | Las hojas de pantalla se emiten aparte                       |
| Admin JS             | 210,84 kB | 56,96 kB | Carga diferida                                               |
| Canciones JS         | 226,73 kB | 65,11 kB | Carga diferida                                               |
| Supabase JS          | 223,48 kB | 57,51 kB | Chunk compartido                                             |
| Rincón JS            | 146,96 kB | 38,04 kB | Carga diferida                                               |

Estos valores describen el build, no LCP, INP, FPS, tiempo de arranque nativo o latencia de red.

## Build actual · 2026-11-26

`npm run build` volvió a finalizar con exit code 0 y transformó 271 módulos. La entrada JS mide 255,16 kB (77,75 kB gzip) y el CSS global 107,46 kB (20,31 kB gzip). Frente al build posterior a A-08 son +0,32 kB JS (+0,13 kB gzip) y +0,78 kB CSS (+0,12 kB gzip). Ambos gzip siguen bajo los presupuestos sintéticos del skill (<200 kB JS y <50 kB CSS). Esto no mide tiempo de carga ni experiencia real.

## Medición de navegador local · 2026-11-26

Se abrió el build de producción local (`vite preview`) en el navegador integrado y se confirmó Inicio con la sesión ya disponible en modo de solo lectura. `VITE_TELEMETRY_URL` no está configurada, así que no se enviaron métricas a un servicio externo. La superficie DOM-only del navegador no expone `window.performance` en `evaluate`, su lista de capacidades no incluye trazas de rendimiento y no hay una herramienta Chrome DevTools MCP disponible en esta sesión. Por ello no se obtuvieron LCP, CLS, INP, waterfall de red ni tareas largas; esas métricas siguen pendientes y no se sustituyen por tiempos de build.

## Build posterior a la corrección A-08 · 2026-11-26

`npm run build` volvió a finalizar con exit code 0. El JS de entrada quedó en 254,84 kB (77,62 kB gzip) y el CSS global se mantuvo en 106,68 kB (20,19 kB gzip). El cambio incorpora el manejo diferido del error de imagen; esta diferencia pequeña no representa una mejora de rendimiento percibido.

## Build local actual · 2026-11-27

Tras las correcciones de auditoría, `npm run build` compiló 273 módulos. La entrada JS emitida mide 126,66 kB (40,12 kB gzip), el CSS global 100,93 kB (19,01 kB gzip) y el chunk diferido `JustTheWayYouAre` 12,88 kB (4,52 kB gzip). Vite aún advierte que `native.service.js` recibe importaciones estáticas y diferidas; por esa mezcla, la importación dinámica no permite separarlo en otro chunk. Se mantiene esa frontera porque aún no se ha medido que cause un coste perceptible; la advertencia no impidió compilar.

## Re-medición sintética de Login · 2026-11-27

Edge headless temporal, build local de producción, viewport CSS 390 × 844, caché deshabilitada, CPU 4×, latencia 150 ms y descarga 200 kB/s. Tres contextos fríos; solicitudes externas bloqueadas, sin credenciales ni escrituras. Las mediciones por ejecución fueron:

| Ejecución | LCP | FCP | DOMContentLoaded | `load` | CLS | Tareas largas | Transferencia |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,812 s | 1,172 s | 1,160 s | 1,365 s | 0,00000 | 2 (máx. 188 ms) | 124.775 B |
| 2 | 1,792 s | 0,912 s | 1,145 s | 1,345 s | 0,00000 | 2 (máx. 177 ms) | 124.775 B |
| 3 | 1,808 s | 1,048 s | 1,133 s | 1,342 s | 0,00000 | 2 (máx. 174 ms) | 124.775 B |

El LCP sintético se mantuvo entre 1,792 y 1,812 s. La duración máxima de tareas largas supera 50 ms; INP/RUM, pantallas autenticadas y comportamiento Android real siguen pendientes. Esta lectura sintética no acredita rendimiento de campo.

## A-96 — runtime de sesión diferido · 2026-11-27

El shell ya no importa al arrancar los servicios de base de datos, ciclo, widgets, notificaciones, escucha compartida, presencia, ubicación, dispositivos ni los centros y overlays persistentes. Se cargan al existir una sesión. El servicio PWA también difiere notificaciones hasta el evento del service worker que las requiere. El registro de visitas solo carga el runtime con sesión activa.

### Comparación en navegador

Build de producción servido por `vite preview`, Chrome headless de escritorio, ruta `#/login`, viewport CSS de 390 × 844, caché desactivada, CPU 4×, latencia 150 ms y descarga 200 kB/s. Tres contextos fríos por medición; ningún inicio de sesión, dato de usuario ni escritura.

| Métrica | Antes (3 ejecuciones) | Después (3 ejecuciones) |
| --- | ---: | ---: |
| LCP | 2,60–2,71 s | 1,97–2,44 s |
| DOMContentLoaded | 1,79–1,89 s | 1,03–1,47 s |
| `load` | 2,17–2,28 s | 1,57–2,01 s |
| CLS | ~0,00003 | ~0,00003 |
| Tareas largas observadas | 2 por ejecución | 1–3 por ejecución; máximo 295 ms |
| JS principal transferido | ~77,6 kB | 40,3 kB |

En Login dejaron de descargarse los chunks de `db.service`, `gifts.service` y `notifications.service` que aparecían en la referencia. `supabase` continúa en el inicio por el flujo de autenticación. LCP fue menor en las tres ejecuciones y DOM/load también; esto es una comparación sintética de navegador con red/CPU emuladas, no una promesa de rendimiento nativo Android ni de datos de campo.

`npm test`: 552/552; `npm run build`: exit 0, 272 módulos. ESLint dirigido: 0 errores, 17 avisos en archivos alcanzados por el lint. El build informa que `native.service.js` no se separa por importaciones estáticas compartidas en otras pantallas.

## Hallazgos y siguientes pasos

- La separación por página ya existe; no hay justificación aún para rehacer la carga de módulos.
- Medir pantallas autenticadas y navegación con una cuenta de pruebas en un entorno aislado; no se hicieron escrituras ni se probó el perfil Princesa.
- INP, FPS, arranque nativo y datos de campo siguen pendientes. La comparación registrada aquí cubre solo Login en navegador.

## Línea base automatizada

`npm test`: línea base 481/481 pasó en 9,65 s; después de agregar la regresión A-08, 482/482 pasó en 12,91 s. Tras A-19, pasó 491/491; tras A-21, 493/493 en 5,83 s; tras A-22, 494/494 en 8,30 s; tras A-23, 495/495 en 6,02 s; tras A-24, 496/496 en 6,79 s; tras A-25, 497/497 en 7,35 s; tras A-26, 498/498 en 6,99 s; tras A-27, 499/499 en 6,66 s; tras A-28, 500/500 en 7,85 s; tras A-29, 501/501 en 5,04 s; tras A-30, 502/502 en 6,02 s; tras A-31, 503/503 en 3,80 s; tras A-32, 504/504 en 6,68 s; tras A-33, 505/505 en 7,09 s; tras A-34, 506/506 en 8,00 s; tras A-35, 507/507 en 7,99 s; tras A-36, 507/507 en 6,33 s; tras A-37, 508/508 en 3,92 s; tras A-38, 509/509 en 6,08 s; tras A-39, 510/510 en 6,86 s; tras A-40, 511/511 en 3,87 s; tras A-41, 512/512 en 5,57 s; tras A-42, 513/513 en 6,01 s; tras A-43, 513/513 en 3,43 s; tras A-44, 514/514 en 7,33 s; tras A-46, 515/515 en 5,42 s; tras A-47, 516/516 en 5,08 s; tras A-48, 517/517 en 4,67 s; tras A-49, 518/518 en 6,03 s; tras A-50, 519/519 en 4,83 s. Esto mide contratos y lógica automatizada, no rendimiento percibido.
