# Rediseño de Mis sorpresas — Plan de implementación

> **Para agentes:** ejecutar por tareas pequeñas, con pruebas y revisión visual entre fases.

**Objetivo:** convertir `/sorpresas` en un taller privado de regalos y ocasiones, manteniendo las funcionalidades, servicios, permisos y datos existentes.

**Arquitectura:** `Sorpresas.js` seguirá siendo el coordinador de estado y acciones; `gift-organizer.js`, `people.js`, `agenda.js` y `gift-settings.js` conservarán la lógica de datos. El rediseño reutilizará `gift-art.js`, `ui.js`, `PageHeader`, estados y tokens; `sorpresas.css` concentrará la identidad visual de la sección. No se crea un almacén paralelo ni se ejecutan migraciones remotas.

**Stack:** SPA JavaScript/Vite, servicios Supabase existentes, SVG inline/raw existentes, CSS mobile-first y pruebas Node sobre contratos/markup.

## Restricciones globales

- Mantener `Regalos · Personas · Agenda` y las rutas/acciones actuales.
- No cambiar permisos, RLS, autenticación, datos privados ni sincronización.
- No inventar regalos, personas, fechas, importes, textos personales o imágenes reales.
- Usar tokens de `tamp/src/styles/design-tokens.css` y componentes compartidos.
- Mantener objetivos táctiles de al menos 44 px, foco, teclado, áreas seguras y reduced motion.
- Verificar 320/360/390/768/1024/1280 CSS px y ambos temas cuando estén disponibles.

### Tarea 1: Auditoría y contratos de Sorpresas

**Archivos:**
- Revisar: `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, `tamp/src/utils/gift-organizer.js`, `tamp/src/utils/gift-art.js`, `tamp/src/services/agenda.js`, `tamp/src/services/people.js`, `tamp/src/services/gift-settings.js`.
- Test: `tests/web-accessibility.test.js`, `tests/tamp-agenda.test.js`, `tests/gift-organizer.test.js`.
- Documentar: `docs/profesionalizacion/decisiones.md`, `progreso.md`, `pruebas.md`.

- [ ] Registrar la jerarquía actual, estados reales, capacidades de esquema y límites de privacidad.
- [ ] Añadir primero contratos estáticos para la nueva cabecera contextual, tabs integradas, identidad de regalo estable y animación de entrega.
- [ ] Ejecutar las pruebas dirigidas en rojo antes de editar markup/CSS.

### Tarea 2: Marco visual, cabecera y navegación contextual

**Archivos:** `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, `tests/web-accessibility.test.js`.

- [ ] Sustituir el botón genérico «Nueva» por una acción contextual según `tab` (`data-new-gift`, `data-person-new` o agenda solo si existe acción compatible).
- [ ] Integrar privacidad «Solo tú», back, título y menú en una cabecera compacta.
- [ ] Convertir las tabs en navegación integrada con indicador inferior, manteniendo `tab` y restauración de scroll.
- [ ] Crear cabeceras editoriales distintas para Regalos, Personas y Agenda sin contenedores administrativos.
- [ ] Aplicar tokens Umbra y una paleta de acentos suaves a través de clases, sin colores hardcodeados en markup.

### Tarea 3: Regalos, portadas estables y resumen económico

**Archivos:** `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, `tamp/src/utils/gift-art.js`, tests dirigidos.

- [ ] Integrar estadísticas reales en la cabecera sin la píldora horizontal actual y mantener `data-summary` para abrir el resumen.
- [ ] Añadir barra «Mis regalos» con búsqueda desplegable, filtros/ordenación existentes y acción contextual.
- [ ] Mantener la tarjeta completa pulsable, fotografía real cuando exista y SVG de `gift-art` estable por id/estado cuando no exista foto.
- [ ] Diferenciar estados con icono, texto y tono semántico; conservar precio y ocasión reales.
- [ ] No introducir vista compacta nueva si no puede reutilizar la arquitectura actual sin duplicación.

### Tarea 4: Detalle y animación de entrega

**Archivos:** `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, tests dirigidos.

- [ ] Rediseñar el detalle con hero compacto, menú contextual, filas de información y línea de progreso solo con estados soportados por `offeredGiftStates`.
- [ ] Mantener acciones explícitas de estado, edición, papelera y restauración.
- [ ] Añadir celebración de entrega de 1,5–2,5 s solo después de confirmar `updateStatus`; cancelable y sin bloquear navegación.
- [ ] Desactivar movimiento y mostrar confirmación breve con `prefers-reduced-motion`.

### Tarea 5: Personas, detalle y Agenda

**Archivos:** `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, tests dirigidos.

- [ ] Convertir Personas en colección legible con próxima ocasión y contadores solo cuando aporten información.
- [ ] Reordenar el detalle de persona por perfil, ocasiones, regalos pendientes/entregados e información voluntaria existente.
- [ ] Añadir «Preparar un regalo» reutilizando el formulario actual con persona preseleccionada.
- [ ] Convertir Agenda en línea temporal compacta y conservar vista mensual, mes anterior/siguiente y navegación existente.
- [ ] Mostrar «Preparar una sorpresa» solo si existe una persona/ocasión real y abrir el formulario sin crear datos automáticamente.

### Tarea 6: Formularios, estados y verificación

**Archivos:** `tamp/src/pages/Sorpresas.js`, `tamp/src/styles/sorpresas.css`, tests, documentación profesionalización.

- [ ] Mejorar la agrupación visual de formularios existentes sin cambiar validaciones ni campos soportados.
- [ ] Revisar vacíos, carga, error, búsqueda sin resultados, papelera y capacidades de migración.
- [ ] Verificar navegación, foco, teclado, responsive, tema claro/oscuro y consola en navegador.
- [ ] Ejecutar `npm test`, `npm run build`, `npm run lint -- --quiet`, `git diff --check` y documentar límites Android físico/segundo perfil.
- [ ] Hacer una segunda revisión visual como diseñador externo y corregir densidad, overflow, controles redundantes y contraste.

