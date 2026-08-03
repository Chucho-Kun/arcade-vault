---
name: juego-nuevo
description: Porta un juego standalone a Arcade Vault con su leaderboard — escribe la spec y la implementa paso a paso. Cubre juegos de references/resources/started-games/ y también código traído de fuera.
disable-model-invocation: true
argument-hint: '<slug> del juego (ej. tetris) o ruta al código fuente'
---

# /juego-nuevo — Porta un juego con su leaderboard a Arcade Vault

This skill writes a spec for porting a standalone game (canvas + `game.js`, typically) into Arcade Vault with a real leaderboard, then implements that spec step by step. It packages everything the project already learned by hand while building SPEC 04 (`specs/04-asteroids-game.md`, Asteroids as a Client Component) and SPEC 05 (`specs/05-asteroids-scores.md`, anonymous score saving) — so the next game doesn't re-discover the same traps from scratch.

**Your replies must be in the same language as the initial prompt.** If the initial prompt is in Spanish, reply in Spanish; if in English, reply in English.

## Philosophy

This is `/spec` + `/spec-impl` specialized for one recurring shape of feature. It does not replace them — it **reads and follows them**. Everything generic about writing a good spec (one-sentence objective, explicit out-of-scope, boolean acceptance criteria, decisions with reasons) lives in `.agents/skills/spec/SKILL.md` and its `template.md`; everything generic about implementing an approved spec (branch naming, `AutoCreateBranch`, one-step-at-a-time with diff review) lives in `.agents/skills/spec-impl/SKILL.md`. This skill adds only what is specific to porting a game: the questions that are actually still open after SPEC 04/05, and the technical invariants (RAF cleanup, `preventDefault`, RLS shape, `proxy.ts` exception) that must not be re-derived by trial and error every time.

If `spec` or `spec-impl` change (they are tracked from `Klerith/fernando-skills` in `skills-lock.json`), this skill picks up the new flow automatically because it reads them at runtime instead of duplicating their rules in its own text.

## Command flow

### Phase 0 — Inherit conventions

Before anything else, read in full:

1. `.agents/skills/spec/SKILL.md` — phase structure, hard rules ("never write code during this command", "never mark Approved automatically"), question tone, and the `specs/.spec-config.yml` seeding step.
2. `.agents/skills/spec/template.md` — canonical spec structure.
3. `.agents/skills/spec-impl/SKILL.md` — Approved-state validation in any language, branch name derivation (`spec-NN-slug`), `AutoCreateBranch` handling, and the "one step, one diff, one pause" rhythm.

Apply those rules for everything generic. This skill's own instructions below only cover what differs.

### Phase 1 — Understand the project and locate the game

1. Read `CLAUDE.md` at the project root for architecture and the Next.js 16 warning (breaking changes vs. training data — consult `node_modules/next/dist/docs/` before writing any routing/data-fetching code).
2. List `specs/` to determine the next sequential number and read the two most recent specs to pick up current conventions.
3. Query the existing catalog: `execute_sql` on `select id, title, short, cover, sort_order from public.games order by sort_order`. Several seeded rows already describe games waiting to be ported (e.g. `caida` → Tetris, `bloque-buster` → Arkanoid/breakout, `serpentina` → Snake, `invasores` → Space Invaders) — this matters for Phase 2, question 1.
4. Resolve where the game's source lives:
   - If the argument matches a folder under `references/resources/started-games/`, use it.
   - Otherwise ask for a path, a repo, or pasted code. Never assume `references/` is the source.
5. **Discover and read every `SKILL.md`/`CLAUDE.md`/`AGENTS.md`/`specs/` the source game brings**, regardless of where it came from:
   ```bash
   find <game-dir> -iname "SKILL.md" -o -iname "CLAUDE.md" -o -iname "AGENTS.md"
   ls <game-dir>/specs 2>/dev/null
   ```
   - Read every match. A game's own `CLAUDE.md` documents its architecture in the author's own words (see `references/resources/started-games/03-tetris/CLAUDE.md` for the shape to expect: file roles, key identifiers, game-loop internals, state flags).
   - If a game's `specs/` folder exists (e.g. `04-arkanoid/specs/03-sonidos-y-niveles.md`), read it — it explains *why* the game works the way it does (level systems, sound triggers), which the flat `game.js` alone won't tell you.
   - If a found `SKILL.md` is a copy of this repo's `spec`/`spec-impl` (compare against `.agents/skills/spec/SKILL.md` and `.agents/skills/spec-impl/SKILL.md` — same content, just vendored into the game's own folder), say so and move on: it carries no game-specific context, it's just the game's own author having used the same spec-driven workflow.
   - **Never treat the source game's `.agents/`, `.claude/`, `specs/`, `skills-lock.json`, or `README.md` as material to port.** They are read-only context for you. Only code, assets, and CSS get ported into Arcade Vault.
6. Inventory what the game actually brings: a single `game.js`, or sibling scripts (`levels.js`, `assets/spritesheet.js`); a stylesheet; binary assets (`.png`, `.mp3`, …); fixed canvas size; which keys it reads.

### Phase 2 — Questions (one numbered block)

Ask only what SPEC 04/05 left genuinely open for this new game — everything else below is already decided project-wide and must not be re-asked.

1. **Catalog row.** Rename an existing row (precedent: `rocas` → `asteroids` in `supabase/migrations/0004_rename_rocas_to_asteroids.sql`) or insert a new one? If renaming, propose the best-fitting candidate from the Phase 1 catalog query by thematic match, and flag that any `scores` rows with that `game_id` must be deleted first (the FK has no `ON UPDATE CASCADE`).
2. **Leaderboard model.** Dedicated table `<slug>_scores` + `submit_<slug>_score` RPC (exact replica of the SPEC 05 pattern, `supabase/migrations/0005_asteroids_scores.sql`), or a generic `submit_game_score(p_game_id, p_player_name, p_score)` RPC that writes only to `scores` after validating `game_id` against `public.games`? Check first (`execute_sql`, `select proname from pg_proc where proname = 'submit_game_score'`) whether the generic RPC already exists from a previous game port — if it does, this game reuses it and adds no new SQL for writes; if not and the user picks it, this migration creates it once for the whole project.
3. **Catalog copy.** Propose `title`/`short`/`long` from the source material; let the user correct.
4. **Cover art.** Reuse an existing `cover-*` class from `app/globals.css` (currently `cover-bricks`, `cover-tetro`, `cover-snake`, `cover-glot`, `cover-invaders`, `cover-rocas`, `cover-rana`, `cover-duelo`) or create a new one. **If new, invoke `/frontend-design`** — `CLAUDE.md` requires it for UI design work.
5. **Visual treatment of the game itself.** Port the original look as-is, or reskin it toward the `--av-*` design tokens? This determines how much new CSS lands in `app/globals.css` beyond the canvas container.

Anything not on this list is already fixed project-wide: anonymous play (no login required, matching `/juegos/asteroids/jugar`), free-text player name with Enter-to-save (no separate save button), no fraud prevention, no game telemetry beyond the score. If the user wants to deviate from one of these defaults for this specific game, record it explicitly in the spec's Decisions section — don't silently apply it project-wide.

### Phase 3 — Write the spec

Generate `specs/NN-<slug>-game.md` following `.agents/skills/juego-nuevo/template.md` (which itself extends the base `.agents/skills/spec/template.md` with the game-porting-specific Data model, Implementation plan, Acceptance criteria and Risks shown there). State starts as `Draft` — never `Approved` automatically, same rule as `/spec`.

Show the full spec and get confirmation before writing the file, same as `/spec` Phase 3 — but since the template is already filled from the project's fixed invariants plus the Phase 2 answers, this can be shown as one complete draft rather than section-by-section; ask the user to review it as a whole and request changes if needed.

Seed `specs/.spec-config.yml` if missing, per `/spec`'s Phase 4 step 6.

### Phase 4 — Implement

Follow `/spec-impl` Phase 2–4 exactly: validate the spec's state means Approved, create/switch to branch `spec-NN-<slug>-game` per `AutoCreateBranch`, show the spec summary, then implement the plan **one step at a time, pausing for diff review after each one**. Do not skip ahead.

While implementing, apply the invariants below — they are the accumulated knowledge this skill exists to preserve.

## Game-porting invariants

### Game loop porting rules

Living reference: `components/games/AsteroidsGame.tsx`.

- All logic goes inside `create<Name>Game(canvas, hooks)`, a closure returning `{ destroy() }`. **Zero module-level mutable state** — with React StrictMode, HMR, and remounts on navigation, module-level state duplicates the animation loop or throws "Identifier already declared".
- `let rafId: number | null = null`; `destroy()` calls `cancelAnimationFrame(rafId)`.
- Keyboard listeners stored as named references (`handleKeyDown`/`handleKeyUp`) and removed in `destroy()`.
- `e.preventDefault()` **only** for the keys the game actually uses (e.g. arrows, Space) — otherwise those keys scroll the page or re-trigger a focused button, since this is a real page now, not a standalone `index.html`.
- Mount via `useEffect(() => { const g = create<Name>Game(ref.current, hooks); return () => g.destroy(); }, [])` in a `"use client"` wrapper component.
- Provide `onGameOver(score)` and `onRestart()` hooks from the start — SPEC 04 deferred them as speculative, SPEC 05 needed them immediately after. They are no longer speculative for any new game; wire them from step 1.
- Fixed dimension constants (`const W = 800; const H = 600`) may stay module-level — they're immutable, not state.

### Score-saving overlay

- HTML overlay positioned over the canvas, **never drawn inside the canvas**: wrap `<canvas>` in a `position: relative` container and absolutely-position the overlay.
- State machine `"idle" | "saving" | "saved" | "error"`; the `<input>` disables during `"saving"` to prevent double-submit.
- Enter saves; no separate button. `maxLength={16}` on the input, matching the RPC's name truncation.
- **Verified risk from SPEC 05:** the global `keydown` listener captures Space to restart the game regardless of focus. Typing a name containing a space, or pressing Enter, can collide with that. The global handler must ignore `Space`/`Enter` when the name `<input>` has focus (check `document.activeElement`, or stop propagation from the input's own handler). Test by hand with a name containing spaces before closing this step.

### Files touched per new game

| File | Action | Pattern to copy |
| --- | --- | --- |
| `supabase/migrations/000N_<slug>.sql` | Create | `0004_rename_rocas_to_asteroids.sql` + `0005_asteroids_scores.sql` |
| `components/games/<Name>Game.tsx` | Create | `components/games/AsteroidsGame.tsx` |
| `components/games/<slug>/*.ts` | Create if the game has sibling scripts | — |
| `public/games/<slug>/**` | Create if the game has binary assets | — |
| `app/juegos/<slug>/page.tsx` | Create (literal folder) | `app/juegos/asteroids/page.tsx` |
| `app/juegos/<slug>/jugar/page.tsx` | Create (literal folder) | `app/juegos/asteroids/jugar/page.tsx` |
| `app/juegos/<slug>/jugar/actions.ts` | Create | `app/juegos/asteroids/jugar/actions.ts` |
| `lib/queries.ts` | Add reader only if dedicated table | `getAsteroidsScores` — if the generic RPC was chosen instead, `getGameScores("<slug>")` already works, add nothing |
| `lib/database.types.ts` | Regenerate via MCP | `generate_typescript_types` — never hand-edit |
| `proxy.ts` | Extend `PUBLIC_GAMES` | see below |
| `app/globals.css` | Add a scoped block | existing Asteroids block for the pattern |

Reuse without modifying: `components/GameDetail.tsx` (already has the empty-leaderboard state and the `—` for `best === 0`), `components/GameCard.tsx`, `lib/supabase/server.ts`.

### `proxy.ts` — extend, don't nest lookaheads

Today it hardcodes a single slug via a negative lookahead. When adding a second (or later) public game, convert it to a readable list instead of nesting more lookaheads:

```ts
const PUBLIC_GAMES = ["asteroids", "<slug>"] as const;
const PROTECTED_PATH = new RegExp(
  `^/juegos/(?!(?:${PUBLIC_GAMES.join("|")})/)[^/]+/jugar$`
);
```

Always verify that an existing protected game (e.g. `/juegos/caida/jugar`) still redirects to `/auth` without a session after the change.

### Assets and sibling scripts

- Binary assets (`.png`, `.mp3`, …) go to `public/games/<slug>/`, referenced as `/games/<slug>/file.ext`. Never imported from `components/`.
- Sibling scripts (`levels.js`, `assets/spritesheet.js`) become `components/games/<slug>/levels.ts`, `spritesheet.ts`, etc., with explicit `export`s instead of the `<script>`-tag globals the original relied on.
- Any async image/audio loading must resolve **before** the first `requestAnimationFrame`; `destroy()` must stop any in-flight audio.
- **Never** port the source game's global CSS reset (`* { margin: 0 }`, `body { height: 100vh }`) — it collides with Arcade Vault's `.av-*` design system. Only the canvas and its container get styled.

### Next.js 16 traps

Already fixed in `CLAUDE.md` and SPEC 03's risks — repeated here because they are the most likely mistakes when porting quickly:

- The proxy file is `proxy.ts` at the repo root, exported function `proxy`. **Not** `middleware.ts` — Supabase's own docs still say `middleware.ts`; that's deliberately wrong for this Next.js version.
- `cookies()` is async: `await cookies()`.
- Route `params` is a `Promise`: `const { id } = await params`.
- Literal folders (`app/juegos/<slug>/`) win over the dynamic `[id]` route for that exact slug — this is why porting a new game never requires touching the generic `[id]` route.
- When in doubt about any App Router API, read `node_modules/next/dist/docs/01-app/03-api-reference/` before writing code — don't assume prior Next.js knowledge holds.

### SQL rules

- Views always get `security_invoker = on`.
- RLS enabled on every new table; `SELECT` public, **no** write policies — the RPC is the only write path.
- RPC: `security definer set search_path = ''`, followed by `revoke execute … from public` then `grant execute … to anon, authenticated`.
- Apply with MCP `apply_migration`, and keep the same SQL saved under `supabase/migrations/`.
- Run `get_advisors` (type `security`) after every migration.

## Hard rules

- **Never write code before the spec is written and confirmed.** Same rule as `/spec`.
- **Never mark a spec `Approved` automatically.** The human does that after re-reading it.
- **Never skip Phase 0 or Phase 1's `SKILL.md`/`CLAUDE.md` discovery** — porting a game without reading what the source repo itself documented about it is how the OVNI-mention mistake from SPEC 04 (an original description mentioning a mechanic the code didn't have) gets repeated.
- **Never copy the source game's `.agents/`, `.claude/`, `specs/`, `skills-lock.json`, or `README.md` into this project.** Only code, assets, and CSS.
- **If a step reveals an ambiguity the spec doesn't resolve**, stop, describe it, present 2–3 concrete options, and wait — same as `/spec-impl` Phase 4.

## Arguments

If invoked as `/juego-nuevo tetris`, look for a matching folder under `references/resources/started-games/` first (case-insensitive, ignoring numeric prefixes like `03-`). If invoked as `/juego-nuevo` with no argument, or with an argument that doesn't match anything under `references/`, ask where the game's source lives.
