# Plan de implementación: Calendario y horarios compartidos

## Orden de trabajo

1. Contrato de datos, RLS y utilidades puras de recurrencia/ICS.
2. Horarios básicos: CRUD propio, pestañas y rejilla diaria/semanal.
3. Temporadas, categorías, recurrencias A/B y excepciones.
4. Disponibilidad manual y cálculo compartido.
5. Integración con Planes, Inicio y Notificaciones.
6. Importación/exportación ICS.
7. Contratos y configuración opcional de Google Calendar y OCR fotográfico.
8. Revisión responsive, Android, documentación y validación.

## Cortes verificables

- **Corte 1:** migración revisable + utilidades puras con tests.
- **Corte 2:** crear/listar/editar/archivar horario propio y verlo en la rejilla.
- **Corte 3:** recurrencias, temporadas, excepciones y permisos compartidos.
- **Corte 4:** disponibilidad e integración con el resto de Tamp.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| RLS demasiado amplia | Políticas separadas por propietario y visibilidad; tests de contrato SQL. |
| Horarios alternos ambiguos | Fecha de referencia obligatoria para Semana A/B y pruebas de cambio de año. |
| DST y zonas horarias | Guardar zona IANA y calcular la rejilla en la zona del usuario. |
| OAuth/OCR externos | Adaptadores aislados, consentimiento explícito y estado pendiente si falta configuración. |
| Sobrecarga de Calendario | Rejilla bajo demanda y pestañas compactas, sin duplicar navegación. |
