# SPEC 08 — Juego Snake embebido

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.games`, `public.scores`, `getGameById`/`getGameScores` de `lib/queries.ts`. [[04-asteroids-game]] — reutiliza el patrón de Client Component montable (`createXGame(canvas, hooks)` + `destroy()`), las rutas literales `/juegos/<slug>` y `/juegos/<slug>/jugar`, la excepción de sesión en `proxy.ts` y el reinicio con `Espacio` desde el estado de game over. [[05-asteroids-scores]] — reutiliza el patrón de overlay HTML de guardado de nombre (estados `idle`/`saving`/`saved`/`error`, Enter para confirmar, sin botón aparte). [[06-tetris-game]] — reutiliza la RPC genérica `submit_game_score(p_game_id, p_player_name, p_score)` sin escribir SQL de escritura nueva, el patrón de renombrar una fila de catálogo existente y la estructura de tablero + panel lateral con HUD en JSX.
> **Fecha:** 2026-08-03
> **Objetivo:** Construir Snake como Client Component jugable en `/juegos/snake` y `/juegos/snake/jugar`, usando el spritesheet de frutas de `references/resources/snake-assets/` y la RPC genérica `submit_game_score` para el guardado anónimo de puntaje.

## Por qué existe esta spec

Es el primer juego de Arcade Vault que **no es un port**. Las specs 04, 06 y 07 tomaron un `game.js` completo y lo envolvieron en el patrón de componente montable; acá `references/resources/snake-assets/` trae únicamente `fruits.png` (spritesheet de 3790×442 con tres filas de frutas) y `sprites.js` (un atlas de 22 recortes de la fila pixel-art). No hay `game.js`, ni `index.html`, ni `CLAUDE.md`, ni `specs/` de origen: el motor se escribe desde cero.

Eso cambia dónde está el riesgo. En un port, el peligro es traicionar el comportamiento del original (la "mención de OVNI" de la SPEC 04, los bloques de 32×16 que en realidad eran 64×24 de la SPEC 07). Acá no hay original que traicionar, pero tampoco hay un `game.js` que ya haya resuelto las decisiones de diseño: reglas de choque, curva de velocidad, valor de cada fruta y el bug clásico del giro de 180° hay que decidirlos explícitamente y dejarlos escritos. Esta spec los fija antes de escribir una línea de código.

Además cierra la última fila de catálogo con portada ya diseñada (`cover-snake`) que todavía no lleva a ningún juego.

## Alcance

**Dentro:**

- Migración `supabase/migrations/0008_snake_game.sql`: borra las filas de `scores` con `game_id='serpentina'` (8 filas sembradas por la SPEC 03) y renombra la fila de catálogo a `id='snake'`, `title='SNAKE'`, con `long` nuevo. **No crea SQL de escritura nueva**: `submit_game_score` ya existe desde la SPEC 06 (verificado en `pg_proc`), así que esta spec solo la consume.
- `public/games/snake/fruits.png`: copia de `references/resources/snake-assets/fruits.png`, servida como `/games/snake/fruits.png`.
- `components/games/snake/sprites.ts`: port de `sprites.js` a `export const FRUIT_SPRITES: { x: number; y: number; w: number; h: number }[]`, **sin los nombres del atlas** (ver Riesgos: las etiquetas no coinciden con los sprites reales). Se elimina la asignación a `window.SPRITE_ATLAS` — el original dependía de un global de `<script>`.
- `components/games/SnakeGame.tsx`: Client Component con toda la lógica dentro de `createSnakeGame(canvas, hooks)`, que devuelve `{ destroy, restart }`. Reglas del juego:
  - Grilla `COLS = 20 × ROWS = 15` con `CELL = 40` → canvas fijo de 800×600, mismas dimensiones que Asteroids.
  - Bucle por `requestAnimationFrame` con acumulador de tiempo. Tick base 140 ms; cada nivel resta 8 ms con piso de 60 ms. Se sube de nivel cada 5 frutas comidas.
  - Dirección con **cola de entradas** (buffer de 2): las teclas encolan, el tick consume. Sin esto, pulsar ← y ↑ dentro de un mismo tick yendo hacia → produce un giro de 180° sobre el propio cuello.
  - **Choque contra la pared = muerte**, igual que morderse la cola. Ambos llaman `onGameOver(score)`.
  - Fruta normal: un recorte aleatorio de `FRUIT_SPRITES`, vale `10 × nivel` y agrega 1 segmento.
  - Fruta especial: cada 5 frutas normales aparece una con temporizador de ~6 s (parpadea en los últimos 2 s), vale `50 × nivel` y agrega 2 segmentos. Si expira, desaparece sin penalización.
  - Ninguna fruta se genera nunca sobre una celda ocupada por la serpiente.
  - El PNG se carga con `new Image()`; el primer `requestAnimationFrame` se dispara **dentro de `img.onload`**, y `destroy()` marca un flag `destroyed` que impide que un `onload` tardío arranque el bucle después del desmontaje.
  - Teclas: flechas y `WASD` para dirigir, `P` para pausar, `Espacio` para reiniciar desde game over. `e.preventDefault()` **solo** para flechas y `Space` — `WASD` y `P` no hacen scroll.
  - `destroy()` cancela el `rafId` y remueve `keydown`/`keyup`.
  - Hooks `onHudUpdate({ score, level, length })`, `onPauseChange(paused)`, `onGameOver(score)` y `onRestart()` desde el primer commit — no son especulativos, la SPEC 05 ya demostró que hacen falta enseguida.
  - HUD (`SCORE` / `LEVEL` / `LARGO`) renderizado como JSX en un panel lateral, no dibujado en canvas ni escrito con `getElementById`.
- Overlay HTML de pausa/game-over superpuesto al canvas (contenedor `position: relative`, overlay absoluto), **nunca dibujado dentro del canvas**. En game over incluye el `<input>` de nombre con `maxLength={16}`, guardado al presionar Enter, deshabilitado mientras guarda y "PUNTAJE GUARDADO" al terminar. El handler global de teclado retorna temprano si `document.activeElement instanceof HTMLInputElement`.
- `app/juegos/snake/page.tsx` (carpeta literal): `getGameById("snake")` + `getGameScores("snake")` renderizados con `components/GameDetail.tsx`, mismo patrón que `app/juegos/tetris/page.tsx`. Sin funciones nuevas en `lib/queries.ts`.
- `app/juegos/snake/jugar/page.tsx` (carpeta literal): página pública, link "← VOLVER" a `/juegos/snake` más `<SnakeGame />`.
- `app/juegos/snake/jugar/actions.ts`: Server Action `submitSnakeScore(playerName, score)` que llama `supabase.rpc("submit_game_score", { p_game_id: "snake", p_player_name: playerName, p_score: score })`.
- `proxy.ts`: `"snake"` agregado a `PUBLIC_GAMES` (la lista ya quedó refactorizada por la SPEC 06; es un elemento más).
- CSS nuevo y acotado al final de `app/globals.css` (`.av-snake-play`, `.snake-stage`, `.snake-board-wrap`, `.snake-canvas`, `.snake-panel`, `.snake-overlay*`), calcando la estructura del bloque `.tetris-*` y reutilizando `.asteroids-save-input` / `.asteroids-save-msg` / `.asteroids-save-error` sin duplicarlas.
- `lib/database.types.ts` regenerado con `generate_typescript_types`.

**Fuera de alcance (para specs futuras):**

- Antifraude (rate limiting, validación de plausibilidad más allá de `score >= 0`).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil — se mantiene fijo en 800×600, solo teclado.
- Sonidos y música.
- Arte de portada nuevo — se reutiliza `cover-snake` tal cual.
- Obstáculos, paredes internas, modos de juego alternativos o power-ups más allá de la fruta especial.
- Implementar la SPEC 07 (Arkanoid), que está `Approved` pero sin implementar. No se toca.

## Modelo de datos

No se agregan tablas ni funciones. La migración solo mueve datos:

```sql
-- 1. limpiar los puntajes de seed antes del rename (la FK no tiene ON UPDATE CASCADE)
delete from public.scores where game_id = 'serpentina';

-- 2. renombrar la fila de catálogo
update public.games set
  id    = 'snake',
  title = 'SNAKE',
  short = 'Crece sin morder tu propia cola.',
  long  = 'Una serpiente de neón recorre la grilla buscando fruta. Cada bocado la alarga y acelera el reloj; cada cinco, aparece una fruta especial que vale cinco veces más y se esfuma si tardás. La pared no perdona y tu propia cola tampoco.'
where id = 'serpentina';
```

`cat` (`ARCADE`), `cover` (`cover-snake`), `color` (`green`), `sort_order` (`2`) y `plays` (`9.1K`) no cambian: la portada ya fue diseñada para este juego y la categoría ya es correcta. `short` se conserva textual porque el texto sembrado ya describe el juego real.

La escritura de puntajes usa `public.submit_game_score(p_game_id, p_player_name, p_score)` tal como la dejó la SPEC 06: `security definer set search_path = ''`, valida que `p_game_id` exista en `public.games`, rechaza puntajes negativos, recorta el nombre a 16 caracteres y usa `ANÓNIMO` si queda vacío. La lectura usa `getGameScores("snake")`, que ya existe en `lib/queries.ts`.

## Plan de implementación

1. Aplicar la migración `0008_snake_game.sql`. Prueba: `execute_sql` confirma que `games` no tiene fila `'serpentina'` y sí `id='snake'` con `title='SNAKE'` y el `long` nuevo; `scores` no tiene ninguna fila `game_id='serpentina'`; `select public.submit_game_score('snake', 'TEST', 100)` inserta una fila y `select public.submit_game_score('serpentina', 'TEST', 100)` lanza excepción. `get_advisors` de tipo `security` no reporta hallazgos nuevos.
2. Regenerar `lib/database.types.ts` con `generate_typescript_types`. Prueba: `npx tsc --noEmit` sin errores nuevos.
3. Copiar `fruits.png` a `public/games/snake/` y portar el atlas a `components/games/snake/sprites.ts`. Prueba: recortar 3–4 entradas del array y verificarlas visualmente contra el PNG antes de fijarlo; toda entrada que caiga fuera del contenido real de la hoja se elimina del array.
4. Escribir `components/games/SnakeGame.tsx` completo (motor, HUD, overlay de pausa/game-over y guardado de puntaje). Prueba: `npx tsc --noEmit` y `npm run lint` sin errores; el componente compila aunque todavía no esté enrutado.
5. Crear `app/juegos/snake/page.tsx`, `app/juegos/snake/jugar/page.tsx` y `app/juegos/snake/jugar/actions.ts`, más el bloque CSS en `app/globals.css`. Prueba: ambas rutas responden 200 y `/juegos/snake/jugar` es jugable sin que las flechas ni Espacio scrolleen la página.
6. Agregar `"snake"` a `PUBLIC_GAMES` en `proxy.ts`. Prueba: en ventana privada `/juegos/snake/jugar` carga directo y `/juegos/gloton/jugar` sigue redirigiendo a `/auth`.
7. Verificación de punta a punta: jugar hasta morir, guardar con un nombre con espacios, ver el puntaje en `/juegos/snake` y en `/salon`, y confirmar que `/juegos` deja de mostrar `—` en la tarjeta de Snake.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] La fila `'serpentina'` ya no existe en `games`; existe una fila `id='snake'` con `title='SNAKE'`.
- [ ] `scores` no tiene ninguna fila con `game_id='serpentina'` inmediatamente después de la migración.
- [ ] `list_tables` no agrega ninguna tabla nueva y `pg_proc` no agrega ninguna función nueva (se reutiliza `submit_game_score`).
- [ ] `get_advisors` de tipo `security` no reporta hallazgos nuevos.
- [ ] Un `INSERT` directo en `scores` con la publishable key es rechazado por RLS (la RPC sigue siendo la única vía de escritura).
- [ ] `/juegos` muestra la tarjeta de Snake con "MEJOR PUNTUACIÓN: —" antes de la primera partida.
- [ ] `/juegos/snake` muestra la ficha del juego con la tabla de posiciones en estado vacío.
- [ ] `/juegos/snake/jugar` carga sin iniciar sesión (probado en ventana privada).
- [ ] Las flechas, `WASD`, `P` y `Espacio` controlan el juego sin hacer scroll de la página ni activar otros elementos.
- [ ] El juego es jugable de punta a punta: la serpiente crece al comer, el puntaje sube `10 × nivel` por fruta normal, se sube de nivel y acelera cada 5 frutas, la fruta especial aparece con temporizador, vale `50 × nivel` y expira sola si no se come.
- [ ] Chocar contra la pared termina la partida; morderse la propia cola también.
- [ ] Girar 180° en un solo tick es imposible: yendo hacia la derecha, pulsar ← y ↑ lo más rápido posible no mata a la serpiente.
- [ ] Ninguna fruta aparece nunca sobre una celda ocupada por el cuerpo de la serpiente.
- [ ] El sprite de la fruta se dibuja desde el primer frame (no hay un frame inicial con la fruta invisible).
- [ ] Salir de `/juegos/snake/jugar` y volver a entrar tres veces no duplica el bucle de animación ni acelera el tick.
- [ ] `/juegos/gloton/jugar` (u otro juego protegido) sigue redirigiendo a `/auth` sin sesión tras el cambio en `proxy.ts`.
- [ ] Escribir un nombre con espacios y presionar Enter guarda sin disparar el reinicio con `Espacio` ni otros efectos del listener global.
- [ ] Nombre vacío se guarda como `ANÓNIMO`; nombre de más de 16 caracteres se recorta a 16.
- [ ] `Espacio` reinicia la partida tanto si el puntaje se guardó como si no.
- [ ] `/juegos/snake` muestra el puntaje recién guardado; `/salon` muestra la misma partida en el ranking global.
- [ ] Guardar dos partidas seguidas crea dos filas independientes en `scores`, sin sobreescribir la anterior.

## Decisiones tomadas y descartadas

- **Sí:** renombrar `'serpentina'` → `'snake'` en vez de conservar el slug en español. Razón: decisión explícita del usuario; mismo precedente que `rocas`→`asteroids` (SPEC 04) y `caida`→`tetris` (SPEC 06). Cuesta los 8 puntajes de seed, que son datos ficticios.
- **Sí:** chocar contra la pared mata. Razón: decisión explícita del usuario; es el Snake clásico y da una curva de dificultad más honesta para un leaderboard que el wrap-around, donde la única forma de morir es la propia cola y las partidas se alargan indefinidamente.
- **Sí:** fruta normal (`10 × nivel`) más fruta especial con temporizador (`50 × nivel`) cada 5 frutas. Razón: decisión explícita del usuario; aprovecha las 22 frutas del spritesheet y crea picos de puntaje que hacen interesante la tabla de posiciones. Descartado: que todas las frutas valgan lo mismo.
- **Sí:** reskin a los tokens `--av-*` (fondo negro, grilla tenue con `--line`, serpiente en `--green` con glow, cabeza destacada) en vez del tablero de casillas verdes alternadas del juego del que salen los sprites. Razón: decisión explícita del usuario; mantiene la coherencia con Asteroids y Tetris, y las frutas pixel-art contrastan bien encima. Los sprites son lo único que se toma prestado del look original.
- **Sí:** reutilizar `cover-snake`. Razón: ya existe en `app/globals.css`, fue diseñada para este slug y no hace falta invocar `/frontend-design` para arte nuevo.
- **Sí:** reutilizar la RPC genérica `submit_game_score` en vez de crear una tabla `snake_scores`. Razón: ya existe desde la SPEC 06 — la propia SPEC 06 la creó para que los juegos siguientes no escribieran SQL de escritura; esta spec es el primer caso que cobra ese beneficio y no agrega ninguna función a `lib/queries.ts`.
- **Sí:** `Espacio` reinicia desde game over (patrón de Asteroids), no un botón "Reiniciar" (patrón de Tetris). Razón: `Espacio` no tiene ninguna función mientras se juega a Snake, así que no hay choque de significado — que era exactamente la razón por la que Tetris conservó su botón.
- **Sí:** descartar los nombres del atlas y quedarse solo con las coordenadas. Razón: las etiquetas de `sprites.js` no coinciden con los sprites reales de la hoja (ver Riesgos) y el juego no necesita saber qué fruta es cada recorte. Arrastrar un mapa de nombres incorrecto sería exactamente el tipo de documentación engañosa contra la que advirtieron las specs 04 y 07.
- **No:** guardar datos extra de la partida (nivel alcanzado, largo final) — se guarda solo el puntaje, mismo recorte que las specs 05 y 06.
- **No:** soporte táctil, canvas responsive, sonidos ni obstáculos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| **Los nombres del atlas no describen los sprites que apuntan.** `sprites.js` etiqueta `banana` el recorte `x=34`, pero en esa posición de la fila pixel-art hay una manzana, y el desfase respecto al contenido real crece hacia el final de la hoja (`grapes2`, `pineapple` y `melon` apuntan más allá del último sprite dibujado). Usar los nombres produciría un juego que dice "banana" y muestra otra cosa, o recuadros vacíos. | `FRUIT_SPRITES` es un array anónimo de rectángulos y el juego elige un índice al azar: los nombres no se portan. En el paso 3 se recortan 3–4 entradas y se verifican visualmente contra el PNG; las que caigan fuera del contenido real se eliminan del array. La fruta especial se elige por índice verificado, nunca por nombre. |
| El PNG carga de forma asíncrona: si el primer `requestAnimationFrame` corre antes del `onload`, la primera fruta se dibuja vacía; si el `onload` llega después de desmontar el componente, queda un bucle huérfano corriendo sobre un canvas desconectado. | El bucle arranca **dentro** de `img.onload`, y `destroy()` marca `destroyed = true` para que un `onload` tardío no arranque nada. |
| Estado mutable a nivel de módulo duplicaría el bucle de animación con StrictMode, HMR o navegación de ida y vuelta — el mismo problema que las specs 04 y 06 ya documentaron. | Todo vive dentro del cierre `createSnakeGame(canvas, hooks)`; solo `COLS`, `ROWS`, `CELL` y `FRUIT_SPRITES` quedan a nivel de módulo, y son inmutables. `destroy()` cancela el `rafId` y remueve los listeners. |
| El listener global de teclado captura `Espacio` para reiniciar sin importar dónde esté el foco: escribir un nombre con espacios en el input de guardado reiniciaría la partida antes de guardar. Riesgo ya verificado en la SPEC 05. | El handler global retorna temprano si `document.activeElement instanceof HTMLInputElement`, igual que en `AsteroidsGame.tsx` y `TetrisGame.tsx`. Se prueba a mano con un nombre con espacios antes de cerrar el paso. |
| El giro de 180° dentro de un mismo tick es el bug clásico de Snake: dos teclas leídas antes de que el tick consuma la primera hacen que la serpiente se muerda el cuello, y se lee como un bug del juego, no como un error del jugador. | Cola de direcciones con buffer de 2: la tecla encola, el tick consume, y cada entrada se valida contra la dirección efectivamente aplicada en el tick anterior, no contra la última tecla pulsada. |
| Cambiar el `id` de una fila de `games` referenciada por `scores.game_id` (FK sin `ON UPDATE CASCADE`) falla si quedan filas dependientes. | La migración borra primero las filas de `scores` con `game_id='serpentina'` y después renombra, igual que hicieron las migraciones `0004` y `0006`. |
| Escribir un juego desde cero (y no portarlo) deja sin referencia externa las decisiones de balance: velocidad, valor de la fruta especial y tamaño de la grilla. Si quedan solo en el código, la próxima spec no sabrá qué fue deliberado. | Todos los números concretos (grilla `20×15`, `CELL 40`, tick 140 ms → 60 ms, `−8 ms` por nivel, nivel cada 5 frutas, `10×`/`50×` nivel, temporizador de 6 s) quedan escritos en el Alcance de esta spec y como constantes con nombre en el componente. |
| El sitio de origen de los sprites es Google Snake vía spriters-resource; su tablero de casillas verdes no pertenece al sistema `--av-*`. | Solo se toman los recortes de fruta. Nada del look original se porta: ni paleta, ni reset de CSS, ni fondo de tablero. |

## Qué **no** está en esta spec

- Antifraude (rate limiting, validación de plausibilidad).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil.
- Sonidos y música.
- Arte de portada nuevo.
- Obstáculos, paredes internas, modos alternativos o power-ups adicionales.
- Implementar la SPEC 07 (Arkanoid) ni ningún otro juego.

Cada uno de estos puntos, si se implementa, va en su propia spec.
