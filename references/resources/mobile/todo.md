# mobile-porter — estado actual

> Este archivo describe el estado *ahora*, no un historial. Se reescribe en cada sesión.
> Historial de decisiones: `.claude/agents/mobile-porter-memory.md`.

## A. Pantallas de juego (canvas + input) vs. patrón de `specs/10-controles-tactiles.md`

| Juego | `press`/`release` en el engine | `TouchControls` montado | Canvas escalado por CSS | Gap a cerrar |
| --- | --- | --- | --- | --- |
| Asteroids | Sí (`AsteroidsGame.tsx:367,372`) | Sí (`AsteroidsGame.tsx:670`) | Sí (`.asteroids-canvas { max-width:100%; height:auto }`) | Ninguno — cumple spec 10 completo. |
| Tetris | Sí (`TetrisGame.tsx:365,370`) | Sí (`TetrisGame.tsx:438`) | Sí (`.tetris-canvas { max-width:100%; height:auto }`) | Ninguno — cumple spec 10 completo. |
| Snake | No | No | No (no existe ni una sola clase `.snake-*` en `app/globals.css`) | Hereda spec 10 completo: (1) agregar `press`/`release` a `createSnakeGame` escribiendo sobre el mismo estado que ya usa `handleKeyDown`; (2) montar `<TouchControls>` con D-pad `left/right/up/down` → flechas; (3) escribir el bloque `.snake-stage`/`.snake-board-wrap`/`.snake-canvas` en `app/globals.css` (hoy no existe ninguno — bloqueante incluso antes de tocar táctil, ya señalado por `skin-designer` como deuda de spec-08) con la misma regla `max-width:100%; height:auto`. |
| Arkanoid | N/D | N/D | N/D | No portado todavía (`spec 07`, sin ruta en `app/juegos/`) — auditar recién cuando `/juego-nuevo` lo traiga. |
| Ranaria | N/D | N/D | N/D | No implementado todavía (`spec 09`) — auditar recién cuando exista código. |

## B. Chrome del sitio (fuera del alcance de spec 10)

| Screen/componente | Regla mobile explícita | Hallazgo a 375px (revisión de código, no emulador) | Gap a cerrar |
| --- | --- | --- | --- |
| `Nav.tsx` / `.av-nav` | Sí — `@media (max-width: 840px)` colapsa links/coin-counter y muestra `.hamburger`; `Nav.tsx` tiene estado `open` real (no es solo CSS decorativo). | Ninguno detectado en el código. | Ninguno — ya resuelto. |
| `GameDetail.tsx` / `.av-detail` | Sí — `@media (max-width: 900px) { grid-template-columns: 1fr }`. | Sin revisar tap-targets de botones internos (queda para próxima pasada con emulador). | Bajo — confirmar tamaño de botones de acción en el detalle a 375px. |
| `GameCard`/`MiniGameCard` / `.mini-rail`, `.feature-grid` | Sí — breakpoints en 1100/980/720/600/520px reduciendo columnas de grid. | Sin revisar densidad de texto en tarjeta angosta. | Bajo — revisión visual pendiente (emulador), no bloqueante. |
| `app/salon/page.tsx` (podium, stats) | Sí — `.podium`, `.stats-inner`, `.stat-block`, `.activity-grid` todos tienen breakpoint propio (720–900px). | Sin revisar. | Bajo. |
| Auth (`app/auth/page.tsx`) | **No confirmado** — no se encontró ningún breakpoint específico para el formulario de auth en la búsqueda de `app/globals.css`; puede estar heredando layout de columna simple sin problema, o puede no haberse revisado nunca. | Riesgo clásico de Safari móvil: si algún `<input>` tiene `font-size` menor a 16px, iOS hace zoom automático al enfocar. No confirmado sin leer el CSS de inputs de auth en detalle. | Medio — próxima pasada: leer `app/auth/page.tsx` + su CSS y confirmar `font-size` de inputs ≥16px y que el layout no dependa de columnas fijas en px. |
| `app/juegos/page.tsx` (catálogo) | Comparte `.mini-rail`/grid con breakpoints ya listados arriba. | Sin revisar. | Bajo. |

## Próximo paso recomendado

1. **Prioridad alta:** extender el patrón de spec 10 a Snake — es el único juego routeado/con engine ya escrito (`components/games/SnakeGame.tsx`) que todavía no lo tiene, y a diferencia de Arkanoid/Ranaria no requiere portar nada nuevo primero. Sugerido como spec `11-controles-tactiles-snake.md` (o ampliar spec 10 con un anexo), reusando literalmente los pasos 1–2 del plan de implementación de spec 10 aplicados a `createSnakeGame`, más escribir el bloque `.snake-*` en `globals.css` que hoy no existe.
2. **Prioridad media:** verificar el formulario de auth en un viewport angosto (375px) — es el único flujo de sitio-chrome sin breakpoint confirmado y el único con inputs de formulario, que es donde vive el riesgo real de mobile Safari (zoom-on-focus).
3. **Prioridad baja:** pasada visual con emulador táctil de Chrome DevTools sobre `GameDetail`, `GameCard`/`MiniGameCard` y salón — el CSS ya tiene breakpoints, falta solo confirmar que no haya tap-targets pequeños o texto apretado.

No se encontró ningún caso de scroll horizontal a nivel de código (todo el grid/flex usa `1fr`/`repeat()`/`max-width:100%`), pero esto es una lectura estática de CSS, no una verificación en viewport real — sigue pendiente una pasada con emulador para el criterio de aceptación "sin scroll horizontal" que spec 10 sí verificó para Asteroids/Tetris pero que nunca se extendió al resto del sitio.
