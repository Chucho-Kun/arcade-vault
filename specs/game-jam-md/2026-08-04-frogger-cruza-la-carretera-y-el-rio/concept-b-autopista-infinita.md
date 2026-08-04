# GAME JAM — Autopista Infinita

> **Status:** Draft
> **Origen:** game-jam · tema: "Frogger: cruza la carretera y el río sin hacerte papilla"
> **Date:** 2026-08-04
> **Objective:** Convertir el cruce de carretera/río en un escalador vertical infinito de una sola vida, con una cámara que sube sin parar y una niebla tóxica que persigue desde abajo, donde el puntaje es la distancia máxima alcanzada.

## Por qué existe esta spec

El concepto A (Ranaria Clásica) es el clon fiel: niveles fijos, 5 huecos de meta, 3 vidas. Ese diseño premia la memorización de un patrón de carriles conocido. Este concepto invierte la presión: no hay meta fija ni niveles — el tablero se genera sin fin hacia arriba y una amenaza que sube desde abajo obliga a avanzar constantemente, así que el riesgo no es "un vehículo específico en un carril específico" sino "quedarse quieto es perder". Es la misma prohibición central del tema (no te aplasten, no te ahogues) pero con una curva de dificultad y un modelo de puntaje completamente distintos: distancia acumulada de una sola partida, al estilo Flappy Bird o Snake (una vida, mueres una vez, tu mejor distancia queda en la tabla), no "vidas y niveles" al estilo arcade clásico.

## Scope

**In:**

- Tablero de grilla `13 cols`, celda `44px` → viewport de canvas fijo `572×572` (13 filas visibles), pero **filas infinitas hacia arriba**: se generan procedimentalmente a medida que la cámara sube.
- Cámara: sigue la fila más alta alcanzada por la rana (`topRow`), nunca baja aunque la rana retroceda — solo se actualiza cuando la rana supera su propio récord de fila en la partida actual.
- Generación procedimental por fila: cada nueva fila (al acercarse al borde superior del viewport) se sortea como `road` o `river` con probabilidad y densidad crecientes según la profundidad (`score` actual): más filas de río, vehículos/troncos más rápidos y más angostos a medida que se avanza. Semilla determinista por índice de fila (`rowSeed(rowIndex)`) para que la generación sea reproducible dentro de una misma partida.
- Amenaza persecutoria: una "niebla" (franja roja translúcida) sube desde el borde inferior del viewport a velocidad base `0.15 filas/segundo`, acelerando `+0.02 filas/segundo` cada 15 segundos de partida. Si la niebla alcanza la fila de la rana, la rana muere de inmediato (`onGameOver`), sin importar si está en una celda "segura".
- Una sola vida. Cualquier muerte (vehículo, ahogo, niebla) termina la partida de inmediato — no hay reinicio de posición ni vidas de repuesto.
- Coleccionable "mosca" (`fly`): aparece con baja probabilidad en filas seguras o sobre troncos, vale `+25` puntos fijos y, si se recoge, concede un escudo de un solo uso (`shield: true`) que absorbe la próxima muerte por vehículo o ahogo (no absorbe la niebla) y se consume automáticamente.
- Movimiento igual que el concepto A: discreto por grilla, una celda por pulsación, sin repetición automática. La rana puede moverse lateralmente o retroceder libremente (para esquivar), pero el puntaje solo sube al superar la fila máxima ya alcanzada.
- Puntaje: `score = maxRowReached × 10` (distancia, recalculado en vivo, no acumulado por evento) `+ 25` por cada mosca recogida. `maxRowReached` cuenta filas hacia arriba desde la fila de salida (fila 0 relativa).
- HUD lateral en JSX: `SCORE` (= distancia en vivo), `RÉCORD` (mejor distancia de la sesión actual, no persistida más allá de la partida), indicador de escudo activo.
- Overlay HTML de pausa/game-over con guardado de nombre, mismo patrón que las specs anteriores.
- Nueva fila de catálogo `id='autopista-infinita'`, `title='AUTOPISTA INFINITA'`, categoría `ARCADE`, sin cover art todavía (ver Riesgos).
- Rutas `app/juegos/autopista-infinita/page.tsx`, `.../jugar/page.tsx`, `.../jugar/actions.ts`, `"autopista-infinita"` agregado a `PUBLIC_GAMES`.

**Out of scope (for future specs):**

- Niveles fijos o meta con huecos que llenar — es lo opuesto al pitch de este concepto (ver concepto A).
- Vidas múltiples o reinicio de posición tras morir — una sola vida es la decisión central de este concepto.
- Ranking de "mejor racha de la niebla" o métricas secundarias más allá de la distancia.
- Power-ups adicionales al escudo de una mosca.
- Sonido, música, soporte táctil, canvas responsive.
- Arte de portada nuevo (se resuelve en la spec real que promueva este concepto).

## Data model

```js
// Origen arriba-izquierda del viewport; worldRow crece hacia arriba desde la salida (worldRow 0).
const BOARD = { cols: 13, cell: 44, viewportRows: 13 };

const state = {
  frog: { col: 6, worldRow: 0, alive: true, ridingId: null, shield: false },
  camera: { topWorldRow: 12 }, // primer frame: igual que el concepto A, 12 filas de margen visible hacia arriba
  fogRow: -1, // posición flotante de la niebla, sube desde abajo del viewport
  fogSpeed: 0.15, // filas/segundo, crece con el tiempo transcurrido
  lanes: new Map(), // worldRow -> { type: "road"|"river"|"safe", dir, speed, items: [...] } generado on-demand
  flies: [], // { worldRow, col, collected }
  maxRowReached: 0,
  score: 0,
  elapsedSeconds: 0,
};

// Generación determinista por fila:
function rowSeed(worldRow) { /* hash simple worldRow -> [0,1) */ }
```

Convenciones: `worldRow` crece indefinidamente hacia arriba (no hay techo). Las filas con `worldRow < fogRow - viewportRows` se descartan del `Map` para no acumular memoria indefinidamente en partidas largas.

## Implementation plan

1. `components/games/autopista/procgen.ts`: `rowSeed(worldRow)` y `generateLane(worldRow, depthScore)` puros, sin dependencias de canvas. Prueba: llamado 200 veces con `worldRow` creciente, confirma que la densidad/velocidad sube con `depthScore` y que dos llamadas con el mismo `worldRow` devuelven el mismo resultado.
2. `components/games/AutopistaInfinitaGame.tsx`: `createAutopistaGame(canvas, hooks)` con cámara, niebla persecutoria, generación lazy de filas al acercarse al borde superior y poda de filas viejas por debajo de la niebla. Prueba: `npx tsc --noEmit` y `npm run lint` sin errores.
3. Lógica de mosca/escudo: aparición aleatoria en filas seguras generadas, recolección, consumo automático del escudo en la próxima colisión evitable. Prueba manual: recoger una mosca, chocar contra un vehículo, confirmar que sobrevive una vez y muere en el segundo choque.
4. Overlay de pausa/game-over + guardado de nombre, mismo patrón que las specs anteriores. Prueba manual: nombre con espacios no dispara reinicio antes de guardar.
5. Nueva fila de catálogo (`INSERT` en `games`, ver Data model de la migración) + rutas `app/juegos/autopista-infinita/*` + bloque CSS `.autopista-*`. Prueba: rutas responden 200.
6. Agregar `"autopista-infinita"` a `PUBLIC_GAMES` en `proxy.ts`. Prueba: ventana privada carga directo.
7. Verificación de punta a punta: subir hasta que la niebla alcance a la rana, confirmar `onGameOver` inmediato, guardar puntaje, verlo en `/juegos/autopista-infinita` y `/salon`.

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] La rana puede moverse indefinidamente hacia arriba sin llegar nunca a una fila "de meta" — no existe condición de victoria, solo de derrota.
- [ ] El puntaje mostrado en vivo es siempre `maxRowReached × 10` más los puntos de moscas recogidas; retroceder no lo baja ni volver a pisar una fila ya visitada lo sube de nuevo.
- [ ] La niebla sube de forma continua y visible incluso si la rana no se mueve; alcanzar la fila de la rana termina la partida sin excepción, incluso en una celda marcada como segura.
- [ ] Un vehículo o un ahogo matan a la rana solo si no tiene escudo activo; con escudo activo, la rana sobrevive una vez y el escudo se consume.
- [ ] Ninguna fila generada dos veces con el mismo índice produce un layout distinto dentro de la misma partida (determinismo de `rowSeed`).
- [ ] La densidad de vehículos/troncos y su velocidad aumentan de forma medible entre `score=0` y `score=5000`.
- [ ] Morir dispara `onGameOver(score)` y el overlay de guardado de nombre, sin reinicio de posición previo.
- [ ] `/juegos/autopista-infinita/jugar` carga sin sesión iniciada (ventana privada).
- [ ] Guardar puntaje crea una fila en `scores` con `game_id='autopista-infinita'`, visible en `/juegos/autopista-infinita` y `/salon`.

## Decisions

- **Sí:** una sola vida, sin reinicio de posición. Razón: es la decisión que distingue mecánicamente este concepto del A; con 3 vidas y reinicio, sería el mismo juego con niveles infinitos en vez de fijos, no una mecánica nueva.
- **Sí:** la niebla mata sin importar si la celda es "segura". Razón: sin esta regla, un jugador podría quedarse parado indefinidamente en la mediana o la salida y el modelo de puntaje por distancia dejaría de tener presión — la niebla es lo que fuerza el avance.
- **Sí:** puntaje = distancia en vivo, no eventos acumulados. Razón: coherente con juegos de una vida tipo Flappy Bird/endless runners — es más legible para el jugador ("mi mejor fila fue la 340") que sumar bonus dispersos.
- **Sí:** escudo de un solo uso vía mosca, en vez de sin power-ups. Razón: sin ningún elemento de riesgo/recompensa además de "avanzar rápido", el loop se vuelve monótono; un power-up raro y de un solo efecto no complica el motor.
- **No:** que el escudo absorba la niebla. Razón: la niebla es la mecánica de presión central; hacerla evitable con un power-up recolectable le quitaría el propósito.
- **No:** persistir el "récord de sesión" entre partidas o en `localStorage`. Razón: el leaderboard real (`scores`/`salón`) ya cumple ese rol; duplicarlo client-side es alcance innecesario para este concepto.

## Risks

| Risk | Mitigation |
| --- | --- |
| Generación procedimental sin límites puede crecer el uso de memoria (`Map` de filas) indefinidamente en partidas muy largas. | Poda activa: toda fila con `worldRow < fogRow - viewportRows` se elimina del `Map` en cada frame; la niebla garantiza que ninguna partida dure indefinido de todos modos. |
| Sin techo de dificultad, la densidad/velocidad generada podría volverse literalmente infranqueable (0% de huecos transitables) en partidas muy largas, lo que se sentiría como un bug, no como derrota justa. | `generateLane` aplica un piso mínimo de espacio transitable (al menos un hueco de ancho ≥1 celda garantizado por carril, sin importar `depthScore`). |
| No existe fila de catálogo ni cover art para `autopista-infinita` — a diferencia del concepto A, no hay dato sembrado que reutilizar. | Se documenta como `INSERT` nuevo en el plan de implementación; la spec real que promueva este concepto debe invocar `/frontend-design` para el arte antes de escribir la migración. |

## What is **not** in this spec

- Niveles fijos, huecos de meta o condición de victoria.
- Vidas múltiples o reinicio de posición tras morir.
- Power-ups más allá del escudo de una mosca.
- Persistencia de récord fuera de la tabla `scores`.
- Sonido, música, soporte táctil, canvas responsive, arte de portada nuevo.

Cada uno de estos, si se implementa, va en su propia spec.
