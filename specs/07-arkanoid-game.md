# SPEC 07 — Juego Arkanoid embebido

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.games`, `public.scores`, `getGameById`/`getGameScores` de `lib/queries.ts`. [[04-asteroids-game]] — reutiliza el patrón de Client Component montable (`createXGame(canvas, hooks)` + `destroy()`), rutas literales `/juegos/[id]` y `/juegos/[id]/jugar`, la excepción de sesión en `proxy.ts`, y el reinicio con Espacio del overlay de game-over. [[05-asteroids-scores]] — reutiliza el patrón de overlay HTML de guardado de nombre (estado idle/saving/saved, Enter para confirmar). [[06-tetris-game]] — reutiliza la RPC genérica `submit_game_score(p_game_id, p_player_name, p_score)` sin escribir SQL nueva de escritura, y el patrón de renombrar una fila de catálogo existente en vez de insertar una nueva.
> **Fecha:** 2026-08-03
> **Objetivo:** Portar Arkanoid (`references/resources/started-games/04-arkanoid/`) a un Client Component jugable en `/juegos/arkanoid` y `/juegos/arkanoid/jugar`, renombrando la fila de catálogo `bloque-buster` y reutilizando la RPC genérica `submit_game_score` para el guardado anónimo de puntaje.

## Por qué existe esta spec

Es el primer juego portado que combina múltiples niveles, pausa con selector de nivel dibujado en canvas, control por mouse **y** teclado, y sonidos — todo dentro de un solo `game.js` sin ningún mecanismo de reinicio propio (a diferencia de Asteroids y Tetris). Además, el `CLAUDE.md` que trae el propio juego documenta bloques de `32×16` px, pero el código real (`game.js`, `levels.js`) usa `64×24` — un caso concreto de la trampa "mención de OVNI" que las specs previas ya advirtieron: se verifica siempre contra el código, no contra su documentación.

## Alcance

**Dentro:**

- Migración `supabase/migrations/0007_arkanoid_game.sql`: borra las filas de `scores` con `game_id='bloque-buster'` (8 filas sembradas por la SPEC 03) y renombra la fila de catálogo a `id='arkanoid'`, `title='ARKANOID'` (short/long/cat/cover/color/plays/sort_order sin cambios — el texto sembrado ya describe el juego real). No crea SQL de escritura nueva: reutiliza `submit_game_score`.
- `components/games/ArkanoidGame.tsx`: puerto verbatim de `game.js` (paddle 81×14 controlado con mouse + ←→, pelota 16×16, colisiones AABB con bloques 64×24, 5 niveles con velocidad creciente ×1.00–×1.46, explosiones de 4 frames, pausa con `P`/`Escape` mostrando selector de nivel 1-5 dibujado en canvas, HUD de score/nivel/vidas dibujado en canvas) envuelto en `createArkanoidGame(canvas, hooks)` que devuelve `{ destroy() }`. Cambios respecto al original:
  - El canvas se recibe vía `useRef`, no `getElementById`.
  - `bounceSound`/`breakSound` cargados desde `/games/arkanoid/sounds/*.mp3`.
  - El spritesheet se carga desde `/games/arkanoid/spritesheet-breakout.png`.
  - `e.preventDefault()` en `keydown` para `ArrowLeft`, `ArrowRight`, `Space`, `P`/`p`, `Escape` (el original no llama a `preventDefault` en ninguna).
  - Se agrega reinicio con **Espacio** en `gameState 'gameover'` o `'win'` (el original no tiene ningún mecanismo de reinicio): resetea `score=0`, `lives=3` y llama `loadLevel(1)`.
  - Se agregan los hooks `onGameOver(score)` (se dispara al entrar en `'gameover'` **y** en `'win'`) y `onRestart()`.
  - Se monta/desmonta vía `useEffect` en el wrapper `"use client"`.
  - `rafId` cancelado en `destroy()`; listeners de `keydown`/`keyup`/`mousemove`/`click` guardados como referencia con nombre y removidos en `destroy()`.
- `components/games/arkanoid/levels.ts`: puerto de `levels.js` (`export const LEVELS`).
- `components/games/arkanoid/spritesheet.ts`: puerto de `assets/spritesheet.js` (`loadSpritesheet`, `drawSprite`, `drawFrame`, `SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION`) con `export`s explícitos.
- Assets binarios copiados a `public/games/arkanoid/spritesheet-breakout.png`, `public/games/arkanoid/sounds/ball-bounce.mp3`, `public/games/arkanoid/sounds/break-sound.mp3`.
- `app/juegos/arkanoid/page.tsx` y `app/juegos/arkanoid/jugar/page.tsx` (carpetas literales), mismo patrón que `app/juegos/tetris/`.
- `app/juegos/arkanoid/jugar/actions.ts`: Server Action `submitArkanoidScore(playerName, score)` que llama `supabase.rpc("submit_game_score", { p_game_id: "arkanoid", p_player_name, p_score })`.
- Overlay HTML de guardado de puntaje al llegar a `gameover`/`win` (mismo patrón que Asteroids/Tetris). El listener global de teclado ignora `Space`/`Enter`/flechas cuando el input tiene foco.
- `proxy.ts`: `PUBLIC_GAMES` pasa de `["asteroids", "tetris"]` a `["asteroids", "tetris", "arkanoid"]`.
- CSS acotado en `app/globals.css` para el contenedor de `/juegos/arkanoid/jugar` (el canvas 800×600 ya dibuja su propio fondo negro y todo el HUD/pausa/overlays de nivel — solo se necesita el contenedor y el overlay HTML de guardado) — sin portar el reset global (`* { margin: 0 }`, `body { height: 100vh }`) del `index.html` original.

**Fuera de alcance (para specs futuras):**

- Antifraude (rate limiting, validación de plausibilidad más allá de `score >= 0`).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil — se mantiene fijo en 800×600, mouse + teclado, igual que el original.
- Reskin visual hacia los tokens `--av-*` — se porta el look original tal cual.
- Arte de portada nuevo — se reutiliza `cover-bricks` tal cual.
- Portar cualquier otro juego de `references/resources/started-games/`.

## Modelo de datos

No se agregan tablas ni funciones nuevas — `submit_game_score` ya existe (creada por la SPEC 06). Cambios vía migración:

```sql
-- 1. limpiar datos de seed antes del rename (FK sin ON UPDATE CASCADE)
delete from public.scores where game_id = 'bloque-buster';

-- 2. renombrar la fila de catálogo (short/long/cat/cover/color/plays/sort_order sin cambios)
update public.games set
  id    = 'arkanoid',
  title = 'ARKANOID'
where id = 'bloque-buster';
```

Convenciones: idénticas a las de `submit_game_score` ya documentadas en la SPEC 06 — nombre saneado, recortado a 16 caracteres, `ANÓNIMO` si queda vacío, valida `p_game_id` contra `public.games`.

## Plan de implementación

1. Aplicar la migración `0007_arkanoid_game.sql`. Prueba: `execute_sql` confirma que `games` no tiene fila `'bloque-buster'`, sí `id='arkanoid'` con `title='ARKANOID'`; `scores` no tiene filas con `game_id='bloque-buster'`; `select public.submit_game_score('arkanoid', 'TEST', 100)` inserta en `scores`.
2. Regenerar `lib/database.types.ts` con `generate_typescript_types`. Prueba: `npx tsc --noEmit` sin errores nuevos.
3. Portar `assets/spritesheet.js` a `components/games/arkanoid/spritesheet.ts` y `levels.js` a `components/games/arkanoid/levels.ts`, copiar `spritesheet-breakout.png` y los dos `.mp3` a `public/games/arkanoid/`. Prueba: ambos módulos compilan y exportan sus símbolos.
4. Portar `game.js` a `components/games/ArkanoidGame.tsx` (`createArkanoidGame(canvas, hooks)` + wrapper `"use client"` con `useEffect`/`useRef`, mouse+teclado, pausa/selector de nivel dibujados en canvas, reinicio con Espacio, hooks `onGameOver`/`onRestart`). Prueba: `npx tsc --noEmit` sin errores; el componente compila aunque todavía no esté enrutado.
5. Crear `app/juegos/arkanoid/page.tsx` y `app/juegos/arkanoid/jugar/page.tsx`. Prueba: ambas rutas responden 200; el juego es jugable de punta a punta sin scroll de página.
6. Ajustar `PUBLIC_GAMES` en `proxy.ts` a `["asteroids", "tetris", "arkanoid"]`. Prueba: `/juegos/arkanoid/jugar` carga sin sesión; `/juegos/gloton/jugar` (u otro juego protegido) sigue redirigiendo a `/auth`.
7. Crear `app/juegos/arkanoid/jugar/actions.ts` y el overlay de guardado en `ArkanoidGame.tsx`. Prueba: jugar hasta "GAME OVER" (o completar los 5 niveles), escribir un nombre (incluido uno con espacios), Enter, ver "PUNTAJE GUARDADO"; Espacio reinicia con o sin haber guardado.
8. Verificación de punta a punta: `/juegos/arkanoid` muestra el puntaje guardado; `/salon` lo muestra también; `/juegos` deja de mostrar `—` en la tarjeta de Arkanoid.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] La fila `'bloque-buster'` ya no existe en `games`; existe una fila `id='arkanoid'` con `title='ARKANOID'` y el resto de columnas sin cambios.
- [ ] `scores` no tiene ninguna fila con `game_id='bloque-buster'` inmediatamente después de la migración.
- [ ] `list_tables` no agrega ninguna tabla nueva.
- [ ] `get_advisors` de tipo `security` no reporta hallazgos nuevos.
- [ ] Un `INSERT` directo en `scores` con la publishable key es rechazado por RLS.
- [ ] `/juegos` muestra la tarjeta de Arkanoid con "MEJOR PUNTUACIÓN: —" antes de la primera partida.
- [ ] `/juegos/arkanoid` muestra la ficha del juego con la tabla de posiciones en estado vacío.
- [ ] `/juegos/arkanoid/jugar` carga sin iniciar sesión (probado en ventana privada).
- [ ] El paddle se mueve con el mouse y con ←→ sin salirse del canvas; ninguna tecla de juego scrollea la página.
- [ ] El juego es jugable de punta a punta: pelota rebota en paredes/paddle/bloques, bloques explotan con la animación de 4 frames y suenan los efectos correspondientes, se pierde una vida al caer la pelota, "GAME OVER" a las 0 vidas, avance automático de nivel al romper todos los bloques, "¡Completaste el juego!" al terminar el nivel 5.
- [ ] Pausar con P o Escape muestra el selector de nivel 1-5 dibujado en canvas; hacer clic en un botón carga ese nivel con su velocidad correspondiente y despausa.
- [ ] Salir de `/juegos/arkanoid/jugar` y volver a entrar no duplica el bucle de animación ni los sonidos.
- [ ] `/juegos/gloton/jugar` (u otro juego protegido existente) sigue redirigiendo a `/auth` sin sesión tras el cambio en `proxy.ts`.
- [ ] Escribir un nombre con espacios y presionar Enter guarda sin disparar el reinicio ni otros efectos del listener global.
- [ ] Nombre vacío se guarda como `ANÓNIMO`; nombre de más de 16 caracteres se recorta a 16.
- [ ] Presionar Espacio en "GAME OVER" o "¡Completaste el juego!" reinicia la partida (score, vidas y nivel a sus valores iniciales) tanto si se guardó el puntaje como si no.
- [ ] `/juegos/arkanoid` muestra el puntaje recién guardado; `/salon` muestra la misma partida en el ranking global.
- [ ] Guardar dos partidas seguidas crea dos filas independientes en `scores`, sin sobreescribir la anterior.

## Decisiones tomadas y descartadas

- **Sí:** renombrar `bloque-buster` → `arkanoid` en vez de insertar fila nueva. Razón: decisión explícita del usuario, mismo patrón que rocas→asteroids y caida→tetris.
- **Sí:** mantener `short`/`long`/`cat`/`cover`/`color`/`plays`/`sort_order` sin cambios, solo actualizar `title` a "ARKANOID". Razón: el copy sembrado ya describe con precisión la mecánica real.
- **Sí:** reutilizar la RPC genérica `submit_game_score` en vez de crear `arkanoid_scores`. Razón: decisión explícita del usuario; ya existe desde la SPEC 06 y `getGameScores("arkanoid")` sirve sin cambios.
- **Sí:** agregar reinicio con Espacio en `gameover`/`win`. Razón: el original no tiene ningún mecanismo de reinicio; decisión explícita del usuario de seguir el patrón de Asteroids en vez del botón de Tetris.
- **Sí:** `onGameOver(score)` se dispara tanto en `'gameover'` como en `'win'`. Razón: ambos son estados terminales; sin esto, terminar los 5 niveles no ofrecería guardar el puntaje.
- **Sí:** portar el look original tal cual — HUD, overlay de pausa y selector de nivel siguen dibujándose dentro del canvas (a diferencia de Tetris, que movió su HUD a JSX). Razón: decisión explícita del usuario.
- **Sí:** usar los tamaños reales del código (`BLOCK_W=64, BLOCK_H=24`, paddle `81×14`) en vez de los documentados en el `CLAUDE.md` de origen (`32×16`). Razón: el `CLAUDE.md` del juego está desactualizado; se verifica siempre contra el código.
- **No:** exigir login para jugar o guardar puntaje. Razón: mismo default del proyecto (SPEC 04/05/06).
- **No:** reskin visual hacia `--av-*`. Razón: decisión explícita del usuario.
- **No:** arte de portada nuevo. Razón: `cover-bricks` ya existe y fue pensado para este slug.
- **No:** antifraude, persistencia del nombre entre visitas, editar/borrar puntajes, soporte táctil/responsive. Razón: mismo recorte que las specs 04/05/06.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `game.js` se autoejecuta con `document.getElementById('game')` y variables de nivel superior de script; copiado tal cual dentro de un componente React remontado (StrictMode/HMR/navegación) duplicaría el bucle de animación o lanzaría "Identifier already declared". | Toda la lógica se envuelve en `createArkanoidGame(canvas, hooks)` con cierre propio, cero estado a nivel de módulo, y `destroy()` que cancela el `requestAnimationFrame` y remueve todos los listeners (`keydown`, `keyup`, `mousemove`, `click`). |
| El original no llama a `preventDefault()` en ningún listener: las flechas scrollean la página real de Next.js. | `e.preventDefault()` en `keydown` para `ArrowLeft`, `ArrowRight`, `Space`, `P`/`p`, `Escape`. |
| El listener global de teclado captura `Space`/flechas sin importar el foco; escribir un nombre con espacios en el input de guardado podría disparar el reinicio antes de guardar. | El handler global ignora `Space`/`Enter`/flechas cuando el `<input>` de nombre tiene el foco, mismo patrón verificado en las specs 05/06. |
| Cambiar el `id` de una fila de `games` referenciada por `scores.game_id` (FK sin `ON UPDATE CASCADE`) falla si hay filas dependientes — hay 8 filas sembradas con `game_id='bloque-buster'`. | La migración borra primero esas filas de `scores` antes de renombrar el `id`. |
| El `CLAUDE.md` del juego de origen documenta bloques de `32×16` que no coinciden con el código real (`64×24`); portar según la documentación produciría una grilla con huecos o desbordada. | Todos los tamaños/constantes se toman de `game.js`/`levels.js` por lectura directa, nunca del `CLAUDE.md`. |
| `bounceSound.cloneNode().play()`/`breakSound.cloneNode().play()` pueden quedar sonando tras un `destroy()` si el audio ya estaba en curso al navegar fuera de la página. | Se verifica a mano en el paso 4 del plan que no queda audio audible tras desmontar; si aparece, `destroy()` pausa explícitamente los clones en curso. |

## Qué **no** está en esta spec

- Antifraude (rate limiting, validación de plausibilidad).
- Exigir login para jugar o guardar puntaje.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil.
- Reskin visual hacia `--av-*`.
- Arte de portada nuevo.
- Portar cualquier otro juego de `references/resources/started-games/`.

Cada uno de estos puntos, si se implementa, va en su propia spec.
