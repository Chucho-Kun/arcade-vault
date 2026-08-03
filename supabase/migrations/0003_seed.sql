-- 8 games, ported verbatim from lib/games.ts (GAMES), same order (sort_order).
insert into public.games (id, title, short, long, cat, cover, color, plays, sort_order) values
  ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.', 'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?', 'ARCADE', 'cover-bricks', 'cyan', '12.4K', 0),
  ('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.', 'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.', 'PUZZLE', 'cover-tetro', 'magenta', '31.8K', 1),
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.', 'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.', 'ARCADE', 'cover-snake', 'green', '9.1K', 2),
  ('gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.', 'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.', 'ARCADE', 'cover-glot', 'yellow', '27.2K', 3),
  ('invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.', 'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.', 'SHOOTER', 'cover-invaders', 'green', '18.0K', 4),
  ('rocas', 'ROCAS', 'Pulveriza asteroides en gravedad cero.', 'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.', 'SHOOTER', 'cover-rocas', 'yellow', '15.6K', 5),
  ('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.', 'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.', 'ARCADE', 'cover-rana', 'green', '6.4K', 6),
  ('duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.', 'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.', 'VERSUS', 'cover-duelo', 'cyan', '4.2K', 7);

-- ~60 fictional scores (no user_id: these are seed rows, not real players),
-- ported from PLAYERS in lib/scores.ts. Score ranges follow each game's old
-- hardcoded `best` so the numbers still feel plausible per game. created_at
-- is spread over the last 7 days so "top jugadores · hoy" isn't empty.
with game_max (game_id, max_score) as (
  values
    ('bloque-buster', 28450),
    ('caida', 184220),
    ('serpentina', 7820),
    ('gloton', 96400),
    ('invasores', 54190),
    ('rocas', 41200),
    ('ranaria', 18900),
    ('duelo-pixel', 24)
),
players (name) as (
  values
    ('PX_KAI'), ('NEONFOX'), ('Z3R0COOL'), ('M00NRYU'), ('VAULT_07'), ('GLITCHA'),
    ('ATARI_KID'), ('CYBER_LU'), ('MAGENTA88'), ('SCANLINE'), ('BIT_LORD'), ('ARKADYA'),
    ('DROID_X'), ('RGB_QUEEN'), ('PIXEL_DAD'), ('RETROVIRA'), ('VECTORX'), ('JOY_STK')
)
insert into public.scores (game_id, player_name, score, created_at)
select
  gm.game_id,
  p.name,
  (floor(random() * gm.max_score) + 1)::int,
  now() - (random() * interval '7 days')
from game_max gm
cross join lateral (
  select name from players order by random() limit 8
) p;
