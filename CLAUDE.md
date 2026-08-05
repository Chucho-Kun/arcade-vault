# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## ⚠️ Non-standard Next.js version

This project uses **Next.js 16.2.12**, which has breaking changes relative to your training data — APIs, conventions, and file structure may differ from the Next.js you know. Before writing or modifying any Next.js code (routing, data fetching, config, `next.config.ts`, metadata, fonts, etc.), read the relevant guide in `node_modules/next/dist/docs/`:

- `01-app/01-getting-started/` — App Router basics
- `01-app/02-guides/` — task-specific guides
- `01-app/03-api-reference/` — authoritative API reference (check here before assuming a Next.js API's shape or behavior)
- `01-app/04-glossary.md`
- `02-pages/`, `03-architecture/`, `04-community/`

Heed deprecation notices found in these docs. Do not assume App Router conventions from prior Next.js versions still apply without verifying against these local docs first.

One concrete example already hit in this repo: Next 16 renamed the root **`middleware.ts` convention file to `proxy.ts`** (see `proxy.ts` at the repo root, used by `lib/supabase/proxy.ts`'s `updateSession()` for auth session refresh). Don't reintroduce a `middleware.ts` file out of habit.

## Project

Arcade Vault (`app/globals.css`, README in Spanish): a platform for playing games online and competing for the highest score, backed by Supabase (auth, catalog, scores). Built with **Spec Driven Design**: every feature starts as a spec under `specs/NN-slug.md` (see `specs/`) before implementation. Current spec status:

| Spec | Topic | Estado |
|---|---|---|
| `01-mvp-visual-screens.md` | 5 visual screens (static) | Implementado |
| `02-home-landing.md` | Home landing page | Approved |
| `03-supabase-backend.md` | Supabase backend: auth, catálogo, puntajes | Approved |
| `04-asteroids-game.md` | Asteroids embebido | Approved |
| `05-asteroids-scores.md` | Puntajes reales de Asteroids | Approved |
| `06-tetris-game.md` | Tetris embebido | Implemented |
| `07-arkanoid-game.md` | Arkanoid embebido | Approved (not yet ported) |
| `08-snake-game.md` | Snake embebido | Approved (in progress — engine/sprites/score action landed, routes not wired yet, branch `spec-08-snake-game`) |
| `09-ranaria-game.md` | Ranaria (Frogger) embebido | Approved (not yet implemented — promoted from game-jam concept A) |
| `10-controles-tactiles.md` | Controles táctiles y canvas responsive (Asteroids, Tetris) | Implemented |

Note: some specs stay labeled "Approved" in their own header even after the code shipped — the spec's own doc isn't always updated as a closing step, so treat `app/`, `components/`, `lib/` on disk as the source of truth for what's actually live, not the "Estado" line alone.

The README documents `/spec` and `/spec-impl`, from https://github.com/Klerith/fernando-skills, installed via:
```bash
npx skills@latest add Klerith/fernando-skills
```
Check for `/spec`, `/spec-impl`, and `/juego-nuevo` commands/skills before starting feature work — specs should drive implementation rather than ad-hoc coding.

There is no automated test suite in this repository yet (no test files, no Playwright config), though `playwright` is present as a devDependency.

## Skills

- Usa siempre `/frontend-design` para diseñar la interfaz de usuario.
- `/spec` and `/spec-impl` (`.agents/skills/spec/`, `.agents/skills/spec-impl/`, mirrored under `.claude/skills/`) drive the generic spec-then-implement workflow: one-sentence objective, explicit out-of-scope, boolean acceptance criteria, one-step-at-a-time implementation with diff review, `spec-NN-slug` branch naming.
- `/juego-nuevo` (`.agents/skills/juego-nuevo/SKILL.md`) specializes that flow for porting a standalone game (canvas + `game.js`, from `references/resources/started-games/` or brought in externally) into Arcade Vault with a real leaderboard. It reads `/spec` and `/spec-impl` at runtime rather than duplicating their rules, and adds only what's specific to game ports: RAF cleanup, `preventDefault` on game keys, RLS shape for score tables, and the `proxy.ts` exception. Used for specs 04–08 so far.
- `/videogame-maker` (`.agents/skills/videogame-maker/SKILL.md`, mirrored under `.claude/skills/`) is `/spec-impl` plus a post-implementation audit chain. It reads `.agents/skills/spec-impl/SKILL.md` at runtime and follows it exactly (same Approved-state gate, same `spec-NN-slug` branch, same one-step-at-a-time diff review) rather than duplicating it. The only thing it adds: once the implementation plan's last step lands, it triggers `skin-designer` then `mobile-porter` **sequentially in the foreground** (never in parallel, never backgrounded) to audit the just-shipped code, then hands back a consolidated report. It never marks a spec `Implemented` and never commits — that stays the human's call, same as `/spec-impl`.

## Agents

Custom subagents live under `.claude/agents/` (not `.agents/`, which only holds skills). Both are planning/ideation agents — neither writes code or touches `app/`, `components/`, or `lib/`.

- **`game-planner`** (`.claude/agents/game-planner.md`) — curates what game to build next. Reads the spec status table above and `references/resources/started-games/` to judge fit (single-player + numeric high score, canvas + keyboard, portable in one spec cycle, fits the CRT aesthetic, clone-not-copy) and effort. Produces a ranked shortlist and a recommendation to run `/spec` or `/juego-nuevo` — never invokes them itself. Keeps two files in sync after every session: `.claude/agents/game-planner-memory.md` (append-only historical log of verdicts) and `references/resources/game-suggestions/todo.md` (live, mutable backlog with "próximo candidato", "por evaluar", "aprobados", "descartados" sections). Use proactively when asked "qué juego agregamos ahora" or to judge a specific title.
- **`game-jam`** (`.claude/agents/game-jam.md`) — given a tema/constraint, produces at least 2 mechanically-distinct, complete game-concept specs as a one-shot batch (no back-and-forth, unlike `/spec`) under `specs/game-jam-md/{YYYY-MM-DD-tema-slug}/concept-*.md`, plus a `README.md` index. Follows the same `template.md` section shape and platform fit constraints as `game-planner`. Every concept is left `Draft`; promoting one into the real `specs/` sequence is a manual follow-up (rerun `/spec` from it), never automatic. Use proactively when asked "dame ideas para un juego sobre X" or for several divergent takes on one theme.
- **`skin-designer`** (`.claude/agents/skin-designer.md`) — audits whether every game has at least 3 skins (`clásico`/default, `neon`, `retro`) and designs the `--av-*` token overrides for each, flagging where game code hardcodes colors instead of reading tokens. Since `app/globals.css` has no `dark:` variants (single fixed dark palette), its "looks good in dark mode" check means every skin must stay legible against the existing dark backgrounds, not that a light variant is needed. Keeps two files in sync after every session: `.claude/agents/skin-designer-memory.md` (append-only log of token decisions) and `references/resources/skins/todo.md` (live compliance table + latest token proposals). Never edits `app/globals.css` or `components/` — recommends `/spec` for implementation. Use proactively when asked to check or design game skins.
- **`mobile-porter`** (`.claude/agents/mobile-porter.md`) — audits mobile/touch readiness across the whole site, using [[10-controles-tactiles]] as the reference pattern (touch input feeding the same `keys`/`justPressed` state as keyboard via `press`/`release`, CSS-only canvas scaling, `@media (hover: none) and (pointer: coarse)` gating). Checks two things: (a) which games have inherited spec 10's pattern vs. still owe it (Snake/Ranaria/Arkanoid per spec 10's own out-of-scope list), and (b) whether general site chrome (nav, cards, forms, salón) has ever been checked at narrow viewports at all, since spec 10 only covered the two game canvases. Keeps two files in sync: `.claude/agents/mobile-porter-memory.md` (append-only log) and `references/resources/mobile/todo.md` (live compliance tables + fix proposals). Never edits code — recommends `/spec` for implementation. Use proactively when asked "¿se ve bien en el celular?" or for a mobile-readiness status check.

## Architecture

- **App Router** under `app/`:
  - `app/layout.tsx` — root HTML shell (Press Start 2P pixel font + JetBrains Mono, full-height flex layout via `.av-main`).
  - `app/page.tsx` — home landing (hero + game highlights, wired to Supabase data, not the earlier placeholder).
  - `app/auth/` — `page.tsx` (login/signup UI), `actions.ts` (server actions), `callback/route.ts` (OAuth/email callback).
  - `app/juegos/page.tsx` — game catalog/library.
  - `app/juegos/[id]/page.tsx` + `app/juegos/[id]/jugar/page.tsx` + `jugar/actions.ts` — generic per-game detail and play route, driven by `lib/queries.ts` data.
  - `app/juegos/asteroids/`, `app/juegos/tetris/` — dedicated routes for those two games (own `page.tsx` + `jugar/page.tsx` + `jugar/actions.ts` for score saving), layered alongside the generic `[id]` route.
  - `app/juegos/snake/jugar/actions.ts` — Snake's score-saving action exists; `page.tsx` routes for Snake are not wired yet (spec-08 in progress).
  - `app/salon/page.tsx` — salón de la fama (hall of fame / leaderboards).
- `components/`: `Nav.tsx`, `Footer.tsx`, `FloatingSilhouettes.tsx`, `ScrollReveal.tsx`, `GameCard.tsx`, `MiniGameCard.tsx`, `GameDetail.tsx`, `PlayerHud.tsx`, and `components/games/` holding the per-game Client Components (`AsteroidsGame.tsx`, `TetrisGame.tsx`, `SnakeGame.tsx`) plus game-specific assets like `games/snake/sprites.ts`.
- `lib/`: `supabase/client.ts` (browser client), `supabase/server.ts` (server client), `supabase/proxy.ts` (`updateSession()`, used by the root `proxy.ts`), `queries.ts` (the data layer — `getGames`, `getGameById`, `getGameScores`, `getTopScores`, `getLatestScores`, `getCurrentUsername`, `getTopPlayers`, all reading from Supabase views/tables like `games_with_best`, `scores`, `top_players_recent`), `database.types.ts` (generated Supabase types).
- `app/globals.css` holds the full arcade/CRT design system (custom `--av-*` tokens, `.av-*` component classes for nav, cards, player HUD, hall of fame, etc.) ported from `references/resources/templates/styles.css`. There are no `dark:` variants — the theme is a single fixed dark palette.
- `references/resources/templates/` is a static React (UMD/Babel) prototype of the full app (biblioteca, detalle, reproductor, auth, salón de la fama screens) — the original reference used to port screens into the App Router, now largely superseded by the real implementation above.
- `references/resources/started-games/` holds standalone game sources (e.g. `04-arkanoid/`) that `/juego-nuevo` ports in, each with its own `specs/` subfolder used as an input, not this project's spec log.
- Supabase project is wired via `.mcp.json` (MCP server) and `lib/supabase/*`; auth session refresh happens in the root `proxy.ts` (see the Next.js 16 note above — this is NOT a `middleware.ts` file).
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`).
- `next.config.ts` currently has no custom configuration.
