# skin-designer — historical log

Append-only. Never edit or delete prior entries — add a new dated entry each session.

---

## 2026-08-04 — first run, Asteroids-focused audit

**Requested by:** user, explicit ask ("diseña los skins clásico/neon/retro para Asteroids").

**Scope read:** `CLAUDE.md` spec table, `app/globals.css` (full, 1342 lines), all three shipped game
components (`AsteroidsGame.tsx`, `TetrisGame.tsx`, `SnakeGame.tsx`). No prior memory/todo files existed —
this is the agent's first invocation in this repo.

**Token vocabulary catalogued from `app/globals.css`:**
`--bg #0a0a0f`, `--bg-2 #0f0f18`, `--bg-3 #15151f`, `--ink #e6e9ff`, `--ink-dim #8a8fb5`,
`--ink-faint #4a4f70`, `--cyan #00f5ff`, `--magenta #ff006e`, `--yellow #f5ff00`, `--green #00ff88`,
`--gold #ffcf3a`, `--silver #c7d0e0`, `--bronze #d97a3a`, `--line rgba(0,245,255,.18)`,
`--line-2 rgba(255,255,255,.06)`. Mirrored into Tailwind v4 space via `@theme inline` as `--color-*`.
No `--av-` prefix is actually used anywhere in the codebase today (theme vars are bare `--bg`/`--cyan`/etc,
not `--av-bg`); component classes are `.av-*` (nav, hero, hall, player, etc.) but the CSS custom properties
themselves are unprefixed. Noting this because CLAUDE.md's own agent description says "`--av-*` / `--color-*`
custom-property system" — in practice it's `--*` (unprefixed) + `--color-*` (Tailwind mirror). Future
proposals in this log use `--av-` prefixes only for *new* tokens being proposed (canvas ink, flame, glow
strength) to avoid colliding with the unprefixed existing names — that's a deliberate naming choice, not
a correction of the existing system.

**Asteroids compliance finding (the deep-dive of this session):** `components/games/AsteroidsGame.tsx`
renders 100% via hardcoded canvas literals — `#fff` (bullets, asteroid outline, ship outline, life icons,
particles, HUD score/level text, overlay text), `#000` (canvas clear/background), `#0ff` (powerup
stroke/fill/text, triple-shot HUD text), `rgba(255,130,0,0.85)` (thruster flame — this color has *no*
corresponding token in `app/globals.css` at all, not even by coincidence of value). Unlike Tetris and Snake,
Asteroids' canvas code never once calls `getComputedStyle` to read a CSS custom property — it is the
least skin-ready of the three shipped games at the canvas-rendering layer. The DOM chrome around the
canvas (`.asteroids-save-input`, `.asteroids-save-msg`, `.asteroids-save-error` in `app/globals.css`)
*does* correctly read `var(--cyan)` / `var(--magenta)` / `var(--ink)`, so that part would re-skin for
free once token overrides exist — only the canvas itself is the blocker.

**Regression / drift note:** Tetris and Snake both read `--line` via `getComputedStyle` for their grid
color (a good pattern), but neither reads any *accent* tokens for body/piece colors — those are still
hardcoded hex tables (`COLORS` array in Tetris, `GREEN`/head/eye colors in Snake). So even the two
"better" games are still clásico-only in practice; Asteroids is just the worst offender, not an outlier.

**Token decisions made this session (proposal, not yet implemented):**
- Introduced (proposed, not shipped) `--av-canvas-ink` — decouples canvas foreground stroke/fill from
  the DOM `--ink` value, because today's canvas literal is pure `#fff`, not `--ink`'s `#e6e9ff` — keeping
  them separate lets clásico stay a byte-for-byte no-op (`--av-canvas-ink: #fff`) while neon/retro can
  tint it without touching the DOM ink token used everywhere else in the UI.
- Introduced (proposed) `--av-canvas-bg` for canvas clear-color, same no-op-preserving reasoning
  (clásico `#000`, distinct from `--bg`'s `#0a0a0f`).
- Introduced (proposed) `--av-flame` for the Asteroids thruster color specifically, since no existing
  token maps to "warm orange" and reusing `--yellow`/`--magenta` directly would visibly change clásico.
  Clásico value is the literal already in code (`rgba(255,130,0,0.85)`) so this is a pure extraction,
  no visual change.
- Introduced (proposed) `--av-glow-strength` as a *design intent* marker (1 / 1.6 / 0.6 for
  clásico/neon/retro) — flagged explicitly in the proposal that `app/globals.css` does not currently
  parameterize glow blur/alpha through any variable (every `text-shadow`/`box-shadow` bakes its own
  rgba+blur literal), so actually wiring this up is real refactor work for whoever implements the spec,
  not a drop-in override block like the color tokens are.
- **retro skin: reassigned `--magenta` to an amber-orange (`#c97a4a`)** rather than keeping a desaturated
  pink, to commit to the "monochrome green/amber phosphor" brief rather than a half-measure. Flagged this
  explicitly as high-blast-radius: `--magenta` is used structurally all over the DOM (game-over modal
  border, hall-of-fame accents, chip active state, etc.), not just in games — so this choice will visibly
  change non-game screens under `data-skin="retro"` too, which may or may not be desired. Left as a
  flagged decision for the human to confirm, not silently assumed.
- Neon background shift kept intentionally tiny (`#0a0a0f` → `#0a0612`, a few points of warmth/purple
  only) specifically to avoid the contrast trap called out in my brief — a bg that drifts too far from
  near-black risks washing out any accent whose alpha-based glow assumes a very dark backdrop.

**No regressions to report yet** (first run — nothing shipped since to compare against).

**Next action recommended:** run `/spec` to create `specs/10-juego-skins.md` (next free number per
`CLAUDE.md`'s table, which currently ends at `09-ranaria-game.md`) using this session's token proposal as
the Data Model / Design input. Scope should probably cover Asteroids first (this session's focus) and
Tetris/Snake as fast-follow, since all three need the same category of fix (canvas literals → token reads)
but Asteroids needs the most work (zero existing `getComputedStyle` calls to build on).

---

## 2026-08-04 — same-session follow-up: skin selector added to scope (mid-turn user correction)

**Requested by:** user, mid-turn message: "Quiero que consideres que si el juego no tiene el selector de
skins se lo agregues." Interpreted as: the design deliverable must explicitly account for a skin-selector
UI, not just the color tokens — not as a request for this agent to write the selector's code.

**What changed:** Confirmed via the same file reads already done this session (no new code reading needed)
that **none** of the three shipped games (`AsteroidsGame.tsx`, `TetrisGame.tsx`, `SnakeGame.tsx`) have any
UI control to pick a skin — no dropdown, chip group, or button anywhere in `app/juegos/*/page.tsx` or
`jugar/page.tsx`. This is a gap independent of (additive to) the token-hardcoding gap already documented:
even a fully tokenized Asteroids would still only ever render `clásico` without a way to flip `data-skin`.

**Design added to `references/resources/skins/todo.md`** (new "Selector de skin" section, conceptual only):
- State mechanism: `data-skin` attribute on a container ancestor of the game screen. Left the
  per-game-vs-account-global scope question explicitly unresolved — flagged for the human to decide in
  `/spec`, not assumed by this agent.
- Persistence: `localStorage` (e.g. `av-skin` key), matching the existing client-only pattern
  (`"use client"` + `useEffect`) already used by all three game components.
- UI: reuse the existing `.chip` / `.chip.active` visual pattern already in `app/globals.css` (used today
  in `.av-chips` on the game library) rather than inventing a new control type — three chips, one per skin,
  active one highlighted with the matching accent's border/box-shadow.
- Explicitly noted the selector alone isn't sufficient for the canvas games: flipping `data-skin` auto-
  updates DOM chrome (already reads `var(--cyan)` etc.) but each game's canvas draw loop still needs to
  react to the change (re-read `getComputedStyle` values), which is the same implementation gap already
  documented in the Asteroids canvas-to-token mapping.

**Boundary held:** did not write or touch any file under `app/`, `components/`, or `lib/` — the selector
design was added only to the two agent-owned docs (`todo.md`, this memory file). Reiterated in both docs
that building the actual selector component is `/spec` + `/spec-impl` work, consistent with this agent's
hard rule against writing code, and clarified to the user in the final response that a mid-turn request to
"add" something is being honored as a documentation/design addition, not as authorization to edit
`app/`/`components/`/`lib/`/`app/globals.css` — those hard rules aren't something any message (agent or
user, mid-task) can waive for this agent; only actually switching this session out of the skin-designer
role would change that, which didn't happen here.

**Next action recommended:** unchanged — run `/spec` to create `specs/10-juego-skins.md`, now explicitly
scoped to include both (a) the token/canvas-literal fixes per game and (b) the skin-selector UI (with the
per-game-vs-global decision to be made during `/spec`, not before).
