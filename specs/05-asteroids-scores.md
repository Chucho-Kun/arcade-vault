# SPEC 05 — Puntajes reales de Asteroids

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.scores`, la vista `games_with_best` y el patrón de RPC `security definer` de `submit_score`. [[04-asteroids-game]] — reutiliza `components/games/AsteroidsGame.tsx`, la ruta pública `/juegos/asteroids/jugar` (sin sesión) y la decisión de dejar `submit_score` fuera de esa spec.
> **Fecha:** 2026-07-31
> **Objetivo:** Guardar los puntajes reales de Asteroids al terminar una partida (sin exigir inicio de sesión, con nombre libre) tanto en la tabla global `scores` como en una tabla nueva exclusiva `asteroids_scores`, conectando esos datos a las pantallas de ranking (`/salon` y la ficha `/juegos/asteroids`) que ya existen hoy pero nunca reciben partidas reales.

## Alcance

**Dentro:**

- Migración `supabase/migrations/0005_asteroids_scores.sql`:
  - Tabla nueva `public.asteroids_scores` (`id`, `player_name`, `score`, `created_at`) — misma forma simple que `scores`, sin `user_id` (no hay cuenta que asociar).
  - RPC `public.submit_asteroids_score(p_player_name text, p_score int)`, `security definer`, **sin exigir `auth.uid()`** (a diferencia de `submit_score`). En una sola llamada:
    1. Sanea `p_player_name` (trim, longitud máxima, si queda vacío usa `'ANÓNIMO'`).
    2. Valida `p_score >= 0`.
    3. Inserta en `public.asteroids_scores` (la tabla exclusiva del juego).
    4. Inserta también en `public.scores` con `game_id='asteroids'`, `user_id=null`, mismo `player_name`/`score` (la tabla global) — así `/salon`, el ticker del Home y "MEJOR GLOBAL" de la ficha del juego reciben la partida sin tocar esas queries.
  - RLS en `asteroids_scores`: `SELECT` público, sin políticas de escritura (solo vía la RPC). `execute` de la RPC otorgado a `anon` **y** `authenticated` (a diferencia de `submit_score`, que hoy solo es para `authenticated`).
- `lib/queries.ts`: nueva función `getAsteroidsScores(limit)`, misma forma que `getGameScores` pero leyendo de `asteroids_scores`.
- `app/juegos/asteroids/page.tsx`: cambia `getGameScores("asteroids")` por `getAsteroidsScores()`.
- `app/juegos/asteroids/jugar/actions.ts` (nuevo): Server Action `submitAsteroidsScore(playerName, score)` que invoca la RPC desde el cliente de servidor.
- `components/games/AsteroidsGame.tsx`: al entrar en estado `gameover` se muestra un campo de texto (HTML superpuesto al canvas, no dibujado dentro de él) para el nombre del jugador. Al presionar Enter se llama a la Server Action y se reemplaza el campo por una confirmación ("PUNTAJE GUARDADO"); no hay un botón adicional de confirmación aparte del Enter. Reiniciar con Espacio sigue funcionando igual y no exige haber guardado antes. Mientras se envía, el campo se deshabilita para evitar doble submit.

**Fuera de alcance (para specs futuras):**

- Exigir login para guardar el puntaje de Asteroids (decisión: nombre libre, sin cuenta).
- Antifraude (rate limiting, límites de puntaje plausibles más allá de `score >= 0`) — mismo recorte que dejó la spec 03.
- Guardar datos extra de la partida (nivel alcanzado, oleadas, tiempo sobrevivido) — se guarda solo el puntaje.
- Aplicar este patrón de "tabla propia por juego" a Tetris, Arkanoid u otros — es exclusivo de Asteroids en esta spec.
- Recordar el nombre del jugador entre visitas (localStorage, perfil) — cada partida pide el nombre de nuevo.
- Editar o borrar puntajes ya guardados.
- Filtro por juego en `/salon` o el ticker del Home — siguen mostrando todos los juegos mezclados (ya fuera de alcance en spec 03).

## Modelo de datos

```sql
create table public.asteroids_scores (
  id          bigint generated always as identity primary key,
  player_name text not null,
  score       int  not null check (score >= 0),
  created_at  timestamptz not null default now()
);

create index asteroids_scores_score_idx on public.asteroids_scores (score desc);

alter table public.asteroids_scores enable row level security;

create policy "asteroids_scores_select_public"
  on public.asteroids_scores for select
  using (true);

-- Única vía de escritura: guarda en la tabla exclusiva de Asteroids y en la
-- tabla global `scores` (game_id fijo) en la misma transacción implícita.
-- Sin exigir auth.uid(): a diferencia de submit_score, Asteroids se juega
-- sin cuenta y el nombre lo escribe el jugador a mano.
create function public.submit_asteroids_score(p_player_name text, p_score int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_id bigint;
begin
  if p_score < 0 then
    raise exception 'El puntaje no puede ser negativo.';
  end if;

  v_name := nullif(trim(p_player_name), '');
  v_name := coalesce(left(v_name, 16), 'ANÓNIMO');

  insert into public.asteroids_scores (player_name, score)
  values (v_name, p_score)
  returning id into v_id;

  insert into public.scores (game_id, user_id, player_name, score)
  values ('asteroids', null, v_name, p_score);

  return v_id;
end;
$$;

revoke execute on function public.submit_asteroids_score(text, int) from public;
grant execute on function public.submit_asteroids_score(text, int) to anon, authenticated;
```

Convenciones:

- `player_name` en `asteroids_scores` es texto libre saneado (recorte a 16 caracteres, sin regex de username como `profiles`), porque no hay cuenta detrás.
- No hay columna `user_id` en `asteroids_scores`: no hay sesión que asociar.
- El límite de 16 caracteres iguala el máximo de `profiles.username` de la spec 03, para que el nombre no rompa el layout del leaderboard existente.
- `asteroids_scores` no tiene FK hacia `games` — es una tabla dedicada a un solo juego fijo, no un catálogo general.

## Plan de implementación

1. Aplicar la migración `0005_asteroids_scores.sql` (tabla, índice, RLS, policy de `SELECT`, función `submit_asteroids_score`, grants) con `apply_migration`. Prueba: `list_tables` muestra `asteroids_scores`; `execute_sql` con `select public.submit_asteroids_score('TEST', 100)` inserta una fila en `asteroids_scores` y otra en `scores` con `game_id='asteroids'`; `get_advisors` de tipo `security` no reporta la tabla nueva sin RLS.
2. Regenerar `lib/database.types.ts` con `generate_typescript_types`. Prueba: `npx tsc --noEmit` sin errores nuevos.
3. Agregar `getAsteroidsScores(limit)` a `lib/queries.ts` (misma forma que `getGameScores`, leyendo de `asteroids_scores`). Prueba: tipa correctamente contra `database.types.ts`.
4. Cambiar `app/juegos/asteroids/page.tsx` para usar `getAsteroidsScores()` en vez de `getGameScores("asteroids")`. Prueba: `/juegos/asteroids` sigue mostrando "Aún no hay puntajes registrados." (la fila de prueba del paso 1 se borra antes de este paso, o se acepta verla — a definir al implementar).
5. Crear `app/juegos/asteroids/jugar/actions.ts` con la Server Action `submitAsteroidsScore(playerName, score)`, que llama a `supabase.rpc("submit_asteroids_score", …)` con el cliente de servidor. Prueba: compila sin errores de tipos.
6. Modificar `components/games/AsteroidsGame.tsx`: overlay HTML (no dibujado en canvas) con `<input>` de nombre que aparece en estado `gameover`, envía con Enter, deshabilita mientras guarda, y muestra "PUNTAJE GUARDADO" al terminar. Espacio sigue reiniciando la partida en cualquier momento. Prueba: jugar hasta perder las 3 vidas, escribir un nombre, presionar Enter, ver la confirmación; presionar Espacio reinicia igual que antes, se haya guardado o no.
7. Verificación de punta a punta: recargar `/juegos/asteroids` y ver el nombre recién guardado en el leaderboard; entrar a `/salon` y confirmar que la misma partida aparece ahí; entrar a `/juegos` y confirmar que la tarjeta de Asteroids ya no muestra "MEJOR PUNTUACIÓN: —".

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` pasan sin errores.
- [ ] `list_tables` sobre el esquema `public` incluye `asteroids_scores` además de `profiles`, `games` y `scores`.
- [ ] `get_advisors` de tipo `security` no reporta `asteroids_scores` sin RLS ni la función `submit_asteroids_score` con problemas de seguridad.
- [ ] Un `INSERT` directo en `asteroids_scores` con la publishable key (sin pasar por la RPC) es rechazado por RLS.
- [ ] Jugar una partida de Asteroids sin sesión iniciada hasta "GAME OVER" muestra un campo para escribir el nombre.
- [ ] Escribir un nombre y presionar Enter guarda una fila en `asteroids_scores` **y** una fila en `scores` con `game_id='asteroids'`, con el mismo `player_name` y `score`.
- [ ] Un nombre vacío se guarda como `ANÓNIMO`; un nombre de más de 16 caracteres se recorta a 16.
- [ ] Presionar Espacio en la pantalla de "GAME OVER" reinicia la partida tanto si se guardó el puntaje como si no.
- [ ] `/juegos/asteroids` muestra el puntaje recién guardado en su tabla de posiciones, leyendo de `asteroids_scores`.
- [ ] `/salon` muestra esa misma partida en el ranking global, leyendo de `scores`.
- [ ] La tarjeta de Asteroids en `/juegos` deja de mostrar "MEJOR PUNTUACIÓN: —" después de la primera partida guardada.
- [ ] `/juegos/asteroids/jugar` sigue sin pedir sesión (sin cambios respecto a la spec 04).
- [ ] Guardar dos partidas seguidas (jugar, guardar, Espacio, jugar, guardar) crea dos filas independientes en ambas tablas, sin sobreescribir la anterior.

## Decisiones tomadas y descartadas

- **Sí:** reutilizar `scores` como tabla global en vez de crear una tabla global nueva. Razón: decisión explícita del usuario; evita duplicar las consultas que ya leen de `scores` (`getTopScores`, `getLatestScores`, `getTopPlayers`, la vista `games_with_best`).
- **Sí:** crear `asteroids_scores` como tabla exclusiva, aunque su forma sea casi idéntica a `scores` filtrada por `game_id`. Razón: decisión explícita del usuario. Además separa el camino de escritura anónimo de Asteroids del camino autenticado que usan (o usarán) otros juegos vía `submit_score`, sin tener que relajar las políticas de `scores` para permitir inserts sin sesión.
- **Sí:** RPC nueva `submit_asteroids_score` en vez de reutilizar `submit_score`. Razón: `submit_score` exige `auth.uid()` y deriva el nombre del perfil; Asteroids no tiene sesión ni perfil, necesita aceptar un nombre libre escrito por el jugador.
- **Sí:** grant de ejecución de la RPC a `anon` además de `authenticated`. Razón: jugar y guardar en Asteroids no requiere cuenta; restringir a `authenticated` le impediría guardar a cualquier visitante sin sesión.
- **Sí:** `player_name` recortado a 16 caracteres, sin la validación de formato que tiene `profiles.username`. Razón: no hay cuenta detrás que imponga un formato; el límite solo evita romper el layout del leaderboard.
- **No:** exigir login para guardar el puntaje. Razón: decisión explícita del usuario, consistente con que la spec 04 ya había decidido mantener `/juegos/asteroids/jugar` pública.
- **No:** guardar datos adicionales de la partida (nivel, oleadas, tiempo). Razón: decisión explícita — la tabla exclusiva mantiene la misma forma simple que `scores` (solo puntaje).
- **No:** botón explícito de "GUARDAR PUNTAJE" separado del campo de nombre. Razón: decisión explícita — Enter en el campo es la única confirmación necesaria.
- **No:** antifraude (rate limiting, validación de plausibilidad del puntaje). Razón: mismo recorte que dejó la spec 03; sin identidad de por medio no hay una base clara para limitar por usuario.
- **No:** aplicar este patrón (tabla dedicada + RPC anónima) a otros juegos ahora. Razón: el pedido fue explícitamente "solo para Asteroids"; generalizarlo sin que otro juego lo necesite sería alcance especulativo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El listener global de teclado en `AsteroidsGame.tsx` (`window.addEventListener("keydown", ...)`) captura `Space` para reiniciar la partida en estado `gameover`, sin importar qué elemento tenga el foco. Si el jugador escribe un espacio en su nombre o presiona Enter, podría chocar con esa lógica y reiniciar la partida antes de guardar. | El paso 6 del plan debe verificar explícitamente este caso: el handler global debe ignorar `Space`/`Enter` cuando el `<input>` de nombre tiene el foco (comprobando `document.activeElement` o deteniendo la propagación desde el input). Se prueba a mano escribiendo un nombre con espacios antes de dar por cerrado el paso. |
| La RPC `submit_asteroids_score` se otorga a `anon`: cualquiera con la publishable key puede llamarla directamente (sin pasar por la UI) y spamear filas con nombre y puntaje arbitrarios en ambas tablas, sin límite de frecuencia. | Aceptado explícitamente (antifraude fuera de alcance, igual que en la spec 03). Si se vuelve un problema real, rate limiting o un captcha van en una spec aparte. |
| Sin cuenta detrás, un jugador anónimo puede escribir el mismo nombre que un usuario real registrado, mezclando puntajes de distinto origen bajo el mismo nombre en `/salon`. | Aceptado — mismo criterio que la spec 03 ya aplicó a los puntajes de seed: los rankings muestran nombres, no identidades verificadas. |

## Qué **no** está en esta spec

- Exigir login para guardar el puntaje de Asteroids.
- Antifraude (rate limiting, validación de plausibilidad).
- Datos extra de la partida (nivel, oleadas, tiempo sobrevivido).
- Aplicar este patrón a otros juegos.
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Filtro por juego en `/salon` o el ticker del Home.

Cada uno de estos puntos, si se implementa, va en su propia spec.
