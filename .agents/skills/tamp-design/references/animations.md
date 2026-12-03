# Animación y movimiento

## Criterios

Una animación debe explicar un cambio, confirmar una acción o dar continuidad espacial. Si no hace ninguna de esas cosas, elimínala. Las acciones frecuentes deben responder de inmediato; las experiencias especiales pueden ser más elaboradas si el contenido lo justifica.

## Patrones

- Entrada: opacidad y desplazamiento corto, escalonado con moderación.
- Hover/foco: realce sutil de borde, superficie o elevación.
- Press: escala muy pequeña o cambio de superficie.
- Navegación: transición breve que conserve orientación.
- Ambiental: movimiento lento, discreto y pausado con reduced motion.

## Open When

La apertura especial de Open When es una excepción confirmada: puede durar 5,8 segundos en la primera apertura porque representa una experiencia física. Debe poder cancelarse o saltarse, tener una variante breve para cartas ya abiertas y marcar la lectura solo cuando corresponda. Nunca debe bloquear la navegación ni ejecutarse igual con movimiento reducido.

## Implementación

Usa los tokens de duración existentes, `transform` y `opacity` cuando sea posible. Limpia listeners, timers y animaciones al desmontar o retroceder. Verifica fallback cuando `Element.animate` no esté disponible si la interacción depende de ello.

