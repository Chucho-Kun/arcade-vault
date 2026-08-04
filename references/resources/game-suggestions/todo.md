# Game suggestions — TODO

Backlog vivo de candidatos a próximo juego para Arcade Vault, mantenido por el subagente `game-planner`.

A diferencia de `.claude/agents/game-planner-memory.md` (log histórico, append-only, explica el *porqué* de cada decisión pasada), este archivo refleja el estado **actual**: se reordena, se tachan ítems, se mueven entre secciones a medida que cambian de estado. Antes de confiar en este archivo, verifícalo contra `CLAUDE.md` / `specs/*.md`, que son la fuente de verdad sobre qué está realmente implementado.

## Próximo candidato recomendado

**Invasores** (clon de Space Invaders) — sigue siendo el top pick: ya tiene fila de catálogo + portada sembradas en `games` (ver `specs/juegos-listado.md`), modelo de puntaje limpio, motor canvas+teclado simple. **No** tiene spec ni `game.js` de origen — el motor se construye desde cero (mismo patrón que Snake). Próximo paso: `/spec` para redactar `specs/09-invasores-game.md`.

## Por evaluar

**Ya con fila de catálogo sembrada (sin spec/código):**
- **Glotón** (Pac-Man) — buen ajuste, puntaje natural (pellets), pero IA de fantasmas añade complejidad de motor.
- **Ranaria** (Frogger) — ajuste razonable, pero el sistema de puntaje hay que inventarlo (no hay `game.js` de origen).
- **Duelo Pixel** (Pong, VERSUS) — el nombre/categoría implica dos jugadores; no encaja con el leaderboard single-player sin un workaround explícito vs-CPU.

**Brainstorm nuevo (sin fila de catálogo, sin fuente en `started-games/`) — orden por ajuste/esfuerzo:**
- **2048** — riesgo de motor casi nulo, ajuste de manual de texto.
- **Flappy Bird** — riesgo de motor casi nulo, ajuste de manual de texto.
- **Centipede** — complejidad baja, mecánica distinta (erosión de terreno).
- **Lunar Lander** — esfuerzo bajo-medio, buen contraste estético frente a los juegos de reflejos ya lanzados.
- **Columns** (tipo Tetris, match-3) — esfuerzo medio, reutiliza patrones de pieza-cayendo ya probados en este código (Tetris).
- **Joust** — esfuerzo medio, físicas de vuelo/combate es lo más distinto del lote de shooters.
- **Qix** — esfuerzo moderado (necesita flood-fill/área), mecánica de reclamar territorio única en la plataforma.
- **Donkey Kong** — esfuerzo medio, identidad de plataformero clásico bien diferenciada.
- **Dr. Mario** — esfuerzo medio-alto (rotación de cápsulas + condición de victoria).
- **Tempest** — esfuerzo medio-alto (proyección radial es el riesgo principal), elegido de forma independiente por 2 de 4 pasadas de brainstorm — señal de calidad.
- **Dig Dug** — esfuerzo medio, más pesado por tilemap destructible + IA de enemigos.
- **Galaga** — se solapa con Invasores salvo que se incluya el mecanismo de captura con rayo tractor para diferenciarlo.
- **Bomberman (modo supervivencia solo)** — mayor riesgo de scope-creep (estado de grid + timers de bombas en cadena + IA).
- **Q\*bert** — riesgo real de motor por la matemática de coordenadas isométricas.
- **Puzzle Bobble** — compromiso de control (apuntado por teclado en vez de mouse/trackball nativo).
- **Simon** — bajo riesgo técnico pero sensación de "acción arcade" débil y poca varianza de puntaje; el más flojo de los 20.

## Aprobados / listos para `/juego-nuevo`

_(ninguno — Arkanoid ya tiene spec aprobada (`specs/07-arkanoid-game.md`) con fuente en `started-games/04-arkanoid/`, pero el siguiente paso ahí es `/spec-impl`, no `/juego-nuevo`, y no es una sugerencia nueva de este agente sino trabajo ya decidido.)_

## Descartados

_(ninguno formalmente — ver `.claude/agents/game-planner-memory.md` para el detalle de cada candidato "deferred" en la sección "Por evaluar" arriba.)_
