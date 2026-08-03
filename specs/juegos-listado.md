# Juegos de Arcade Vault

Listado generado consultando la tabla `games` (y `games_with_best`, `scores`, `asteroids_scores`) del proyecto Supabase. Última actualización: 2026-08-03.

## Jugables (código de juego implementado)

| ID | Título | Categoría | Spec | Estado | Mejor puntaje | Puntajes guardados |
|---|---|---|---|---|---|---|
| `asteroids` | ASTEROIDS | SHOOTER | `04-asteroids-game.md` / `05-asteroids-scores.md` | Implementado | — (0, `asteroids_scores` vacía) | 0 |
| `tetris` | TETRIS | PUZZLE | `06-tetris-game.md` | Implementado | — (0, sin partidas reales aún) | 0 |
| `snake` | SNAKE | ARCADE | `08-snake-game.md` | En progreso — engine, sprites y acción de guardar puntaje ya existen (`components/games/SnakeGame.tsx`, `components/games/snake/sprites.ts`, `app/juegos/snake/jugar/actions.ts`); faltan las rutas `page.tsx` (branch `spec-08-snake-game`) | — | 0 |

Nota sobre puntajes: Asteroids usa su propia tabla `asteroids_scores` (ver `getAsteroidsScores` en `lib/queries.ts`); Tetris y Snake guardan en la tabla genérica `scores`. Ambos siguen en 0 porque todavía no se jugaron partidas reales desde la app.

## En catálogo (aparecen en la biblioteca, sin código de juego jugable todavía)

Estas filas ya existen en la tabla `games` — con descripción, portada y **puntajes de demostración/seed** — pero no tienen un componente de juego real portado (no hay `components/games/*Game.tsx` ni rutas `app/juegos/<id>/jugar/` para ellos, salvo Arkanoid que ya tiene spec aprobada).

| ID | Título | Categoría | Descripción corta | Mejor puntaje (seed) | Puntajes (seed) | Spec relacionada |
|---|---|---|---|---|---|---|
| `bloque-buster` | BLOQUE BUSTER | ARCADE | Rebota la pelota y destruye muros de neón. | 27605 | 8 | `07-arkanoid-game.md` (Approved, no portado aún) |
| `gloton` | GLOTÓN | ARCADE | Devora puntos y escapa de los fantasmas. | 78268 | 8 | — |
| `invasores` | INVASORES | SHOOTER | Defiende el planeta de filas alienígenas. | 51931 | 8 | — |
| `ranaria` | RANARIA | ARCADE | Cruza la autopista de pixeles. | 18130 | 8 | — |
| `duelo-pixel` | DUELO PIXEL | VERSUS | Dos paletas. Una pelota. Reflejos máximos. | 13 | 8 | — |

## Referencia rápida por categoría

- **ARCADE**: Bloque Buster, Snake, Glotón, Ranaria
- **PUZZLE**: Tetris
- **SHOOTER**: Invasores, Asteroids
- **VERSUS**: Duelo Pixel

## Cómo se generó

```sql
select id, title, short, long, cat, cover, color, plays, sort_order
from games
order by sort_order asc;

select g.id, g.title, g.cat, gwb.best,
  (select count(*) from scores s where s.game_id = g.id) as scores_count
from games g
left join games_with_best gwb on gwb.id = g.id
order by g.sort_order asc;

select count(*) as asteroids_scores_count, max(score) as asteroids_best
from asteroids_scores;
```
