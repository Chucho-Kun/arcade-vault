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

## Project

Arcade Vault (`app/globals.css`, README in Spanish): a planned platform for playing games online and competing for the highest score. The `create-next-app` scaffold has been reskinned with the arcade theme (see Architecture below), but no vault/arcade-specific routes, components, or data layer exist yet — `app/auth/`, `app/salon/`, `app/juegos/[id]/jugar/`, `components/`, and `lib/` are present on disk as empty placeholder directories.

The README states this project follows **Spec Driven Design**, built around `/spec` and `/spec-impl` workflows/skills from https://github.com/Klerith/fernando-skills, installed via:
```bash
npx skills@latest add Klerith/fernando-skills
```
Check for `/spec` and `/spec-impl` commands/skills before starting feature work — specs should drive implementation rather than ad-hoc coding.

There is no test setup in this repository yet.

## Skills

Usa siempre /frontend-design para diseñar la interfaz de usuario

## Architecture

- **App Router** under `app/`: `app/layout.tsx` defines the root HTML shell (Press Start 2P pixel font + JetBrains Mono, full-height flex layout via `.av-main`), `app/page.tsx` is the current placeholder home route (a "welcome screen" hero, to be replaced by the actual game library).
- `app/globals.css` holds the full arcade/CRT design system (custom `--av-*` tokens, `.av-*` component classes for nav, cards, player HUD, hall of fame, etc.) ported from `references/resources/templates/styles.css`. There are no `dark:` variants — the theme is a single fixed dark palette.
- `references/resources/templates/` is a static React (UMD/Babel) prototype of the full app (biblioteca, detalle, reproductor, auth, salón de la fama screens) — the reference implementation to port into the App Router, not part of the running app itself.
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`).
- `next.config.ts` currently has no custom configuration.
