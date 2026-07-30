# SPEC 01 — MVP visual de las 5 pantallas

> **Estado:** Implementado
> **Depende de:** Ninguno (primera spec del proyecto)
> **Fecha:** 2026-07-30
> **Objetivo:** Portar la apariencia completa de las 5 pantallas del prototipo (biblioteca, detalle, reproductor, auth, salón de la fama) al App Router con datos estáticos, sin ninguna interactividad de negocio real.

## Por qué existe esta spec

El repo solo tiene el tema visual (`app/globals.css`) y una pantalla de bienvenida; el resto de rutas (`app/auth/`, `app/salon/`, `app/juegos/[id]/jugar/`) están vacías. En vez de dividir el trabajo en 6 specs incrementales (shell, biblioteca, detalle, auth, reproductor, salón), se decidió consolidar un único MVP: dejar las 5 pantallas visualmente terminadas y navegables entre sí, y reservar toda la lógica de negocio (búsqueda, autenticación, partidas, persistencia de puntajes) para specs futuras.

## Alcance

**Dentro:**

- `components/Nav.tsx` y `components/Footer.tsx`: shell compartido, portado de `references/resources/templates/nav.jsx` y del `<footer>` de `app.jsx`. Navegación real con `next/link`; el enlace activo se calcula con `usePathname()`.
- `lib/games.ts`: los 8 juegos y las 5 categorías, portados verbatim de `references/resources/templates/data.jsx` (`GAMES`, `CATS`).
- `lib/scores.ts`: `PLAYERS` y `seededScores(seed, count)` portados verbatim de `data.jsx`, usados para generar tablas de puntuaciones estáticas y deterministas.
- `app/page.tsx` (Biblioteca): hero, buscador y chips de categoría **renderizados pero no funcionales**, y la grilla completa de `GameCard` con los 8 juegos de `lib/games.ts`.
- `components/GameCard.tsx`: tarjeta con el efecto de inclinación 3D al pasar el mouse (`tiltRef`/`onMouseMove`), portado de `biblioteca.jsx`. Es un efecto puramente visual, se conserva.
- `app/juegos/[id]/page.tsx` (Detalle): ficha del juego (título, descripción larga, categoría, mejor puntuación) y tabla de posiciones de 12 filas generada con `seededScores`. Un `id` inexistente dispara `notFound()`.
- `app/juegos/[id]/jugar/page.tsx` (Reproductor): marco CRT, HUD con valores fijos (puntaje, nivel, vidas) y el arena de juego (nave y enemigos en CSS), portados de `reproductor.jsx`. Sin bucle de juego ni controles de teclado.
- `app/auth/page.tsx` (Auth): tarjeta con pestañas "Iniciar sesión" / "Registrarse" intercambiables (solo cambia qué campos se muestran) y botón de envío que no ejecuta ninguna acción.
- `app/salon/page.tsx` (Salón de la Fama): podio con los 3 primeros y tabla con el resto de las filas, usando `seededScores` con una semilla fija.

**Fuera de alcance (para specs futuras):**

- Búsqueda y filtro por categoría funcionales en la Biblioteca.
- Autenticación real y persistencia de sesión en `localStorage` (clave `av_user`).
- Bucle de juego, controles de teclado, colisiones y puntaje real en el Reproductor.
- Modal de fin de partida y guardado de puntuaciones en `localStorage` (clave `av_scores`).
- Navbar consciente del usuario (mostrar sesión iniciada, botón de cerrar sesión).
- Contador de "CRÉDITOS" funcional (queda como texto fijo `03`).
- Cualquier CSS nuevo: se reutilizan las clases `av-*` ya existentes en `app/globals.css`.

## Modelo de datos

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string; // clase CSS, p.ej. "cover-bricks"
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string;
}

export const GAMES: Game[]; // los 8 juegos de data.jsx
export const CATS: ("TODOS" | GameCategory)[]; // ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"]
```

```ts
// lib/scores.ts
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
}

export const PLAYERS: string[];
export function seededScores(seed: number, count?: number): ScoreRow[];
```

Ambos módulos son estáticos: no hay lectura ni escritura de `localStorage` ni de red en esta spec.

## Plan de implementación

1. Crear `lib/games.ts` con `GAMES` y `CATS` tipados, portados de `data.jsx`.
2. Crear `lib/scores.ts` con `PLAYERS` y `seededScores`, portados de `data.jsx`.
3. Crear `components/Nav.tsx` (Client Component: `usePathname`, estado del panel móvil) y `components/Footer.tsx` (Server Component); insertarlos en `app/layout.tsx` alrededor de `<main className="av-main">`.
4. Crear `components/GameCard.tsx` con el efecto de tilt, portado de `biblioteca.jsx`.
5. Reescribir `app/page.tsx` como Biblioteca: hero + buscador/chips estáticos + grilla de `GameCard` con `GAMES`.
6. Crear `app/juegos/[id]/page.tsx`: leer `params` (es una `Promise` en Next 16.2.12), buscar el juego en `GAMES`, `notFound()` si no existe, renderizar ficha + tabla de `seededScores`.
7. Crear `app/juegos/[id]/jugar/page.tsx`: marco CRT + HUD estático + arena CSS.
8. Crear `app/auth/page.tsx`: tarjeta con pestañas intercambiables (estado local de UI, sin lógica de negocio).
9. Crear `app/salon/page.tsx`: podio + tabla, usando `seededScores` con semilla fija.

## Criterios de aceptación

- [ ] `npm run dev` arranca sin errores en consola.
- [ ] `/` muestra la grilla con los 8 juegos de `lib/games.ts`.
- [ ] Escribir en el buscador o pulsar una categoría no cambia los juegos mostrados en la grilla.
- [ ] `/juegos/caida` muestra título, descripción larga, mejor puntuación y una tabla de 12 filas generada por `seededScores`.
- [ ] `/juegos/no-existe` devuelve 404.
- [ ] `/juegos/caida/jugar` muestra el marco CRT, el HUD con valores fijos y el arena con nave y enemigos en CSS.
- [ ] `/auth` muestra el formulario con pestañas "Iniciar sesión" / "Registrarse" intercambiables; el botón de envío no realiza ninguna acción.
- [ ] `/salon` muestra el podio de los 3 primeros y una tabla con el resto de las filas.
- [ ] El enlace activo de la navbar coincide con la ruta actual en las 5 pantallas.
- [ ] Por debajo de 840px la navbar colapsa a hamburguesa con panel móvil funcional (abre y cierra).
- [ ] `npm run build` y `npm run lint` pasan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** consolidar el roadmap de 6 specs en una sola spec de MVP visual. Razón: se prefiere un único hito de "todas las pantallas se ven bien" antes de repartir la interactividad en specs separadas.
- **Sí:** datos estáticos en `lib/`, portados verbatim del prototipo (`GAMES`, `CATS`, `PLAYERS`, `seededScores`). Razón: se necesitan datos realistas para que las tarjetas y tablas no se vean vacías, sin depender de backend.
- **Sí:** conservar el efecto de tilt 3D de `GameCard` aunque requiera `"use client"`. Razón: es un efecto puramente visual/presentacional, no lógica de negocio, y es fiel al prototipo.
- **No:** persistencia real en `localStorage` (`av_user`, `av_scores`) en esta spec. Razón: es lógica de negocio real, se difiere a specs futuras de auth y reproductor.
- **No:** búsqueda y filtro funcional en la Biblioteca. Razón: mismo motivo, el buscador y los chips son decorativos en este MVP.
- **No:** navbar consciente del usuario. Razón: depende de la lógica de autenticación, que está fuera de alcance.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| En Next.js 16.2.12, `params` en `app/juegos/[id]/page.tsx` es una `Promise`, no un objeto plano — un error común de quien conoce versiones anteriores de Next. | Usar `async function Page({ params }: { params: Promise<{ id: string }> })` y `const { id } = await params`, verificado contra `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`. |
| Los elementos "no funcionales" (buscador, chips, botón de auth) pueden parecer bugs a simple vista. | Se documenta explícitamente en "Fuera de alcance" y en los criterios de aceptación que no deben reaccionar; no se promete funcionalidad en el copy de la UI. |

## Qué **no** está en esta spec

- Búsqueda y filtro funcionales.
- Autenticación real y sesión persistente.
- Bucle de juego jugable, controles y modal de fin de partida.
- Guardado de puntuaciones.
- Navbar reactiva al estado de sesión.

Cada uno de estos puntos, si se implementa, va en su propia spec.
