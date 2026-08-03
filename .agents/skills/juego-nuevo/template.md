# Template for a game-port spec (`/juego-nuevo`)

This file is the reference the `/juego-nuevo` skill consults when generating specs for porting a standalone game into Arcade Vault with a leaderboard. It extends `.agents/skills/spec/template.md` with the sections that are specific to this kind of feature — do not duplicate the generic spec-writing rules here, read them from that file.

**It is not text to be copied verbatim** — it is the shape the skill must respect, pre-filled with the invariants already validated by SPEC 03, SPEC 04 and SPEC 05.

---

## Header

Same shape as the base template, with dependencies always including the backend and the first game port:

```markdown
# SPEC NN — Juego <NOMBRE> embebido

> **Estado:** Draft
> **Depende de:** [[03-supabase-backend]] — reutiliza `public.games`, `public.scores`, `getGameById`/`getGameScores` de `lib/queries.ts` y el patrón de RPC `security definer`. [[04-asteroids-game]] — reutiliza el patrón de Client Component montable (`createXGame(canvas)` + `destroy()`), las rutas literales `/juegos/[id]` y `/juegos/[id]/jugar`, y la excepción de sesión en `proxy.ts`. [[05-asteroids-scores]] — reutiliza (o descarta, según la decisión de leaderboard) el patrón de tabla dedicada + RPC anónima.
> **Fecha:** YYYY-MM-DD
> **Objetivo:** Portar <juego> (`<ruta de origen>`) a un Client Component jugable en `/juegos/<slug>` y `/juegos/<slug>/jugar`, con leaderboard <tabla dedicada | tabla global> y guardado de puntaje sin exigir sesión.
```

---

## Scope

**In**, always covers (adjust wording, never drop the item without recording it as an explicit decision):

- Migración `supabase/migrations/NNNN_<slug>.sql` (fila de catálogo + tabla/RPC de puntajes).
- `components/games/<Nombre>Game.tsx`: puerto verbatim de la lógica original, envuelto en `create<Nombre>Game(canvas, hooks)` que devuelve `{ destroy() }`. Hooks `onGameOver(score)` y `onRestart()` desde el día uno.
- Assets propios (`public/games/<slug>/**`) y scripts hermanos portados a `components/games/<slug>/*.ts`, si el juego los trae.
- `app/juegos/<slug>/page.tsx` y `app/juegos/<slug>/jugar/page.tsx` (carpetas literales).
- `app/juegos/<slug>/jugar/actions.ts` con la Server Action de guardado.
- Overlay HTML de guardado de puntaje en estado `gameover` (input de nombre, Enter para confirmar, sin botón aparte).
- `proxy.ts`: slug agregado a la lista `PUBLIC_GAMES`.
- CSS acotado en `app/globals.css` para el contenedor del juego — sin portar el reset global del `index.html` de origen.

**Out of scope (para specs futuras)** — repetir siempre estos, más los específicos del juego:

- Antifraude (rate limiting, validación de plausibilidad más allá de `score >= 0`).
- Exigir login para jugar o guardar puntaje (a menos que la Fase 2 haya decidido lo contrario para este juego en particular).
- Recordar el nombre del jugador entre visitas.
- Editar o borrar puntajes guardados.
- Canvas responsive o soporte táctil, si el original no lo tenía.
- Portar cualquier otro juego de `references/resources/started-games/` — esta spec es solo de este juego.

---

## Data model

Usar el modelo elegido en la Fase 2 de la skill. Solo una de las dos ramas aplica por spec — borrar la otra al escribir el archivo final.

### Rama A — tabla dedicada (patrón SPEC 05)

```sql
create table public.<slug>_scores (
  id          bigint generated always as identity primary key,
  player_name text not null,
  score       int  not null check (score >= 0),
  created_at  timestamptz not null default now()
);

create index <slug>_scores_score_idx on public.<slug>_scores (score desc);

alter table public.<slug>_scores enable row level security;

create policy "<slug>_scores_select_public"
  on public.<slug>_scores for select
  using (true);

create function public.submit_<slug>_score(p_player_name text, p_score int)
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

  insert into public.<slug>_scores (player_name, score)
  values (v_name, p_score)
  returning id into v_id;

  insert into public.scores (game_id, user_id, player_name, score)
  values ('<slug>', null, v_name, p_score);

  return v_id;
end;
$$;

revoke execute on function public.submit_<slug>_score(text, int) from public;
grant execute on function public.submit_<slug>_score(text, int) to anon, authenticated;
```

`lib/queries.ts` gana `get<Nombre>Scores(limit)`, misma forma que `getAsteroidsScores` (`lib/queries.ts:117-132`).

### Rama B — RPC genérica sobre `scores`

Si es la **primera** spec que elige esta rama, la migración crea la función una única vez:

```sql
create function public.submit_game_score(p_game_id text, p_player_name text, p_score int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_id bigint;
begin
  if not exists (select 1 from public.games where id = p_game_id) then
    raise exception 'Juego % no existe.', p_game_id;
  end if;

  if p_score < 0 then
    raise exception 'El puntaje no puede ser negativo.';
  end if;

  v_name := nullif(trim(p_player_name), '');
  v_name := coalesce(left(v_name, 16), 'ANÓNIMO');

  insert into public.scores (game_id, user_id, player_name, score)
  values (p_game_id, null, v_name, p_score)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.submit_game_score(text, text, int) from public;
grant execute on function public.submit_game_score(text, text, int) to anon, authenticated;
```

Si `submit_game_score` **ya existe** (otra spec anterior la creó), la migración de esta spec no toca SQL de escritura — solo la fila de catálogo. `lib/queries.ts` no gana funciones nuevas: `getGameScores("<slug>")` ya sirve.

### Fila de catálogo (ambas ramas)

```sql
-- si se renombra una fila existente (precedente: rocas → asteroids)
update public.games set
  id = '<slug>', title = '<TÍTULO>', short = '<...>', long = '<...>'
where id = '<fila-vieja>';

delete from public.scores where game_id = '<slug>';

-- si se inserta una fila nueva
insert into public.games (id, title, short, long, cat, cover, color, plays, sort_order)
values ('<slug>', '<TÍTULO>', '<...>', '<...>', '<CAT>', '<cover-clase>', '<color>', '0', <sort_order>);
```

---

## Implementation plan

Adaptar el orden exacto al juego, pero manteniendo la secuencia lectura-antes-que-escritura de la SPEC 03/04: primero la migración de datos, después el componente sin enrutar (compila pero no se sirve), después las rutas, después `proxy.ts`, y el guardado de puntaje al final.

```markdown
1. Aplicar la migración `NNNN_<slug>.sql` (catálogo + tabla/RPC de puntajes). Prueba: `execute_sql` confirma la fila de catálogo y, si aplica, `select public.submit_<slug>_score('TEST', 100)` inserta en ambas tablas.
2. Regenerar `lib/database.types.ts`. Prueba: `npx tsc --noEmit` sin errores nuevos.
3. Portar `<origen>` a `components/games/<Nombre>Game.tsx` (+ `components/games/<slug>/*.ts` y `public/games/<slug>/**` si aplica). Prueba: `npx tsc --noEmit` sin errores; el componente compila aunque todavía no esté enrutado.
4. Crear `app/juegos/<slug>/page.tsx` y `app/juegos/<slug>/jugar/page.tsx`. Prueba: ambas rutas responden 200; el juego es jugable de punta a punta sin scroll de página.
5. Ajustar `PUBLIC_GAMES` en `proxy.ts`. Prueba: `/juegos/<slug>/jugar` carga sin sesión; `/juegos/caida/jugar` sigue redirigiendo a `/auth`.
6. Crear `app/juegos/<slug>/jugar/actions.ts` y el overlay de guardado en `<Nombre>Game.tsx`. Prueba: jugar hasta el final, guardar con nombre (incluido un nombre con espacios), ver la confirmación; Espacio reinicia con o sin haber guardado.
7. Si la Rama A eligió tabla dedicada: agregar `get<Nombre>Scores` a `lib/queries.ts` y usarla en `app/juegos/<slug>/page.tsx`. Si eligió Rama B: usar `getGameScores("<slug>")` directamente.
8. Verificación de punta a punta: `/juegos/<slug>` muestra el puntaje guardado; `/salon` lo muestra también; `/juegos` deja de mostrar `—` para este juego.
```

---

## Acceptance criteria

Base fija — completar con las específicas del juego (mecánicas concretas a probar: qué rompe, qué pierde vidas, qué gana puntos):

```markdown
- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] `list_tables` incluye la tabla nueva (si Rama A) o no agrega ninguna (si Rama B).
- [ ] `get_advisors` de tipo `security` no reporta hallazgos sobre lo nuevo.
- [ ] Un `INSERT` directo con la publishable key (sin pasar por la RPC) es rechazado por RLS.
- [ ] `/juegos` muestra la tarjeta del juego nuevo con "MEJOR PUNTUACIÓN: —" antes de la primera partida.
- [ ] `/juegos/<slug>` muestra la ficha con la tabla de posiciones en estado vacío.
- [ ] `/juegos/<slug>/jugar` carga sin iniciar sesión.
- [ ] Las teclas del juego no hacen scroll de la página ni activan otros elementos.
- [ ] El juego es jugable de punta a punta según sus mecánicas propias (detallar).
- [ ] Salir de `/juegos/<slug>/jugar` y volver a entrar no duplica el bucle de animación.
- [ ] `/juegos/caida/jugar` (u otro juego existente) sigue redirigiendo a `/auth` sin sesión.
- [ ] Escribir un nombre con espacios y presionar Enter guarda sin reiniciar la partida.
- [ ] Nombre vacío se guarda como `ANÓNIMO`; nombre de más de 16 caracteres se recorta.
- [ ] El puntaje guardado aparece en `/juegos/<slug>` y en `/salon`.
- [ ] Guardar dos partidas seguidas crea dos filas independientes, sin sobreescribir la anterior.
```

---

## Decisions taken and discarded

Registrar siempre, con la razón que dio el usuario en la Fase 2 de la skill:

- Tabla dedicada vs. RPC genérica, y por qué.
- Renombrar fila existente vs. insertar nueva.
- Reutilizar `cover-*` existente vs. arte nuevo (y si se invocó `/frontend-design`).
- Portar el look visual original vs. reskinear a los tokens `--av-*`.
- Sesión pública vs. requerida (si se apartó del default anónimo).

---

## Risks

Repetir siempre estos tres (ya verificados por las specs 04/05), más los específicos del juego:

| Riesgo | Mitigación |
| --- | --- |
| El código original se autoejecuta con estado de nivel de módulo; remontado en React (StrictMode, HMR, navegación de ida y vuelta) duplica el bucle de animación. | Todo envuelto en `create<Nombre>Game(canvas)` con cierre propio y `destroy()` que cancela el `requestAnimationFrame` y remueve los listeners. |
| El original no llama a `preventDefault()`: las teclas de juego hacen scroll de la página. | `e.preventDefault()` en `keydown` solo para las teclas que el juego usa. |
| El listener global de teclado captura Espacio/Enter para reiniciar sin importar el foco; escribir un nombre con esas teclas podría reiniciar antes de guardar. | El handler global ignora `Space`/`Enter` cuando el `<input>` de nombre tiene el foco. Se prueba a mano con un nombre con espacios. |

---

## What is **not** in this spec

Repetir el bloque "Out of scope" del final, como refuerzo.
