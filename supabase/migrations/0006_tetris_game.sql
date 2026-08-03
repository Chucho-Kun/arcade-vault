-- Delete first: scores.game_id -> games.id has no ON UPDATE CASCADE, so
-- renaming the referenced id while dependent rows still point to the old
-- id would violate the foreign key. These are seed-only fictional scores
-- (SPEC 03), not real gameplay, so it's safe to drop them.
delete from public.scores where game_id = 'caida';

update public.games set
  id    = 'tetris',
  title = 'TETRIS',
  short = 'Encaja las piezas antes de que el techo te aplaste.',
  long  = 'Piezas geométricas caen desde la oscuridad. Rotalas con wall kicks, usá la pieza fantasma para apuntar el aterrizaje, y limpiá líneas antes de que el tablero te desborde. La velocidad sube sin piedad cada 10 líneas.'
where id = 'caida';

-- Generic anonymous-score RPC, reusable by future games without new tables.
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
