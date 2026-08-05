---
name: videogame-maker
description: Implementa una spec aprobada siguiendo /spec-impl al pie de la letra y, al terminar el último paso, dispara en secuencia los agentes skin-designer y mobile-porter para auditar skins y readiness móvil del resultado.
disable-model-invocation: true
argument-hint: <NN-spec-name>
---

# /videogame-maker — Implementador de specs con auditoría post-implementación

## Session context

Current repository state:
!`git status --short`

Current branch:
!`git branch --show-current`

Specs available in this folder:
!`ls specs/ 2>/dev/null || echo "The specs/ folder does not exist"`

Branch-creation config:
!`cat specs/.spec-config.yml 2>/dev/null || echo "AutoCreateBranch: true (default, no config file)"`

---

**Your replies must be in the same language as the initial prompt.** If the initial prompt is in Spanish, reply in Spanish; if in English, reply in English.

## Philosophy

This is `/spec-impl` with one addition on top: when the implementation plan's **last step** finishes, it automatically triggers a two-agent audit chain — `skin-designer` then `mobile-porter`, strictly one after the other — so a shipped game/screen never silently skips the skins and mobile-readiness checks the way it has in the past (`references/resources/mobile/todo.md` only exists from spec 10 onward; several games shipped before anyone ran that audit).

This skill does **not** duplicate `/spec-impl`'s rules. `.agents/skills/spec-impl/SKILL.md` has `disable-model-invocation: true`, so it cannot be invoked with the `Skill` tool — instead, **read it in full with the Read tool** and follow it exactly, the same delegation pattern `.agents/skills/juego-nuevo/SKILL.md` uses for `/spec` and `/spec-impl`. If `spec-impl` changes upstream (tracked from `Klerith/fernando-skills` in `skills-lock.json`), this command inherits the change automatically because it reads it at runtime instead of copying its text.

## Command flow

### Phase 0 — Inherit `/spec-impl` verbatim

1. Read `CLAUDE.md` at the project root — the Next.js 16 warning and the spec status table — before touching any code.
2. Read `.agents/skills/spec-impl/SKILL.md` in full with the Read tool.
3. Execute its Phase 1 → Phase 4 **exactly as written**, passing this command's `$ARGUMENTS` as its spec argument:
   - **Phase 1** — identify the spec in `specs/` (by full name, number, or slug); if not found or `$ARGUMENTS` is empty, list available specs and ask, same as `spec-impl`.
   - **Phase 2** — validate the spec's state means "Approved" in any language, using `spec-impl`'s state table and its standard error message verbatim if it doesn't. This is an absolute rule — do not soften it, do not offer to continue anyway.
   - **Phase 3** — derive the branch name `spec-NN-slug`, honor `AutoCreateBranch` from `specs/.spec-config.yml` exactly as `spec-impl` describes (auto-create when `true`/missing, ask `[y/N]` when `false`), then show the spec summary (objective, scope, plan, acceptance criteria).
   - **Phase 4** — implement the plan **one step at a time**: implement a step, summarize files touched, ask "Step N completed. Could you review the diff and let me know if I continue with Step N+1?", wait for explicit confirmation before continuing. If an ambiguity comes up that the spec doesn't resolve, stop, present 2–3 options, wait — do not improvise. If the user asks for something out of scope, remind them it's out of this spec's scope and suggest noting it for the next spec.
4. Do not reinterpret, relax, or shortcut any of the above — this phase's only job is to be `/spec-impl`, faithfully.

### Phase 5 — Post-implementation agent chain (what this command adds)

Trigger condition: **only** once the implementation plan's last step has been completed and reviewed (i.e. `spec-impl` Phase 4 reached its closing message: "All steps of the plan are implemented"). If the run stopped earlier for any reason — spec not Approved, unresolved ambiguity, user cut the session short, a step failed — **do not** trigger this phase. Say explicitly that the audit chain is pending and why.

When the trigger condition is met:

1. Tell the user: "Implementación completa. Lanzo la auditoría post-implementación: skin-designer → mobile-porter (uno después del otro)." (or the English equivalent, matching the session's language).
2. **Call 1 — `skin-designer`.** Use the `Agent` tool alone in its own message (no other tool calls in that turn), with `subagent_type: "skin-designer"` and `run_in_background: false`. Prompt it with concrete context: which spec was just implemented (`specs/NN-slug.md`), the active branch, the list of files touched during Phase 4, and an explicit instruction to audit the repo's *current* state (not a stale memory) and to keep its own two files in sync afterward (`.claude/agents/skin-designer-memory.md` append-only, `references/resources/skins/todo.md` rewritten in place) per its own agent instructions.
3. Wait for it to finish (it runs in the foreground). Relay a concise summary of its findings to the user — its internal report is not visible to them otherwise.
4. **Call 2 — `mobile-porter`.** Only after Call 1 has returned, use the `Agent` tool again, alone in its own message, with `subagent_type: "mobile-porter"` and `run_in_background: false`. Same kind of context (spec, branch, files touched), plus a reminder of its two compliance tables (games vs. site chrome) and its two files to keep in sync (`.claude/agents/mobile-porter-memory.md`, `references/resources/mobile/todo.md`).
5. Relay a concise summary of its findings.
6. **Final consolidated report** to the user, covering:
   - Implementation status: spec, branch, steps completed.
   - A reminder that verifying acceptance criteria one by one, then marking the spec `Implemented` (or the local-language equivalent) and committing, are still the human's call — this command does not do either automatically, matching `spec-impl`'s own closing message.
   - The four files the two agents wrote/updated (they'll show up as uncommitted changes in `git status` — flag this, do not auto-commit them).
   - Each agent's open findings and its recommended next `/spec` (with the next free spec number from `CLAUDE.md`'s table), so the user can decide whether to act on them now or later.

## Hard rules

- **Never call the two agents in the same tool-call batch, and never with `run_in_background: true`.** The order is strictly skin-designer → (it finishes and its result is known) → mobile-porter. This is an explicit project requirement, not a style preference.
- Invoking `/videogame-maker` **is** the user's request to use these two subagents — Phase 5 does not need separate confirmation before calling `Agent`.
- Neither agent writes code. `skin-designer` and `mobile-porter` never touch `app/`, `components/`, `lib/`, or `app/globals.css` — their findings are handed off as a proposal for a future `/spec`, never applied inside this same run.
- Do not mark the spec `Implemented` and do not create a git commit automatically — that stays the human's decision, exactly as `spec-impl` Phase 4 already states.
- If one of the two agents fails or returns nothing useful, report that plainly and still proceed to the next one in sequence — never retry in parallel, never skip straight past without saying so.
- Follow every hard rule already stated in `.agents/skills/spec-impl/SKILL.md` for Phases 1–4; this file does not override any of them.

## Summary of expected behavior

```
/videogame-maker 07-arkanoid-game

  Phase 0  →  Reads .agents/skills/spec-impl/SKILL.md, runs its Phase 1-4 verbatim
              Finds specs/07-arkanoid-game.md, state "Approved" → continues
              Branch spec-07-arkanoid-game created/switched
              Implements step by step, pausing for diff review after each step
              Last step done → "All steps of the plan are implemented."
  Phase 5  →  Agent(skin-designer)  [foreground, alone]  → summary relayed
              Agent(mobile-porter)  [foreground, alone, only after the above returns] → summary relayed
              Consolidated report: acceptance-criteria reminder, 4 files touched by agents,
              open findings, recommended next /spec

/videogame-maker 08-snake-game  (state: Draft / Borrador)

  Phase 0  →  Reads specs/08-snake-game.md, state "Draft" → ❌ stops
              Shows spec-impl's standard error message, no branch, no code
  Phase 5  →  Not triggered. Says the audit chain is pending because implementation didn't run.
```
