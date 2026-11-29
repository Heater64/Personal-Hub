# Experiencia Android

**Estado: En progreso; pruebas JVM/Robolectric en host verificadas. Los móviles están desconectados y no se harán pruebas físicas en esta etapa.**

## Integración existente

- Capacitor 8; la configuración permite empaquetado local y documenta una URL remota HTTPS.
- `MainActivity.java` habilita edge-to-edge y aplica insets de barras del sistema y recorte de pantalla al contenido.
- `native.service.js` configura StatusBar, botón Atrás, retorno a primer plano, deep links y haptics bajo demanda.
- Hay plugins para ubicación/estado del dispositivo, notificaciones y widgets. CSS usa safe areas en varias superficies y respeta `prefers-reduced-motion`.

## Estado de comprobación

- En una inspección anterior, ADB de red mostraba un Redmi Note 9S con Android 12/API 31; la usuaria aclara que los móviles ya no están conectados. Ese dato histórico no se toma como disponibilidad actual.
- No se actualizó ni abrió una app en dispositivo.
- `.env` local configura `CAP_SERVER_URL` remoto; no está documentado si apunta a staging o producción. No se instaló ni se lanzó la app: el arranque podría sincronizar datos reales y no hay un entorno aislado confirmado.
- El 2026-11-29 se generó la APK debug `apks/Tamp1.9-ubicacion.apk` con la corrección de `requestFreshLocation` (versionCode 10, versionName 1.9, firma debug; SHA-256 `cff1d3428b73e00a6377481bad26d94cf0336a404e348545ce9602f356d5d4a3`). No se instaló ni se abrió. `cap sync` copió el build web actual y `./gradlew.bat testDebugUnitTest assembleDebug --offline` terminó con 97/97 pruebas JVM, 0 fallos y 0 errores.
- ADB es accesible por la ruta del SDK aunque `adb` no está en PATH.
- No se verificaron teclado, gestos del sistema, insets reales, permisos, FCM, ubicación, widgets o trabajo en segundo plano en equipo físico.
- `android\gradlew.bat testDebugUnitTest --offline` terminó correctamente: 97 pruebas JVM/Robolectric, 0 fallos y 0 errores, incluidas `DeviceStatusServiceLocationTest` (2/2: fix de hace cinco días en API 29 y espera de uno nuevo). El comando compila clases Android y verifica lógica de widgets/servicios en host; no equivale a ejecutar la app en el dispositivo.
- La suite web también contiene comprobaciones de contrato nativo; ni esas pruebas ni las JVM sustituyen la validación física.

## Próximas comprobaciones disponibles

1. Continuar revisión responsive, navegación y shell nativo mediante navegador y pruebas de host, dejando las comprobaciones físicas pendientes.
2. La APK de corrección ya está generada en `apks/Tamp1.9-ubicacion.apk`; no instalarla ni abrirla en dispositivo durante esta etapa.
3. Comportamientos dependientes de Android (cold start, minimizar/reabrir, Atrás del sistema, teclado, orientación, insets, conexión, permisos, ubicación, FCM, widgets y segundo plano) quedan pendientes de un futuro ciclo con dispositivos conectados.
4. Mantener protegidos los registros nativos; no registrar tokens ni ubicación precisa en informes.

## Regla de cierre

Cada comportamiento nativo queda **verificado** solo al ejecutarse en dispositivo, con modelo/Android, versión de app y resultado registrados en la matriz de pruebas. Los tests de contrato se anotan como verificación automatizada separada.
