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

---

## 2026-08-04 — third pass, Asteroids-only re-confirmation (explicit narrow scope)

**Requested by:** user, explicit ask to focus *exclusively* on Asteroids this pass
(`components/games/AsteroidsGame.tsx` + `app/juegos/asteroids/`) — audit skins present/missing, design the
three token sets, do not touch code, update the two docs "dejando claro que esta pasada cubrió Asteroids."

**Method:** re-read `app/globals.css` (full) and `components/games/AsteroidsGame.tsx` (full) live rather
than trusting the prior session's summary, per this agent's own rule not to skip re-deriving unless there's
no new reason to revisit. Also read, for the first time in this log, the three route files under
`app/juegos/asteroids/` (`page.tsx`, `jugar/page.tsx`, `jugar/actions.ts`) that hadn't been individually
inspected before (prior sessions only inspected the `.asteroids-save-*` CSS classes in `globals.css`, not
the route components themselves). Ran `git log --oneline -- components/games/AsteroidsGame.tsx
app/juegos/asteroids/` to confirm no commits landed since the prior audit (`d141d9f feat: implement
asteroids score saving (spec-05)` remains the most recent touch to this game) — i.e. this is a confirmation
pass, not a re-audit of changed code.

**Finding: no drift.** `AsteroidsGame.tsx` is unchanged in substance from the prior audit — still 100%
hardcoded canvas literals (`#fff`, `#000`, `#0ff`, `rgba(255,130,0,0.85)` for the thruster flame with no
token equivalent), zero `getComputedStyle` calls anywhere in the file. Confirms the prior session's
line-by-line element→literal map (`Bullet.draw`, `Asteroid.draw`, `Ship.draw` incl. thruster flame,
`PowerUp.draw`, `Particle.draw`, `drawLifeIcon`, `drawHUD`, `drawOverlay`, background `fillRect`) is still
accurate as-is.

**New (incremental) finding this pass:** the two route files (`app/juegos/asteroids/page.tsx`,
`app/juegos/asteroids/jugar/page.tsx`) are clean — no inline `style=` props, no hex/rgb literals, no
Tailwind color utility classes. `page.tsx` just composes `<GameDetail>` (a shared, non-Asteroids-specific
component) with Supabase data; `jugar/page.tsx` only uses the existing `.av-asteroids-play`/`.btn.ghost`
classes (both token-driven in `globals.css`) plus `<AsteroidsGame />`. `jugar/actions.ts` is a server
action with zero rendering/styling concerns. Net effect: **every non-canvas surface of the Asteroids
feature is already skin-ready for free** — the entire gap is confined to the canvas draw calls inside
`AsteroidsGame.tsx`; nothing in the surrounding route scaffolding needs to change. This narrows (and
confirms) the blast radius already implied by the prior session's finding about `.asteroids-save-*`
reading tokens correctly.

**Token proposal:** unchanged from the prior session (`--av-canvas-bg`, `--av-canvas-ink`, `--av-flame`,
`--av-glow-strength`, plus the clásico/neon/retro overrides of the existing `--bg`/`--ink`/`--cyan`/
`--magenta`/`--yellow`/`--green`/`--line` family, and the flagged retro `--magenta` → amber-orange
reassignment). Re-verified the dark-background contrast reasoning by eyeballing each accent again against
its skin's `--bg`: neon (`--cyan #00fff5`, `--magenta #ff00e5`, `--green #39ff14` all vs. `--bg #0a0612`)
and retro (`--ink #d8cfa8`, `--green #2fbf5f`, `--yellow #e8b23d` vs. `--bg #120e08`) — no changes to the
prior conclusions, no new washout risk identified. The retro-amber-vs-background delta-L margin flagged
previously (~40 minimum) still stands as the one number to double-check on a real screen before
implementation.

**No regressions to report** — this is a same-day confirmation pass on the same unchanged code; nothing
shipped in between to regress.

**Next action recommended:** unchanged — run `/spec` to create `specs/10-juego-skins.md`. Given this
pass's scope was Asteroids-only by explicit request, and Asteroids is confirmed as both (a) the worst-off
game at the canvas layer and (b) fully clean at the route-scaffolding layer, Asteroids remains the natural
first slice for that spec — its DOM chrome needs zero changes, only the canvas draw calls need the
token-lookup refactor mapped above.

---

## 2026-08-04 — Snake-focused deep-dive (parallel session, additive to same-day Asteroids audit)

**Requested by:** user, explicit ask scoped only to Snake ("Enfócate exclusivamente en el juego Snake...").
Told explicitly this ran in parallel with another instance auditing Asteroids, and to append additively to
both shared files rather than rewrite/clobber their content.

**Scope read:** `CLAUDE.md` spec table, `app/globals.css` (full, confirmed only `.cover-snake` exists —
zero `.snake-*` game-chrome selectors), `components/games/SnakeGame.tsx` (full, both the `createSnakeGame`
canvas engine closure and the `SnakeGame` React component/JSX), `components/games/snake/sprites.ts` (full).
Re-read `.claude/agents/skin-designer-memory.md` and `references/resources/skins/todo.md` first — both
already existed from the same-day Asteroids session, so this entry builds on that vocabulary (unprefixed
`--bg`/`--cyan`/etc. tokens, proposed `--av-canvas-bg`/`--av-canvas-ink`/`--av-flame`/`--av-glow-strength`)
rather than re-deriving it.

**Snake compliance finding:** `SnakeGame.tsx`'s canvas engine is a smaller, mostly-token-ready surface
compared to Asteroids (one `drawSnake()` function, two lines in `drawFruit()`, one background `fillRect`),
but is still not compliant today:
- `drawGrid()` **already** reads `--line` via `getComputedStyle` with a hardcoded fallback (`GRID` const) —
  the one piece of Snake that was already skin-ready, matching the pattern noted for Tetris in the earlier
  Asteroids-session entry.
- `drawSnake()` shadow/fill color is a module constant `GREEN = "#00ff88"` that happens to equal `--green`'s
  value but is never read from the DOM — same "coincidental clásico" pattern as everywhere else.
- The snake **head** fill (`"#ccffe8"`, a light mint) has **no existing token equivalent at all** — unlike
  every other literal in this file (which at least coincidentally match an existing `--*` value), this one
  needs a genuinely new token. Proposed `--av-snake-head` for it.
- Eye fill (`"#0a0a0f"`) coincidentally equals `--bg`.
- Special-fruit glow (`shadowColor = "#f5ff00"`) coincidentally equals `--yellow`.
- Canvas clear color (`"#000"`) maps to the already-proposed `--av-canvas-bg`.
- **Normal-fruit body color is not tokenizable at all**: it comes from a raster spritesheet
  (`/games/snake/fruits.png`, drawn via `ctx.drawImage`), not a `fillStyle`/`strokeStyle` literal. Recoloring
  fruit per skin would require alternate art, not CSS custom properties — documented as a known limitation
  of the skins system for this game, not a gap this spec should try to close.

**New finding not present in the Asteroids-session entry:** Snake has **zero CSS backing at all** for its
own game chrome. The JSX already references `.snake-stage`, `.snake-board-wrap`, `.snake-canvas`,
`.snake-overlay`, `.snake-overlay-box`, `.snake-overlay-title`, `.snake-overlay-score`, `.snake-overlay-hint`,
`.snake-panel`, `.snake-controls` — none of these selectors exist in `app/globals.css` (confirmed by
grepping the full file; only `.cover-snake`, the unrelated catalog-card art class, matched). This is
consistent with `CLAUDE.md`'s note that spec-08 is "in progress — routes not wired yet," but it means Snake's
skin gap has a layer Tetris and Asteroids don't: before token-driven skinning can even apply to the DOM
chrome around the canvas, that chrome needs its CSS written in the first place. Flagged this as a
prerequisite for whoever implements skins for Snake, not something this agent is recommending be pulled
into the skins spec's own scope — more naturally spec-08's remaining work. Two classes Snake's JSX already
reuses from Asteroids' existing CSS (`.asteroids-save-input`, `.asteroids-save-msg`, `.asteroids-save-error`,
all already token-driven via `var(--cyan)`/`var(--magenta)`/`var(--ink)`) are the one part of Snake's chrome
that would already re-skin for free.

**Token decision made this session:** proposed `--av-snake-head` (new token, not reusing `--green` or
`--ink`) — clásico value is the existing literal (`#ccffe8`, pure extraction, no visual change), neon value
pushes toward a near-white cyan-tinted mint (`#eafffb`) to read as "the brightest point of the neon green
body," retro value stays in the same warm-green phosphor family but paler (`#cfe6a8`) rather than jumping to
the retro skin's reassigned amber `--magenta`, specifically to keep Snake reading as a green-phosphor
creature rather than picking up an unrelated accent. Contrast check for this token is against the
**body color it sits next to** (`--green`), not against `--bg`, since the head is drawn as a snake segment
surrounded by other segments, not as a bare canvas element — noted this explicitly as a different contrast
question than the bg-vs-accent checks used for every other token so far.

**Regression / drift note:** no new games shipped with hardcoded colors since the Asteroids-session entry
earlier today (same day, no intervening commits to `components/games/`) — this is a deeper look at a game
already flagged as "clásico-only," not a new regression. The one genuinely new fact surfaced this session is
the missing `.snake-*` CSS block, which the earlier same-day entry didn't call out (it only compared Snake's
`--line`-reading pattern to Tetris's, not the surrounding DOM chrome's CSS existence).

**Files touched:** appended this entry to `.claude/agents/skin-designer-memory.md` (this file); updated
`references/resources/skins/todo.md` additively — expanded the Snake compliance-table row, added a
"Mapeo específico para Snake" section (mirroring the existing Asteroids one), added `--av-snake-head` to all
three token blocks (clásico/neon/retro) plus its contrast justification, added a Snake-specific note under
the selector section and under "Próximo paso." Re-read `todo.md` immediately before writing to minimize risk
of clobbering the parallel Asteroids session's edits; did not remove or alter any Asteroids-authored content.

**Next action recommended:** unchanged from the Asteroids-session entry — run `/spec` to create
`specs/10-juego-skins.md`. This session's addition: if Snake's implementation is pulled forward instead of
staying fast-follow, recommend sequencing it after spec-08 finishes wiring Snake's routes/CSS (since the
`.snake-*` CSS block spec-08 would need to write is the same block spec-10 would need to add `data-skin`
overrides to) — a sequencing suggestion for the human, not a scope change this agent is asserting on its own.
