# Revisión profunda del calendario

Fecha de revisión: 2026-12-03

## Alcance

Se revisaron la pantalla `/calendario`, las pestañas Calendario/Horarios, las vistas Día/Semana/Mes/Agenda, los modos Mi horario/Su horario/Ambos, la compartición persistente, el aislamiento por pareja, la caché offline, la migración SQL 054, la accesibilidad y la adaptación responsive.

## Cambios aplicados

- El estado de compartir se conserva al recargar y se puede desactivar desde el mismo control.
- El botón de compartir mantiene una única etiqueta visible, icono intacto y estado accesible (`aria-label`/`aria-busy`).
- Se evita guardar dos veces mientras una sincronización está en curso.
- La vista “Ambos” muestra dos pistas paralelas por día, con una línea de hora independiente en cada horario.
- El filtro “Su horario” reutiliza la misma política de autoría que “Mi horario”, incluso durante el arranque de sesión.
- La carga remota vacía no sobrescribe cambios locales pendientes.
- Se conserva la codificación de títulos y colores por asignatura, sin datos ficticios.
- La cabecera de `/calendario` usa ahora una jerarquía compacta y la barra compartida de tres capas queda integrada como navegación de sección.
- El resumen mensual deja de duplicar información en cajas independientes; los hechos del día solo aparecen cuando existen y el estado vacío no genera un banner persistente.
- Horarios comparte el mismo tratamiento visual ligero que Calendario, manteniendo las vistas Día/Semana/Mes/Agenda, modo Ambos, pantalla completa e importación/exportación.
- Horarios incorpora vista Agenda, selector diario compacto, vista inicial adaptativa (Día en móvil/Semana en escritorio) y persistencia de vista/usuario por cuenta local.

## Verificación realizada

- Navegador localhost: se observaron las dos pistas por día y dos líneas de hora en el día actual.
- Navegador localhost: el botón compartido mostró una sola etiqueta, “Horario compartido”, con el icono correcto.
- Suite completa: 636 pruebas correctas.
- ESLint: correcto.
- Build Vite: correcto; permanece el aviso conocido sobre el import dinámico de `native.service.js`.

## Límites aún abiertos

- No se ha certificado un dispositivo Android físico en esta pasada.
- No se ha aplicado ninguna migración remota desde el agente ni se ha usado una sesión personal para modificar datos.
- Falta una comprobación conjunta con dos sesiones autenticadas después de la última edición, porque el navegador disponible no conserva simultáneamente ambas cuentas.
- La vista “Ambos” necesita una pasada táctil física para valorar el desplazamiento horizontal; el navegador permite comprobar el DOM, pero no sustituye un gesto real.
- En esta pasada no se pudo observar la nueva composición en el navegador porque la automatización local perdió el control de la pestaña; quedan pendientes la comprobación visual en escritorio/móvil y una revisión de consola.
- La pestaña Disponibilidad se ha retirado de la interfaz por petición explícita; sus servicios y datos subyacentes no se han eliminado para evitar romper futuras integraciones.

## Criterio de diseño

El calendario conserva el lenguaje Umbra: superficies oscuras, acento coral para acciones, verde solo para estado compartido, semántica explícita para estados pendientes y controles de al menos 44 px.
