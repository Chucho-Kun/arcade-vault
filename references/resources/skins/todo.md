# Skins — estado actual (live doc, se reescribe cada sesión)

Última auditoría: 2026-08-04, foco solicitado explícitamente en **Asteroids**. Ver
`.claude/agents/skin-designer-memory.md` para el historial y el razonamiento detrás de cada decisión.

Actualización 2026-08-04 (mismo día, sesión separada corriendo en paralelo con una auditoría de Asteroids):
foco solicitado explícitamente en **Snake** (`components/games/SnakeGame.tsx` + `components/games/snake/sprites.ts`).
Ver la fila de Snake en la tabla de abajo (ampliada) y la nueva sección "Mapeo específico para Snake" para el
detalle. Esta actualización es aditiva: no cambia nada de lo ya escrito sobre Asteroids.

Actualización 2026-08-04 (tercera pasada, foco de nuevo exclusivo en **Asteroids**, re-confirmación):
re-leídos en vivo `app/globals.css` y `components/games/AsteroidsGame.tsx` completos, más las tres rutas
bajo `app/juegos/asteroids/` (`page.tsx`, `jugar/page.tsx`, `jugar/actions.ts`) — no inspeccionadas
individualmente en pasadas previas. `git log` confirma que no hubo commits nuevos sobre Asteroids desde la
auditoría original (`d141d9f` sigue siendo el último cambio) — sin drift en el hallazgo de canvas 100%
hardcoded. Hallazgo **nuevo** esta pasada: las tres rutas de Asteroids están completamente limpias (sin
`style=` inline, sin literales de color, sin clases Tailwind de color) — todo el gap de Asteroids está
confinado al canvas dentro de `AsteroidsGame.tsx`, el scaffolding de rutas ya es skin-ready gratis. Ver la
fila de Asteroids actualizada abajo. Esta actualización no cambia nada de lo ya escrito sobre Snake/Tetris.

Ningún juego soporta hoy los 3 skins (`clásico`/`neon`/`retro`) — esto es una feature net-new.
0 de 3 juegos shippeados listos. **Además, ninguno de los tres tiene siquiera un selector de skin en la
UI** (ver sección dedicada más abajo, agregada a pedido explícito del usuario) — el gap no es solo de
tokens, es también de interacción.

## Tabla de compliance

| Game | Colors driven by tokens or hardcoded? | Skins present today | Selector de skin en UI | Gap to close |
|---|---|---|---|---|
| **Asteroids** (`components/games/AsteroidsGame.tsx` + `app/juegos/asteroids/*`) — **re-auditado en la tercera pasada** | **100% hardcoded en canvas.** Cero llamadas a `getComputedStyle`/CSS vars en ningún draw call: `#fff` (balas, contorno de nave/asteroides, íconos de vida, partículas, texto de HUD score/nivel, overlay), `#000` (fondo del canvas), `#0ff` (powerup + texto "3x"), `rgba(255,130,0,0.85)` (llama del propulsor — color sin ningún token equivalente hoy). **Confirmado en la tercera pasada:** las tres rutas alrededor del juego (`app/juegos/asteroids/page.tsx`, `app/juegos/asteroids/jugar/page.tsx`, `jugar/actions.ts`) están limpias — sin `style=` inline, sin literales hex/rgb, sin clases Tailwind de color; solo usan `.av-asteroids-play`/`.btn.ghost` (ya token-driven) y `<GameDetail>` (componente compartido, data-only). El chrome DOM del propio canvas (`.asteroids-save-input`, `.asteroids-save-msg`, `.asteroids-save-error` en `app/globals.css`) también lee `var(--cyan)`/`var(--magenta)`/`var(--ink)` correctamente. | Solo **clásico** (por accidente: los literales hardcoded hoy coinciden visualmente con la paleta clásica, no porque exista ningún mecanismo de skin). | **No existe.** No hay ningún control (dropdown, chips, botón) en `app/juegos/asteroids/page.tsx` ni en `jugar/page.tsx` para elegir skin. | El gap está 100% confinado al canvas dentro de `AsteroidsGame.tsx` — toda la capa de rutas/DOM ya es skin-ready gratis (confirmado en la tercera pasada). Falta: (a) construir un objeto de paleta leído vía `getComputedStyle` al iniciar/cambiar skin, (b) reemplazar cada `fillStyle`/`strokeStyle` literal en `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, `drawLifeIcon`, `drawHUD`, `drawOverlay` y el `fillRect` de fondo por lookups a esa paleta (ver mapeo elemento-por-elemento más abajo), (c) re-leer la paleta cuando cambie `data-skin`, (d) **agregar el selector de skin en sí** (ver diseño abajo). |
| **Tetris** (`components/games/TetrisGame.tsx`) | **Mixto.** La grilla del tablero sí lee `--line` vía `getComputedStyle` con fallback (buen patrón). Pero los 8 colores de tetrominó (`COLORS` array: `#4dd0e1`, `#ffd54f`, `#ba68c8`, `#81c784`, `#e57373`, `#90caf9`, `#ffb74d`, `#9e9e9e`) son literales hex hardcoded sin relación con ningún token. Fondo de ambos canvases (`.tetris-canvas`, `.tetris-next-canvas`) es `#000` hardcoded en CSS. El overlay de game-over usa `var(--magenta)` para el borde pero `rgba(255,0,110,...)` hardcoded para el box-shadow/text-shadow. | Solo **clásico**. | **No existe.** | Tokenizar la paleta de 8 piezas (o al menos las 2-3 usadas como acento dominante) detrás de tokens `--av-piece-*` que cada skin pueda remapear; enrutar el fondo del canvas a un `--av-canvas-bg`; enrutar los rgba de glow del overlay al mismo mecanismo de `--av-glow-strength` propuesto para Asteroids; **agregar el selector.** |
| **Snake** (`components/games/SnakeGame.tsx` + `components/games/snake/sprites.ts`) | **Mixto, auditado en profundidad en la segunda sesión (foco Snake, en paralelo).** La grilla sí lee `--line` vía `getComputedStyle` con fallback `GRID` (único punto ya "skin-ready" del juego, igual que en Tetris). Todo lo demás es literal hardcoded que *hoy* coincide en valor con clásico pero no lo lee: `GREEN = "#00ff88"` (cuerpo/brillo de la serpiente, coincide con `--green`), cabeza `"#ccffe8"` (mint claro — **no tiene token equivalente hoy, ni siquiera por coincidencia**), ojos `"#0a0a0f"` (coincide con `--bg`), brillo de la fruta especial `shadowColor = "#f5ff00"` (coincide con `--yellow`), fondo del canvas `"#000"` (coincide con el `--av-canvas-bg` clásico ya propuesto para Asteroids). Caso aparte: el color de las frutas normales viene de un **spritesheet PNG** (`/games/snake/fruits.png`, referenciado en `sprites.ts`) — no es un `fillStyle`, así que **no es tokenizable vía CSS custom properties**; recolorear las frutas por skin requeriría arte alternativo (fuera de alcance de un sistema de tokens). **Hallazgo:** a diferencia de Tetris y Asteroids, Snake todavía **no tiene ningún bloque CSS propio en `app/globals.css`** — las clases que el JSX ya usa (`.snake-stage`, `.snake-board-wrap`, `.snake-canvas`, `.snake-overlay`, `.snake-overlay-box`, `.snake-overlay-title`, `.snake-overlay-score`, `.snake-overlay-hint`, `.snake-panel`, `.snake-controls`) no calzan con ningún selector existente hoy (confirmado con grep sobre el archivo completo — solo existe `.cover-snake`, que es el art de la card del catálogo, no el juego jugable). Sí reutiliza tres clases ya existentes y token-driven de Asteroids para el widget de guardar puntaje (`.asteroids-save-input`, `.asteroids-save-msg`, `.asteroids-save-error`), así que esa parte específica ya heredaría skins gratis en cuanto existan los overrides `[data-skin]`. Esto es consistente con el estado "Approved (in progress — routes not wired yet)" de spec-08 en `CLAUDE.md`. | Solo **clásico** (por coincidencia de valores, no por mecanismo). | **No existe.** | Antes de poder skinnear Snake hace falta (0) que su bloque CSS propio exista (`.snake-*`, análogo a `.av-tetris-play`/`.tetris-canvas`) — esto es trabajo de spec-08, no de este spec de skins, pero es un prerrequisito real; luego (a) reemplazar los literales hardcoded por lecturas de `--green`/`--yellow`/`--bg`/`--av-canvas-bg` reales (mecánico, bajo riesgo, ya coinciden en valor con clásico); (b) extraer un token nuevo para el color de cabeza (`--av-snake-head`, sin equivalente hoy); (c) aceptar como limitación conocida que el color de las frutas normales no se puede remapear por skin sin arte nuevo (solo el glow de la fruta especial sí es tokenizable); (d) **agregar el selector** (mismo diseño transversal de abajo). Es, de los tres juegos shippeados, el que tiene **menos superficie de color a migrar** (una sola pieza dibujada con `fillRect`, sin tabla de 8 colores como Tetris ni media docena de formas como Asteroids) pero el único que necesita scaffolding CSS nuevo antes de poder aplicar el fix. |
| **Arkanoid** (spec-07, Approved, *not yet ported* — no existe `components/games/ArkanoidGame.tsx`) | not portable yet, audit once ported | — | — | — |
| **Ranaria** (spec-09, Approved, *not yet implemented*) | not portable yet, audit once ported | — | — | — |

## Selector de skin — gap transversal (agregado a pedido explícito del usuario)

Ningún juego tiene hoy una forma de que el jugador elija entre `clásico`/`neon`/`retro`. Este es un gap
separado del gap de tokens (aunque comparten spec): aunque se tokenizara todo Asteroids mañana, sin un
selector nadie podría ver `neon`/`retro` en la práctica — quedarían "soportados" solo en el código, no en
la experiencia del jugador. Diseño propuesto (para que el `/spec` lo tome como input, no como código listo
para pegar — este agente no implementa el selector, solo lo diseña):

- **Mecanismo de estado:** un atributo `data-skin="clasico" | "neon" | "retro"` en un elemento contenedor
  ancestro común a la pantalla del juego. Para Asteroids específicamente (confirmado en la tercera pasada),
  el candidato natural es el wrapper `.av-asteroids-play` que ya envuelve `<AsteroidsGame />` en
  `app/juegos/asteroids/jugar/page.tsx` — es el único wrapper de nivel de página en ese árbol de rutas, no
  existe ningún `.av-player`/`.crt` en la ruta real de Asteroids hoy (esos son patrones de otras pantallas
  de referencia). Alternativa: colocarlo más arriba, en `<body>`/`<html>`, si se quiere que el skin sea
  global a toda la cuenta y no solo al juego activo — **esta decisión de alcance (skin por-juego vs. skin
  global) queda para que la humana la resuelva en el `/spec`**, no está resuelta en este documento a
  propósito.
- **Persistencia:** `localStorage` (p. ej. clave `av-skin`) para que la elección sobreviva a un refresh,
  siguiendo el patrón client-only ya usado por los tres juegos (`"use client"` + `useEffect`).
- **UI del control:** reutilizar el patrón visual `.chip` / `.chip.active` que ya existe en `app/globals.css`
  (usado hoy en `.av-chips` de la biblioteca de juegos) — tres chips "CLÁSICO" / "NEON" / "RETRO", el activo
  resaltado con `border-color`/`box-shadow` del acento correspondiente. Ubicación sugerida para Asteroids:
  dentro de `app/juegos/asteroids/jugar/page.tsx`, junto al link "← VOLVER", antes del canvas.
- **Efecto en canvas vs. DOM:** cambiar `data-skin` reactualiza el chrome DOM automáticamente (ya lee
  `var(--cyan)`, etc.), pero el canvas necesita que el código de cada juego reaccione al cambio (ver nota
  de implementación al final del mapeo de Asteroids, abajo) — el selector por sí solo no alcanza sin ese
  trabajo en el motor de cada juego.
- **Nota específica de Snake:** para Snake, el punto de enganche del selector aún no tiene dónde vivir en
  CSS (no existe `.snake-panel` en `app/globals.css` todavía) — el HUD lateral (`aside
  className="snake-panel"`) es el lugar natural para los tres chips, junto a los `hud-stat` de
  SCORE/LEVEL/LARGO que ya están ahí en el JSX, pero ese `<aside>` en sí necesita su CSS antes de poder
  alojar nada con estilo.
- **Alcance de esta sesión:** esto es un diseño de UI/interacción a nivel de concepto, no un componente.
  Implementarlo (el control en sí, el `data-skin`, el `localStorage`, y la reactividad del canvas) es
  trabajo de `/spec` + `/spec-impl` — este agente no toca `app/`, `components/` ni `app/globals.css`.

## Propuesta de tokens por skin

Capa sobre los nombres ya existentes en `app/globals.css` (que hoy son `--bg`, `--cyan`, etc. — sin
prefijo `--av-`; ver nota de naming en el memory log). Los tokens nuevos propuestos (no existen aún)
usan el prefijo `--av-` para no colisionar con el sistema actual. Pensado como bloque
`[data-skin="neon"] { ... }` / `[data-skin="retro"] { ... }` que un humano puede pegar directo en la
sección Data Model/Design de un spec — **no como reescritura completa de la lista de tokens.**

`--av-snake-head` es un token nuevo agregado en la segunda sesión (foco Snake): extrae el color de la
cabeza de la serpiente (`"#ccffe8"` hoy, un mint claro sin token equivalente) para que cada skin pueda
darle su propio tono de "punta brillante" sin acoplarlo a `--green` (que ya cubre el cuerpo) ni a `--ink`
(que es texto de UI, no debería filtrarse al canvas).

### `clásico` (default) — no-op, valores idénticos a hoy

```css
:root, [data-skin="clasico"] {
  --bg: #0a0a0f;
  --bg-2: #0f0f18;
  --bg-3: #15151f;
  --ink: #e6e9ff;
  --ink-dim: #8a8fb5;
  --ink-faint: #4a4f70;
  --cyan: #00f5ff;
  --magenta: #ff006e;
  --yellow: #f5ff00;
  --green: #00ff88;
  --line: rgba(0, 245, 255, 0.18);
  --line-2: rgba(255, 255, 255, 0.06);

  /* nuevos, extraídos de los literales hardcoded actuales de Asteroids/Snake — sin cambio visual */
  --av-canvas-bg: #000;
  --av-canvas-ink: #fff;
  --av-flame: rgba(255, 130, 0, 0.85);
  --av-glow-strength: 1;
  --av-snake-head: #ccffe8; /* extraído del literal actual de SnakeGame.tsx, sin cambio visual */
}
```

### `neon` — satura/brilla más, glow intensificado, magenta/cian/púrpura

```css
[data-skin="neon"] {
  --bg: #0a0612;
  --bg-2: #120a1e;
  --bg-3: #1a0f2c;
  --ink: #f5f0ff;
  --ink-dim: #b39ddb;
  --ink-faint: #6a4f9e;
  --cyan: #00fff5;
  --magenta: #ff00e5;
  --yellow: #faff00;
  --green: #39ff14;
  --line: rgba(255, 0, 229, 0.28);
  --line-2: rgba(255, 255, 255, 0.10);

  --av-canvas-bg: #0a0612;
  --av-canvas-ink: #f5f0ff;
  --av-flame: rgba(255, 0, 229, 0.85);
  --av-glow-strength: 1.6;
  --av-snake-head: #eafffb; /* casi blanco con tinte cian, remata el verde neón con el punto más brillante */
}
```

Justificación de contraste (contra fondos oscuros, eyeball check — re-verificado en la tercera pasada, sin
cambios en las conclusiones):
- `--cyan #00fff5` sobre `--bg #0a0612`: luminancia altísima vs. casi-negro, contraste fuerte, misma
  familia que el `--cyan` ya validado en producción.
- `--magenta #ff00e5` sobre `--bg #0a0612`: magenta de alta saturación contra casi-negro, se lee con
  claridad, mismo patrón que el `--magenta` actual que ya funciona sobre `--bg`.
- `--green #39ff14` sobre `--bg #0a0612`: verde de luminancia muy alta, contraste fuerte, sin riesgo de
  lavarse.
- `--av-snake-head #eafffb` sobre el propio `--green #39ff14` del cuerpo (el contraste relevante para este
  token no es contra `--bg`, sino contra el color del cuerpo que lo rodea, ya que la cabeza es un segmento
  más dentro de la serpiente): blanco-cian casi puro contra verde saturado, delta de luminancia y de matiz
  grande, se distingue con claridad como "la punta". Los ojos (`--bg`, muy oscuro) se dibujan encima de la
  cabeza, así que también contrastan fuerte contra este mint casi blanco — funciona en cascada.
- El shift de `--bg` se mantuvo deliberadamente mínimo (de `#0a0a0f` a `#0a0612`) para no arriesgar el
  contraste de los glows basados en alpha, que asumen un fondo casi negro. Esto importa especialmente para
  `--av-canvas-bg` en Asteroids: el canvas hoy es `#000` puro, así que este mismo shift mínimo aplica
  directamente al fondo de juego, no solo al chrome de la página.

### `retro` — desaturado, fósforo CRT cálido (verde/ámbar), glow bajo, fondo más cálido

```css
[data-skin="retro"] {
  --bg: #120e08;
  --bg-2: #17130b;
  --bg-3: #1d180e;
  --ink: #d8cfa8;
  --ink-dim: #8f8560;
  --ink-faint: #52492f;
  --cyan: #4fd1c5;
  --magenta: #c97a4a;   /* ver nota abajo: reasignado a ámbar-naranja, no rosa desaturado */
  --yellow: #e8b23d;
  --green: #2fbf5f;
  --line: rgba(232, 178, 61, 0.16);
  --line-2: rgba(255, 255, 255, 0.05);

  --av-canvas-bg: #0f0b06;
  --av-canvas-ink: #e8dcae;
  --av-flame: rgba(232, 178, 61, 0.85);
  --av-glow-strength: 0.6;
  --av-snake-head: #cfe6a8; /* verde-fósforo pálido y cálido, la "punta" más clara del mismo verde de cuerpo */
}
```

Justificación de contraste (contra fondos oscuros, eyeball check — re-verificado en la tercera pasada, sin
cambios en las conclusiones):
- `--ink #d8cfa8` sobre `--bg #120e08`: ink cálido claro vs. casi-negro ámbar, contraste alto, se lee bien.
- `--green #2fbf5f` sobre `--bg #120e08`: buen contraste, se lee con claridad como el acento "terminal".
- `--av-snake-head #cfe6a8` sobre `--green #2fbf5f` (cuerpo): verde pálido cálido contra verde fósforo más
  saturado y oscuro — mismo matiz, delta de luminancia claro, se lee como "el mismo fósforo, más brillante en
  la punta" en vez de un color desentonado; los ojos oscuros (`--bg`) siguen contrastando con claridad encima.
- **Riesgo marcado explícitamente** (el caso de la instrucción original): `--yellow #e8b23d` (ámbar) vs.
  `--bg #120e08` — el delta de luminancia sigue siendo grande (ámbar ~L70% vs. fondo ~L5%), así que hoy
  está bien, pero si una futura iteración lo desatura más (p. ej. hacia `#8a6a2f` para un look más
  "vintage"), debe mantenerse por encima de un delta-L de ~40 aprox. para no lavarse — se marca este
  límite explícitamente porque es exactamente la trampa descrita en el brief. Recomendado: verificar en
  pantalla real, no solo en este cálculo aproximado. Esto aplica directamente al glow de la fruta especial
  de Snake, que hoy usa `--yellow` para su `shadowColor`, y también a `--av-flame` en Asteroids (misma
  familia de color ámbar) — la llama del propulsor bajo retro corre el mismo riesgo si se desatura más
  adelante.
- **Decisión marcada para confirmación humana:** `--magenta` se reasignó a un ámbar-naranja (`#c97a4a`)
  en vez de un rosa desaturado, para comprometerse con el brief "monocromo verde/ámbar" en vez de un
  punto medio. `--magenta` se usa estructuralmente en toda la app (borde del modal de game-over, acentos
  del salón de la fama, estado activo de los chips), no solo en juegos — así que este cambio también
  afectará pantallas no-juego bajo `data-skin="retro"`. Ni Asteroids ni Snake usan `--magenta` en su canvas
  hoy, así que esta reasignación no les afecta directamente, pero sí afectaría cualquier chrome DOM
  compartido que envuelva la pantalla de juego (p. ej. un modal de game-over que reuse el mismo patrón de
  borde magenta que Tetris). Confirmar que esto es lo deseado antes de implementar.

## Mapeo específico para Asteroids (canvas → token)

Para que el spec de implementación tenga un mapeo directo elemento-por-elemento (re-confirmado en la
tercera pasada, sin cambios respecto a la auditoría original — `AsteroidsGame.tsx` no cambió):

| Elemento en `AsteroidsGame.tsx` | Literal actual | Token propuesto |
|---|---|---|
| `Bullet.draw` fillStyle | `"#fff"` | `--av-canvas-ink` |
| `Asteroid.draw` strokeStyle | `"#fff"` | `--av-canvas-ink` |
| `Ship.draw` strokeStyle (contorno) | `"#fff"` | `--av-canvas-ink` |
| `Ship.draw` llama del propulsor | `"rgba(255,130,0,0.85)"` | `--av-flame` |
| `PowerUp.draw` stroke/fill/texto "3x" | `"#0ff"` | `--cyan` |
| `Particle.draw` stroke | `rgba(255,255,255,${alpha})` | `--av-canvas-ink` (mismo alpha-modulado por vida) |
| `drawLifeIcon` strokeStyle | `"#fff"` | `--av-canvas-ink` |
| `drawHUD` texto score/nivel | `"#fff"` | `--av-canvas-ink` |
| `drawHUD` texto triple-shot | `"#0ff"` | `--cyan` |
| `drawOverlay` título | `"#fff"` | `--av-canvas-ink` |
| `drawOverlay` subtítulo | `rgba(255,255,255,0.65)` | `--av-canvas-ink` a alpha reducido |
| `draw()` fillRect de fondo | `"#000"` | `--av-canvas-bg` |

Nota de implementación (no es tarea de este agente, es para quien tome el spec): el canvas no re-renderiza
solo cuando cambia una CSS var — hace falta leer los valores vía `getComputedStyle(document.documentElement)`
al construir la paleta, y volver a leerlos cuando cambie el atributo `data-skin` (mutation observer o
recreando el juego al cambiar de skin). Este es también el punto donde el selector de skin (sección arriba)
tiene que enganchar: al cambiar de chip, el `data-skin` cambia, y el juego debe escuchar ese cambio. Las
tres rutas alrededor del canvas (`app/juegos/asteroids/page.tsx`, `jugar/page.tsx`, `jugar/actions.ts`) no
necesitan ningún cambio para esto — confirmado en la tercera pasada que ya son 100% clases token-driven o
lógica de servidor sin estilos.

## Mapeo específico para Snake (canvas → token)

Agregado en la segunda sesión (foco Snake, en paralelo). Mismo formato que el mapeo de Asteroids, para que
el spec de implementación tenga un mapeo directo elemento-por-elemento. Nota general: Snake ya lee `--line`
para la grilla vía `getComputedStyle` (línea `drawGrid()` en `SnakeGame.tsx`) — ese patrón (leer con
`getComputedStyle(document.documentElement).getPropertyValue(...)` y usar la constante como fallback si el
valor viene vacío) es el que hay que replicar para el resto de los literales de abajo.

| Elemento en `SnakeGame.tsx` / `sprites.ts` | Literal actual | Token propuesto |
|---|---|---|
| `draw()` fillStyle de fondo del canvas | `"#000"` | `--av-canvas-bg` |
| `drawGrid()` strokeStyle | ya lee `--line` (fallback constante `GRID`) | sin cambio — ya cumple |
| `drawSnake()` `shadowColor` (glow del cuerpo) | `GREEN` = `"#00ff88"` | `--green` |
| `drawSnake()` fillStyle de segmentos de cuerpo | `GREEN` = `"#00ff88"` | `--green` |
| `drawSnake()` fillStyle de la cabeza | `"#ccffe8"` | `--av-snake-head` (nuevo, propuesto en la segunda sesión) |
| `drawSnake()` fillStyle de los ojos | `"#0a0a0f"` | `--bg` |
| `drawFruit()` `shadowColor` de la fruta especial | `"#f5ff00"` | `--yellow` |
| `drawFruit()` color del cuerpo de la fruta (normal y especial) | recorte de `/games/snake/fruits.png` (spritesheet) | **no tokenizable** — es un asset raster, no un `fillStyle`; recolorear por skin requeriría arte alternativo, fuera del alcance de un sistema de tokens CSS. Documentado como limitación conocida, no como gap a cerrar en este spec. |

Nota de implementación (no es tarea de este agente): igual que en Asteroids, hace falta construir la paleta
vía `getComputedStyle` al iniciar y releerla cuando cambie `data-skin`. A diferencia de Asteroids, la
superficie a migrar es chica (una función `drawSnake` y dos líneas de `drawFruit`), pero **el prerrequisito
real es que exista el bloque CSS `.snake-*` en `app/globals.css`** (ver hallazgo en la fila de la tabla de
compliance) — sin eso, ni siquiera el chrome DOM alrededor del canvas (el `<aside className="snake-panel">`,
el overlay de pausa/game-over) tiene estilos que responder a `data-skin`, aunque las dos clases reusadas de
Asteroids (`.asteroids-save-input`, etc.) sí funcionarían ya.

## Próximo paso

Correr `/spec` para crear `specs/10-juego-skins.md` (siguiente número libre según la tabla de estado de
`CLAUDE.md`, que hoy termina en `09-ranaria-game.md`), usando este diseño de tokens **y el diseño del
selector de skin** como input de la sección Data Model/Design. Alcance sugerido, reforzado por la tercera
pasada de esta sesión: **Asteroids primero** — es el juego con más gap de canvas (cero puntos de apoyo
existentes) pero, confirmado ahora, cero gap en el scaffolding de rutas, así que es la porción más
autocontenida para una primera iteración del spec. Snake es la segunda opción razonable (superficie de
color más chica que Tetris, aunque necesita el bloque CSS `.snake-*` como prerrequisito de spec-08). Tetris
queda de fast-follow. El spec debe decidir explícitamente el alcance del selector (por-juego vs. global a
la cuenta) — no está resuelto en este documento a propósito.

**Nota de secuencia (de la segunda sesión, sigue vigente):** si se decide adelantar Snake en el orden de
implementación, ese trabajo probablemente conviene coordinarlo con el cierre de spec-08
(`08-snake-game.md`, "Approved, in progress — routes not wired yet"), porque el bloque CSS `.snake-*` que
faltaría escribir de todos modos para terminar de cablear las rutas de Snake es el mismo bloque que este
spec de skins necesitaría tocar para agregar los `data-skin` overrides. Hacerlo en dos pasadas separadas
(primero spec-08 termina el cableado, después spec-10 lo skinnea) es razonable y evita que este spec de
skins tenga que decidir también la estructura final del layout de Snake — pero es una decisión de secuencia
para la humana, no algo que este agente esté recomendando forzar.
