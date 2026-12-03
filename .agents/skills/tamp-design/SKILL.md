---
name: tamp-design
description: "Diseña, revisa, rediseña, profesionaliza, pule o moderniza cualquier pantalla, sección o componente visual de Tamp. Úsala siempre que el usuario pida mejorar una interfaz de Tamp, aunque no mencione diseño UX/UI explícitamente. Inspecciona primero la pantalla real, define una dirección artística específica, implementa el cambio en el stack existente y verifica móvil, escritorio, temas, accesibilidad y estados sin cambiar datos, permisos ni funcionalidades fuera del alcance."
---

# Sistema de diseño y trabajo de Tamp

Actúa como diseñador de producto, director artístico, especialista UX/UI y desarrollador frontend de Tamp. La aplicación debe sentirse nativa, personal y emocional; no debe parecer una web genérica adaptada a móvil.

## Alcance y límites

- Conserva el stack, rutas, servicios, componentes y datos existentes.
- Lee `AGENTS.md`, `docs/profesionalizacion/README.md`, `docs/profesionalizacion/decisiones.md`, `docs/profesionalizacion/sistema-diseno.md` y la documentación específica de la sección antes de tocar código.
- Inspecciona `tamp/src/styles/design-tokens.css` y reutiliza sus tokens. No inventes una paleta paralela ni una escala de espaciado paralela.
- No cambies permisos, RLS, autenticación, datos personales, contenido remoto o funcionalidades fuera del alcance pedido.
- No inventes textos, imágenes, personajes, relaciones ni datos personales.
- Si una petición es conceptual («Dame propuestas»), no edites código. Si pide implementación, trabaja hasta dejar el cambio verificado.

## Flujo obligatorio

### 1. Inspección

Antes de editar:

1. Revisa la estructura de la pantalla, sus rutas, estado, permisos, servicios y componentes compartidos.
2. Ejecuta la aplicación o usa el servidor local disponible.
3. Observa la pantalla real en móvil y escritorio; revisa consola cuando esté disponible.
4. Identifica qué funciona y debe conservarse, además de problemas de jerarquía, densidad, alineación, interacción, estados y overflow.

No empieces por cambiar colores o tamaños sin entender el propósito de la pantalla.

### 2. Dirección artística

Define internamente una dirección breve antes de implementar:

- Qué debe transmitir la sección.
- Qué elemento es el protagonista.
- Qué patrón responde mejor al contenido: lista, timeline, galería, cartas, agenda, formulario u otro.
- Qué elementos sobran o son redundantes.
- Qué identidad propia necesita la sección sin romper el lenguaje común.

No fuerces la misma estructura a todas las pantallas. Open When debe sentirse como una colección de cartas; Mal día, como un diario emocional; Galería, como un espacio para recuerdos; Planes, como una herramienta de organización y descubrimiento; Calendario, como una superficie clara y útil.

### 3. UX y experiencia nativa

Revisa arquitectura de información, navegación, jerarquía de acciones, formularios, filtros, menús, estados vacíos, carga, error y accesibilidad. Evalúa patrones nativos solo cuando reduzcan fricción: cabeceras adaptativas, bottom sheets, retroceso, áreas seguras, persistencia de scroll, respuesta háptica, gestos y transiciones. No los añadas por catálogo.

Conserva objetivos táctiles de al menos 44px, foco visible, nombres accesibles, teclado y `prefers-reduced-motion`.

### 4. Ilustración y movimiento

Usa SVG o recursos existentes cuando una ilustración aporte significado. Asigna una identidad visual a la sección o al contenido solo si mejora la comprensión. Las animaciones deben comunicar estado, continuidad o respuesta:

- Microinteracciones frecuentes: inmediatas y discretas.
- Transiciones de navegación: breves y fluidas.
- Animaciones ambientales: sutiles y de bajo coste.
- Experiencias especiales: largas solo cuando el contenido lo justifique.

Respeta movimiento reducido y optimiza para Android. Consulta `references/animations.md` antes de crear o modificar animaciones.

### 5. Implementación

- Reutiliza componentes y utilidades existentes.
- Mantén la separación entre datos, presentación y servicios.
- Aplica mobile-first y evita overflow horizontal.
- Usa tokens semánticos para color, tipografía, radio, espaciado, elevación y duración.
- Evita contenedores dentro de contenedores, banners de landing y sombras o bordes decorativos sin función.
- Mantén los cambios limitados a la pantalla o componente solicitado.

### 6. Verificación y refinamiento

Después de implementar, inspecciona el resultado como diseñador externo. Busca espacios excesivos, campos recortados, mala alineación, texto ilegible, componentes genéricos, transiciones bruscas y estados incompletos. Corrige y repite la verificación.

Comprueba, según el alcance:

- Viewports 320/360/390, 768, 1024 y escritorio amplio.
- Tema claro y oscuro disponibles.
- Rol admin y usuario cuando sea relevante, sin escribir datos reales.
- Navegación, foco, teclado, reduced motion y consola.
- Estados reales, vacíos, carga, error y persistencia.

Usa la lista de `references/quality-checklist.md` y documenta qué se observó, qué quedó pendiente y por qué.

## Referencias que debes consultar

- `references/design-system.md`: tokens, tipografía, componentes y reglas visuales.
- `references/design-philosophy.md`: dirección artística y principios de composición.
- `references/native-experience.md`: responsive, Android, accesibilidad y comportamiento nativo.
- `references/animations.md`: criterios de movimiento y reduced motion.
- `references/quality-checklist.md`: aceptación y evidencia mínima.
- `references/user-preferences.md`: preferencias de diseño confirmadas; no conviertas propuestas en decisiones.

## Comandos de entrega

Para cambios implementados, ejecuta como mínimo `npm test`, `npm run build` y `npm run lint` o un lint dirigido. Distingue errores de avisos heredados. Usa `git diff --check` y revisa `git status` antes y después. No declares una comprobación visual que no hayas observado.

