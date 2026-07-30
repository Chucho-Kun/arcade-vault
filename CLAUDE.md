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

Arcade Vault (`app/globals.css`, README in Spanish): a planned platform for playing games online and competing for the highest score. The codebase is currently just the default `create-next-app` scaffold (App Router, TypeScript, Tailwind CSS v4) — no vault/arcade-specific features, routes, or data layer exist yet.

The README states this project follows **Spec Driven Design**, built around `/spec` and `/spec-impl` workflows/skills from https://github.com/Klerith/fernando-skills, installed via:
```bash
npx skills@latest add Klerith/fernando-skills
```
Check for `/spec` and `/spec-impl` commands/skills before starting feature work — specs should drive implementation rather than ad-hoc coding.

## Commands

```bash
npm run dev      # start dev server (Next.js, App Router)
npm run build    # production build
npm run start    # run production build
npm run lint     # ESLint (flat config: eslint-config-next core-web-vitals + typescript)
```

There is no test setup in this repository yet.

## Architecture

- **App Router** under `app/`: `app/layout.tsx` defines the root HTML shell (Geist Sans/Mono fonts, full-height flex layout), `app/page.tsx` is the home route.
- Path alias `@/*` maps to the repo root (`tsconfig.json`).
- Styling via Tailwind CSS v4 through `@tailwindcss/postcss` (see `postcss.config.mjs`), with dark-mode variants used throughout (`dark:` classes).
- `next.config.ts` currently has no custom configuration.
