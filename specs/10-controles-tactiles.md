# SPEC 10 — Controles táctiles para Asteroids y Tetris

> **Estado:** Implemented
> **Depende de:** [[04-asteroids-game]] — el motor `createAsteroidsGame(canvas, hooks)` y su mapa de teclas (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`Space`). [[06-tetris-game]] — el motor `createTetrisGame` y su mapa de teclas (`ArrowLeft`/`ArrowRight`/`ArrowDown`/`ArrowUp`/`KeyX`/`Space`/`KeyP`).
> **Fecha:** 2026-08-04
> **Objetivo:** Agregar un D-pad y botones de acción táctiles superpuestos al canvas, más un canvas escalado por CSS, para que Asteroids y Tetris sean jugables en pantallas táctiles sin modificar la lógica de ninguno de los dos motores.

## Por qué existe esta spec

Las specs 06, 08 y 09 dejaron explícitamente "soporte táctil / canvas responsive" fuera de alcance. Los tres motores con lógica escrita (`AsteroidsGame.tsx`, `TetrisGame.tsx`, `SnakeGame.tsx`) usan canvas de tamaño fijo en píxeles y controles solo de teclado (`window.addEventListener("keydown", ...)`), sin ningún manejo de eventos `touch*`. Esta spec cierra esa deuda para los dos juegos que hoy están enrutados y son jugables en producción: Asteroids y Tetris.

## Alcance

**Dentro:**

- `press(code: string)` / `release(code: string)` agregados al objeto que devuelve `createAsteroidsGame` (`components/games/AsteroidsGame.tsx`) y `createTetrisGame` (`components/games/TetrisGame.tsx`), escribiendo directamente sobre el mismo `keys`/`justPressed` interno que ya alimenta `handleKeyDown`/`handleKeyUp`. Sin bifurcar reglas de juego para táctil.
- `components/games/TouchControls.tsx`: componente de presentación puro (sin lógica de juego), recibe `{ onPress(code), onRelease(code), dpad: {up?,down?,left?,right?}, actions: {code,label}[] }` y renderiza un D-pad + botones de acción con `touchstart`/`touchend`/`touchcancel`.
- Se monta `<TouchControls>` dentro de `.asteroids-stage` (config: D-pad `left/right/up` → `ArrowLeft/ArrowRight/ArrowUp`, 1 botón acción `Space` "DISPARAR") y dentro de `.tetris-board-wrap` (config: D-pad `left/right/down/up` → `ArrowLeft/ArrowRight/ArrowDown/ArrowUp`, 2 botones acción `Space` "CAÍDA" y `KeyP` "PAUSA").
- CSS nuevo en `app/globals.css`: overlay absoluto (esquina inferior-izq D-pad, inferior-der acciones) dentro de `.asteroids-stage`/`.tetris-board-wrap` (ya `position: relative`), oculto por defecto y mostrado solo con `@media (hover: none) and (pointer: coarse)`.
- CSS de canvas responsive: `.asteroids-canvas`, `.tetris-canvas` pasan a `max-width: 100%; height: auto;` dentro de un wrapper con `width: min(<ancho-original>px, 100vw - 32px)`, preservando el aspect ratio y la resolución interna del canvas (sin tocar `COLS`/`ROWS`/`CELL`/`W`/`H` de ningún motor).
- Tocar el botón de acción en la pantalla de game over dispara el mismo restart que `Space` en teclado (gratis, porque `press("Space")` alimenta el mismo estado).

**Fuera de alcance (para specs futuras):**

- Snake, Ranaria, Arkanoid — heredan el patrón cuando se implementen/enrutan.
- Gestos swipe/drag.
- Agregar pausa a Asteroids (hoy no tiene estado `paused`; agregarlo es una decisión de gameplay nueva, no de input).
- Sonido/haptic feedback en los botones táctiles.
- Rediseño visual del HUD existente (`SCORE`/`NIVEL` dibujado en canvas) — se mantiene igual.

## Modelo de datos

No se agregan tablas ni funciones de Supabase. Se agrega una estructura de configuración de UI, sin persistencia:

```ts
type TouchControlConfig = {
  dpad: { up?: string; down?: string; left?: string; right?: string };
  actions: { code: string; label: string }[];
};
```

`code` son los mismos strings de `KeyboardEvent.code` que ya usa cada motor (`"ArrowLeft"`, `"Space"`, `"KeyP"`, etc.) — no se inventa un vocabulario nuevo.

## Plan de implementación

1. Agregar `press`/`release` al valor de retorno de `createAsteroidsGame`. Prueba: desde la consola del navegador, llamar `game.press("Space")` dispara una bala igual que `Space` en teclado.
2. Agregar `press`/`release` al valor de retorno de `createTetrisGame`. Prueba: `game.press("KeyP")` alterna pausa igual que `KeyP` en teclado.
3. Crear `components/games/TouchControls.tsx` (D-pad + botones de acción, sin lógica de juego). Prueba: `npx tsc --noEmit` sin errores; componente renderiza aislado con props de ejemplo.
4. Montar `<TouchControls>` en `AsteroidsGame.tsx` y `TetrisGame.tsx` con sus respectivas configs, conectado a `press`/`release`. Prueba: en emulación táctil de Chrome DevTools, mantener el botón izquierdo rota la nave/mueve la pieza de forma continua.
5. CSS: overlay `pointer: coarse` + canvas responsive en `app/globals.css`. Prueba: viewport 375px sin scroll horizontal en ninguno de los dos juegos; en desktop con mouse el overlay no se renderiza.
6. Verificación de punta a punta en emulación táctil: completar una partida de Asteroids y una de Tetris solo con los controles táctiles, sin tocar teclado; confirmar que el teclado sigue funcionando igual que antes en ambos.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] En un viewport de 375px de ancho, ambos canvas se ven completos sin scroll horizontal.
- [ ] Con `pointer: coarse` emulado, el D-pad y los botones de acción se ven superpuestos en la esquina inferior del canvas en ambos juegos.
- [ ] Con `pointer: fine` (mouse), los controles táctiles no se renderizan en ningún juego.
- [ ] Mantener presionado el botón izquierdo/derecho del D-pad en Asteroids rota la nave de forma continua; el botón arriba mantiene el empuje mientras se sostiene.
- [ ] Tocar el botón de disparo en Asteroids dispara una bala, igual que `Space` en teclado.
- [ ] En Tetris, el D-pad mueve/rota/baja la pieza igual que las flechas; el botón "CAÍDA" hace caída dura igual que `Space`; el botón "PAUSA" alterna pausa igual que `KeyP`.
- [ ] El teclado sigue controlando ambos juegos exactamente igual que antes (sin regresión).
- [ ] Tocar el botón de acción en la pantalla de game over reinicia la partida, igual que `Space` en teclado.

## Decisiones tomadas y descartadas

- **Sí:** solo Asteroids y Tetris en esta spec. Razón: son los únicos juegos jugables hoy; Snake/Ranaria/Arkanoid heredan el patrón en sus propias specs.
- **Sí:** botones táctiles alimentan el mismo `keys`/`justPressed` interno de cada motor vía `press`/`release`, en vez de una segunda rama de reglas de juego. Razón: cero divergencia de comportamiento entre teclado y táctil.
- **Sí:** overlay semi-transparente sobre el canvas (esquinas inferiores) en vez de barra de controles separada. Razón: aprovecha mejor el espacio vertical en un teléfono; es el patrón de la captura de referencia.
- **Sí:** canvas escalado por CSS (`max-width: 100%`), resolución interna sin cambios. Razón: cero riesgo sobre la lógica de juego de ningún motor.
- **Sí:** controles ocultos en desktop vía `@media (hover: none) and (pointer: coarse)`. Razón: en desktop el teclado ya es el control natural, un overlay permanente estorbaría.
- **No:** agregar pausa a Asteroids. Razón: es una decisión de gameplay nueva (no existe estado `paused` en el motor), fuera del alcance de "agregar input táctil".
- **No:** gestos swipe. Razón: decisión explícita del usuario — se usa el prototipo de D-pad + botones.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| iOS Safari dispara un evento `click` fantasma ~300ms después de `touchend`, pudiendo disparar la acción dos veces. | `TouchControls.tsx` usa solo `touchstart`/`touchend`/`touchcancel` con `preventDefault()`, sin `onClick` redundante en los mismos botones. |
| Multi-touch simultáneo (ej. sostener rotar y tocar disparar a la vez) puede perderse si se trackea un solo estado global de "touch actual" en vez de por `identifier`. | Cada botón registra sus propios listeners y responde solo a los toques que empiezan sobre él; no hay estado de touch compartido entre botones. |
| El overlay puede tapar asteroides/piezas cerca de las esquinas inferiores en pantallas muy chicas. | Opacidad reducida (~0.55) y tamaño moderado de los botones, dejando el centro del canvas libre. |

## Qué **no** está en esta spec

- Snake, Ranaria, Arkanoid.
- Gestos swipe/drag.
- Pausa nueva en Asteroids.
- Sonido/haptic feedback.
- Rediseño del HUD dibujado en canvas.

Cada uno, si se implementa, va en su propia spec.
