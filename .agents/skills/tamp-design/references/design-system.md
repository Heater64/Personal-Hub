# Sistema visual de Tamp

## Fuente de verdad

La fuente actual de tokens es `tamp/src/styles/design-tokens.css`. Antes de añadir un token, comprueba si existe uno semánticamente equivalente. Los alias históricos se mantienen por compatibilidad, pero el código nuevo debe preferir los nombres semánticos.

## Tokens base observados

- Espaciado: `--sp-2` a `--sp-64`.
- Radios: `--r-xs`, `--r-sm`, `--r-md`, `--r-lg`, `--r-xl`, `--r-full`.
- Tipografía: `--font-body`, `--font-ui`, `--font-display`; escala `--fs-caption` a `--fs-4xl`.
- Movimiento: `--dur-fast`, `--dur-normal`, `--dur-smooth`, `--dur-spring`, además de las variantes existentes.
- Superficies: `--surface-0` a `--surface-3`.
- Texto: `--text-primary`, `--text-secondary`, `--text-tertiary`, `--text-disabled`.
- Acentos y semánticos: `--accent`, `--accent-dim`, `--accent-pressed`, `--warm-amber`, `--warm-rose`, `--green`, `--red`, `--blue`, `--yellow`.
- Separadores y elevación: `--divider`, `--divider-strong`, `--elevation-1` a `--elevation-4`.

Los valores cambian con el tema y la paleta. No hardcodees colores si un token cubre el caso.

## Tipografía y jerarquía

Usa `--font-display` para títulos emocionales, frases y protagonistas; usa `--font-body` o `--font-ui` para labels, controles, formularios y datos. Mantén una jerarquía clara y limita el número de estilos por pantalla.

## Componentes compartidos observados

Antes de crear uno nuevo revisa `tamp/src/components/ui.js`, `PageHeader.js`, `states.js`, `Toast.js`, `MediaLightbox.js`, `BottomNav.js` y `Sidebar.js`. Reutiliza sus contratos cuando el patrón coincida; si no coincide, documenta la razón de la variante.

## Reglas de composición

- Un protagonista por pantalla.
- Superficies contenidas y radios consistentes; no conviertas cada bloque en una tarjeta.
- Usa aire para separar secciones y divisores solo cuando ayuden a leer.
- Las acciones principales deben destacar por jerarquía, no por decoración repetida.
- Toda interacción debe conservar foco visible y un objetivo táctil cómodo.

