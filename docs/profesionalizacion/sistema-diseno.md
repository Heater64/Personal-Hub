# Sistema de diseño

**Estado: En progreso (inventario inicial); unificación pendiente.**

## Fuente visual

Se adopta el lenguaje Umbra descrito en `.agents/skills/estilo_umbra/SKILL.md`, junto con las variables existentes en `tamp/src/styles/design-tokens.css`. La portada emocional, el acento coral, las superficies oscuras y el tema claro con acento propio son parte de la identidad existente y se preservan.

## Base encontrada

- Tokens centrales para color, tipografía, espaciado, radios, elevación y movimiento.
- Componentes compartidos en `components/ui.js`, `PageHeader.js`, `states.js`, `Toast.js`, `MediaLightbox.js`, `BottomNav.js` y `Sidebar.js`.
- Estilos globales separados de estilos por pantalla.
- Excepción con identidad propia documentada para Ositos World.
- La recuperación de acceso comparte un contenedor de error visual con semántica `role="alert"` y anuncio atómico; su estado de discrepancia se observó en navegador.
- El control de visibilidad de contraseña conserva su nombre accesible actualizado entre “Mostrar contraseña” y “Ocultar contraseña”.
- El pie del acceso usa texto secundario de mayor contraste y sus controles enumeran propiedades de transición específicas.
- Los campos de acceso añaden un contorno coral inmediato de `:focus-visible`; no dependen de que termine la transición del halo.
- El toggle de contraseña del acceso usa un objetivo de 44 × 44 px y conserva 56 px libres dentro del campo.
- El toast PWA se coloca bajo el pie cuando la pantalla activa es Inicio de sesión; en el resto de rutas conserva la reserva de la navegación inferior.
- El control para quitar fotos en la hoja compartida Inicio/Juntos amplió su objetivo de 26 × 26 a 44 × 44 px; conserva un disco visual de 28 px y un foco coral. Verificación automatizada hecha; revisión visual runtime pendiente.
- El botón compartido para cerrar bottom sheets (`mini-btn`) amplió su objetivo de 34 × 34 a 44 × 44 px y muestra foco coral; build y test pasan, revisión visual runtime pendiente.
- La navegación mensual usa objetivos de 44 × 44 px en Calendario, historial de Sentimientos, agenda de Sorpresas y estilos de Administración. Los tres recorridos accesibles se midieron en navegador a 320/390 CSS px, sin overflow. El calendario de Administración no se pudo ver en la cuenta disponible por su rol; se comprobó mediante contrato de estilos automatizado.
- En Perfil, editar nombre, selector segmentado, edición de días y acciones pequeñas usan una altura mínima de 44 px. La búsqueda y el cierre de sesión de la barra lateral también alcanzan 44 × 44 o más. Medido en navegador a 390 y 1280 CSS px; no quedaron botones visibles por debajo de 44 px en esa pantalla.
- Los favoritos de Ositos amplían el área interactiva de 30 a 44 px sin aumentar el disco visible de 30 px; mantienen foco visible y el estado seleccionado. Verificado en navegador a 320/390 CSS px sin overflow.
- Los tabs de secciones de Administración tienen mínimo de 44 px en base y pantalla estrecha; el carril conserva scroll horizontal. Regresión automatizada y montaje en navegador de escritorio verificados; el resumen salió del skeleton tras esperar, pero no se midió geometría computada. El preview estático no ejecuta la función Vercel `api/users.js`.
- En Open When, botones de audio, álbum, gestión y edición/eliminación reservan 44 px; los iconos de editar/borrar se mantienen en un círculo visual de 28 px. Regresión automatizada y captura de escritorio verificadas; sin medida calculada del DOM ni revisión en viewport estrecho.
- En Those Eyes, el botón de reproducción conserva un objetivo de 44 × 44 px en los breakpoints estrechos, incluido 320 CSS px. Verificado con regresión automatizada y medida computada en navegador; no se reprodujo audio.
- La variante compartida `.btn--sm` reserva 44 px; la excepción de la cabecera de Sorpresas también se normalizó. Medido en navegador en Calendario, Sorpresas, Agenda y Audios a 320 CSS px sin overflow.
- Las acciones secundarias de las tarjetas de Agenda reservan 44 px de alto; verificado en navegador a 320/390 CSS px, sin overflow.
- En Canciones, la lista usa áreas de 44 × 44 px para favorito y menú de cada pista, y para Cola; las pestañas alcanzan 44 px de alto. Verificado en navegador a 320/390 CSS px sin overflow; no se inició audio.
- En el editor de playlists, el cierre usa 44 × 44 px y cabe a 320 CSS px sin solaparse con el título. La acción de gestión en tarjetas reserva 44 × 44 px y mantiene un disco difuminado de 30 px y foco visible; esta tarjeta solo se comprobó por contrato CSS porque no había una playlist personalizada disponible.
- En el calendario de Historial emocional, las fechas interactivas tienen una superficie de puntero centrada de 44 × 44 px y al menos 44 px de alto; el diseño mantiene siete columnas sin overflow a 320/390 CSS px.
- En Razones, filtros, favoritos y acciones de gestión tienen objetivos de 44 px; los iconos mantienen fondos circulares compactos y las transiciones enumeran sus propiedades. Verificado a 320/390 CSS px sin overflow.
- A-78 fue verificada antes de la retirada de Curiosidades (2026-11-27). Sus controles y estilos exclusivos ya no forman parte del sistema activo.
- En el visor multimedia, controles superiores, navegación y zoom/rotación reservan 44 × 44 px; reproducción de video ya cumplía ese tamaño. Se enumeraron las propiedades de transición y se añadió foco coral para botones y miniaturas. Controles montados medidos en navegador a 320/390 CSS px y navegación de 52 × 52 px a 768; zoom/rotación revisados por contrato CSS sin abrir medios.
- La navegación común conserva objetivos mínimos de 44 px: barra inferior 61 px de alto y Volver 44 px a 320/390 CSS px; sidebar 44–45 px a 768/1280 px. Sin overflow horizontal a 320/390 en navegador.
- En el inicio de Series, las pestañas, iconos, título accionable, pasos de progreso, menú, enlace, segmentos y acción compacta reservan al menos 44 × 44 px o 44 px de alto. Medido a 320/390/768/1280 CSS px; los iconos y el texto conservan su escala.
- En Biblioteca de Series, búsqueda y resumen de filtros miden 44 px de alto; los favoritos, 44 × 44 px con disco translúcido de 30 × 30 px. Verificado en navegador a 320/390/768/1280 CSS px sin overflow.
- En la ficha de Series, Volver, iconos de acción, valoración, paginación y accesos compactos reservan objetivos de 44 px. Verificado en navegador a 320/390/768/1280 CSS px sin overflow; no se activaron controles que cambian datos.
- En Música, el campo de búsqueda reserva 44 px y el botón de limpieza 44 × 44 px, con el icono visual compacto. El conjunto cabe sin overflow a 320/390/768/1280 CSS px.
- En el dashboard de Administración, selectores de rango, botón de icono, alternadores de gráfico, enlaces y acción “más” reservan al menos 44 px. Verificado en navegador a 320/390/768/1280 CSS px sin overflow; no se activaron acciones.
- En Sentimientos, acciones de ánimo alcanzan al menos 44 × 44 px; controles de estadísticas y navegación semanal tienen 44 px de alto. Verificado en navegador a 320/390/768/1280 CSS px sin overflow; no se cambiaron registros.
- En Perfil, los interruptores reservan un área activa de 52 × 44 px y conservan una pista visual de 32 px. Verificado en navegador a 320/390/768/1280 CSS px sin overflow; no se cambiaron preferencias.
- En Sorpresas, acciones de cabecera y tarjetas, pestañas y búsqueda reservan objetivos de al menos 44 px. Verificado a 320/390/768/1280 CSS px sin overflow; no se activaron acciones.
- En Galería, las pestañas compartidas de Rincón y la búsqueda de álbumes reservan 44 px. Verificado en navegador a 320/390/768/1280 CSS px sin overflow; no se abrieron álbumes.
- En Minecraft, volver, pestañas, Añadir mundo y menús de tarjeta reservan al menos 44 px. Verificado a 320/390/768/1280 CSS px sin overflow; no se abrieron mundos ni menús.
- En Memes, ordenar, menús de álbum y CTA reservan al menos 44 px. Verificado a 320/390/768/1280 CSS px sin overflow; no se abrieron álbumes.



## Auditoría pendiente

- Comparar usos reales de tokens con CSS heredado y alias antiguos sin hacer una sustitución masiva.
- Revisar el espacio y la coherencia visual del sistema completo; los tamaños de navegación mensual ya se unificaron, pero quedan controles de otras rutas por auditar.
- Revisar contraste y jerarquía en ambos temas, densidad móvil, focos visibles, tamaños táctiles y estados de controles; quedan controles de otras rutas por auditar.
- El barrido estable más reciente esperó el título esperado de cada pantalla: 23/23 rutas autenticadas incluidas montaron a 390 CSS px sin overflow horizontal. Esto solo confirma montaje y geometría, no controles ni flujos; login, rutas privadas/dinámicas y ubicación/mapa quedaron excluidas. Se registraron un TypeError (corregido en A-68, sin repetir Inicio tras el arreglo por el posible permiso de ubicación) y tres avisos de consola aún por clasificar.
- Inventariar botones, campos, menús, diálogos, hojas, errores y estados vacíos; identificar duplicados por comportamiento, no solo por apariencia.
- Definir por cada componente hallado: contrato, variantes justificadas y pantallas donde aparece.

## Reglas provisionales

- Reutilizar tokens existentes antes de crear nuevos.
- No cambiar una pantalla solo para uniformarla; conservar patrones específicos que respondan al contenido.
- No hacer migraciones masivas de variables ni agregar dependencias como parte de la auditoría.
- Estado de cada unificación: pendiente hasta que se haya implementado y verificado en navegador.

## Sistema permanente de trabajo

La metodología para mejorar pantallas de Tamp está en `.agents/skills/tamp-design/SKILL.md`. Sus referencias separan sistema visual, filosofía, experiencia nativa, animaciones, checklist de calidad y preferencias confirmadas. Esta Skill complementa los tokens y componentes existentes; no autoriza cambios de datos, permisos o funcionalidades fuera del alcance de una petición.
