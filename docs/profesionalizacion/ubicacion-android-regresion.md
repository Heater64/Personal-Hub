# Regresión de ubicación: Android y orden de escrituras

Fecha: 2026-11-29. Alcance: código Android, contrato de escritura de ubicaciones y pruebas locales con fixtures. No se consultaron ubicaciones reales, credenciales ni servicios remotos. No se ejecutó la app en un móvil.

## Hallazgos y estado

| Hallazgo | Evidencia | Estado |
| --- | --- | --- |
| La petición urgente terminaba con el primer callback, incluso si su posición era antigua o `acceptLocation` la descartaba. | `requestFreshLocation` quitaba el listener antes de validar el fix. La reproducción de una posición de hace cinco días falló en Robolectric API 29 y 34. | Corregido y verificado en JVM. |
| Un latido nativo podía sobrescribir una posición web más reciente con coordenadas de su caché de hace días. | `snapshot` conserva la hora original del GPS, pero `upsert` reemplaza toda la fila de `couple_locations`. El esquema 029/032 no comprobaba el orden de `location_at`. El test PostgreSQL reproduce el retroceso antes de instalar el guard. | Migración 050 preparada y verificada localmente; **pendiente de aplicar remotamente**. |
| Un latido de batería no prueba que exista una ubicación nueva. | Android ya separa `at`/`sent_at` de `location_at` y puede publicar batería con una posición anterior. | Contrato revisado. Se conserva la distinción. |

No hay evidencia de dispositivo que permita atribuir la posición real de hace cinco días a una única causa. Las dos regresiones anteriores son reproducibles en fixtures; permisos, entrega FCM, GPS y restricciones del fabricante siguen requiriendo comprobación en un dispositivo conectado.

## Cambio Android

`DeviceStatusService.requestFreshLocation` conserva la petición hasta recibir un fix posterior al inicio de la solicitud, medido con el reloj monotónico, y aceptado por la validación existente. Un callback antiguo no cancela el listener. El timeout de 20 segundos y la cancelación por batería baja siguen vigentes.

No cambia permisos, consentimiento, pausa de batería, proveedores ni frecuencia de seguimiento. Se compiló una APK debug en `apks/Tamp1.9-ubicacion.apk`, pero no se instaló. La corrección nativa necesitará distribuirse e instalarse en los dispositivos para llegar a ellos.

Referencia del reloj usado: [Android Location.getElapsedRealtimeNanos](https://developer.android.com/reference/android/location/Location#getElapsedRealtimeNanos()), que permite comparar fixes dentro del mismo arranque sin depender de cambios en el reloj civil.

## Migración pendiente 050

[`sql/050_location_fix_order.sql`](../../sql/050_location_fix_order.sql) añade un trigger `BEFORE UPDATE` a `couple_locations`. Cuando llega un GPS anterior al guardado, mantiene las coordenadas y hora más recientes y permite actualizar batería, red y hora de envío. La decisión se realiza con la fila bloqueada por PostgreSQL; una consulta previa en el cliente no resolvería la carrera entre web y Android.

La protección no recupera datos cuando se retira la ubicación, se ponen coordenadas nulas, se desactiva compartir o se comunica una bajada explícita de precisión a `approximate`. Los campos opcionales omitidos o nulos siguen omitidos o nulos. No modifica políticas RLS, permisos, preferencias ni filas existentes por sí sola. Incluye reversión del trigger y función sin borrar datos.

La migración protege la tabla de pareja. No añade una protección equivalente a las filas heredadas en `content` y `user_progress`. La excepción de precisión requiere que el cliente identifique el fix aproximado mediante `location_precision`; los clientes antiguos que no lo indican no permiten inferir el motivo del cambio.

**Hasta aplicar 050 en el entorno correspondiente, un cliente nativo con caché antigua aún puede sobrescribir la fila compartida.** AGENTS.md prohíbe aplicar migraciones remotas desde esta tarea; el SQL se entrega revisable y no se ha aplicado a producción.

## Verificación

- `android\gradlew.bat testDebugUnitTest --offline --tests com.heater64.personalhub.DeviceStatusServiceLocationTest`: antes del cambio, 2 fallos de 2; después, 2/2 correctos.
- `android\gradlew.bat testDebugUnitTest --offline --console=plain -q`: **97 pruebas, 0 fallos, 0 errores, 0 omitidas**. Incluye regresiones de pausa por batería, permisos y actualización existente. Los avisos heredados de Gradle sobre `flatDir` y API obsoleta no son fallos de pruebas.
- `tests/location-fix-order.test.mjs`: **10/10 correctas** en PGlite 0.6.1, PostgreSQL WASM en memoria. Comprueba la sobrescritura anterior, guard de orden, actualización de batería, fixes nuevos, retirada/nulos, campos opcionales y precisión aproximada. No valida el despliegue, RLS real, Realtime ni entrega FCM.
- `npx eslint tests/location-fix-order.test.mjs`: sin errores ni avisos.

Docker está instalado, pero su daemon no estaba disponible. PGlite se instaló exclusivamente en un directorio temporal; no se añadieron dependencias ni se cambió el lockfile del proyecto. Para reproducir la prueba SQL en PowerShell:

```powershell
$locationSqlTestDir = Join-Path $env:TEMP 'personal-hub-location-sql-test'
npm install --prefix $locationSqlTestDir --no-package-lock --no-audit --no-fund @electric-sql/pglite@0.6.1
$env:PGLITE_MODULE = Join-Path $locationSqlTestDir 'node_modules/@electric-sql/pglite/dist/index.js'
node --test tests/location-fix-order.test.mjs
```

Este test siempre crea una base en memoria propia y no admite una URL de base remota. No forma parte de `npm test` porque utiliza esa dependencia de verificación temporal.

## APK generada (2026-11-29)

`npm run cap:sync` copió el build web actual y `android\gradlew.bat testDebugUnitTest assembleDebug --offline` terminó correctamente. Artefacto: `apks/Tamp1.9-ubicacion.apk` (debug, versionCode 10/versionName 1.9; SHA-256 `cff1d3428b73e00a6377481bad26d94cf0336a404e348545ce9602f356d5d4a3`), 97/97 pruebas JVM, 0 fallos. No se instaló ni se abrió; no hay validación física y la migración 050 sigue pendiente. `CAP_SERVER_URL` remoto sigue configurado.

## Refresco manual y permiso en el mapa (2026-11-29)

En un navegador con el permiso en estado `prompt`, pulsar «Actualizar» no abría el diálogo: `refreshBothLocations` llamaba a `currentPosition` sin `prompt` y este lanzaba `needsPrompt`. Lo mismo ocurría al activar «Compartir mi ubicación». Se añadió `promptOwn` a `refreshBothLocations` y se pasa solo desde esos dos gestos; la apertura del mapa y de Inicio sigue sin pedir permiso por su cuenta. La regresión runtime falló antes del cambio (0 lecturas de geolocalización) y pasó después (1 lectura y una escritura).

`tests/location-map.browser.test.js` (6/6) comprueba además que una posición de hace cinco días no se pinta como «Juntos», que un fix nuevo entra en el encuadre sin recentrar a mano y que los mensajes no ocultan fallos propios o de la petición a la pareja. La tarjeta del móvil y Ajustes usan el mismo umbral de 15 min que el mapa; antes la tarjeta usaba 30 min y podía presentar como actual una posición que el mapa ya marcaba desactualizada. `tests/couple-location.test.js` fija que ambos umbrales sean 15 min. Sin dispositivo físico ni diálogo de permiso real; la migración 050 continúa pendiente de aplicar y la APK con la corrección de `requestFreshLocation` está generada en `apks/Tamp1.9-ubicacion.apk`, pero no se instaló ni se probó en dispositivo.
