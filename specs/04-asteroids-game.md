# SPEC 04 — Juego Asteroids embebido

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza la tabla `games`, `getGameById`/`getGameScores` de `lib/queries.ts`, y el patrón de rutas `/juegos/[id]` y `/juegos/[id]/jugar`.
> **Fecha:** 2026-07-31
> **Objetivo:** Portar el juego Asteroids ya funcional (`references/resources/started-games/02-asteroids/game.js`) a un Client Component jugable en `/juegos/asteroids` y `/juegos/asteroids/jugar`, sin guardar puntajes en la base de datos todavía.

## Por qué existe esta spec

Todas las pantallas de `/juegos/[id]/jugar` de hoy son un placeholder visual idéntico para cualquier juego (SPEC 01). Esta spec introduce el primer juego real y jugable de la plataforma, sirviendo de prueba de concepto para portar los demás juegos de `references/resources/started-games/` en specs futuras. Se mantiene deliberadamente sin persistencia de puntajes: conectar `submit_score` es un problema aparte (autenticación del jugador dentro del propio juego, anti-trampa, etc.) que merece su propia spec una vez que el patrón de "portar un juego standalone" esté validado con este primer caso.

## Alcance

**Dentro:**

- Migración `supabase/migrations/0004_rename_rocas_to_asteroids.sql`: renombra la fila `'rocas'` de `games` a `id='asteroids'` (actualiza `title`, `short`, `long`; mantiene `cat`, `color`, `cover`, `sort_order`), y borra las filas de `scores` con `game_id='rocas'` sembradas por la SPEC 03.
- `components/games/AsteroidsGame.tsx`: Client Component que porta **verbatim** la lógica de `game.js` (física de nave/asteroides/balas/partículas, HUD dibujado en canvas, sistema de powerups, reinicio con Espacio) envuelta en una función `createAsteroidsGame(canvas)` que devuelve `{ destroy() }`. Cambios respecto al original:
  - El `canvas` se recibe como parámetro (vía `useRef` de React) en vez de buscarse con `getElementById`.
  - Se agrega `rafId` y `cancelAnimationFrame` en `destroy()`.
  - Los listeners de `keydown`/`keyup` se guardan como referencias con nombre y se remueven en `destroy()`.
  - Se agrega `e.preventDefault()` en `keydown` para `ArrowLeft`, `ArrowRight`, `ArrowUp` y `Space` (corrige el scroll de página que tiene el original).
  - Se monta/desmonta vía `useEffect` en el componente React (`"use client"`).
- `components/GameDetail.tsx` (nuevo, Server Component): extraído del contenido actual de `app/juegos/[id]/page.tsx` (ficha del juego + tabla de posiciones), recibe `game: GameWithBest` y `scores: ScoreRow[]` como props. Agrega estado vacío: si `scores.length === 0`, muestra un mensaje ("Aún no hay puntajes registrados.") en vez de una tabla vacía.
- `app/juegos/[id]/page.tsx`: se simplifica para usar `<GameDetail game={game} scores={scores} />` (mismo fetch de datos que hoy, sin cambio de comportamiento para los juegos existentes).
- `app/juegos/asteroids/page.tsx` (nuevo, carpeta literal — tiene prioridad sobre la ruta dinámica `[id]` para ese slug exacto): mismo patrón que `app/juegos/[id]/page.tsx`, usando `<GameDetail game={game} scores={scores} />`.
- `app/juegos/asteroids/jugar/page.tsx` (nuevo, carpeta literal): página pública (sin chequeo de sesión), renderiza `<AsteroidsGame />` a pantalla casi completa más un link "VOLVER" a `/juegos/asteroids`. No incluye la barra HUD compartida ni el botón FIN de `PlayerHud` — el juego ya dibuja su propio puntaje/vidas/nivel y no hay nada que guardar.
- `proxy.ts`: `PROTECTED_PATH` se ajusta a `/^\/juegos\/(?!asteroids\/)[^/]+\/jugar$/` para excluir explícitamente `/juegos/asteroids/jugar` de la protección de sesión, sin afectar a los demás juegos.
- `components/GameCard.tsx` y `components/GameDetail.tsx`: cuando `game.best === 0`, se muestra `—` en vez de `0` en "MEJOR PUNTUACIÓN" / "MEJOR GLOBAL".
- CSS nuevo y acotado en `app/globals.css` para el contenedor de `/juegos/asteroids/jugar` (fondo oscuro, canvas centrado) — **sin** portar el reset global (`* { margin:0 }`, `body { height:100vh }`) del `index.html` original.

**Fuera de alcance (para specs futuras):**

- Guardar puntajes reales de Asteroids: ni RPC `submit_score`, ni botón FIN, ni sesión requerida para jugar.
- Un hook `onGameOver`/callback de telemetría — punto de extensión evidente, pero no se construye código especulativo ahora.
- Canvas responsive o soporte táctil/mobile — se mantiene fijo en 800×600, solo teclado, igual que el original.
- Arte de portada nuevo — se reutiliza `cover-rocas` tal cual.
- Portar cualquier otro juego de `references/resources/started-games/` — esta spec es solo Asteroids.
- Pausa real (el botón "PAUSA" del HUD compartido no aplica aquí porque esta página no usa ese HUD; el juego original tampoco tiene lógica de pausa).

## Modelo de datos

No se agregan tablas ni columnas nuevas. Cambio de datos vía migración:

```sql
update public.games set
  id    = 'asteroids',
  title = 'ASTEROIDS',
  short = 'Pulveriza asteroides antes de que te aplasten.',
  long  = 'Pilotá una nave a la deriva en el vacío y hacé estallar asteroides en fragmentos cada vez más pequeños. Cada nivel suma más rocas al campo, y los powerups aparecen para darte una ventaja temporal. Tres vidas, cero margen de error.'
where id = 'rocas';

delete from public.scores where game_id = 'asteroids';
```

`cat`, `color`, `cover` y `sort_order` no cambian (se mantienen los valores actuales de la fila `'rocas'`).

## Plan de implementación

1. Aplicar la migración `0004_rename_rocas_to_asteroids.sql` (rename + limpieza de `scores`). Prueba: `execute_sql` confirma que `games` no tiene fila `'rocas'`, sí tiene `id='asteroids'` con el `short`/`long` nuevos, y `scores` no tiene filas con `game_id='asteroids'`. La app sigue funcionando igual que antes (la ruta dinámica `[id]` todavía sirve el placeholder genérico para `/juegos/asteroids` y `/juegos/asteroids/jugar`, ya que las carpetas literales no existen todavía).
2. Extraer `components/GameDetail.tsx` desde `app/juegos/[id]/page.tsx`, con el estado vacío de tabla de posiciones. Prueba: `/juegos/caida` (y los demás juegos existentes) se ven visualmente idénticos a antes; `/juegos/asteroids` (todavía vía la ruta dinámica) ya muestra el mensaje de tabla vacía.
3. Portar `game.js` a `components/games/AsteroidsGame.tsx` (función `createAsteroidsGame` + wrapper `"use client"` con `useEffect`/`useRef`). Prueba: `npx tsc --noEmit` sin errores; el componente compila aunque todavía no esté enrutado.
4. Crear `app/juegos/asteroids/page.tsx` y `app/juegos/asteroids/jugar/page.tsx`. Prueba: ambas rutas responden 200; `/juegos/asteroids/jugar` muestra el juego jugable (rotar, propulsar, disparar, romper asteroides, perder vidas, "GAME OVER", reiniciar con Espacio) sin que las flechas/Espacio hagan scroll de la página.
5. Ajustar `PROTECTED_PATH` en `proxy.ts`. Prueba: en una sesión sin cookies, `/juegos/asteroids/jugar` carga directo (sin redirect a `/auth`); `/juegos/caida/jugar` (u otro juego) sigue redirigiendo a `/auth` como antes.
6. Ajustar `GameCard.tsx` y `GameDetail.tsx` para mostrar `—` cuando `best === 0`. Prueba: la tarjeta y la ficha de Asteroids muestran `—`; los demás juegos (con puntajes reales sembrados) siguen mostrando su número.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] La fila `'rocas'` ya no existe en `games`; existe una fila `id='asteroids'` con `title='ASTEROIDS'`.
- [ ] `scores` no tiene ninguna fila con `game_id='asteroids'` inmediatamente después de la migración.
- [ ] `/juegos` muestra la tarjeta de Asteroids con "MEJOR PUNTUACIÓN: —".
- [ ] `/juegos/asteroids` muestra la ficha del juego con la tabla de posiciones en estado vacío.
- [ ] `/juegos/asteroids/jugar` carga sin iniciar sesión (probado sin cookies/en ventana privada).
- [ ] En `/juegos/asteroids/jugar`, las flechas y la barra espaciadora controlan la nave sin hacer scroll de la página ni activar otros elementos.
- [ ] El juego es jugable de punta a punta: rotar, propulsar, disparar, romper asteroides en fragmentos, perder las 3 vidas, ver "GAME OVER", reiniciar con Espacio sin recargar la página.
- [ ] Salir de `/juegos/asteroids/jugar` (navegar a otra ruta) y volver a entrar no duplica la velocidad del juego ni dos bucles de animación corriendo a la vez.
- [ ] `/juegos/caida/jugar` (u otro juego existente) sigue redirigiendo a `/auth` sin sesión — la excepción de `proxy.ts` no afecta a los demás juegos.
- [ ] `/juegos/caida` y los demás juegos existentes se ven visualmente idénticos a como estaban antes de extraer `GameDetail` (sin regresión).
- [ ] El código de `AsteroidsGame.tsx` no llama a `submit_score` ni inserta filas en `scores` en ningún punto.

## Decisiones tomadas y descartadas

- **Sí:** renombrar `'rocas'` → `'asteroids'` en vez de agregar una fila nueva. Razón: la fila `'rocas'` ya era temáticamente este juego (su descripción hablaba de "asteroides"); duplicar hubiera dejado dos entradas de catálogo para el mismo concepto.
- **Sí:** rutas literales `app/juegos/asteroids/(...)` en vez de un caso especial dentro de `[id]`. Razón: Next.js da prioridad a los segmentos literales sobre los dinámicos para el mismo slug exacto; esto deja la página genérica de los demás juegos completamente intacta, sin condicionales por `id`.
- **Sí:** `/juegos/asteroids/jugar` público, sin sesión. Razón: la spec 03 protege esa ruta porque el botón FIN escribe en la base de datos; acá no hay nada que proteger.
- **Sí:** reescribir el juego como módulo montable (`createAsteroidsGame` + `destroy()`) en vez de un iframe. Razón: mantiene el juego dentro del dominio de la app (mismo CSS, mismo bundle), consistente con el criterio de "portar el prototipo al App Router" ya usado en las specs 01 y 02, en vez de tratarlo como una caja negra aislada.
- **Sí:** extraer `components/GameDetail.tsx`. Razón: evita duplicar ~95 líneas de JSX entre la ruta dinámica y la literal; el estado vacío de tabla de posiciones queda disponible para cualquier juego futuro sin puntajes, no solo Asteroids.
- **Sí:** borrar las filas de `scores` sembradas para `'rocas'` como parte del rename. Razón: son datos ficticios de seed sin relación con el juego real; dejarlas mostraría un "historial" falso de partidas de Asteroids que nunca se jugaron, y además evita un conflicto de foreign key al cambiar el `id` de una fila referenciada por `scores.game_id` (sin `ON UPDATE CASCADE`).
- **Sí:** `—` en vez de `0` cuando `best === 0`. Razón: `0` insinúa que alguien jugó y sacó cero puntos; `—` comunica correctamente "todavía nadie registró un puntaje".
- **Sí:** canvas fijo en 800×600, sin responsive ni soporte táctil. Razón: es un puerto fiel de un juego que el usuario describió como "ya terminado y funcional", no un rediseño; el original tampoco tiene esas capacidades.
- **Sí:** reutilizar `cover-rocas` como arte de portada. Razón: no se pidió arte nuevo; es una decisión de diseño fuera del alcance de esta spec.
- **Sí:** eliminar la mención a OVNIs del texto descriptivo. Razón: el juego real (según `game.js`) no tiene esa mecánica; el texto de la ficha debe describir lo que el jugador realmente encuentra.
- **No:** hook de `onGameOver`/telemetría de puntaje. Razón: expresamente fuera de alcance ("no queremos que los puntajes se guarden aún"); se deja como extensión futura evidente pero no se construye código especulativo ahora.
- **No:** portar el reset CSS global (`* { margin:0 }`, `body { height:100vh }`) del `index.html` original. Razón: colisionaría con el sistema de diseño `.av-*` de Arcade Vault; solo se porta el estilo específico del canvas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `game.js` se autoejecuta y usa `const`/`let` de nivel superior de script; copiado tal cual dentro de un componente React remontado (StrictMode en desarrollo, HMR, navegación de ida y vuelta) colisiona con "Identifier already declared" o duplica el bucle de animación. | Toda la lógica se envuelve en `createAsteroidsGame(canvas)` con cierre propio (sin declaraciones de nivel superior de módulo) y un `destroy()` explícito que cancela el `requestAnimationFrame` y remueve los listeners; el componente React lo monta/desmonta vía `useEffect` con función de limpieza. |
| El juego original no llama a `preventDefault()`: las flechas hacen scroll de la página y Espacio puede reactivar el botón enfocado, arruinando la jugabilidad dentro de una página real de Next.js (index.html standalone no tenía este problema porque no había nada más en la página para scrollear). | Se agrega `e.preventDefault()` en el handler de `keydown` únicamente para los códigos que el juego usa (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`), sin tocar el resto de la lógica de input. |
| Cambiar el `id` de una fila de `games` referenciada por `scores.game_id` (foreign key sin `ON UPDATE CASCADE`) falla si hay filas dependientes. | La migración borra primero las filas de `scores` con `game_id='rocas'` (datos de seed ficticios) antes de renombrar el `id`, evitando el conflicto sin necesitar tocar la definición de la foreign key. |
| La página de juego sin la barra HUD compartida ni botón FIN puede sentirse visualmente inconsistente con el resto de `/juegos/[id]/jugar`. | Aceptado explícitamente: el juego dibuja su propio HUD (puntaje/vidas/nivel) y no hay sesión ni puntaje que mostrar en una barra compartida pensada para guardar partidas reales. Documentado en Alcance y Decisiones. |

## Qué **no** está en esta spec

- Guardar puntajes reales de Asteroids en la base de datos.
- Botón FIN o cualquier llamada a `submit_score` desde esta página.
- Sesión/login requerido para jugar Asteroids.
- Canvas responsive o soporte táctil.
- Arte de portada nuevo.
- Cualquier otro juego de `references/resources/started-games/`.

Cada uno de estos puntos, si se implementa, va en su propia spec.
