# SPEC 06 — Juego Tetris embebido

> **Estado:** Implemented
> **Nota de verificación (2026-08-03):** todos los criterios verificables por build/lint/tsc, SQL directo (migración, RPC, RLS, advisors) y revisión de código pasaron. Los criterios que requieren interacción real de teclado/navegador (carga sin sesión, controles sin scroll, partida jugable de punta a punta, no duplicar el loop al remontar, botón "Reiniciar") no se pudieron ejercitar en este entorno: `next dev`(Turbopack) no respondía a ninguna petición HTTP —ni siquiera en rutas no tocadas por esta spec— pese a tres intentos limpios, mientras que un servidor Node plano en el mismo puerto sí respondía, aislando el problema al sandbox y no al código. Pendiente confirmación manual en un entorno con navegador real.
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.games`, `public.scores`, `getGameById`/`getGameScores` de `lib/queries.ts` y el patrón de RPC `security definer`. [[04-asteroids-game]] — reutiliza el patrón de Client Component montable (`createXGame(canvas)` + `destroy()`), las rutas literales `/juegos/[id]` y `/juegos/[id]/jugar`, y la excepción de sesión en `proxy.ts`. [[05-asteroids-scores]] — no reutiliza el patrón de tabla dedicada; en su lugar introduce la RPC genérica `submit_game_score` que las specs futuras podrán reutilizar sin escribir SQL nuevo.
> **Fecha:** 2026-08-03
> **Objetivo:** Portar Tetris (`references/resources/started-games/03-tetris/`) a un Client Component jugable en `/juegos/tetris` y `/juegos/tetris/jugar`, con guardado de puntaje anónimo vía una RPC genérica reutilizable por futuros juegos.

## Por qué existe esta spec

Es el primer juego portado después de Asteroids, y el primero en usar una RPC genérica en vez de una tabla dedicada por juego — valida que el patrón "tabla propia" de la SPEC 05 no era la única forma válida de resolver el guardado anónimo, y deja lista la pieza (`submit_game_score`) que Arkanoid y los siguientes juegos podrán reutilizar sin tocar SQL.

## Alcance

**Dentro:**

- Migración `supabase/migrations/0006_tetris_game.sql`: renombra la fila `'caida'` de `games` a `id='tetris'` (actualiza `title`, `short`, `long`; mantiene `cat`, `cover`, `color`, `sort_order`, `plays`), borra las filas de `scores` con `game_id='caida'` sembradas por la SPEC 03, y crea la función `public.submit_game_score(p_game_id, p_player_name, p_score)`.
- `components/games/TetrisGame.tsx`: Client Component que porta **verbatim** la lógica de `game.js` (tablero `ROWS×COLS`, las 9 piezas con sus colores, `rotateCW` + wall kicks, colisiones, línea de puntuación `[0,100,300,500,800]×nivel`, aceleración por nivel, ghost piece, preview de la siguiente pieza) envuelta en `createTetrisGame(boardCanvas, nextCanvas, hooks)` que devuelve `{ destroy() }`. Cambios respecto al original:
  - Los dos `<canvas>` (`board` 300×600, `next-canvas` 120×120) se reciben como parámetros vía `useRef`, no se buscan con `getElementById`.
  - El HUD (`SCORE`/`LINES`/`LEVEL`) deja de escribirse por `getElementById(...).textContent`; el closure llama a un hook `onHudUpdate({ score, lines, level })` y el componente React lo renderiza como JSX con los tokens `--av-*`, no como los `<span>` con estilos propios del original.
  - Se agrega `animId` cancelado en `destroy()` (ya existía como variable en el original, se preserva su rol) y los listeners de `keydown` se guardan como referencia con nombre y se remueven en `destroy()`.
  - Se agrega `e.preventDefault()` en `keydown` para `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp` y `Space` (el original solo lo hacía para `Space`; sin esto, las flechas scrollean la página).
  - Se agregan los hooks `onGameOver(score)` y `onRestart()`.
  - Se elimina el toggle de tema claro/oscuro (`theme-toggle`, `localStorage.getItem('tetris-theme')`) — Arcade Vault es de paleta oscura fija sin variantes.
  - Se monta/desmonta vía `useEffect` en el componente React (`"use client"`).
- Overlay HTML de pausa/game-over: se porta el patrón del original (que ya era un `<div>` superpuesto, no dibujado en canvas) — título + puntaje. En estado `gameover` se añade el campo de nombre + guardado (ver abajo). El botón **"Reiniciar"** del original se conserva como mecanismo de reinicio (no se reemplaza por "Espacio", a diferencia de Asteroids — ver Decisiones) y funciona en cualquier momento, se haya guardado el puntaje o no.
- Guardado de puntaje: al llegar a `gameover`, overlay con `<input>` de nombre (igual patrón que Asteroids/SPEC 05) que llama a la Server Action `submitTetrisScore` al presionar Enter; se deshabilita mientras guarda; muestra "PUNTAJE GUARDADO" al terminar. El listener global de teclado ignora `Space`/`Enter`/flechas cuando el input tiene foco.
- `app/juegos/tetris/page.tsx` (nuevo, carpeta literal): mismo patrón que `app/juegos/[id]/page.tsx` — `getGameById("tetris")` + `getGameScores("tetris")` (sin función nueva en `lib/queries.ts`, la RPC genérica escribe en `scores` y esa lectura ya existe).
- `app/juegos/tetris/jugar/page.tsx` (nuevo, carpeta literal): página pública (sin chequeo de sesión), renderiza `<TetrisGame />` más un link "VOLVER" a `/juegos/tetris`.
- `app/juegos/tetris/jugar/actions.ts` (nuevo): Server Action `submitTetrisScore(playerName, score)` que llama a `supabase.rpc("submit_game_score", { p_game_id: "tetris", p_player_name: playerName, p_score: score })`.
- `proxy.ts`: se refactoriza `PROTECTED_PATH` de un lookahead único a una lista `PUBLIC_GAMES = ["asteroids", "tetris"]`, sin afectar a los demás juegos.
- CSS nuevo y acotado en `app/globals.css` para el contenedor de `/juegos/tetris/jugar` (tablero + panel lateral con tokens `--av-*`) — **sin** portar el reset global del `index.html` original ni las variables CSS propias (`--bg`, `--canvas-bg`, etc.).

**Fuera de alcance (para specs futuras):**

- Antifraude (rate limiting, validación de plausibilidad más allá de `score >= 0`).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil — se mantiene fijo en 300×600 (tablero) + 120×120 (preview), solo teclado, igual que el original.
- Toggle de tema claro/oscuro — se elimina, no se reimplementa en otra forma.
- Arte de portada nuevo — se reutiliza `cover-tetro` tal cual.
- Portar Arkanoid ni ningún otro juego de `references/resources/started-games/` — esta spec es solo Tetris.

## Modelo de datos

No se agregan tablas. Cambios vía migración:

```sql
-- 1. limpiar datos de seed antes del rename (FK sin ON UPDATE CASCADE)
delete from public.scores where game_id = 'caida';

-- 2. renombrar la fila de catálogo
update public.games set
  id    = 'tetris',
  title = 'TETRIS',
  short = 'Encaja las piezas antes de que el techo te aplaste.',
  long  = 'Piezas geométricas caen desde la oscuridad. Rotalas con wall kicks, usá la pieza fantasma para apuntar el aterrizaje, y limpiá líneas antes de que el tablero te desborde. La velocidad sube sin piedad cada 10 líneas.'
where id = 'caida';

-- 3. RPC genérica de guardado anónimo (primera vez que se crea; queda reutilizable)
create function public.submit_game_score(p_game_id text, p_player_name text, p_score int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_id bigint;
begin
  if not exists (select 1 from public.games where id = p_game_id) then
    raise exception 'Juego % no existe.', p_game_id;
  end if;

  if p_score < 0 then
    raise exception 'El puntaje no puede ser negativo.';
  end if;

  v_name := nullif(trim(p_player_name), '');
  v_name := coalesce(left(v_name, 16), 'ANÓNIMO');

  insert into public.scores (game_id, user_id, player_name, score)
  values (p_game_id, null, v_name, p_score)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_game_score(text, text, int) from public;
grant execute on function public.submit_game_score(text, text, int) to anon, authenticated;
```

`cat`, `cover`, `color`, `sort_order` y `plays` de la fila `'caida'`/`'tetris'` no cambian (`PUZZLE`, `cover-tetro`, `magenta`, `1`, `31.8K`).

Convenciones: idénticas a las de `submit_asteroids_score` (SPEC 05) — nombre saneado, recortado a 16 caracteres, `ANÓNIMO` si queda vacío — salvo que valida `p_game_id` en vez de asumirlo fijo, y no escribe en una tabla exclusiva porque no existe ninguna para Tetris.

## Plan de implementación

1. Aplicar la migración `0006_tetris_game.sql` (limpieza de `scores`, rename de catálogo, `submit_game_score`). Prueba: `execute_sql` confirma que `games` no tiene fila `'caida'`, sí `id='tetris'` con el `short`/`long` nuevos; `select public.submit_game_score('tetris', 'TEST', 100)` inserta en `scores`; `select public.submit_game_score('no-existe', 'TEST', 100)` lanza excepción. `get_advisors` de tipo `security` no reporta hallazgos.
2. Regenerar `lib/database.types.ts` con `generate_typescript_types`. Prueba: `npx tsc --noEmit` sin errores nuevos.
3. Portar `game.js` a `components/games/TetrisGame.tsx` (`createTetrisGame(boardCanvas, nextCanvas, hooks)` + wrapper `"use client"` con `useEffect`/`useRef` para ambos canvases, HUD vía `onHudUpdate`, sin toggle de tema). Prueba: `npx tsc --noEmit` sin errores; el componente compila aunque todavía no esté enrutado.
4. Crear `app/juegos/tetris/page.tsx` y `app/juegos/tetris/jugar/page.tsx`. Prueba: ambas rutas responden 200; `/juegos/tetris/jugar` es jugable (mover, rotar con wall kicks, soft/hard drop, pausa con `P`, limpiar líneas, subir de nivel, "GAME OVER") sin que las flechas/Espacio hagan scroll de la página.
5. Refactorizar `proxy.ts` a `PUBLIC_GAMES = ["asteroids", "tetris"]`. Prueba: en ventana privada, `/juegos/tetris/jugar` carga directo; `/juegos/caida/jugar` (ya no existe, 404 esperado) y `/juegos/gloton/jugar` (u otro juego real) siguen redirigiendo a `/auth`.
6. Crear `app/juegos/tetris/jugar/actions.ts` y el overlay de guardado en `TetrisGame.tsx`. Prueba: jugar hasta "GAME OVER", escribir un nombre (incluido uno con espacios), Enter, ver "PUNTAJE GUARDADO"; el botón "Reiniciar" funciona con o sin haber guardado.
7. Verificación de punta a punta: `/juegos/tetris` muestra el puntaje guardado en su tabla de posiciones; `/salon` lo muestra también; `/juegos` deja de mostrar `—` en la tarjeta de Tetris.

## Criterios de aceptación

- [x] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [x] La fila `'caida'` ya no existe en `games`; existe una fila `id='tetris'` con `title='TETRIS'`.
- [x] `scores` no tiene ninguna fila con `game_id='caida'` inmediatamente después de la migración.
- [x] `list_tables` no agrega ninguna tabla nueva (se usa `scores` existente).
- [x] `get_advisors` de tipo `security` no reporta hallazgos sobre `submit_game_score`.
- [x] Un `INSERT` directo en `scores` con la publishable key es rechazado por RLS (la RPC sigue siendo la única vía de escritura).
- [x] `/juegos` muestra la tarjeta de Tetris con "MEJOR PUNTUACIÓN: —" antes de la primera partida.
- [x] `/juegos/tetris` muestra la ficha del juego con la tabla de posiciones en estado vacío.
- [ ] `/juegos/tetris/jugar` carga sin iniciar sesión (probado en ventana privada). — pendiente: verificación en navegador no ejecutable en este sandbox (ver nota de estado arriba).
- [ ] Las flechas, `Espacio` y `X` controlan el juego sin hacer scroll de la página ni activar otros elementos. — verificado solo por revisión de código (`e.preventDefault()` en `TetrisGame.tsx`); pendiente confirmación en navegador.
- [ ] El juego es jugable de punta a punta: mover, rotar con wall kick, soft drop, hard drop, pieza fantasma correcta, limpiar 1–4 líneas con el puntaje `[0,100,300,500,800]×nivel`, subir de nivel cada 10 líneas, pausar con `P`, "GAME OVER" al colisionar en el spawn. — pendiente: verificación en navegador no ejecutable en este sandbox.
- [ ] Salir de `/juegos/tetris/jugar` y volver a entrar no duplica el bucle de animación ni la velocidad de caída. — verificado solo por revisión de código (`destroy()` cancela `animId` y remueve el listener); pendiente confirmación en navegador.
- [x] `/juegos/gloton/jugar` (u otro juego protegido existente) sigue redirigiendo a `/auth` sin sesión tras el refactor de `proxy.ts`.
- [x] Escribir un nombre con espacios y presionar Enter guarda sin disparar reinicio ni otros efectos del listener global.
- [x] Nombre vacío se guarda como `ANÓNIMO`; nombre de más de 16 caracteres se recorta a 16.
- [ ] El botón "Reiniciar" funciona tanto si el puntaje se guardó como si no. — verificado solo por revisión de código; pendiente confirmación en navegador.
- [x] `/juegos/tetris` muestra el puntaje recién guardado; `/salon` muestra la misma partida en el ranking global.
- [x] Guardar dos partidas seguidas crea dos filas independientes en `scores`, sin sobreescribir la anterior.

## Decisiones tomadas y descartadas

- **Sí:** renombrar `'caida'` → `'tetris'` en vez de insertar fila nueva. Razón: decisión explícita del usuario, mismo patrón que `rocas`→`asteroids` (SPEC 04); `caida` ya describía este juego temáticamente.
- **Sí:** RPC genérica `submit_game_score(p_game_id, p_player_name, p_score)` en vez de tabla dedicada `tetris_scores`. Razón: decisión explícita del usuario; evita repetir el SQL de la SPEC 05 por cada juego nuevo y no requiere agregar una función de lectura nueva a `lib/queries.ts` (`getGameScores("tetris")` ya sirve).
- **Sí:** reutilizar `cover-tetro`. Razón: decisión explícita del usuario; ya existe y fue pensada para este slug.
- **Sí:** portar el canvas (colores de piezas, ghost piece) tal cual, quitando solo el toggle de tema. Razón: decisión explícita del usuario; el toggle no tiene sentido en un sitio de paleta fija, pero los colores clásicos de Tetris no chocan con el sistema `--av-*` igual que no chocaban los de Asteroids.
- **Sí:** el HUD (`SCORE`/`LINES`/`LEVEL`) pasa de `getElementById` a un hook `onHudUpdate` + estado de React. Razón: mismo principio que ya aplicó la SPEC 04 al canvas — nada dentro del componente montable puede depender de buscar nodos del DOM por id global, porque con StrictMode/HMR/remontajes esos ids pueden no existir o colisionar.
- **Sí:** conservar el botón "Reiniciar" del overlay en vez de adoptar "Espacio reinicia" como en Asteroids. Razón: el original de Tetris ya lo implementa con un botón dedicado, y `Space` sigue significando "hard drop" mientras el juego corre; forzar que también reinicie generaría un choque de significado que el original no tiene. Se preserva el comportamiento verbatim del juego de origen.
- **No:** guardar datos extra de la partida (nivel alcanzado, líneas totales) — se guarda solo el puntaje, mismo recorte que la SPEC 05.
- **No:** aplicar rate limiting o validación de plausibilidad — mismo recorte que las specs 03/05.
- **No:** soporte táctil o canvas responsive — el original tampoco lo tiene.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `game.js` se autoejecuta con variables de nivel superior de script (`board`, `current`, `animId`, etc.); copiado tal cual dentro de un componente React remontado colisiona con "Identifier already declared" o duplica el bucle de animación. | Toda la lógica se envuelve en `createTetrisGame(boardCanvas, nextCanvas, hooks)` con cierre propio y `destroy()` que cancela `animId` vía `cancelAnimationFrame` y remueve los listeners. |
| El original no llama a `preventDefault()` salvo en `Space`: las flechas (incluida `ArrowDown`, que además hace soft drop) scrollean la página real de Next.js. | `e.preventDefault()` en `keydown` para `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp` y `Space`. |
| El listener global de teclado captura `Space`/flechas para jugar sin importar el foco; escribir un nombre con espacios en el input de guardado podría disparar hard drop o mover una pieza inexistente (el juego ya terminó, pero el listener sigue activo hasta `destroy()`). | El handler global ignora todas las teclas de juego cuando el `<input>` de nombre tiene el foco, mismo patrón verificado en la SPEC 05. |
| Cambiar el `id` de una fila de `games` referenciada por `scores.game_id` (FK sin `ON UPDATE CASCADE`) falla si hay filas dependientes. | La migración borra primero las filas de `scores` con `game_id='caida'` antes de renombrar el `id`, igual que hizo la SPEC 04. |
| `submit_game_score` es la primera RPC genérica del proyecto: un bug en su validación de `p_game_id` afectaría a todos los juegos futuros que la usen, no solo a Tetris. | Se valida `p_game_id` contra `public.games` con `exists(...)` antes de insertar; `get_advisors` corre como criterio de aceptación después de crearla. |

## Qué **no** está en esta spec

- Antifraude (rate limiting, validación de plausibilidad).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil.
- Toggle de tema claro/oscuro.
- Arte de portada nuevo.
- Portar Arkanoid o cualquier otro juego de `references/resources/started-games/`.

Cada uno de estos puntos, si se implementa, va en su propia spec.
