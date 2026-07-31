# SPEC 02 — Home landing page

> **Estado:** Approved
> **Depende de:** [[01-mvp-visual-screens]] — reutiliza `lib/games.ts`, `components/Nav.tsx` y las clases `av-*` ya existentes en `app/globals.css`; reemplaza el contenido actual de `/`.
> **Fecha:** 2026-07-31
> **Objetivo:** Portar la landing page "Home" del prototipo (`references/resources/templates/home-about/home.jsx`) a `app/page.tsx`, moviendo la Biblioteca actual a `/juegos` y actualizando la navegación y el CSS global para soportar las nuevas secciones.

## Alcance

**Dentro:**

- `app/page.tsx`: reescrito como Home landing, portado de `home.jsx` — hero con eyebrow/título/subtítulo/CTAs, siluetas flotantes decorativas, sección "¿Por qué Arcade Vault?" (4 feature cards), riel de juegos destacados (`GAMES.slice(0, 6)` de `lib/games.ts`), sección de stats, "Actividad en vivo" (ticker de puntuaciones + top jugadores), sección de precios (plan único gratis + FAQ), y CTA final.
- `app/juegos/page.tsx` (nuevo): contenido actual de Biblioteca (hero, buscador/chips no funcionales, grilla de `GameCard`) movido **verbatim** desde el `app/page.tsx` de hoy.
- `components/Nav.tsx`: se agrega el link "Inicio" (`/`), el link "Biblioteca" pasa a apuntar a `/juegos`, y la lógica de estado activo se actualiza (`isHome = pathname === "/"`, `isBiblioteca = pathname.startsWith("/juegos")`).
- `app/salon/page.tsx` y `app/juegos/[id]/page.tsx`: el link "volver" que hoy apunta a `/` se actualiza a `/juegos` (para no romper el flujo de regreso a Biblioteca).
- `app/globals.css`: se agregan las clases faltantes portadas de `references/resources/templates/home-about/styles.css` — únicamente las relacionadas a Home (`.home-*`, `.hero-eyebrow`, `.hero-scroll`, `.feature-*`, `.mini-*`, `.section-*`, `.stats-inner`, `.stat-*`, `.activity-*`, `.ac-*`, `.ticker`, `.tick-row`, `.tk-*`, `.top-*`, `.tp-*`, `.pricing-*`, `.price-card`, `.pc-*`, `.faq-*`, `.final-*`, `.lb-link`, `.reveal`).
- Nuevo(s) componente(s) de presentación: efecto de reveal-on-scroll (`IntersectionObserver` sobre `.reveal`) como Client Component liviano, siluetas SVG decorativas, y la mini-tarjeta de juego del riel (`MiniCard`) — mismo criterio que `GameCard` en la spec 01: efecto puramente visual, se conserva.
- Los botones CTA del Home (`EXPLORAR JUEGOS`, `CREAR CUENTA`, `VER TODOS LOS JUEGOS`, `VER SALÓN`, `EMPEZAR GRATIS`, `INSERTAR MONEDA`) navegan de verdad con `next/link`/`useRouter` a `/juegos`, `/auth`, `/salon`.
- Datos del ticker de "últimas puntuaciones" y "top jugadores · hoy": arrays estáticos locales dentro del componente Home, copiados **verbatim** del prototipo (no se generan con `lib/scores.ts`).

**Fuera de alcance (para specs futuras):**

- `about.jsx` (Acerca de + formulario de contacto simulado) — spec propia.
- Link "Acerca de" en la navbar — se agrega junto con la spec de About.
- Búsqueda/filtro funcional en `/juegos` — sigue fuera de alcance desde la spec 01.
- Autenticación real, guardado de puntuaciones, contador de créditos funcional — igual que spec 01.
- Cualquier lógica real detrás del ticker/leaderboard del Home (son datos decorativos estáticos, no telemetría real).

## Modelo de datos

Esta spec **no introduce estructuras de datos nuevas y compartidas**. Se omite la sección formal de modelo de datos porque:

- La grilla "Juegos disponibles ahora" reutiliza `GAMES` de `lib/games.ts` (ya existente, `GAMES.slice(0, 6)`), sin cambios de tipo.
- El ticker de "últimas puntuaciones" y el "top jugadores · hoy" son, según lo definido en Alcance, arrays **literales locales** dentro de `app/page.tsx` (copiados verbatim del prototipo), no un módulo exportado de `lib/`. No se tipan como interfaz reusable porque no se consumen desde ningún otro archivo.

Para referencia, su forma (no exportada, inline) es la misma que trae `home.jsx`:

```ts
// literal local dentro de app/page.tsx, sin exportar
type TickerRow = { p: string; g: string; s: number; t: string; c: "cyan" | "magenta" | "yellow" | "green" };
type TopPlayerRow = { r: number; p: string; s: number };
```

## Plan de implementación

1. Mover el contenido actual de `app/page.tsx` (Biblioteca) a `app/juegos/page.tsx` sin cambios funcionales.
2. Actualizar los links "volver" en `app/salon/page.tsx` y `app/juegos/[id]/page.tsx` de `/` a `/juegos`.
3. Portar a `app/globals.css` las clases faltantes de `references/resources/templates/home-about/styles.css` listadas en Alcance (solo las de Home, no las de About/contacto).
4. Crear `components/ScrollReveal.tsx` (Client Component): monta el `IntersectionObserver` sobre `.reveal` una sola vez, sin props ni render visible — equivalente al hook `useReveal()` del prototipo.
5. Crear `components/FloatingSilhouettes.tsx` (Server Component, sin hooks): los 8 SVG decorativos, portados verbatim de `FloatingSilhouettes` en `home.jsx`.
6. Crear `components/MiniGameCard.tsx` (Server Component): tarjeta compacta del riel de juegos, portada de `MiniCard` en `home.jsx`, recibe un `Game` de `lib/games.ts` y envuelve en `next/link` hacia `/juegos/[id]`.
7. Reescribir `app/page.tsx` como Home: hero (con `FloatingSilhouettes` y CTAs vía `next/link` a `/juegos` y `/auth`), sección "por qué", riel con `MiniGameCard` sobre `GAMES.slice(0, 6)`, stats, actividad en vivo (arrays locales verbatim), precios/FAQ (CTA a `/auth`), CTA final (a `/juegos`); envolver secciones relevantes con la clase `reveal` e incluir `<ScrollReveal />` una vez en la página.
8. Actualizar `components/Nav.tsx`: agregar link "Inicio" → `/`, cambiar destino de "Biblioteca" a `/juegos`, recalcular `isHome`/`isBiblioteca` en base a `pathname`, y aplicar el mismo cambio en el panel móvil.

## Criterios de aceptación

- [ ] `npm run dev` arranca sin errores en consola.
- [ ] `/` muestra la landing Home completa: hero con siluetas flotantes, sección "¿Por qué Arcade Vault?" con 4 feature cards, riel con 6 juegos de `lib/games.ts`, sección de stats, "Actividad en vivo" (ticker + top jugadores), sección de precios con FAQ, y CTA final.
- [ ] `/juegos` muestra el contenido que hoy está en `/` (hero, buscador/chips no funcionales, grilla completa de `GameCard` con los 8 juegos).
- [ ] En `/`, el botón "EXPLORAR JUEGOS" y el CTA final "INSERTAR MONEDA" navegan a `/juegos`; "CREAR CUENTA" y "EMPEZAR GRATIS" navegan a `/auth`; "VER SALÓN →" navega a `/salon`; "VER TODOS LOS JUEGOS →" navega a `/juegos`.
- [ ] Cada `MiniGameCard` del riel navega a `/juegos/[id]` del juego correspondiente.
- [ ] Las secciones marcadas como `reveal` en el Home aparecen con la animación de aparición al hacer scroll (clase `.in` se agrega al entrar en viewport).
- [ ] En la navbar, el link "Inicio" está activo en `/` y el link "Biblioteca" está activo en `/juegos`, `/juegos/[id]` y `/juegos/[id]/jugar`.
- [ ] No aparece ningún link "Acerca de" en la navbar (ni desktop ni panel móvil).
- [ ] El botón "volver" en `/salon` y en `/juegos/[id]` navega a `/juegos` (no a `/`).
- [ ] Por debajo de 840px la navbar colapsa a hamburguesa con panel móvil funcional, incluyendo el nuevo link "Inicio".
- [ ] `npm run build` y `npm run lint` pasan sin errores.

## Decisiones tomadas y descartadas

- **Sí:** dividir Home y About en specs separadas. Razón: fueron el pedido explícito ("el homepage"), y `about.jsx` trae su propio flujo de formulario (validación, shake, mensaje de éxito simulado) que merece su propia definición de alcance, sin mezclar decisiones de negocio distintas en una sola spec.
- **Sí:** mover Biblioteca de `/` a `/juegos` en lugar de `/biblioteca`. Razón: reutiliza la familia de rutas ya existente (`/juegos/[id]`, `/juegos/[id]/jugar`), evita una jerarquía de URL fragmentada.
- **Sí:** los CTAs del Home navegan de verdad con `next/link`. Razón: a diferencia del buscador/chips de la spec 01 (fingidos a propósito porque implican lógica de negocio no construida), estos botones solo apuntan a rutas que **ya existen** — no hay lógica nueva que fingir.
- **Sí:** datos del ticker/leaderboard como arrays literales locales verbatim, no generados con `lib/scores.ts`. Razón: mismo criterio que `GAMES`/`PLAYERS` en la spec 01 — es contenido narrativo específico del diseño, no telemetría real; forzarlo a pasar por `seededScores()` cambiaría los nombres/puntajes del diseño aprobado sin necesidad.
- **Sí:** omitir el link "Acerca de" en el nav hasta que exista la spec de About. Razón: evitar un link roto (404) en la navbar.
- **Sí:** siluetas decorativas (`FloatingSilhouettes`) y `MiniGameCard` como Server Components, y el efecto de scroll-reveal aislado en un Client Component mínimo (`ScrollReveal`). Razón: mantener la mayor parte del Home renderizado en servidor, igual que se hizo con `Nav`/`Footer` en la spec 01, aislando la interactividad real (hooks de React) al mínimo componente necesario.
- **No:** reescribir `app/page.tsx` completo como Client Component (como en el prototipo SPA). Razón: innecesario en App Router — solo el efecto de `IntersectionObserver` requiere cliente, todo lo demás (links, markup estático) funciona en servidor.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Mover `/` de Biblioteca a Home puede dejar links rotos si algún archivo distinto a `app/salon/page.tsx` y `app/juegos/[id]/page.tsx` asume que `/` es Biblioteca. | Ya se verificó con `grep -rn 'href="/"' app/ components/` que solo esos dos archivos y `components/Nav.tsx` referencian `/`; los tres quedan cubiertos en el plan. |
| Las clases CSS portadas de `home-about/styles.css` podrían chocar con nombres ya usados en `app/globals.css` con otro significado. | Ya se comparó el listado de selectores de nivel superior entre ambos archivos (`comm -23`) y no hay colisión de nombres; se revisa visualmente en `npm run dev` tras portar. |
| Next.js 16.2.12 tiene APIs distintas a versiones previas (`next/link`, `useRouter`, Server/Client Components). | Antes de escribir `ScrollReveal.tsx`/CTAs, verificar contra `node_modules/next/dist/docs/01-app/` la forma correcta de mezclar Server y Client Components y el uso de `next/link` para navegación, por instrucción de `CLAUDE.md`. |

## Qué **no** está en esta spec

- `about.jsx` (Acerca de + formulario de contacto).
- Link "Acerca de" en la navbar.
- Búsqueda y filtro funcionales en `/juegos`.
- Autenticación real y sesión persistente.
- Guardado de puntuaciones reales.
- Contador de créditos funcional.

Cada uno de estos puntos, si se implementa, va en su propia spec.
