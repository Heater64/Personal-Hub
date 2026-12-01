# Especificación: Calendario y horarios compartidos

## Objetivo

Ampliar `/calendario` sin crear otra sección principal de navegación. La pantalla conservará la vista actual de planes, aniversarios, regalos, sorpresas y acontecimientos, y añadirá las pestañas `Calendario`, `Horarios` y `Disponibilidad`. Los horarios serán propiedad de cada usuario, con visibilidad explícita hacia la pareja y cálculo de disponibilidad sin interpretar automáticamente los huecos como tiempo libre.

## Alcance de esta implementación

- Horarios personales y compartidos con vistas diaria/semanal, navegación temporal, modo `Mi horario`, `Su horario` y `Ambos`.
- Actividades recurrentes, semanas A/B, temporadas, categorías y excepciones puntuales.
- Disponibilidad manual y cálculo de intervalos comunes a partir de actividades visibles.
- Integración de lectura con Inicio, Planes y Notificaciones sin duplicar la tabla de planes.
- Importación/exportación ICS con previsualización y confirmación.
- Contratos preparados para Google Calendar y OCR de fotografías, sin solicitar credenciales ni enviar imágenes sin consentimiento.

## Límites

- Google Calendar requiere credenciales OAuth de Google y una URL de retorno configuradas; no se activará una sincronización remota sin esa configuración.
- El reconocimiento de fotografías debe mostrar siempre una propuesta editable. Los campos no reconocidos se dejan vacíos y nunca se inventan.
- No se aplican migraciones remotas desde el agente; el SQL se entrega revisable.

## Investigación de integraciones externas

- Google Calendar debe usar OAuth 2.0 de servidor, con consentimiento explícito y `calendar.readonly` como alcance mínimo para importar. Los refresh tokens solo deben quedar en servidor; nunca en el cliente. La API permite listar calendarios y eventos, expandir recurrencias con `singleEvents` y sincronizar cambios con `nextSyncToken`; un `410 Gone` obliga a rehacer la sincronización completa. Fuentes: [OAuth para aplicaciones web](https://developers.google.com/identity/protocols/oauth2/web-server), [Events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) y [sincronización incremental](https://developers.google.com/workspace/calendar/api/guides/sync).
- La primera versión no activa Google Calendar porque faltan `client_id`, `client_secret`, redirect URI y política de almacenamiento de tokens de producción.
- Para fotografías, la ruta segura inicial es procesar localmente cuando sea viable y, si se usa un proveedor visual externo, pedir autorización antes de subir la imagen, devolver JSON estructurado y exigir revisión manual antes de guardar. No se conectará un proveedor ni se inventarán asignaturas sin una decisión posterior.

## Arquitectura

- Persistencia nueva en `schedule_*` y `availability_*`, con RLS por pareja y propietario.
- Servicio web compartido en `tamp/src/services/schedules.service.js`.
- Utilidades puras para recurrencias, zonas horarias, disponibilidad e ICS en `tamp/src/utils/schedules.js`.
- La vista actual de `/calendario` se amplía progresivamente; no se duplican planes ni calendario menstrual.

## Criterios de éxito

- Crear, editar, archivar y consultar una actividad propia sin afectar `tamp_entries` ni `couple_plans`.
- La pareja solo ve el título y detalle que el propietario haya compartido; una actividad privada no aparece en API, Inicio, notificaciones, disponibilidad ni exportaciones ajenas.
- Una regla recurrente se calcula bajo demanda y admite Semana A/B y excepciones sin materializar ocurrencias futuras.
- La suite, lint y build siguen pasando; las integraciones externas se marcan como pendientes hasta tener configuración real.

## Comandos

- `npm test`
- `npm run lint`
- `npm run build`
- `android\\gradlew.bat testDebugUnitTest --offline`

