# Game jam — Frogger: cruza la carretera y el río sin hacerte papilla

> Tema: "Frogger: cruza la carretera y el río sin hacerte papilla"
> Fecha: 2026-08-04
> Todos los conceptos abajo están en estado **Draft**. Ninguno fue aprobado ni implementado — promover uno a la secuencia real de `specs/` es un paso manual (rerun `/spec` tomando el concepto como punto de partida, o copiarlo y adaptarlo).

## Conceptos

| # | Título | Pitch | Principal tradeoff / riesgo |
|---|---|---|---|
| A | [Ranaria Clásica](./concept-a-ranaria-clasica.md) | Clon fiel de Frogger: salto discreto por grilla, 5 huecos de meta, 3 vidas y reloj por vida sobre tráfico y un río de troncos/tortugas. | Es el más seguro y el más parecido a lo ya sugerido antes por `game-planner` para "Ranaria" — bajo riesgo de motor, pero también la idea menos original de las tres. |
| B | [Autopista Infinita](./concept-b-autopista-infinita.md) | Escalador vertical infinito de una sola vida: la cámara sube sin parar, una niebla persecutoria obliga a avanzar y el puntaje es la distancia máxima alcanzada. | La generación procedimental sin techo de dificultad puede volverse injugable en partidas largas si no se garantiza un piso mínimo de huecos transitables (mitigado en la spec, pero es el punto más frágil). |
| C | [Salto Cargado](./concept-c-salto-cargado.md) | El salto deja de ser gratis: cargar la tecla de dirección produce saltos de 1 a 3 celdas con costo de energía, arco de vuelo invulnerable pero ciego, y colisión evaluada recién al aterrizar. | Mayor riesgo de sentirse "injusto" si el feedback visual del aterrizaje no comunica bien el peligro que se materializó durante el vuelo — es el concepto con más superficie de diseño fino. |

## Nota sobre el catálogo existente

`specs/juegos-listado.md` ya trae una fila de catálogo sembrada `id='ranaria'` (categoría `ARCADE`, `short='Cruza la autopista de pixeles.'`) sin spec ni código — el concepto A la reutiliza tal cual, sin renombrarla. Los conceptos B y C proponen filas de catálogo **nuevas** (`autopista-infinita`, `salto-cargado`) porque son juegos mecánicamente distintos a lo que esa fila ya describe; ninguno de los dos tiene cover art todavía, así que promoverlos requiere pasar por `/frontend-design` antes de escribir su migración.

`.claude/agents/game-planner-memory.md` ya había marcado "Ranaria (Frogger clone)" como tercer candidato sugerido en la sesión de brainstorm anterior, con la observación de que "el sistema de puntaje hay que inventarlo". Los tres conceptos de este jam resuelven esa observación con tres modelos de puntaje distintos (por hueco+bonus de tiempo, por distancia endless, por riesgo de salto) — cualquiera de los tres sirve como respuesta concreta a esa nota pendiente.

## Próximo paso (manual, no automático)

Estos archivos son insumo para revisión humana. Para avanzar cualquiera de los tres: revisar el Draft, decidir si se ajusta algo, y luego correr `/spec` usando el concepto elegido como punto de partida (o copiar/adaptar su contenido a un nuevo `specs/NN-slug.md`). Este agente no marca ningún concepto como `Approved` ni corre `/spec-impl` ni `/juego-nuevo`.
