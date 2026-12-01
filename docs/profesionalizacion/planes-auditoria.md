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
