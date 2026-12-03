# Auditoría de Planes

**Fecha:** 2026-12-01  
**Alcance:** solo Planes. Recorridos compartidos no se modifica en esta tarea.

## Estado real tras la implementación local

| Requisito | Estado | Evidencia / límite |
| --- | --- | --- |
| Quinta raíz `Inicio · Rincón · Sentimientos · Planes · Perfil` | Implementado y verificado | Registro de rutas y tests de navegación. |
| Pantalla principal de Planes | Implementado, pero no verificado | Colección, estados de carga/offline, acciones y filtros en `Planes.js`; falta sesión autenticada de pruebas. |
| Categorías iniciales y personalizables | Implementado, pero no verificado | Defaults, alta/baja y campos de nombre/icono/color; requiere aplicar 053 y probar con dos cuentas. |
| Crear, editar y eliminar ideas | Implementado, pero no verificado | Formulario, borrado lógico, control de concurrencia y cola offline; no se ha probado contra Supabase real. |
| Compartir desde TikTok/Instagram | Implementado, pero no verificado | Web Share Target, `ACTION_SEND` Android y apertura del editor; falta probar desde ambas apps en Android físico. |
| Pendiente, planeada y realizada | Implementado, pero no verificado | Estados derivados por fecha, acción de completar y restricciones SQL; falta validar persistencia real. |
| Buscador, filtros, favoritos y ordenación | Implementado, pero no verificado | Utilidades puras y controles de la colección; tests unitarios pasan. |
| “¿Qué vamos a hacer hoy?” | Implementado, pero no verificado | Elección sin repetición inmediata, filtros y programación/completado; falta prueba visual autenticada. |
| Detalle y retroceso | Implementado y verificado | Ruta `/planes/:id` incluida en el registro y cubierta por `routes-registry.test.js`; falta prueba manual autenticada. |
| Calendario bidireccional | Implementado, pero no verificado | `agenda.js` adapta `couple_plans` y permite edición compartida; requiere migración y prueba con dos usuarios. |
| Galería y recuerdos | Parcialmente implementado | Existe texto de recuerdo y portada por URL; no hay asociación a referencias de la Galería existente. |
| Inicio | Implementado, pero no verificado | Inicio reutiliza `entries('event')`, que ahora incorpora planes con fecha; falta observarlo en sesión autenticada. |
| Notificaciones | Pendiente | El servicio de notificaciones no tiene todavía eventos específicos de Planes. |
| Permisos compartidos | Implementado, pero no verificado | SQL 053 define RLS por `current_couple_id()` y escritura autenticada; migración aún no aplicada. |

La migración `sql/053_planes.sql` está preparada pero no aplicada remotamente por seguridad. Compilar no se considera verificación funcional; las verificaciones pendientes requieren una sesión autenticada de pruebas, dos cuentas autorizadas y, para compartir, dos dispositivos Android físicos.

## Refinamiento UX/UI — 2026-12-03

Se revisó la pantalla principal en navegador local a viewport móvil de 480 CSS px. La dirección elegida mantiene Planes como una herramienta de organización y descubrimiento: el bloque «¿Qué vamos a hacer hoy?» conserva el protagonismo, pero recupera una ilustración ambiental compacta en móvil y reduce su altura; las colecciones siguen siendo el acceso rápido al contenido; las tarjetas sin imagen reciben una ambientación sutil basada en su categoría.

Se ajustaron los objetivos táctiles de pestañas, búsqueda, filtros, favoritos y acciones secundarias a 44 px sin cambiar rutas, datos, permisos ni acciones existentes. La comprobación post-cambio en escritorio queda pendiente porque la automatización del navegador no pudo determinar con seguridad la URL de la ventana Edge; las pruebas automatizadas y el build sí pasan.

## Rediseño integral — 2026-12-03

La pantalla principal ahora sigue la secuencia «Descubrir → Guardar → Organizar → Elegir → Vivir → Recordar» sin crear un calendario paralelo. La cabecera usa «MOMENTOS POR VIVIR» y «Nuestros planes»; «Próximamente» se calcula únicamente desde `planned_day`; «Sin clasificar» funciona como bandeja de entrada separada; y la lista se presenta como «Todas nuestras ideas».

Las tarjetas son superficies pulsables con teclado, favorito y menú contextual para editar/eliminar; se retiraron las acciones permanentes de «Ver detalle» y «Editar». El selector diario usa preguntas naturales para entorno, presupuesto, tiempo, categoría y favoritas, muestra cuántas ideas encajan y conserva la elección sin repetir inmediatamente la anterior. Los criterios de presupuesto gratuito y desconocido se distinguen en el filtrado.

La integración de guardado rápido desde enlaces compartidos y la asociación explícita de recuerdos con Galería siguen usando los servicios existentes y no se duplican en esta iteración. Suite `npm test`: 657/657; build y lint pasan. La revisión visual posterior en escritorio queda pendiente por la limitación del controlador Edge; no se modificaron datos reales.
