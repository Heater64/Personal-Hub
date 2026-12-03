# Checklist de calidad UX/UI

## Antes de editar

- [ ] Se leyó la documentación global y específica de la sección.
- [ ] Se inspeccionaron ruta, estado, permisos, datos y componentes compartidos.
- [ ] Se observó la pantalla real y se anotó qué debe conservarse.

## Implementación

- [ ] El cambio está limitado al alcance solicitado.
- [ ] Reutiliza tokens y componentes existentes.
- [ ] No inventa datos ni modifica permisos.
- [ ] Mobile-first, sin overflow horizontal.
- [ ] Estados vacío, carga, error y éxito considerados cuando aplican.
- [ ] Foco, teclado, nombres accesibles y objetivos táctiles correctos.
- [ ] Reduced motion y rendimiento considerados.

## Verificación

- [ ] Móvil estrecho y móvil amplio.
- [ ] Tablet y escritorio.
- [ ] Tema claro y oscuro si existen.
- [ ] Roles y estados relevantes sin escribir datos personales.
- [ ] Navegación y consola revisadas.
- [ ] `npm test`, `npm run build` y lint ejecutados para cambios implementados.
- [ ] `git diff --check` limpio.
- [ ] Limitaciones documentadas como pendientes, parciales o bloqueadas.

