# GAME JAM — Salto Cargado

> **Status:** Draft
> **Origen:** game-jam · tema: "Frogger: cruza la carretera y el río sin hacerte papilla"
> **Date:** 2026-08-04
> **Objective:** Reemplazar el salto de una celda por un salto cargado de 1 a 3 celdas con un medidor de energía limitado, donde saltos más largos cruzan tráfico peligroso pero dejan a la rana sin poder reaccionar a lo que aparezca a mitad de vuelo.

## Por qué existe esta spec

Los conceptos A y B cambian la estructura alrededor del salto (niveles fijos vs. infinito) pero el salto en sí es siempre "una celda, sin riesgo propio". Este concepto ataca el verbo central del género: el salto mismo pasa a ser un recurso con carga, compromiso y ceguera temporal — cargar te deja quieto y expuesto, saltar largo te hace comprometerte a un aterrizaje que no podés corregir a mitad de vuelo. Es la variante que más se aleja del "hop" clásico manteniendo exactamente la misma prohibición del tema (no te aplasten, no te ahogues), y por eso tiene el mayor riesgo de sentirse "injusta" si el aterrizaje forzoso no está bien comunicado — ver Riesgos.

## Scope

**In:**

- Mismo tablero base que el concepto A: grilla `13 cols × 13 rows`, celda `44px`, canvas `572×572`, misma distribución de filas (meta / río / mediana / carretera / salida). **5 niveles fijos** con patrones de carriles diseñados a mano (no aleatorios, no procedimentales) donde algunos huecos de tráfico solo son cruzables con un salto de 2–3 celdas — el salto cargado no es un bonus opcional, es necesario para completar los niveles 3–5.
- Mecánica de salto: mantener presionada una tecla de dirección **carga** un medidor visual (`chargeMeter`, 0 a 1) durante hasta `600ms`. Soltar la tecla **libera** el salto:
  - Carga `< 200ms` (toque rápido): salto de 1 celda, instantáneo, comportamiento idéntico al concepto A.
  - Carga `200–400ms`: salto de 2 celdas, con una animación de arco de `250ms` durante la cual la rana está "en el aire" (invulnerable a vehículos y agua, pero sin poder cambiar de dirección ni abortar).
  - Carga `≥ 400ms`: salto de 3 celdas, arco de `400ms`, mismas reglas de compromiso.
  - Mientras carga (parada, antes de soltar), la rana **sí** es vulnerable en su celda actual — cargar en medio de la carretera es arriesgado.
  - Al aterrizar (fin del arco), se evalúa la colisión de la celda de destino en ese instante exacto, no en el instante en que se soltó la tecla: un vehículo puede haber entrado a esa celda durante el vuelo.
- Medidor de energía (`stamina`, 0 a 100): cada salto de 2 celdas cuesta `20`, cada salto de 3 celdas cuesta `40`; el salto de 1 celda no cuesta nada. La energía se regenera `+15/segundo` únicamente mientras la rana está parada en una celda seguridad (meta, mediana o salida), no mientras está en tráfico o río. Si la energía disponible es menor al costo del salto que se está cargando, el medidor de carga se detiene en el máximo alcanzable (no permite cargar un salto que no se puede pagar).
- Puntaje: salto de 1 celda `+5` por fila nueva avanzada; salto de 2 celdas `+15` por fila nueva avanzada; salto de 3 celdas `+25` por fila nueva avanzada (recompensa el riesgo, no solo la distancia). `+50` por hueco de meta llenado, `+500` por nivel completado (5 huecos), sin bonus de tiempo — este concepto no usa reloj por vida.
- 3 vidas, sin reloj por vida (a diferencia del concepto A). Perder una vida reinicia la rana a la fila de salida con el `stamina` a la mitad de su capacidad regenerada, conserva huecos de meta llenados y puntaje.
- HUD lateral en JSX: `SCORE`, `VIDAS`, `NIVEL`, barra de `ENERGÍA`, medidor de carga visible sobre la rana mientras se mantiene presionada una tecla.
- Overlay HTML de pausa/game-over con guardado de nombre, mismo patrón que las specs anteriores.
- Nueva fila de catálogo `id='salto-cargado'`, `title='SALTO CARGADO'`, categoría `ARCADE`, sin cover art todavía (ver Riesgos).
- Rutas `app/juegos/salto-cargado/page.tsx`, `.../jugar/page.tsx`, `.../jugar/actions.ts`, `"salto-cargado"` agregado a `PUBLIC_GAMES`.

**Out of scope (for future specs):**

- Reloj por vida (deliberadamente omitido: cargar el salto ya introduce su propio costo de tiempo/riesgo; un reloj adicional penalizaría dos veces la misma decisión).
- Niveles procedimentales o infinitos — los 5 niveles son diseño manual fijo, igual que un juego de puzzle con niveles curados.
- Ahogo por tortugas que bucean (se simplifica a solo troncos en el río para este concepto, ver Decisions) — puede añadirse en una spec futura si se promueve.
- Power-ups adicionales al propio medidor de energía.
- Sonido, música, soporte táctil, canvas responsive, arte de portada nuevo.

## Data model

```js
const BOARD = { cols: 13, rows: 13, cell: 44 };

const JUMP_TIERS = [
  { minChargeMs: 0,   maxChargeMs: 200, cells: 1, cost: 0,  arcMs: 0,   pointsPerRow: 5 },
  { minChargeMs: 200, maxChargeMs: 400, cells: 2, cost: 20, arcMs: 250, pointsPerRow: 15 },
  { minChargeMs: 400, maxChargeMs: 600, cells: 3, cost: 40, arcMs: 400, pointsPerRow: 25 },
];

const state = {
  frog: { col: 6, row: 12, alive: true },
  charging: { active: false, dir: null, startedAt: null }, // dir: "up"|"down"|"left"|"right"
  airborne: { active: false, fromRow: null, toRow: null, tier: null, elapsedMs: 0 },
  stamina: 100,
  lanes: [/* igual estructura que el concepto A, sin buceo de tortugas: solo troncos */],
  homes: [/* 5 huecos, igual que el concepto A */],
  lives: 3,
  score: 0,
  level: 1, // 1 a 5, cada uno con su propio layout fijo de carriles
};
```

Convenciones: `charging` y `airborne` son mutuamente excluyentes. Mientras `airborne.active === true`, no se procesan inputs de dirección ni colisión intermedia — solo se evalúa colisión en `toRow` al finalizar `arcMs`.

## Implementation plan

1. `components/games/salto/levels.ts`: 5 layouts de carriles fijos como datos estáticos, cada uno diseñado con al menos un hueco de tráfico de 2+ celdas que requiere salto cargado. Prueba: revisión visual de cada layout contra un boceto en comentarios, confirmando que existe al menos una ruta válida usando solo saltos de 1 celda en los niveles 1–2 y que los niveles 3–5 requieren al menos un salto de 2 o 3 celdas en algún punto.
2. `components/games/SaltoGame.tsx`: `createSaltoGame(canvas, hooks)` con el sistema de carga/liberación (`keydown` inicia carga, `keyup` libera y calcula el tier), animación de arco, evaluación de colisión al aterrizar, medidor de energía y su regeneración condicionada a celda segura. Prueba: `npx tsc --noEmit` y `npm run lint` sin errores.
3. Integrar `stamina` con el tope de carga: si `stamina < 20`, el medidor de carga no puede superar el tier de 1 celda (visualmente se "traba" en el mínimo). Prueba manual: gastar toda la energía con saltos de 3 celdas seguidos, confirmar que el juego impide cargar el siguiente salto largo hasta regenerar.
4. Overlay de pausa/game-over + guardado de nombre, mismo patrón que las specs anteriores. Prueba manual: nombre con espacios no dispara reinicio antes de guardar.
5. Nueva fila de catálogo (`INSERT` en `games`) + rutas `app/juegos/salto-cargado/*` + bloque CSS `.salto-*`, incluyendo el medidor de carga como barra sobre la rana. Prueba: rutas responden 200.
6. Agregar `"salto-cargado"` a `PUBLIC_GAMES` en `proxy.ts`. Prueba: ventana privada carga directo.
7. Verificación de punta a punta: completar el nivel 3 usando al menos un salto de 3 celdas obligatorio, perder una vida a mitad de vuelo (un vehículo entra a la celda de aterrizaje durante el arco), confirmar que mata igual, guardar puntaje y verlo en `/juegos/salto-cargado` y `/salon`.

## Acceptance criteria

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] Un toque rápido de una tecla de dirección (`< 200ms`) siempre produce un salto de 1 celda, sin costo de energía.
- [ ] Mantener la tecla `200–400ms` produce un salto de 2 celdas que cuesta `20` de energía; `≥ 400ms` (hasta el tope de `600ms`) produce un salto de 3 celdas que cuesta `40`.
- [ ] Durante el arco de un salto de 2 o 3 celdas, la rana es invulnerable y no responde a nuevas pulsaciones de dirección hasta aterrizar.
- [ ] La colisión de un salto largo se evalúa contra el estado de la celda de destino en el instante del aterrizaje, no en el instante en que se soltó la tecla — verificable haciendo que un vehículo entre a esa celda durante el vuelo y confirmando que mata a la rana al aterrizar.
- [ ] Si la energía disponible es menor a `20`, no es posible cargar más allá del tier de 1 celda (el medidor de carga se traba visualmente en el mínimo).
- [ ] La energía solo se regenera mientras la rana está parada en una celda de tipo `safe` o `goal`, nunca en tráfico o río.
- [ ] El puntaje otorga `+5`/`+15`/`+25` por fila nueva avanzada según el tier de salto usado, verificable comparando dos cruces idénticos con distinto tier.
- [ ] Los niveles 3, 4 y 5 tienen al menos un hueco de tráfico que es matemáticamente imposible cruzar con solo saltos de 1 celda (verificado por diseño de layout, no en runtime).
- [ ] Perder la tercera vida dispara `onGameOver(score)` y el overlay de guardado de nombre.
- [ ] `/juegos/salto-cargado/jugar` carga sin sesión iniciada (ventana privada).
- [ ] Guardar puntaje crea una fila en `scores` con `game_id='salto-cargado'`, visible en `/juegos/salto-cargado` y `/salon`.

## Decisions

- **Sí:** colisión evaluada al aterrizar, no al despegar. Razón: es la fuente del riesgo/recompensa central de este concepto — un salto largo "a ciegas" solo es interesante si el tablero puede cambiar durante el vuelo; evaluarlo al despegar volvería el salto largo estrictamente superior y sin desventaja.
- **Sí:** sin reloj por vida. Razón: el propio costo de energía y el riesgo de cargar parado en tráfico ya cumplen el rol de presión temporal que el reloj cumple en el concepto A; sumar ambos sería redundante y punitivo.
- **Sí:** niveles fijos diseñados a mano en vez de generados. Razón: el salto cargado necesita huecos calibrados exactamente a 2–3 celdas de ancho para que la mecánica sea obligatoria, no decorativa; la generación procedimental (concepto B) no garantiza esa calibración sin una lógica de validación mucho más compleja.
- **No:** tortugas que bucean. Razón: agregarían una segunda fuente de "colisión evaluada en el tiempo" (buceo) encima de la ya existente del salto cargado, y el concepto A ya cubre esa mecánica — mantenerla fuera aquí evita duplicar el mismo riesgo narrativo en dos conceptos.
- **No:** que la carga sea instantánea con solo un tercer botón para "elegir distancia". Razón: mantener el input a solo las teclas de dirección (mismo esquema que los otros dos conceptos, sin botones nuevos) respeta la restricción de "canvas + teclado, sin input exótico".
- **Sí:** costo de energía asimétrico (`0 / 20 / 40`, no lineal) con regeneración solo en celdas seguras. Razón: fuerza al jugador a planear cuándo recargar en vez de spamear saltos largos, y hace que quedarse "varado" sin energía en medio del río sea una consecuencia real de mal manejo de recursos.

## Risks

| Risk | Mitigation |
| --- | --- |
| Evaluar la colisión al aterrizar en vez de al despegar puede sentirse "injusto" si el jugador no tiene ninguna señal visual de que el destino se volvió peligroso durante el vuelo. | La rana en vuelo se dibuja con una sombra proyectada sobre la celda de destino real (no la de despegue) durante todo el arco, así el jugador ve hacia dónde cae mientras el peligro se materializa. |
| Un jugador podría quedarse sin energía en medio de una fila de río sin ningún tronco alcanzable con un salto de 1 celda, en un nivel diseñado para requerir salto de 2+. | Regla de diseño de niveles: todo layout debe garantizar que exista al menos una ruta de recuperación de 1 celda hacia una celda de río con tronco desde cualquier posición alcanzable, aunque sea más lenta que la ruta óptima; se verifica a mano en el paso 1 del plan. |
| El medidor de carga con umbrales de milisegundos (`200/400/600`) es sensible a la tasa de refresco real del navegador; en un frame lento, un toque "rápido" podría medirse como más largo de lo que el jugador percibió. | Los umbrales se miden contra `performance.now()` en el momento de `keydown`/`keyup`, no contra conteo de frames — el resultado es independiente del framerate real. |
| No existe fila de catálogo ni cover art para `salto-cargado`. | Igual que en el concepto B: se documenta como `INSERT` nuevo; la spec real que promueva este concepto invoca `/frontend-design` antes de escribir la migración. |

## What is **not** in this spec

- Reloj por vida.
- Niveles procedimentales o infinitos.
- Tortugas que bucean o cualquier otra variante de ahogo más allá de "sin tronco debajo = muerte".
- Power-ups adicionales al medidor de energía.
- Sonido, música, soporte táctil, canvas responsive, arte de portada nuevo.

Cada uno de estos, si se implementa, va en su propia spec.
