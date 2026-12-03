# Experiencia nativa, responsive y Android

## Responsive

Diseña primero para 320–390 CSS px y comprueba al menos 768 y 1024 CSS px. Evita overflow horizontal, controles comprimidos y cabeceras que consuman una altura desproporcionada. En escritorio aprovecha el espacio sin convertir la pantalla en un dashboard.

## Interacción

- Mantén áreas táctiles de al menos 44×44px.
- Proporciona foco visible y nombres accesibles.
- Conserva el retroceso del router y el retroceso de Android.
- Usa bottom sheets para tareas contextuales cuando el patrón ya exista.
- Persiste preferencias de interfaz solo con el mecanismo compartido de la app.
- No actives permisos ni controles que cambien datos durante una auditoría visual.

## Rendimiento y movimiento

Prefiere transformaciones y opacidad para animaciones. Evita trabajo continuo en scroll, filtros costosos y efectos que consuman batería. Implementa `@media (prefers-reduced-motion: reduce)` y una transición corta o instantánea para estados frecuentes.

Una viewport de navegador valida geometría responsive; no equivale a una prueba táctil en un móvil físico. Declara esa limitación.

