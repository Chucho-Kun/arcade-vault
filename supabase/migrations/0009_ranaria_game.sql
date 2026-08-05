-- Seed-only fictional score (SPEC 03) for 'ranaria', not real gameplay.
-- Unlike serpentina->snake or rocas->asteroids, 'ranaria' is not renamed:
-- title/short/long/cat/cover/color/sort_order/plays are already correct
-- (verified against supabase/migrations/0003_seed.sql), so no update on
-- public.games is needed here.
delete from public.scores where game_id = 'ranaria';

-- No new write SQL: this game reuses public.submit_game_score(text, text, int),
-- created by SPEC 06 precisely so later ports wouldn't need their own RPC.
