# Instrucciones para agentes — Personal Hub

## Antes de cambiar código

- Cuando la petición sea mejorar, rediseñar, profesionalizar, pulir o modernizar una pantalla, sección o componente visual de Tamp, utiliza `.agents/skills/tamp-design/SKILL.md` después de leer estas instrucciones. La Skill define la inspección, dirección artística, experiencia nativa, implementación y verificación; no sustituye estas reglas ni amplía el alcance autorizado.
- Lee `docs/profesionalizacion/README.md`, `decisiones.md` y los documentos específicos del área que vayas a tocar.
- Conserva el stack y la arquitectura existentes. La aplicación web vive en `tamp/`; usa los servicios, rutas y componentes compartidos actuales.
- Respeta las decisiones aprobadas y la estructura vertical de las pantallas. No conviertas el producto en un dashboard ni añadas funciones para compensar una retirada.
- Usa los tokens y componentes compartidos descritos en `docs/profesionalizacion/sistema-diseno.md`. Evita estilos paralelos y componentes duplicados.
- No inventes texto, imágenes, personajes, relaciones ni datos personales. Conserva los datos del usuario y los archivos multimedia existentes.

## Privacidad y datos

- No cambies permisos, valores de privacidad o consentimientos sin una petición explícita.
- Trata ubicación, ánimo, salud, contenido privado y registros de pareja como datos sensibles. Usa fixtures para probar; no leas ni escribas datos reales salvo que la tarea lo requiera claramente.
- No apliques migraciones ni ejecutes borrados destructivos en servicios remotos. Revisa el SQL y documenta la migración pendiente.
- No desactives autenticación, RLS, validaciones ni controles de acceso para facilitar pruebas.

## Diseño y navegador

- Prioriza el diseño adaptable desde anchos pequeños y conserva áreas de interacción accesibles, nombres, foco visible y soporte de movimiento reducido.
- Comprueba cambios visuales en navegador a anchos representativos y revisa la consola cuando esté disponible. No afirmes una verificación que no se haya observado.
- No pruebes en móviles físicos que no estén conectados. Usa viewports del navegador para la revisión responsive y deja claro que no equivalen a una prueba táctil física.
- No actives controles que cambien datos personales durante una auditoría visual; usa fixtures o limita la inspección a estados de solo lectura.

## Calidad y documentación

- Añade o ajusta pruebas cuando cambie comportamiento; ejecuta `npm test` y `npm run build` antes de declarar el trabajo terminado. Ejecuta ESLint dirigido o `npm run lint` y distingue errores de avisos heredados.
- No reformatees archivos completos ni reviertas cambios locales ajenos a la tarea. Revisa `git status` antes y después.
- Documenta decisiones de arquitectura y evidencia en `docs/profesionalizacion/`. Mantén separados los estados implementado, verificado, parcial y bloqueado.
- No afirmes que una pantalla, permiso, integración o función nativa funciona sin una comprobación correspondiente. Informa límites y bloqueos con precisión.
