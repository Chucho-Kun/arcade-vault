-- Delete first: scores.game_id -> games.id has no ON UPDATE CASCADE, so
-- renaming the referenced id while dependent rows still point to the old
-- id would violate the foreign key. These are seed-only fictional scores
-- (SPEC 03), not real gameplay, so it's safe to drop them.
delete from public.scores where game_id = 'rocas';

update public.games set
  id    = 'asteroids',
  title = 'ASTEROIDS',
  short = 'Pulveriza asteroides antes de que te aplasten.',
  long  = 'Pilotá una nave a la deriva en el vacío y hacé estallar asteroides en fragmentos cada vez más pequeños. Cada nivel suma más rocas al campo, y los powerups aparecen para darte una ventaja temporal. Tres vidas, cero margen de error.'
where id = 'rocas';
