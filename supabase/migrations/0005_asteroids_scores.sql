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
