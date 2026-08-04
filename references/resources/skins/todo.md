# Skins — estado actual (live doc, se reescribe cada sesión)

Última auditoría: 2026-08-04, foco solicitado explícitamente en **Asteroids**. Ver
`.claude/agents/skin-designer-memory.md` para el historial y el razonamiento detrás de cada decisión.

Ningún juego soporta hoy los 3 skins (`clásico`/`neon`/`retro`) — esto es una feature net-new.
0 de 3 juegos shippeados listos. **Además, ninguno de los tres tiene siquiera un selector de skin en la
UI** (ver sección dedicada más abajo, agregada a pedido explícito del usuario) — el gap no es solo de
tokens, es también de interacción.

## Tabla de compliance

| Game | Colors driven by tokens or hardcoded? | Skins present today | Selector de skin en UI | Gap to close |
|---|---|---|---|---|
| **Asteroids** (`components/games/AsteroidsGame.tsx`) | **100% hardcoded en canvas.** Cero llamadas a `getComputedStyle`/CSS vars en ningún draw call: `#fff` (balas, contorno de nave/asteroides, íconos de vida, partículas, texto de HUD score/nivel, overlay), `#000` (fondo del canvas), `#0ff` (powerup + texto "3x"), `rgba(255,130,0,0.85)` (llama del propulsor — color sin ningún token equivalente hoy). El chrome DOM alrededor del canvas (`.asteroids-save-input`, `.asteroids-save-msg`, `.asteroids-save-error` en `app/globals.css`) sí lee `var(--cyan)`/`var(--magenta)`/`var(--ink)` correctamente. | Solo **clásico** (por accidente: los literales hardcoded hoy coinciden visualmente con la paleta clásica, no porque exista ningún mecanismo de skin). | **No existe.** No hay ningún control (dropdown, chips, botón) en `app/juegos/asteroids/page.tsx` ni en `jugar/page.tsx` para elegir skin. | Es el juego menos preparado de los tres: no hay ningún punto de apoyo (ni siquiera para la grilla, que Tetris/Snake sí resuelven). Se necesita (a) construir un objeto de paleta leído vía `getComputedStyle` al iniciar/cambiar skin, (b) reemplazar cada `fillStyle`/`strokeStyle` literal en `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`, `drawLifeIcon`, `drawHUD`, `drawOverlay` y el `fillRect` de fondo por lookups a esa paleta, (c) re-leer la paleta cuando cambie `data-skin`, (d) **agregar el selector de skin en sí** (ver diseño abajo). |
| **Tetris** (`components/games/TetrisGame.tsx`) | **Mixto.** La grilla del tablero sí lee `--line` vía `getComputedStyle` con fallback (buen patrón). Pero los 8 colores de tetrominó (`COLORS` array: `#4dd0e1`, `#ffd54f`, `#ba68c8`, `#81c784`, `#e57373`, `#90caf9`, `#ffb74d`, `#9e9e9e`) son literales hex hardcoded sin relación con ningún token. Fondo de ambos canvases (`.tetris-canvas`, `.tetris-next-canvas`) es `#000` hardcoded en CSS. El overlay de game-over usa `var(--magenta)` para el borde pero `rgba(255,0,110,...)` hardcoded para el box-shadow/text-shadow. | Solo **clásico**. | **No existe.** | Tokenizar la paleta de 8 piezas (o al menos las 2-3 usadas como acento dominante) detrás de tokens `--av-piece-*` que cada skin pueda remapear; enrutar el fondo del canvas a un `--av-canvas-bg`; enrutar los rgba de glow del overlay al mismo mecanismo de `--av-glow-strength` propuesto para Asteroids; **agregar el selector.** |
| **Snake** (`components/games/SnakeGame.tsx`) | **Mixto**, mismo patrón que Tetris. Lee `--line` vía `getComputedStyle` para la grilla (con fallback `GRID` constante). Pero cuerpo/cabeza/brillo de la serpiente son literales: `GREEN = "#00ff88"` (coincide con el valor de `--green` pero no lo lee), cabeza `"#ccffe8"`, ojos `"#0a0a0f"` (coincide con `--bg` pero hardcoded), brillo de fruta especial `shadowColor = "#f5ff00"` (coincide con `--yellow`). Fondo del canvas `#000` hardcoded. | Solo **clásico**. | **No existe.** | Mismo arreglo que Tetris/Asteroids: reemplazar los literales por lecturas de `--green`/`--yellow`/`--bg`/`--av-canvas-ink` reales (ya coinciden en valor con clásico hoy, así que el cambio es mecánico y de bajo riesgo — es la migración más barata de las tres); **agregar el selector.** |
| **Arkanoid** (spec-07, Approved, *not yet ported* — no existe `components/games/ArkanoidGame.tsx`) | not portable yet, audit once ported | — | — | — |
| **Ranaria** (spec-09, Approved, *not yet implemented*) | not portable yet, audit once ported | — | — | — |

## Selector de skin — gap transversal (agregado a pedido explícito del usuario)

Ningún juego tiene hoy una forma de que el jugador elija entre `clásico`/`neon`/`retro`. Este es un gap
separado del gap de tokens (aunque comparten spec): aunque se tokenizara todo Asteroids mañana, sin un
selector nadie podría ver `neon`/`retro` en la práctica — quedarían "soportados" solo en el código, no en
la experiencia del jugador. Diseño propuesto (para que el `/spec` lo tome como input, no como código listo
para pegar — este agente no implementa el selector, solo lo diseña):

- **Mecanismo de estado:** un atributo `data-skin="clasico" | "neon" | "retro"` en un elemento contenedor
  ancestro común a la pantalla del juego (candidato natural: el wrapper `.av-player` / `.crt` que ya existe
  alrededor de cada juego en `app/juegos/*/jugar/page.tsx`, o más arriba en `<body>`/`<html>` si se quiere
  que el skin sea global a todo Arcade Vault y no solo al juego activo — **esta decisión de alcance
  (skin por-juego vs. skin global de la cuenta) queda para que la humana la resuelva en el `/spec`**, no
  está resuelta en este documento a propósito).
- **Persistencia:** `localStorage` (p. ej. clave `av-skin`) para que la elección sobreviva a un refresh,
  siguiendo el patrón client-only ya usado por los tres juegos (`"use client"` + `useEffect`).
- **UI del control:** reutilizar el patrón visual `.chip` / `.chip.active` que ya existe en `app/globals.css`
  (usado hoy en `.av-chips` de la biblioteca de juegos) — tres chips "CLÁSICO" / "NEON" / "RETRO", el activo
  resaltado con `border-color`/`box-shadow` del acento correspondiente. Ubicación sugerida: junto al
  `player-hud` (donde ya viven score/vidas/nivel) o en la cabecera de `jugar/page.tsx`, antes del
  `crt-screen`.
- **Efecto en canvas vs. DOM:** cambiar `data-skin` reactualiza el chrome DOM automáticamente (ya lee
  `var(--cyan)`, etc.), pero el canvas necesita que el código de cada juego reaccione al cambio (ver nota
  de implementación al final del mapeo de Asteroids, abajo) — el selector por sí solo no alcanza sin ese
  trabajo en el motor de cada juego.
- **Alcance de esta sesión:** esto es un diseño de UI/interacción a nivel de concepto, no un componente.
  Implementarlo (el control en sí, el `data-skin`, el `localStorage`, y la reactividad del canvas) es
  trabajo de `/spec` + `/spec-impl` — este agente no toca `app/`, `components/` ni `app/globals.css`.

## Propuesta de tokens por skin

Capa sobre los nombres ya existentes en `app/globals.css` (que hoy son `--bg`, `--cyan`, etc. — sin
prefijo `--av-`; ver nota de naming en el memory log). Los tokens nuevos propuestos (no existen aún)
usan el prefijo `--av-` para no colisionar con el sistema actual. Pensado como bloque
`[data-skin="neon"] { ... }` / `[data-skin="retro"] { ... }` que un humano puede pegar directo en la
sección Data Model/Design de un spec — **no como reescritura completa de la lista de tokens.**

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

  /* nuevos, extraídos de los literales hardcoded actuales — sin cambio visual */
  --av-canvas-bg: #000;
  --av-canvas-ink: #fff;
  --av-flame: rgba(255, 130, 0, 0.85);
  --av-glow-strength: 1;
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
}
```

Justificación de contraste (contra fondos oscuros, eyeball check):
- `--cyan #00fff5` sobre `--bg #0a0612`: luminancia altísima vs. casi-negro, contraste fuerte, misma
  familia que el `--cyan` ya validado en producción.
- `--magenta #ff00e5` sobre `--bg #0a0612`: magenta de alta saturación contra casi-negro, se lee con
  claridad, mismo patrón que el `--magenta` actual que ya funciona sobre `--bg`.
- `--green #39ff14` sobre `--bg #0a0612`: verde de luminancia muy alta, contraste fuerte, sin riesgo de
  lavarse.
- El shift de `--bg` se mantuvo deliberadamente mínimo (de `#0a0a0f` a `#0a0612`) para no arriesgar el
  contraste de los glows basados en alpha, que asumen un fondo casi negro.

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
}
```

Justificación de contraste (contra fondos oscuros, eyeball check):
- `--ink #d8cfa8` sobre `--bg #120e08`: ink cálido claro vs. casi-negro ámbar, contraste alto, se lee bien.
- `--green #2fbf5f` sobre `--bg #120e08`: buen contraste, se lee con claridad como el acento "terminal".
- **Riesgo marcado explícitamente** (el caso de la instrucción original): `--yellow #e8b23d` (ámbar) vs.
  `--bg #120e08` — el delta de luminancia sigue siendo grande (ámbar ~L70% vs. fondo ~L5%), así que hoy
  está bien, pero si una futura iteración lo desatura más (p. ej. hacia `#8a6a2f` para un look más
  "vintage"), debe mantenerse por encima de un delta-L de ~40 aprox. para no lavarse — se marca este
  límite explícitamente porque es exactamente la trampa descrita en el brief. Recomendado: verificar en
  pantalla real, no solo en este cálculo aproximado.
- **Decisión marcada para confirmación humana:** `--magenta` se reasignó a un ámbar-naranja (`#c97a4a`)
  en vez de un rosa desaturado, para comprometerse con el brief "monocromo verde/ámbar" en vez de un
  punto medio. `--magenta` se usa estructuralmente en toda la app (borde del modal de game-over, acentos
  del salón de la fama, estado activo de los chips), no solo en juegos — así que este cambio también
  afectará pantallas no-juego bajo `data-skin="retro"`. Confirmar que esto es lo deseado antes de
  implementar.

## Mapeo específico para Asteroids (canvas → token)

Para que el spec de implementación tenga un mapeo directo elemento-por-elemento:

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
tiene que enganchar: al cambiar de chip, el `data-skin` cambia, y el juego debe escuchar ese cambio.

## Próximo paso

Correr `/spec` para crear `specs/10-juego-skins.md` (siguiente número libre según la tabla de estado de
`CLAUDE.md`, que hoy termina en `09-ranaria-game.md`), usando este diseño de tokens **y el diseño del
selector de skin** como input de la sección Data Model/Design. Alcance sugerido: Asteroids primero (foco
de esta sesión y el juego con más gap), Tetris/Snake como fast-follow ya que comparten la misma clase de
arreglo (literales de canvas → lectura de tokens, más el mismo selector reutilizable) pero parten con más
ventaja (ya leen `--line` para la grilla). El spec debe decidir explícitamente el alcance del selector
(por-juego vs. global a la cuenta) — no está resuelto en este documento a propósito.
