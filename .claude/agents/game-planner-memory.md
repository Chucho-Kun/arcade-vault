# game-planner memory log

Persistent log for the `game-planner` subagent. Append-only — never delete or rewrite past entries, since the point is to avoid repeating a pitch without new information. Newest entries at the top.

Format per entry:

```
## YYYY-MM-DD

- **Game name** — verdict (suggested / approved / rejected / deferred): one-line reason.
```

---

## 2026-08-03

First-ever planning pass. Confirmed ground truth from CLAUDE.md/specs/*.md: Asteroids (04/05) and Tetris (06) Implemented; Snake (08) Approved/in progress on branch `spec-08-snake-game` (engine+sprites+score action landed, routes not wired); Arkanoid (07) Approved, source staged at `references/resources/started-games/04-arkanoid/`, not yet ported. None of these three need a fresh suggestion — they're already in the pipeline.

Discovered `specs/juegos-listado.md` (queried from live Supabase `games` table) lists four catalog rows with cover art + seed scores but **no spec and no code**: `bloque-buster`(=arkanoid, already covered by spec 07), `gloton` (Pac-Man-style), `invasores` (Space Invaders-style), `ranaria` (Frogger-style), `duelo-pixel` (Pong-style, category VERSUS). These four (minus arkanoid, already spec'd) are the real backlog for "what's next after Snake/Arkanoid."

- **Invasores (Space Invaders clone)** — suggested (top pick): clean single-player score model (points per alien), simple canvas+keyboard engine, distinct mechanic from Asteroids despite shared SHOOTER category, catalog row + cover art already seeded. Lowest implementation risk of the four from-scratch candidates.
- **Glotón (Pac-Man clone)** — suggested (second choice): strong fit and natural score model (pellets/points), but ghost-AI/pathfinding adds more engine complexity than Invasores; ARCADE category alongside Snake but mechanically distinct (chase/avoid vs. self-collision).
- **Ranaria (Frogger clone)** — suggested (third choice): decent fit once scoring is defined explicitly (points per row advanced + crossing bonus + time bonus, similar to how Snake's spec had to invent its own scoring since there's no source `game.js`); weaker "natural" high-score feel than the other two.
- **Duelo Pixel (Pong-style, VERSUS category)** — deferred: name/category implies two-paddle versus play, which doesn't fit the single-player leaderboard model without an explicit vs-AI workaround (e.g. score = rally length or points scored before losing to CPU). Needs that workaround spelled out in a future pitch before it's a clean recommendation.
- **Arkanoid** — not re-suggested (already Approved, spec 07 exists, source staged): flagged only as the cheapest immediate next *implementation* step (not a new suggestion) via `/spec-impl specs/07-arkanoid-game.md`.
- **Snake** — not re-suggested (already in progress on `spec-08-snake-game`).

## 2026-08-03 (session 2 — 20-game brainstorm)

User asked for 20 recommendations, run as 4 parallel brainstorm passes (shooter/action, puzzle/match, maze/platform/runner, wildcard), each excluding the 8 games already shipped or already suggested in session 1. Consolidated by hand afterward (not by the parallel agents themselves) to avoid concurrent writes to this file and to todo.md, and to dedupe: Tempest was independently picked by both the shooter and wildcard passes (treated as one entry, taken as a positive signal on fit). Donkey Kong was added by hand during consolidation — no sub-agent returned it, added to round the catalog-backed 4 + brainstormed 15 out to an even 20; flagged here so it isn't mistaken for sub-agent output.

Full ranked 20 (catalog-backed tier first, then brainstormed tier by fit/effort):
1. Invasores — suggested (unchanged top pick, catalog row + cover art already seeded, lowest engine risk of the catalog-backed four).
2. Glotón — suggested (catalog-backed; ghost AI adds engine complexity).
3. Ranaria — suggested (catalog-backed; weaker natural-score model).
4. Duelo Pixel — deferred (catalog-backed; needs an explicit vs-CPU scoring workaround before it's a clean pick).
5. 2048 — suggested: near-zero engine risk, textbook fit, no catalog backing yet.
6. Flappy Bird — suggested: near-zero engine risk, textbook fit, no catalog backing yet.
7. Centipede — suggested: low engine complexity, mechanically distinct (terrain erosion).
8. Lunar Lander — suggested: low-medium effort, strong aesthetic contrast to twitch-reflex games already shipped.
9. Columns — suggested: medium effort, reuses Tetris's falling-piece patterns already proven in this codebase.
10. Joust — suggested: medium effort, buoyant-physics combat is the most mechanically distinct of the shooter-bucket picks.
11. Qix — suggested: moderate effort (needs a flood-fill/area algorithm), fill/claim mechanic unlike anything shipped.
12. Donkey Kong — suggested (added by hand, see note above): medium effort, classic distinct platformer identity.
13. Dr. Mario — suggested: medium-high effort (capsule rotation + win-condition edge cases).
14. Tempest — suggested: medium-high effort (radial/lane coordinate projection is the main build risk), picked independently by 2 of 4 brainstorm passes.
15. Dig Dug — suggested: medium effort, heavier due to destructible tilemap + enemy AI.
16. Galaga — deferred: overlaps with Invasores's fixed-shooter DNA unless the tractor-beam capture mechanic is included to differentiate it.
17. Bomberman (solo survival mode) — deferred: highest scope-creep risk (grid state + bomb-timer chains + enemy AI).
18. Q*bert — deferred: isometric coordinate math is real engine risk for a one-cycle port.
19. Puzzle Bobble — deferred: keyboard-only aiming is a control compromise versus its native mouse/trackball aim.
20. Simon — deferred: technically low-risk but weak arcade-action feel and low score variance, weakest leaderboard draw of the 20.

Not re-suggested (already covered in session 1 or already in the pipeline): Asteroids, Tetris, Snake, Arkanoid.
