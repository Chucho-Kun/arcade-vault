"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { submitSnakeScore } from "@/app/juegos/snake/jugar/actions";
import {
  FRUIT_SPRITES,
  NORMAL_FRUIT_COUNT,
  SPECIAL_FRUIT_INDEX,
  SPRITE_SHEET_SRC,
} from "@/components/games/snake/sprites";

// ── Dimensiones (inmutables: pueden vivir a nivel de módulo) ──────────────────
const COLS = 20;
const ROWS = 15;
const CELL = 40;
const W = COLS * CELL; // 800
const H = ROWS * CELL; // 600

// ── Balance ───────────────────────────────────────────────────────────────────
const BASE_TICK = 140; // ms por paso en el nivel 1
const TICK_STEP = 8; // ms que se restan por nivel
const MIN_TICK = 60; // piso de velocidad
const FRUITS_PER_LEVEL = 5;
const NORMAL_POINTS = 10; // × nivel
const SPECIAL_POINTS = 50; // × nivel
const NORMAL_GROWTH = 1;
const SPECIAL_GROWTH = 2;
const SPECIAL_TTL = 6000; // ms que dura la fruta especial en pantalla
const SPECIAL_BLINK_AT = 2000; // ms restantes en los que empieza a parpadear

// ── Paleta (fallbacks de los tokens de app/globals.css) ───────────────────────
const GREEN = "#00ff88";
const GRID = "rgba(0, 245, 255, 0.18)";

const PREVENT_DEFAULT_CODES = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
]);

type Vec = { x: number; y: number };
type Fruit = { cell: Vec; sprite: number; special: boolean; ttl: number };
type Hud = { score: number; level: number; length: number };

type SnakeCallbacks = {
  onHudUpdate?: (hud: Hud) => void;
  onPauseChange?: (paused: boolean) => void;
  onGameOver?: (score: number) => void;
  onRestart?: () => void;
};

const DIRECTIONS: Record<string, Vec> = {
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
};

function createSnakeGame(canvas: HTMLCanvasElement, callbacks: SnakeCallbacks = {}) {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("No se pudo obtener el contexto 2D del canvas.");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Estado del juego (todo dentro del cierre: nada a nivel de módulo) ────────
  let snake: Vec[];
  let direction: Vec; // dirección efectivamente aplicada en el último tick
  let queued: Vec[]; // buffer de hasta 2 giros pendientes
  let fruit: Fruit;
  let special: Fruit | null;
  let score: number;
  let level: number;
  let fruitsEaten: number;
  let paused: boolean;
  let gameOver: boolean;
  let tickAccum: number;
  let lastTime: number;
  let rafId: number | null = null;
  let destroyed = false;

  const sheet = new Image();
  let sheetReady = false;

  function tickInterval() {
    return Math.max(MIN_TICK, BASE_TICK - (level - 1) * TICK_STEP);
  }

  function occupied(cell: Vec) {
    return snake.some((s) => s.x === cell.x && s.y === cell.y);
  }

  // Elige una celda libre. Recorre las celdas vacías en vez de sortear hasta
  // acertar: con la serpiente muy larga el sorteo puro puede tardar mucho.
  function freeCell(): Vec {
    const free: Vec[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const cell = { x, y };
        if (occupied(cell)) continue;
        if (special && special.cell.x === x && special.cell.y === y) continue;
        if (fruit && fruit.cell.x === x && fruit.cell.y === y) continue;
        free.push(cell);
      }
    // Si no queda ni una celda libre el tablero está resuelto; reusar el centro
    // es inofensivo porque la partida termina en el próximo movimiento.
    if (free.length === 0) return { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
    return free[Math.floor(Math.random() * free.length)];
  }

  function spawnFruit() {
    fruit = {
      cell: freeCell(),
      sprite: Math.floor(Math.random() * NORMAL_FRUIT_COUNT),
      special: false,
      ttl: Infinity,
    };
  }

  function spawnSpecial() {
    special = {
      cell: freeCell(),
      sprite: SPECIAL_FRUIT_INDEX,
      special: true,
      ttl: SPECIAL_TTL,
    };
  }

  function updateHud() {
    callbacks.onHudUpdate?.({ score, level, length: snake.length });
  }

  function endGame() {
    gameOver = true;
    callbacks.onGameOver?.(score);
  }

  // ── Movimiento ──────────────────────────────────────────────────────────────
  function step() {
    // El giro se valida contra la dirección del tick anterior, no contra la
    // última tecla: sin esto, dos teclas dentro del mismo tick permiten un
    // giro de 180° sobre el propio cuello.
    const next = queued.shift();
    if (next && !(next.x === -direction.x && next.y === -direction.y)) {
      direction = next;
    }

    const head = {
      x: snake[0].x + direction.x,
      y: snake[0].y + direction.y,
    };

    // La pared mata, igual que la propia cola.
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      endGame();
      return;
    }
    // La cola actual no cuenta: se libera en este mismo paso si no se come.
    const body = snake.slice(0, -1);
    if (body.some((s) => s.x === head.x && s.y === head.y)) {
      endGame();
      return;
    }

    snake.unshift(head);

    let grew = 0;
    if (special && head.x === special.cell.x && head.y === special.cell.y) {
      score += SPECIAL_POINTS * level;
      grew = SPECIAL_GROWTH;
      special = null;
    } else if (head.x === fruit.cell.x && head.y === fruit.cell.y) {
      score += NORMAL_POINTS * level;
      grew = NORMAL_GROWTH;
      fruitsEaten++;
      level = Math.floor(fruitsEaten / FRUITS_PER_LEVEL) + 1;
      spawnFruit();
      if (fruitsEaten % FRUITS_PER_LEVEL === 0) spawnSpecial();
    }

    // Crecer = no soltar la cola durante `grew` pasos. Se resuelve acá mismo
    // agregando segmentos duplicados al final en vez de llevar un contador.
    if (grew === 0) {
      snake.pop();
    } else if (grew > 1) {
      const tail = snake[snake.length - 1];
      for (let i = 1; i < grew; i++) snake.push({ ...tail });
    }

    updateHud();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawGrid() {
    const gridColor =
      getComputedStyle(document.documentElement).getPropertyValue("--line").trim() || GRID;
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 0.5;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * CELL, 0);
      ctx.lineTo(c * CELL, H);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * CELL);
      ctx.lineTo(W, r * CELL);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawFruit(f: Fruit) {
    if (!sheetReady) return;
    if (f.special && f.ttl < SPECIAL_BLINK_AT && Math.floor(f.ttl / 150) % 2 === 0) return;

    const rect = FRUIT_SPRITES[f.sprite];
    const pad = f.special ? 2 : 5;
    const box = CELL - pad * 2;
    // Mantener la proporción del recorte: los sprites son más altos que anchos.
    const scale = Math.min(box / rect.w, box / rect.h);
    const dw = rect.w * scale;
    const dh = rect.h * scale;
    const dx = f.cell.x * CELL + (CELL - dw) / 2;
    const dy = f.cell.y * CELL + (CELL - dh) / 2;

    if (f.special) {
      ctx.save();
      ctx.shadowColor = "#f5ff00";
      ctx.shadowBlur = 16;
    }
    ctx.drawImage(sheet, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
    if (f.special) ctx.restore();
  }

  function drawSnake() {
    ctx.save();
    ctx.shadowColor = GREEN;
    ctx.shadowBlur = 10;
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const head = i === 0;
      const inset = head ? 2 : 4;
      ctx.fillStyle = head ? "#ccffe8" : GREEN;
      ctx.globalAlpha = head ? 1 : Math.max(0.45, 1 - i / (snake.length * 1.6));
      ctx.fillRect(
        seg.x * CELL + inset,
        seg.y * CELL + inset,
        CELL - inset * 2,
        CELL - inset * 2
      );
    }
    ctx.restore();

    // Ojos: dejan claro hacia dónde va la cabeza sin depender del HUD.
    const head = snake[0];
    const cx = head.x * CELL + CELL / 2;
    const cy = head.y * CELL + CELL / 2;
    const off = 7;
    const perp = { x: -direction.y, y: direction.x };
    ctx.fillStyle = "#0a0a0f";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        cx + direction.x * 6 + perp.x * off * side,
        cy + direction.y * 6 + perp.y * off * side,
        3,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    drawGrid();
    drawFruit(fruit);
    if (special) drawFruit(special);
    drawSnake();
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function loop(ts: number) {
    const dt = Math.min(ts - lastTime, 200);
    lastTime = ts;

    if (!paused && !gameOver) {
      if (special) {
        special.ttl -= dt;
        if (special.ttl <= 0) special = null;
      }
      tickAccum += dt;
      while (tickAccum >= tickInterval() && !gameOver) {
        tickAccum -= tickInterval();
        step();
      }
    }

    draw();
    if (gameOver) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function restart() {
    const mid = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
    snake = [mid, { x: mid.x - 1, y: mid.y }, { x: mid.x - 2, y: mid.y }];
    direction = { x: 1, y: 0 };
    queued = [];
    score = 0;
    level = 1;
    fruitsEaten = 0;
    paused = false;
    gameOver = false;
    tickAccum = 0;
    special = null;
    spawnFruit();
    updateHud();
    callbacks.onPauseChange?.(false);
    callbacks.onRestart?.();
    start();
  }

  function togglePause() {
    if (gameOver) return;
    paused = !paused;
    callbacks.onPauseChange?.(paused);
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function handleKeyDown(e: KeyboardEvent) {
    // El campo de nombre de la pantalla de game over vive fuera del canvas;
    // mientras tiene el foco, el juego no debe reaccionar a ninguna tecla
    // (escribir un nombre con espacios no puede reiniciar la partida).
    if (document.activeElement instanceof HTMLInputElement) return;
    if (PREVENT_DEFAULT_CODES.has(e.code)) e.preventDefault();

    if (e.code === "KeyP") {
      togglePause();
      return;
    }
    if (gameOver) {
      if (e.code === "Space") restart();
      return;
    }
    if (paused) return;

    const dir = DIRECTIONS[e.code];
    if (!dir) return;
    // Buffer de 2: más giros encolados harían que el jugador "escriba" el
    // futuro y perdería el control de la serpiente.
    if (queued.length >= 2) return;
    const last = queued.length > 0 ? queued[queued.length - 1] : direction;
    if (dir.x === -last.x && dir.y === -last.y) return; // 180° prohibido
    if (dir.x === last.x && dir.y === last.y) return; // misma dirección: no encolar
    queued.push(dir);
  }

  window.addEventListener("keydown", handleKeyDown);

  // El bucle arranca recién con el spritesheet cargado, así la primera fruta
  // nunca se dibuja vacía. `destroyed` evita que un onload tardío levante un
  // bucle huérfano después de desmontar el componente.
  sheet.onload = () => {
    if (destroyed) return;
    sheetReady = true;
  };
  sheet.src = SPRITE_SHEET_SRC;

  restart();

  function destroy() {
    destroyed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    sheet.onload = null;
    window.removeEventListener("keydown", handleKeyDown);
  }

  return { destroy, restart };
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<ReturnType<typeof createSnakeGame> | null>(null);
  const [hud, setHud] = useState<Hud>({ score: 0, level: 1, length: 3 });
  const [paused, setPaused] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");

  useEffect(() => {
    if (!canvasRef.current) return;
    const game = createSnakeGame(canvasRef.current, {
      onHudUpdate: setHud,
      onPauseChange: setPaused,
      onGameOver: (score) => {
        setFinalScore(score);
        setPlayerName("");
        setStatus("idle");
      },
      onRestart: () => {
        setFinalScore(null);
        setPlayerName("");
        setStatus("idle");
      },
    });
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  async function handleNameKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || finalScore === null || status === "saving" || status === "saved")
      return;
    setStatus("saving");
    try {
      await submitSnakeScore(playerName, finalScore);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const isGameOver = finalScore !== null;
  const showOverlay = paused || isGameOver;

  return (
    <div className="snake-stage">
      <div className="snake-board-wrap">
        <canvas ref={canvasRef} width={W} height={H} className="snake-canvas" />
        {showOverlay && (
          <div className="snake-overlay">
            <div className="snake-overlay-box">
              <p className="pixel snake-overlay-title">
                {isGameOver ? "GAME OVER" : "PAUSA"}
              </p>
              {isGameOver ? (
                <>
                  <p className="snake-overlay-score">
                    Puntuación: {finalScore.toLocaleString()}
                  </p>
                  {status === "saved" ? (
                    <p className="pixel asteroids-save-msg">PUNTAJE GUARDADO</p>
                  ) : (
                    <>
                      <input
                        className="asteroids-save-input"
                        maxLength={16}
                        placeholder="TU NOMBRE"
                        value={playerName}
                        disabled={status === "saving"}
                        onChange={(e) => setPlayerName(e.target.value)}
                        onKeyDown={handleNameKeyDown}
                      />
                      {status === "error" && (
                        <p className="asteroids-save-error">NO SE PUDO GUARDAR</p>
                      )}
                    </>
                  )}
                  <p className="snake-overlay-hint">ESPACIO PARA REINICIAR</p>
                </>
              ) : (
                <p className="snake-overlay-hint">P PARA CONTINUAR</p>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="snake-panel">
        <div className="hud-stat">
          <span className="l">SCORE</span>
          <span className="v">{hud.score.toLocaleString()}</span>
        </div>
        <div className="hud-stat level">
          <span className="l">LEVEL</span>
          <span className="v">{hud.level}</span>
        </div>
        <div className="hud-stat">
          <span className="l">LARGO</span>
          <span className="v">{hud.length}</span>
        </div>

        <div className="hud-stat snake-controls">
          <span className="l">CONTROLS</span>
          <ul>
            <li>← ↑ ↓ → mover</li>
            <li>W A S D mover</li>
            <li>P pausa</li>
            <li>Espacio reiniciar</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
