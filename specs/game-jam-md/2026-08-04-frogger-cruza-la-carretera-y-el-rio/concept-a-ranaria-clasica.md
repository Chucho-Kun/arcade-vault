# GAME JAM — Ranaria Clásica

> **Status:** Draft
> **Origen:** game-jam · tema: "Frogger: cruza la carretera y el río sin hacerte papilla"
> **Date:** 2026-08-04
> **Objective:** Clonar el Frogger clásico como Client Component en `/juegos/ranaria`: saltos discretos por grilla a través de un carril de tráfico y un río de troncos/tortugas hasta llenar 5 huecos de meta, con vidas y un reloj por vida.

## Scope

**In:**

- Tablero de grilla `13 cols × 13 rows`, celda `44px` → canvas fijo de `572×572`. Fila 0 = meta (arriba), fila 12 = salida (abajo), columna 6 = posición inicial de la rana.
- Distribución de filas de arriba a abajo: fila 0 meta (5 huecos), filas 1–5 río (troncos y tortugas), fila 6 mediana segura, filas 7–11 carretera (5 carriles de tráfico), fila 12 salida segura.
- Movimiento **discreto por grilla**: cada pulsación de flecha/`WASD` mueve exactamente una celda, sin repetición automática por mantener presionada la tecla (debounce en `keydown`, no en el loop de render). `Espacio` reinicia desde game over.
- Carriles de tráfico: vehículos con velocidad y dirección fijas por carril, ancho variable (`1`–`2` celdas), *wraparound* al salir del canvas. Colisión = rectángulo del vehículo solapa la celda de la rana → pierde una vida.
- Carriles de río: troncos y tortugas se desplazan igual que los vehículos; la rana debe pararse sobre uno y se mueve solidaria a su velocidad. Si la fila de río bajo la rana no tiene ningún tronco/tortuga debajo, o la tortuga está "buceando" (ciclo de 4s visible + 1.5s sumergida con parpadeo de aviso en el último segundo), la rana se ahoga → pierde una vida.
- Reloj de `30s` por vida; llegar a `0` mata a la rana igual que un choque. Al perder una vida, la rana vuelve a la fila de salida (columna 6) y el reloj se reinicia a 30s; los huecos de meta ya llenados en ese nivel se conservan.
- 5 huecos de meta en la fila 0. Llenar los 5 completa el nivel: sube `level`, aumenta la velocidad de todos los carriles (+`0.3px/frame` por nivel), reinicia los 5 huecos vacíos y el reloj, conserva `score` y `lives`.
- Puntaje: `+10` por cada fila nueva avanzada (no retrocedida, no repetida en la misma vida), `+50` por cada hueco de meta llenado, `+ (timeLeft × 10)` de bonus al llenar un hueco, `+1000` al completar el nivel (los 5 huecos llenos).
- 3 vidas iniciales. Game over al perder la tercera vida (choque, ahogo o timeout) → `onGameOver(score)`.
- HUD lateral en JSX (no en canvas): `SCORE`, `VIDAS` (iconos de rana), `NIVEL`, `TIEMPO` (barra que se vacía).
- Overlay HTML de pausa/game-over superpuesto al canvas, mismo patrón que Snake/Tetris/Asteroids: input de nombre (`maxLength=16`), estados `idle/saving/saved/error`, Enter para guardar, handler global de teclado que ignora inputs con foco.
- Reutiliza la fila de catálogo `id='ranaria'` ya sembrada (`title='RANARIA'`, categoría `ARCADE`, cover `cover-ranaria` si existe, `short='Cruza la autopista de pixeles.'`) — **sin renombrar el `id`**, a diferencia de los ports anteriores, porque `ranaria` ya es el slug de clon final, no una traducción pendiente.
- Rutas `app/juegos/ranaria/page.tsx`, `app/juegos/ranaria/jugar/page.tsx`, `app/juegos/ranaria/jugar/actions.ts` (Server Action `submitRanariaScore` sobre la RPC genérica `submit_game_score`), `"ranaria"` agregado a `PUBLIC_GAMES` en `proxy.ts`.
- Migración `supabase/migrations/0009_ranaria_game.sql` (número exacto depende de qué spec aterrice primero entre esta y la 07-arkanoid, todavía sin migración propia): solo actualiza `long` de la fila `ranaria` con una descripción real del juego; no toca `id`, `cat`, `cover`, `color` ni `sort_order`.

**Out of scope (for future specs):**

- Rondas bonus de "rana bebé" (el minijuego clásico de escoltar crías) — ver concepto C de este mismo jam para una variante con mecánica de escolta.
- Power-ups, obstáculos extra (serpientes, cocodrilos) más allá de tráfico/troncos/tortugas.
- Dificultad procedural infinita — ver concepto B de este jam.
- Sonido y música.
- Soporte táctil o canvas responsive.
- Arte de portada nuevo: si `cover-ranaria` no existe todavía en `app/globals.css`, se resuelve con `/frontend-design` en la spec real, no aquí.

## Data model

```js
// Tablero: origen arriba-izquierda, fila 0 = meta, fila 12 = salida.
const BOARD = { cols: 13, rows: 13, cell: 44 };

const state = {
  frog: { col: 6, row: 12, alive: true, ridingId: null },
  lanes: [
    { row: 0, type: "goal", homes: [
      { col: 1, filled: false }, { col: 4, filled: false }, { col: 6, filled: false },
      { col: 8, filled: false }, { col: 11, filled: false },
    ] },
    { row: 1, type: "river", dir: 1, speed: 1.0, items: [/* { id, col, width, kind: "log"|"turtle", diveTimer } */] },
    // filas 2-5: más río, patrones de velocidad/dirección alternados
    { row: 6, type: "safe" },
    // filas 7-11: carretera, alternando dir 1/-1 y speed creciente
    { row: 12, type: "safe" },
  ],
  lives: 3,
  timeLeft: 30,
  timeLimit: 30,
  score: 0,
  level: 1,
  rowsVisitedThisLife: new Set([12]), // para no puntuar dos veces la misma fila
};
```

Convenciones: coordenadas en celdas de grilla para la rana, en píxeles/frame para vehículos y troncos. `dir` es `1` (derecha) o `-1` (izquierda). `speed` se multiplica por `1 + 0.3*(level-1)`.

## Implementation plan

1. Migración `0009_ranaria_game.sql`: actualiza solo `long` de `games` donde `id='ranaria'`. Prueba: `execute_sql` confirma el nuevo texto; `id`, `cat`, `sort_order` sin cambios.
2. `components/games/ranaria/board.ts`: definición estática de `BOARD` y la disposición inicial de las 13 filas (tipo, velocidad, dirección, densidad de vehículos/troncos por fila). Prueba: módulo importable sin dependencias de React.
3. `components/games/RanariaGame.tsx`: `createRanariaGame(canvas, hooks)` con el bucle de animación, movimiento discreto por grilla, colisión de tráfico, física de río (incluida la lógica de buceo de tortugas), reloj por vida, huecos de meta y transición de nivel. Prueba: `npx tsc --noEmit` y `npm run lint` sin errores; componente compila sin estar enrutado.
4. Overlay HTML de pausa/game-over + guardado de nombre, calcando el patrón de `SnakeGame.tsx`. Prueba manual: nombre con espacios no dispara reinicio antes de guardar.
5. `app/juegos/ranaria/page.tsx`, `app/juegos/ranaria/jugar/page.tsx`, `app/juegos/ranaria/jugar/actions.ts`, bloque CSS `.ranaria-*` en `app/globals.css`. Prueba: ambas rutas responden 200; jugar no scrollea la página.
6. Agregar `"ranaria"` a `PUBLIC_GAMES` en `proxy.ts`. Prueba: en ventana privada, `/juegos/ranaria/jugar` carga directo.
7. Verificación de punta a punta: completar un nivel (5 huecos), perder las 3 vidas, guardar puntaje, verlo en `/juegos/ranaria` y `/salon`.

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] Cada pulsación de flecha mueve la rana exactamente una celda; mantener la tecla presionada no repite el movimiento automáticamente.
- [ ] Un vehículo que solapa la celda de la rana la mata (pierde una vida) y la reinicia en la fila 12, columna 6.
- [ ] Pararse en una fila de río sin ningún tronco/tortuga debajo mata a la rana por ahogo.
- [ ] Una tortuga sumergida (dentro de su ciclo de buceo) no sostiene a la rana; el último segundo antes de sumergirse parpadea como aviso visual.
- [ ] El reloj llega a 0 y mata a la rana igual que un choque, sin excepción.
- [ ] Llenar los 5 huecos de meta sube de nivel, aumenta la velocidad de todos los carriles y reinicia los huecos vacíos sin resetear `score` ni `lives`.
- [ ] El puntaje sube exactamente `+10` por cada fila nueva alcanzada (no se otorga de nuevo si la rana retrocede y vuelve a pisar la misma fila en la misma vida).
- [ ] Llenar un hueco de meta suma `+50` más `timeLeft × 10` de bonus, visible de inmediato en el HUD.
- [ ] Perder la tercera vida dispara `onGameOver(score)` y muestra el overlay de guardado de nombre.
- [ ] `/juegos/ranaria/jugar` carga sin sesión iniciada (ventana privada).
- [ ] Guardar puntaje crea una fila nueva en `scores` con `game_id='ranaria'`, visible en `/juegos/ranaria` y `/salon`.

## Decisions

- **Sí:** reutilizar la fila de catálogo `id='ranaria'` sin renombrarla. Razón: a diferencia de `serpentina`→`snake`, `rocas`→`asteroids` o `caida`→`tetris`, `ranaria` ya es el nombre de clon definitivo (no una traducción pendiente ni un placeholder), y su `short` ya describe exactamente este juego.
- **Sí:** choque contra vehículo, ahogo y timeout matan por igual (pierde una vida, no termina la partida de inmediato). Razón: es el comportamiento del Frogger original y da 3 oportunidades reales antes del game over, coherente con el "vidas" ya usado como concepto en otros arcades clásicos aunque sea la primera vez que se implementa en Arcade Vault.
- **Sí:** perder una vida conserva los huecos de meta ya llenados en el nivel. Razón: es el comportamiento clásico; resetear los huecos también penalizaría doble un solo error y volvería el juego frustrante para un leaderboard pensado en partidas cortas.
- **No:** rondas bonus de rana bebé. Razón: agrega una mecánica de escolta completa (ver concepto C); mantenerla fuera deja este concepto como el clon fiel más simple de portar.
- **No:** dificultad procedural infinita. Razón: ese es exactamente el pitch del concepto B; mezclar ambos en un solo concepto perdería el propósito de "mecánicas distintas" del jam.
- **Sí:** movimiento discreto por grilla en vez de movimiento continuo por píxeles (como Snake). Razón: es la mecánica definitoria de Frogger — perderla lo convertiría en otro juego.

## Risks

| Risk | Mitigation |
| --- | --- |
| La física de "montar" un tronco (la rana se mueve solidaria a su velocidad) puede empujar a la rana fuera de la grilla visible sin que el jugador la mueva activamente. | La rana muere si su posición efectiva (columna + desplazamiento del tronco) sale de `[0, cols-1]`; se prueba explícitamente en el paso 3 parándose en el extremo de un tronco cerca del borde. |
| El ciclo de buceo de las tortugas es fácil de implementar mal (el parpadeo de aviso no coincide con el momento real de la sumersión). | El estado `diveTimer` es la única fuente de verdad para dibujo y colisión — no hay temporizador visual separado del temporizador de colisión. |
| No existe todavía `cover-ranaria` confirmado en `app/globals.css` (solo la fila de catálogo en Supabase). | Se marca explícitamente como out of scope; si falta, la spec real que promueva este concepto debe invocar `/frontend-design` antes del paso de rutas. |

## What is **not** in this spec

- Rondas bonus de rana bebé / mecánica de escolta.
- Power-ups, cocodrilos, serpientes u otros obstáculos no descritos arriba.
- Dificultad procedural infinita o modo endless.
- Sonido, música, soporte táctil, canvas responsive.
- Arte de portada nuevo.

Cada uno de estos, si se implementa, va en su propia spec.
