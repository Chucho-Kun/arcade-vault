-- Delete first: scores.game_id -> games.id has no ON UPDATE CASCADE, so
-- renaming the referenced id while dependent rows still point to the old
-- id would violate the foreign key. These are seed-only fictional scores
-- (SPEC 03), not real gameplay, so it's safe to drop them.
delete from public.scores where game_id = 'serpentina';

update public.games set
  id    = 'snake',
  title = 'SNAKE',
  short = 'Crece sin morder tu propia cola.',
  long  = 'Una serpiente de neón recorre la grilla buscando fruta. Cada bocado la alarga y acelera el reloj; cada cinco, aparece una fruta especial que vale cinco veces más y se esfuma si tardás. La pared no perdona y tu propia cola tampoco.'
where id = 'serpentina';

-- No new write SQL: this game reuses public.submit_game_score(text, text, int),
-- created by SPEC 06 precisely so later ports wouldn't need their own RPC.
