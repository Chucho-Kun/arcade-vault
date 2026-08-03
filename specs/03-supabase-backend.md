# SPEC 03 — Backend con Supabase: auth, catálogo y puntajes

> **Estado:** Approved
> **Depende de:** [[01-mvp-visual-screens]], [[02-home-landing]] — reemplaza `lib/games.ts` y `lib/scores.ts` por consultas a Supabase y convierte `app/auth/page.tsx` en autenticación real.
> **Fecha:** 2026-07-31
> **Objetivo:** Conectar Arcade Vault al proyecto Supabase `fyoetraecitfaydgmqor` para que el catálogo, las cuentas de usuario y los puntajes vivan en la base de datos en lugar de estar hardcodeados.

## Por qué existe esta spec

Las specs 01 y 02 dejaron las pantallas terminadas pero sin nada detrás: los 8 juegos son un array en `lib/games.ts`, los puntajes se generan con un PRNG determinista en `lib/scores.ts`, y el formulario de auth no envía nada. Esta spec cambia el origen de todos esos datos de una vez, porque separar «auth» de «puntajes» obligaría a migrar el mismo archivo dos veces.

Se asume el riesgo de que es una spec grande. La mitigación es que el plan de implementación va en el orden lectura → escritura: los pasos 1–9 dejan la app funcionando idéntica pero leyendo de Supabase, y solo los pasos 10–13 introducen sesión y escritura.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`, y `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `lib/supabase/server.ts`, `lib/supabase/client.ts` y `lib/supabase/proxy.ts`: fábricas de cliente para Server Components/Actions, para el navegador, y el helper de refresco de sesión.
- `proxy.ts` en la raíz del repo (**no** `middleware.ts`: Next.js 16 renombró la convención): refresca la sesión en cada request y protege `/juegos/[id]/jugar`.
- Esquema en `supabase/migrations/`, aplicado con `apply_migration` por MCP: tablas `profiles`, `games`, `scores`; vistas `games_with_best` y `top_players_recent`; trigger `handle_new_user`; RPC `submit_score`; RLS habilitado en las tres tablas.
- Seed: los 8 juegos portados desde `lib/games.ts` y ~60 puntajes ficticios generados a partir de los nombres de `PLAYERS`.
- `lib/database.types.ts` generado con `generate_typescript_types` de MCP.
- `lib/queries.ts`: funciones de lectura tipadas (`getGames`, `getGameById`, `getGameScores`, `getTopScores`, `getLatestScores`, `getTopPlayers`).
- Migración de `app/juegos/page.tsx`, `app/juegos/[id]/page.tsx`, `app/salon/page.tsx` y el ticker + top jugadores de `app/page.tsx` a datos de la base de datos.
- `app/auth/actions.ts` (Server Actions `signUp`, `signIn`, `signOut`, `signInWithGoogle`) y `app/auth/callback/route.ts` (intercambio de `code` por sesión).
- `app/auth/page.tsx` reescrito: login por email + contraseña, registro con `username` + email + contraseña, botón de Google funcional, y errores visibles en la tarjeta.
- `components/Nav.tsx` consciente de sesión: `username` + botón `SALIR` en lugar de `Iniciar Sesión`.
- `components/PlayerHud.tsx` (Client Component): contador de puntaje por timer y botón `FIN` que llama a `submit_score`.
- Borrado de `lib/games.ts` y `lib/scores.ts`.

**Fuera de alcance (para specs futuras):**

- Bucle de juego real, controles de teclado y colisiones. El puntaje del reproductor es un contador simulado.
- Botón «JUGAR COMO INVITADO»: queda decorativo, sin acción.
- Página de perfil (`/perfil`), edición de username y avatar.
- OAuth GitHub (el botón `▣ GITHUB` queda decorativo).
- Recuperación de contraseña y cambio de correo.
- Contador de «CRÉDITOS · 03» de la navbar: sigue siendo texto fijo.
- Los números grandes de la sección stats del Home: siguen siendo texto estático de marketing.
- Búsqueda y filtro por categoría funcionales en `/juegos`.
- Realtime (suscripciones en vivo del ticker). El Home lee en cada request, no por websocket.
- Antifraude sobre puntajes (rate limiting, validación de plausibilidad).

## Modelo de datos

Esquema `public`. Tres tablas, dos vistas.

```sql
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);

create table public.games (
  id         text primary key,                        -- 'bloque-buster'
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,                           -- 'cover-bricks'
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  plays      text not null,                           -- '12.4K', estático
  sort_order int  not null
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete set null,
  player_name text not null,                          -- snapshot; null user_id = fila de seed
  score       int  not null check (score >= 0),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);
create index scores_score_idx      on public.scores (score desc);
create index scores_created_idx    on public.scores (created_at desc);
```

Vistas (`security_invoker = on`, para que respeten el RLS de las tablas base):

- `public.games_with_best`: `games.*` + `best` = `coalesce(max(scores.score), 0)`. Reemplaza la columna `best` que `lib/games.ts` tenía hardcodeada.
- `public.top_players_recent`: `player_name`, `max(score)`, ordenado desc, filtrado a `created_at >= now() - interval '1 day'`. Alimenta «top jugadores · hoy» del Home.

RLS (habilitado en las tres tablas):

| Tabla | SELECT | INSERT / UPDATE / DELETE |
| --- | --- | --- |
| `profiles` | público (los usernames salen en los rankings) | `UPDATE` solo propio (`auth.uid() = id`). Sin `INSERT`: lo crea el trigger. |
| `games` | público | ninguna política. Solo se escribe por migración. |
| `scores` | público | ninguna política. Solo se escribe por `submit_score`. |

Funciones:

```sql
-- crea el perfil al registrarse; para Google saca el username del email
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '';

-- única vía de escritura de puntajes; deriva user_id y player_name de auth.uid()
create function public.submit_score(p_game_id text, p_score int) returns bigint
  language plpgsql security definer set search_path = '';
```

Convenciones:

- Los `id` de `games` son los mismos slugs que hoy usa `lib/games.ts` (`bloque-buster`, `caida`, …), así las rutas `/juegos/[id]` no cambian.
- Los tipos de TypeScript no se escriben a mano: salen de `lib/database.types.ts` generado por MCP.

## Plan de implementación

1. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Crear `.env.local` con `NEXT_PUBLIC_SUPABASE_URL=https://fyoetraecitfaydgmqor.supabase.co` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…`. Verificar que `.env*.local` esté en `.gitignore`. Prueba: `npm run dev` arranca igual que antes.
2. Crear `lib/supabase/server.ts` (con `await cookies()`, que en Next 16 es asíncrono), `lib/supabase/client.ts` y `lib/supabase/proxy.ts`. Crear `proxy.ts` en la raíz que solo refresca la sesión, sin proteger nada todavía. Prueba: navegar por la app; nada cambia visualmente y no hay errores en consola.
3. Migración `0001_schema.sql`: las tres tablas, los índices, `enable row level security` y las políticas de `SELECT`. Aplicar con `apply_migration`. Prueba: `list_tables` devuelve `profiles`, `games`, `scores`.
4. Migración `0002_functions.sql`: `handle_new_user` + su trigger sobre `auth.users`, `submit_score`, y las vistas `games_with_best` y `top_players_recent`.
5. Migración `0003_seed.sql`: `INSERT` de los 8 juegos (copiados de `lib/games.ts`, con `sort_order` en el mismo orden del array) y ~60 filas de `scores` con `user_id` nulo, nombres de la lista `PLAYERS` y `created_at` repartido en los últimos 7 días. Prueba: `execute_sql` sobre `games_with_best` devuelve 8 filas con `best > 0`.
6. Generar `lib/database.types.ts` con `generate_typescript_types`. Crear `lib/queries.ts` con las funciones de lectura listadas en Alcance, todas usando el cliente de servidor.
7. Migrar `app/juegos/page.tsx` a `await getGames()`; ajustar los props de `components/GameCard.tsx` y `components/MiniGameCard.tsx` al tipo de `games_with_best`. Prueba: `/juegos` muestra los mismos 8 juegos.
8. Migrar `app/juegos/[id]/page.tsx` (`getGameById` + `getGameScores`) y `app/salon/page.tsx` (`getTopScores`). Borrar `lib/scores.ts`. Prueba: ambas pantallas muestran los puntajes sembrados.
9. Migrar el ticker y el «top jugadores · hoy» de `app/page.tsx` a `getLatestScores()` y `getTopPlayers()`; borrar los arrays literales locales. Borrar `lib/games.ts`. Prueba: el Home ya no muestra nombres que no estén en la base de datos.
10. Crear `app/auth/actions.ts` y `app/auth/callback/route.ts`. Reescribir `app/auth/page.tsx` para usar los Server Actions con estado de error visible. Prueba: registrarse crea filas en `auth.users` y en `profiles`.
11. `app/layout.tsx` obtiene el perfil de la sesión y se lo pasa a `<Nav username={…} />`; `components/Nav.tsx` muestra `username` + `SALIR` (que llama a `signOut`) cuando hay sesión, tanto en desktop como en el panel móvil. Prueba: iniciar sesión cambia la navbar sin recargar a mano.
12. Añadir a `proxy.ts` la protección de `/juegos/[id]/jugar` (redirect a `/auth` sin sesión) y mostrar el `username` real en el HUD en lugar de `INVITADO`. Prueba: en ventana privada, `/juegos/caida/jugar` redirige a `/auth`.
13. Crear `components/PlayerHud.tsx`: contador que sube por `setInterval` mientras la pestaña está activa, y botón `FIN` que llama a una Server Action `submitScore` (que a su vez llama a la RPC) y redirige a `/juegos/[id]`. Prueba: jugar, pulsar `FIN`, y ver el puntaje propio en la tabla de posiciones y en el Salón.

## Criterios de aceptación

- [ ] `npm run dev`, `npm run build` y `npm run lint` pasan sin errores.
- [ ] `list_tables` sobre el esquema `public` devuelve exactamente `profiles`, `games` y `scores`.
- [ ] `get_advisors` de tipo `security` no reporta ninguna tabla sin RLS ni ninguna vista con `SECURITY DEFINER`.
- [ ] `/juegos` muestra los 8 juegos leídos de la tabla `games`, en el mismo orden que tenía el array `GAMES`.
- [ ] `lib/games.ts` y `lib/scores.ts` ya no existen en el repositorio.
- [ ] La «mejor puntuación» de un juego en `/juegos/[id]` coincide con `select max(score) from scores where game_id = …`.
- [ ] `/salon` muestra el podio y la tabla con filas provenientes de `scores`, ordenadas de mayor a menor.
- [ ] El ticker y el «top jugadores» del Home muestran nombres que existen en `scores`.
- [ ] Registrarse con username + email + contraseña crea una fila en `auth.users` y una en `profiles` con ese `username`.
- [ ] Registrarse con un `username` ya existente muestra un error visible en la tarjeta de auth y no crea el usuario.
- [ ] Iniciar sesión con email + contraseña correctos redirige a `/juegos` y la navbar muestra el `username` y el botón `SALIR`.
- [ ] Pulsar `SALIR` cierra la sesión y la navbar vuelve a mostrar `Iniciar Sesión`.
- [ ] Entrar a `/juegos/caida/jugar` sin sesión redirige a `/auth`.
- [ ] Con sesión, el HUD del reproductor muestra el `username` real en lugar de `INVITADO`.
- [ ] Pulsar `FIN` guarda una fila en `scores` con el `user_id` del usuario y su `player_name`, y esa fila aparece en `/juegos/[id]` y en `/salon`.
- [ ] Un `INSERT` directo en `scores` con la publishable key es rechazado por RLS.
- [ ] El archivo `proxy.ts` existe en la raíz y **no** existe ningún `middleware.ts`.
- [ ] `.env.local` no está versionado en git.

## Decisiones tomadas y descartadas

- **Sí:** una sola spec para auth + catálogo + puntajes, en lugar de dos o tres. Razón: decisión explícita del usuario. Se acepta que es una spec grande; se mitiga ordenando el plan de lectura primero y escritura después, de modo que los pasos 1–9 sean reversibles y visualmente neutros.
- **Sí:** `@supabase/ssr` con cookies, no el cliente de navegador solo. Razón: las pantallas ya son Server Components; usar solo el cliente de navegador obligaría a convertirlas todas a `"use client"` y perder el renderizado en servidor que dejaron las specs 01 y 02.
- **Sí:** `proxy.ts` en la raíz. Razón: Next.js 16 deprecó `middleware.ts` y lo renombró a `proxy.ts` con la función exportada como `proxy` (verificado en `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`). La documentación oficial de Supabase todavía dice `middleware.ts`; se ignora deliberadamente.
- **Sí:** escrituras de puntajes solo por la RPC `submit_score` con `security definer`, sin política de `INSERT` en `scores`. Razón: con una política `auth.uid() = user_id` el cliente todavía podría elegir el `player_name` y mandar un puntaje arbitrario con nombre ajeno. La RPC deriva ambos del token.
- **No:** columna `best` en `games`. Razón: quedaría desincronizada en cuanto alguien guarde un puntaje mayor. Se calcula en la vista `games_with_best`.
- **Sí:** `player_name` desnormalizado en `scores`. Razón: las filas de seed no tienen usuario, y un `join` con `profiles` no podría resolverlas. Es un snapshot al momento de guardar.
- **Sí:** login por email, con `username` solo en el registro. Razón: es el flujo nativo de Supabase Auth; aceptar login por username obligaría a una RPC extra para resolver el email sin exponerlo públicamente.
- **Sí:** confirmación de email activada. Razón: la ruta `/auth/callback` ya hace falta para Google, así que soportar el enlace de confirmación no añade archivos. Tras registrarse la tarjeta muestra «revisa tu correo». Se puede desactivar en el dashboard para desarrollo.
- **Sí:** publishable key moderna (`sb_publishable_…`) en vez de la legacy `anon`. Razón: rotación independiente y es la recomendación actual de Supabase.
- **Sí:** `created_at` de los puntajes de seed repartido en los últimos 7 días. Razón: si se sembraran con fechas de 2026 arbitrarias, la sección «top jugadores · hoy» del Home saldría vacía.
- **No:** Realtime para el ticker del Home. Razón: es una mejora de percepción, no de datos; suma una suscripción de websocket y un Client Component en una página hoy 100% de servidor. Va en su propia spec si se pide.
- **No:** OAuth GitHub en esta spec. Razón: el usuario eligió solo Google; añadir GitHub duplicaría la configuración manual en dashboards externos sin aportar nada nuevo al código.
- **No:** migrar el contador de «CRÉDITOS» a la base de datos. Razón: no existe modelo de negocio de créditos definido; inventarlo aquí sería alcance no pedido.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La documentación de `@supabase/ssr` indica `middleware.ts`, deprecado en Next.js 16. Copiarla al pie de la letra deja el refresco de sesión sin ejecutarse y las sesiones expiran de golpe. | El nombre correcto (`proxy.ts`, función `proxy`) está fijado en Alcance y en los criterios de aceptación. Antes de escribirlo, releer `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`. |
| `cookies()` es asíncrono desde Next.js 15; los ejemplos antiguos de Supabase lo usan síncrono. | `lib/supabase/server.ts` usa `await cookies()`. Verificar contra los docs locales de `cookies` antes de escribirlo. |
| OAuth Google no funciona hasta que se creen credenciales en Google Cloud y se peguen en el dashboard de Supabase, y se añada `http://localhost:3000/auth/callback` a las Redirect URLs. Es trabajo manual fuera del código. | Se declara como prerrequisito de la implementación. Si no está configurado, el botón de Google devolverá un error de Supabase; el resto de la spec se verifica igual con email + contraseña. |
| Vistas creadas sin `security_invoker = on` corren como su dueño y saltan el RLS de las tablas base. | `games_with_best` y `top_players_recent` se crean con `security_invoker = on`, y `get_advisors` de seguridad se corre como criterio de aceptación. |
| Migrar `lib/games.ts` y `lib/scores.ts` a la vez toca las 5 pantallas; un error deja toda la app rota. | El plan separa la migración por pantalla (pasos 7, 8 y 9), cada uno commitable y verificable por su cuenta. |
| El seed usa nombres de `PLAYERS` como `player_name` sin usuario asociado; si más adelante alguien se registra con ese username, habrá filas homónimas de distinto origen. | Aceptado. Los rankings muestran nombres, no identidades; si llega a importar, se resuelve marcando las filas de seed con un flag en una spec posterior. |

## Qué **no** está en esta spec

- Bucle de juego real: el puntaje del reproductor es un contador simulado.
- Modo invitado funcional (el botón queda decorativo).
- Página de perfil, edición de username y avatares.
- OAuth GitHub.
- Recuperación de contraseña.
- Contador de créditos funcional.
- Búsqueda y filtro por categoría en `/juegos`.
- Realtime en el ticker del Home.
- Stats del Home calculados de verdad.
- Antifraude sobre puntajes.

Cada uno de estos puntos, si se implementa, va en su propia spec.
