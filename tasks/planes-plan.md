# Plan de implementación: Planes

## Alcance

Completar únicamente la sección Planes. La navegación principal conserva cinco raíces: Inicio, Rincón, Sentimientos, Planes y Perfil. Recorridos compartidos queda fuera de este plan y se conservan sus cambios locales.

## Orden de trabajo

1. Auditoría y contrato de datos: estados, categorías, campos opcionales, URLs y filtros.
2. Persistencia segura: tablas separadas con RLS por pareja, migración revisable y cliente Supabase.
3. Colección principal: listado, búsqueda, filtros, orden, favorito, estados, crear, editar y eliminar.
4. Detalle y decisión: ruta `/planes/:id`, “¿Qué vamos a hacer hoy?” y programación.
5. Integraciones: Inicio, Calendario, Galería, notificaciones y recepción de enlaces.
6. Verificación: tests unitarios/contrato, suite, build, lint y navegador autenticado de pruebas.

## Criterios de aceptación

- Ningún plan ni recuerdo ficticio se escribe en producción.
- Ambos miembros de la pareja pueden leer y modificar la colección de Planes según la RLS de la pareja actual.
- Los estados son pendiente, planeada y realizada; una fecha mantiene sincronizado el estado planeado.
- Los enlaces no válidos o sin metadatos nunca bloquean el guardado.
- El detalle, filtros, selector aleatorio y navegación de retroceso funcionan con URL estable.
- Las integraciones no duplican eventos ni archivos existentes.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Migración aún no aplicada | Sonda de capacidad y estado de error explícito; no se aplica remotamente desde el agente. |
| Metadatos de TikTok/Instagram no disponibles | Guardar siempre el enlace y permitir editar título/portada manualmente. |
| Calendario legado basado en `tamp_entries` | Adaptador de lectura/escritura que conserva eventos existentes y marca planes con `plan_id`. |
| Galería privada | Guardar referencias de medios, nunca copiar binarios ni inventar URLs. |
