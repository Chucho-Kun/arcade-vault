-- Creates a profile row when a new auth.users row appears. For email/password
-- sign-up the username comes from the "username" field in the sign-up
-- metadata; for Google OAuth there is no such field, so it falls back to the
-- local part of the email.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'username',
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Trigger-only function: not meant to be called directly via RPC.
revoke execute on function public.handle_new_user() from public;

-- Only way to write to public.scores. Derives user_id and player_name from
-- the caller's own session, so a client can never submit a score under
-- someone else's name.
create function public.submit_score(p_game_id text, p_score int)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text;
  v_score_id bigint;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para guardar un puntaje.';
  end if;

  select username into v_username
  from public.profiles
  where id = auth.uid();

  insert into public.scores (game_id, user_id, player_name, score)
  values (p_game_id, auth.uid(), v_username, p_score)
  returning id into v_score_id;

  return v_score_id;
end;
$$;

revoke execute on function public.submit_score(text, int) from public;
grant execute on function public.submit_score(text, int) to authenticated;

-- Replaces the hardcoded `best` field from lib/games.ts: max score per game,
-- 0 when nobody has played it yet.
create view public.games_with_best
with (security_invoker = on) as
select
  g.*,
  coalesce(max(s.score), 0) as best
from public.games g
left join public.scores s on s.game_id = g.id
group by g.id;

-- Feeds the Home's "top jugadores · hoy" section.
create view public.top_players_recent
with (security_invoker = on) as
select
  player_name,
  max(score) as score
from public.scores
where created_at >= now() - interval '1 day'
group by player_name
order by score desc;
