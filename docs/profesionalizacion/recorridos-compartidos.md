# Recorridos compartidos

## Estado

- **Implementado:** captura automática en Android cuando el seguimiento de ubicación está activo y la ubicación precisa está autorizada; detección por desplazamiento, cierre por inactividad, cola offline, sincronización automática, tarjeta en Notificaciones, detalle en sheet, borrado del recorrido compartido y aviso push al otro miembro.
- **Parcial:** la persistencia offline del borrador usa almacenamiento privado de la aplicación mediante `SharedPreferences`. El borrador no se sincroniza ni se publica hasta que la persona elige compartirlo.
- **Pendiente:** revisar y aplicar la migración SQL `052_recorridos_compartidos.sql` en el entorno remoto. No se ejecuta automáticamente.
- **No verificado:** flujo completo con dos cuentas reales. El dispositivo Android está conectado y el APK compila/instala, pero la configuración habitual carga `CAP_SERVER_URL` remoto; ese despliegue aún no contiene esta implementación. El APK local arranca sin la sesión remota y no se usó ninguna credencial personal para saltar ese bloqueo.

## Decisiones de arquitectura

La funcionalidad reutiliza el servicio foreground existente `DeviceStatusService` y el plugin Capacitor `DeviceStatus`. No crea un servicio de ubicación paralelo ni añade una sección nueva de navegación. La captura comienza automáticamente cuando el seguimiento de ubicación ya está habilitado con precisión; la persona sólo controla la pausa o desactivación global.

La web consume los recorridos compartidos desde `couple_trips`, los presenta como tarjetas de notificación y abre el detalle en el mismo patrón de sheet ya usado por Inicio. El mapa principal no se modifica ni acumula trayectos.

## Captura y privacidad

- La captura automática queda vinculada al consentimiento existente para el seguimiento de ubicación y puede pausarse desde Notificaciones.
- Se exige permiso de ubicación precisa y que la ubicación del dispositivo esté activa.
- Se reutiliza el foreground service de ubicación existente.
- Mientras hay un recorrido activo se solicita una actualización aproximada cada 10 segundos; el servicio sigue aplicando sus filtros de calidad.
- Se descartan puntos con precisión superior a 50 m y desplazamientos inferiores a 150 m para evitar registrar cada pequeño movimiento y limitar ruido, batería y almacenamiento.
- No se inventan puntos, distancia o duración cuando faltan coordenadas válidas.
- Los recorridos se almacenan temporalmente en almacenamiento privado del dispositivo y se sincronizan automáticamente al finalizar; la cola se conserva si no hay conexión.
- Las políticas RLS limitan la lectura a miembros de la pareja y el borrado al propietario del recorrido.
- El endpoint de notificación vuelve a comprobar autenticación y propiedad antes de enviar el aviso.

## Sincronización y notificaciones

La publicación es idempotente por `(owner_id, client_id)` y registra `notification_sent_at` para evitar duplicados. Si FCM o la red no están disponibles, el recorrido queda en la cola local y se reintenta desde el servicio nativo.

Un aviso compartido se representa como una tarjeta de Inicio y, cuando el canal nativo está disponible, como una notificación del sistema. El enlace incluye `trip_id` para abrir el detalle solicitado.

## Investigación de funcionalidades adicionales

Estas ideas se analizaron, pero no se implementan sin aprobación:

| Propuesta | Utilidad | Complejidad | Recursos | Integración | Impacto UX |
| --- | --- | --- | --- | --- | --- |
| Llegada/salida voluntaria de lugares | Alta para avisos concretos | Media | Medio | Encaja con Ubicación y notificaciones | Alto, si es opt-in |
| Resumen semanal de recorridos compartidos | Media | Baja-media | Bajo | Encaja con Inicio | Medio |
| Estado breve de actividad | Media | Media | Bajo-medio | Requiere nuevo modelo de privacidad | Medio |
| Diario compartido de momentos | Media-alta | Media-alta | Medio | Encaja con Recuerdos, no con el mapa | Alto |
| Widget de estado de pareja | Media | Alta | Medio | Reutiliza el servicio nativo existente | Medio-alto |

La recomendación es evaluar primero llegada/salida voluntaria y el resumen semanal, porque aportan contexto sin convertir Tamp en un chat ni llenar el mapa.

## Validación realizada

- Tests unitarios del modelo de recorridos y del contrato SQL/API.
- Build web de producción.
- Compilación y tests unitarios Android offline.
- Instalación física en un Xiaomi 21081111RG sin borrar datos; se verificaron arranque y permisos declarados. La pantalla de Recorridos no se pudo ejercitar porque el APK habitual apunta al despliegue remoto anterior.
- Revisión de cambios completada. `git diff --check` detecta finales de línea CRLF en varios archivos existentes y modificados; no se reformatearon archivos completos para evitar ruido ajeno a la funcionalidad.

