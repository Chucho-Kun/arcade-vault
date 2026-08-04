# SPEC 09 — Juego Ranaria (Frogger) embebido

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.games`, `public.scores`, `getGameById`/`getGameScores` de `lib/queries.ts`, y la fila de catálogo `id='ranaria'` ya sembrada. [[04-asteroids-game]] — reutiliza el patrón de Client Component montable (`createXGame(canvas, hooks)` + `destroy()`), las rutas literales `/juegos/<slug>` y `/juegos/<slug>/jugar`, la excepción de sesión en `proxy.ts` y el reinicio con `Espacio` desde el estado de game over. [[05-asteroids-scores]] — reutiliza el patrón de overlay HTML de guardado de nombre (estados `idle`/`saving`/`saved`/`error`, Enter para confirmar, sin botón aparte). [[06-tetris-game]] — reutiliza la RPC genérica `submit_game_score(p_game_id, p_player_name, p_score)` sin escribir SQL de escritura nueva. [[08-snake-game]] — reutiliza el patrón de motor escrito desde cero (sin `game.js` de origen) y la estructura de HUD en JSX + overlay HTML.
> **Fecha:** 2026-08-04
> **Objetivo:** Construir Ranaria (clon fiel de Frogger) como Client Component jugable en `/juegos/ranaria` y `/juegos/ranaria/jugar`: saltos discretos por grilla a través de un carril de tráfico y un río de troncos/tortugas hasta llenar 5 huecos de meta, con vidas y un reloj por vida.

## Por qué existe esta spec

Origen: concepto A ("Ranaria Clásica") del game jam de tema Frogger, `specs/game-jam-md/2026-08-04-frogger-cruza-la-carretera-y-el-rio/concept-a-ranaria-clasica.md`. Se promueve tal cual sin cambios de mecánica; esta spec corrige dos datos que el concepto asumió sin verificar contra el repo real (ver Decisiones) y fija el resto del alcance.

Como Snake (SPEC 08), no es un port: no hay `game.js` de origen en `references/resources/started-games/` para Frogger. El motor se escribe desde cero, así que el riesgo está en dejar explícitas las reglas de colisión, la física de "montar" un tronco y el ciclo de buceo de las tortugas antes de escribir código — no en traicionar un original.

`ranaria` es la última fila de catálogo sembrada por la SPEC 03 que todavía no lleva a ningún juego jugable (`plays` fijo en `6.4K`, sin ninguna partida real).

## Alcance

**Dentro:**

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
- Overlay HTML de pausa/game-over superpuesto al canvas, mismo patrón que Snake/Tetris/Asteroids: input de nombre (`maxLength=16`), estados `idle/saving/saved/error`, Enter para guardar, handler global de teclado que retorna temprano si `document.activeElement instanceof HTMLInputElement`.
- Migración `supabase/migrations/0009_ranaria_game.sql`: borra las filas de `scores` con `game_id='ranaria'` sembradas por la SPEC 03 (1 fila ficticia, `18900`), mismo motivo que las specs 04, 06 y 08 — un leaderboard real no debe mezclar puntajes ficticios. **No renombra el `id`** ni toca `title`, `short`, `long`, `cat`, `cover`, `color`, `sort_order` ni `plays`: ya son correctos (ver Decisiones).
- `app/juegos/ranaria/page.tsx`, `app/juegos/ranaria/jugar/page.tsx`, `app/juegos/ranaria/jugar/actions.ts` (Server Action `submitRanariaScore` sobre la RPC genérica `submit_game_score`).
- `"ranaria"` agregado a `PUBLIC_GAMES` en `proxy.ts` (lista actual: `["asteroids", "tetris"]` — Snake todavía no fue agregada, spec 08 sigue en progreso; esta spec solo agrega `"ranaria"`, no toca el estado de `"snake"`).
- CSS nuevo y acotado al final de `app/globals.css` (`.av-ranaria-play`, `.ranaria-stage`, `.ranaria-board-wrap`, `.ranaria-canvas`, `.ranaria-panel`, `.ranaria-overlay*`), calcando la estructura del bloque `.snake-*` y reutilizando `.asteroids-save-input` / `.asteroids-save-msg` / `.asteroids-save-error` sin duplicarlas.

**Fuera de alcance (para specs futuras):**

- Rondas bonus de "rana bebé" (minijuego clásico de escoltar crías).
- Power-ups, obstáculos extra (serpientes, cocodrilos) más allá de tráfico/troncos/tortugas.
- Dificultad procedural infinita o modo endless.
- Sonido y música.
- Soporte táctil o canvas responsive.
- Arte de portada nuevo — se reutiliza `cover-rana`, que ya existe en `app/globals.css` (línea 509).
- Antifraude (rate limiting, validación de plausibilidad más allá de `score >= 0`).
- Exigir login para jugar o guardar puntaje.
- Implementar la SPEC 07 (Arkanoid) ni terminar de enrutar la SPEC 08 (Snake). No se toca.

## Modelo de datos

No se agregan tablas ni funciones. La migración solo borra datos de seed:

```sql
delete from public.scores where game_id = 'ranaria';
```

`id`, `title`, `short`, `long`, `cat`, `cover`, `color`, `sort_order` y `plays` de la fila `games` con `id='ranaria'` no cambian — ya son correctos:

```sql
-- fila existente (SPEC 03, sin modificar):
-- ('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.',
--  'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río.
--   Llega a los nenúfares antes de que se acabe el tiempo.',
--  'ARCADE', 'cover-rana', 'green', '6.4K', 6)
```

Estructura de estado del motor (dentro del cierre `createRanariaGame`, no a nivel de módulo salvo constantes):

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

La escritura de puntajes usa `public.submit_game_score(p_game_id, p_player_name, p_score)` tal como la dejó la SPEC 06. La lectura usa `getGameScores("ranaria")`, que ya existe en `lib/queries.ts`.

## Plan de implementación

1. Aplicar la migración `0009_ranaria_game.sql`. Prueba: `execute_sql` confirma que `scores` no tiene ninguna fila `game_id='ranaria'`; la fila `games` con `id='ranaria'` no cambió ningún campo. `get_advisors` de tipo `security` no reporta hallazgos nuevos.
2. `components/games/ranaria/board.ts`: definición estática de `BOARD` y la disposición inicial de las 13 filas (tipo, velocidad, dirección, densidad de vehículos/troncos por fila). Prueba: módulo importable sin dependencias de React.
3. `components/games/RanariaGame.tsx`: `createRanariaGame(canvas, hooks)` con el bucle de animación (`requestAnimationFrame`), movimiento discreto por grilla, colisión de tráfico, física de río (incluida la lógica de buceo de tortugas), reloj por vida, huecos de meta y transición de nivel. Hooks `onHudUpdate({ score, lives, level, timeLeft })`, `onPauseChange(paused)`, `onGameOver(score)`, `onRestart()`. `destroy()` cancela el `rafId` y remueve `keydown`/`keyup`. Prueba: `npx tsc --noEmit` y `npm run lint` sin errores; componente compila sin estar enrutado.
4. Overlay HTML de pausa/game-over + guardado de nombre, calcando `SnakeGame.tsx`. Prueba manual: nombre con espacios no dispara reinicio (`Espacio`) antes de guardar.
5. `app/juegos/ranaria/page.tsx`, `app/juegos/ranaria/jugar/page.tsx`, `app/juegos/ranaria/jugar/actions.ts`, bloque CSS `.ranaria-*` en `app/globals.css`. Prueba: ambas rutas responden 200; `/juegos/ranaria/jugar` no scrollea la página con flechas/`Espacio`.
6. Agregar `"ranaria"` a `PUBLIC_GAMES` en `proxy.ts`. Prueba: en ventana privada, `/juegos/ranaria/jugar` carga directo.
7. Verificación de punta a punta: completar un nivel (5 huecos), perder las 3 vidas, guardar puntaje, verlo en `/juegos/ranaria` y `/salon`.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] `scores` no tiene ninguna fila con `game_id='ranaria'` inmediatamente después de la migración; la fila `games` con `id='ranaria'` conserva `title`, `short`, `long`, `cat`, `cover`, `color`, `sort_order` y `plays` sin cambios.
- [ ] `get_advisors` de tipo `security` no reporta hallazgos nuevos.
- [ ] Cada pulsación de flecha/`WASD` mueve la rana exactamente una celda; mantener la tecla presionada no repite el movimiento automáticamente.
- [ ] Un vehículo que solapa la celda de la rana la mata (pierde una vida) y la reinicia en la fila 12, columna 6.
- [ ] Pararse en una fila de río sin ningún tronco/tortuga debajo mata a la rana por ahogo.
- [ ] Una tortuga sumergida (dentro de su ciclo de buceo) no sostiene a la rana; el último segundo antes de sumergirse parpadea como aviso visual.
- [ ] El reloj llega a 0 y mata a la rana igual que un choque, sin excepción.
- [ ] Llenar los 5 huecos de meta sube de nivel, aumenta la velocidad de todos los carriles y reinicia los huecos vacíos sin resetear `score` ni `lives`.
- [ ] El puntaje sube exactamente `+10` por cada fila nueva alcanzada (no se otorga de nuevo si la rana retrocede y vuelve a pisar la misma fila en la misma vida).
- [ ] Llenar un hueco de meta suma `+50` más `timeLeft × 10` de bonus, visible de inmediato en el HUD.
- [ ] Perder la tercera vida dispara `onGameOver(score)` y muestra el overlay de guardado de nombre.
- [ ] `/juegos/ranaria/jugar` carga sin sesión iniciada (ventana privada).
- [ ] `/juegos/ranaria` muestra la ficha del juego con la tabla de posiciones en estado vacío antes de la primera partida real.
- [ ] Guardar puntaje crea una fila nueva en `scores` con `game_id='ranaria'`, visible en `/juegos/ranaria` y `/salon`.
- [ ] Escribir un nombre con espacios y presionar Enter guarda sin disparar el reinicio con `Espacio`.
- [ ] Salir de `/juegos/ranaria/jugar` y volver a entrar tres veces no duplica el bucle de animación ni acelera el reloj.

## Decisiones tomadas y descartadas

- **Sí:** reutilizar la fila de catálogo `id='ranaria'` sin renombrarla. Razón: a diferencia de `serpentina`→`snake`, `rocas`→`asteroids` o `caida`→`tetris`, `ranaria` ya es el nombre de clon definitivo (no una traducción pendiente ni un placeholder), y su `short`/`long` ya describen exactamente este juego (verificado contra `supabase/migrations/0003_seed.sql`).
- **Corregido respecto al concepto A:** el cover real es `cover-rana` (confirmado en `app/globals.css:509`), no `cover-ranaria` como asumió el concepto sin verificar. No hace falta invocar `/frontend-design` — el arte ya existe.
- **Sí (nuevo respecto al concepto A):** la migración borra la fila ficticia de `scores` (`game_id='ranaria'`, `18900`) sembrada por la SPEC 03, aunque el `id` no se renombre. Razón: mismo criterio aplicado en las specs 04, 06 y 08 — un leaderboard real no debe arrancar con un puntaje inventado mezclado entre los reales. El concepto A no lo contemplaba porque asumía que solo haría falta tocar `long`.
- **Sí:** choque contra vehículo, ahogo y timeout matan por igual (pierde una vida, no termina la partida de inmediato). Razón: comportamiento del Frogger original; da 3 oportunidades reales antes del game over.
- **Sí:** perder una vida conserva los huecos de meta ya llenados en el nivel. Razón: comportamiento clásico; resetear los huecos penalizaría doble un solo error.
- **Sí:** movimiento discreto por grilla en vez de movimiento continuo por píxeles (como Snake). Razón: es la mecánica definitoria de Frogger — perderla lo convertiría en otro juego.
- **No:** rondas bonus de rana bebé, power-ups, obstáculos extra, dificultad procedural infinita, sonido, soporte táctil. Razón: mantener el alcance acotado a un clon fiel simple, como quedó documentado en el concepto A.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La física de "montar" un tronco (la rana se mueve solidaria a su velocidad) puede empujar a la rana fuera de la grilla visible sin que el jugador la mueva activamente. | La rana muere si su posición efectiva (columna + desplazamiento del tronco) sale de `[0, cols-1]`; se prueba explícitamente en el paso 3 parándose en el extremo de un tronco cerca del borde. |
| El ciclo de buceo de las tortugas es fácil de implementar mal (el parpadeo de aviso no coincide con el momento real de la sumersión). | El estado `diveTimer` es la única fuente de verdad para dibujo y colisión — no hay temporizador visual separado del temporizador de colisión. |
| Cambiar el alcance de la migración (de "renombrar + actualizar `long`" a "solo borrar seed") sin revisar el estado real de la fila `games` podría dejar datos ficticios mezclados con partidas reales, o tocar campos que no hacía falta tocar. | Verificado contra `supabase/migrations/0003_seed.sql` antes de escribir esta spec: la migración `0009` solo ejecuta el `delete` de scores; no hay `update` sobre `games`. |
| Estado mutable a nivel de módulo duplicaría el bucle de animación con StrictMode, HMR o navegación de ida y vuelta — mismo problema que las specs 04, 06 y 08 ya documentaron. | Todo vive dentro del cierre `createRanariaGame(canvas, hooks)`; solo `BOARD` y las constantes de layout quedan a nivel de módulo, y son inmutables. `destroy()` cancela el `rafId` y remueve los listeners. |
| El listener global de teclado captura `Espacio` para reiniciar sin importar dónde esté el foco: escribir un nombre con espacios en el input de guardado reiniciaría la partida antes de guardar. | El handler global retorna temprano si `document.activeElement instanceof HTMLInputElement`, igual que en `AsteroidsGame.tsx`, `TetrisGame.tsx` y `SnakeGame.tsx`. |

## Qué **no** está en esta spec

- Rondas bonus de rana bebé / mecánica de escolta.
- Power-ups, cocodrilos, serpientes u otros obstáculos no descritos arriba.
- Dificultad procedural infinita o modo endless.
- Sonido, música, soporte táctil, canvas responsive.
- Arte de portada nuevo.
- Antifraude, login obligatorio, edición/borrado de puntajes.
- Implementar la SPEC 07 (Arkanoid) ni terminar de enrutar la SPEC 08 (Snake).

Cada uno de estos, si se implementa, va en su propia spec.
