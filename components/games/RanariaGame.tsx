"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { submitRanariaScore } from "@/app/juegos/ranaria/jugar/actions";
import {
  BOARD,
  GOAL_HOMES,
  GOAL_ROW,
  LANES,
  SAFE_MID_ROW,
  START_COL,
  START_ROW,
  type LaneItemKind,
  type LaneType,
} from "@/components/games/ranaria/board";

const CELL = BOARD.cell;
const COLS = BOARD.cols;
const ROWS = BOARD.rows;
const W = COLS * CELL; // 572
const H = ROWS * CELL; // 572

const LIVES_START = 3;
const TIME_LIMIT = 30; // segundos por vida
const ROW_POINTS = 10;
const HOME_POINTS = 50;
const LEVEL_POINTS = 1000;
const LEVEL_SPEED_STEP = 0.3;
const TURTLE_VISIBLE_MS = 4000;
const TURTLE_SUBMERGED_MS = 1500;
const TURTLE_BLINK_MS = 1000; // últimos ms de la fase visible en que parpadea como aviso

const PREVENT_DEFAULT_CODES = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
]);

const MOVE_KEYS: Record<string, { dc: number; dr: number }> = {
  ArrowLeft: { dc: -1, dr: 0 },
  KeyA: { dc: -1, dr: 0 },
  ArrowRight: { dc: 1, dr: 0 },
  KeyD: { dc: 1, dr: 0 },
  ArrowUp: { dc: 0, dr: -1 },
  KeyW: { dc: 0, dr: -1 },
  ArrowDown: { dc: 0, dr: 1 },
  KeyS: { dc: 0, dr: 1 },
};

type RuntimeItem = {
  id: number;
  x: number; // px, borde izquierdo
  width: number; // px
  kind: LaneItemKind;
  cycleT: number; // ms, solo relevante para tortugas
};

type RuntimeLane = {
  row: number;
  type: LaneType;
  dir: 1 | -1;
  baseSpeed: number; // px/frame a 60fps, antes del multiplicador de nivel
  items: RuntimeItem[];
};

export type RanariaHud = {
  score: number;
  lives: number;
  level: number;
  timeLeft: number;
  timeLimit: number;
};

type RanariaCallbacks = {
  onHudUpdate?: (hud: RanariaHud) => void;
  onPauseChange?: (paused: boolean) => void;
  onGameOver?: (score: number) => void;
  onRestart?: () => void;
};

function createRanariaGame(canvas: HTMLCanvasElement, callbacks: RanariaCallbacks = {}) {
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("No se pudo obtener el contexto 2D del canvas.");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  // ── Estado del juego (todo dentro del cierre: nada a nivel de módulo) ────────
  let lanes: RuntimeLane[];
  let homesFilled: boolean[];
  let frogRow: number;
  let frogX: number; // px, borde izquierdo de la celda de la rana
  let lives: number;
  let score: number;
  let level: number;
  let timeLeft: number;
  let rowsVisited: Set<number>;
  let paused: boolean;
  let gameOver: boolean;
  let nextItemId = 1;
  let rafId: number | null = null;
  let lastTime: number;

  function buildLanes(): RuntimeLane[] {
    return LANES.filter(
      (lane): lane is typeof lane & { dir: 1 | -1; speed: number; items: NonNullable<typeof lane.items> } =>
        lane.type === "river" || lane.type === "road"
    ).map((lane) => ({
      row: lane.row,
      type: lane.type,
      dir: lane.dir ?? 1,
      baseSpeed: lane.speed ?? 1,
      items: (lane.items ?? []).map((tpl) => ({
        id: nextItemId++,
        x: tpl.col * CELL,
        width: tpl.width * CELL,
        kind: tpl.kind,
        cycleT: Math.random() * (TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS),
      })),
    }));
  }

  function laneTypeAt(row: number): LaneType {
    if (row === GOAL_ROW) return "goal";
    if (row === SAFE_MID_ROW || row === START_ROW) return "safe";
    return lanes.find((lane) => lane.row === row)?.type ?? "safe";
  }

  function speedMultiplier() {
    return 1 + LEVEL_SPEED_STEP * (level - 1);
  }

  function turtleSubmerged(item: RuntimeItem) {
    return item.cycleT >= TURTLE_VISIBLE_MS;
  }

  function turtleBlinking(item: RuntimeItem) {
    return item.cycleT >= TURTLE_VISIBLE_MS - TURTLE_BLINK_MS && item.cycleT < TURTLE_VISIBLE_MS;
  }

  // ── Física de carriles ────────────────────────────────────────────────────
  function updateLanes(dt: number) {
    const mul = speedMultiplier();
    for (const lane of lanes) {
      const step = lane.baseSpeed * mul * (dt / (1000 / 60));
      for (const item of lane.items) {
        item.x += lane.dir * step;
        if (lane.dir === 1 && item.x > W) item.x = -item.width;
        if (lane.dir === -1 && item.x + item.width < 0) item.x = W;
        if (item.kind === "turtle") {
          item.cycleT = (item.cycleT + dt) % (TURTLE_VISIBLE_MS + TURTLE_SUBMERGED_MS);
        }
      }
    }
  }

  function getSupport(row: number, x: number): RuntimeItem | null {
    const lane = lanes.find((l) => l.row === row && l.type === "river");
    if (!lane) return null;
    const centerX = x + CELL / 2;
    for (const item of lane.items) {
      if (item.kind === "turtle" && turtleSubmerged(item)) continue;
      if (centerX >= item.x && centerX < item.x + item.width) return item;
    }
    return null;
  }

  function checkRoadCollision(row: number, x: number): boolean {
    const lane = lanes.find((l) => l.row === row && l.type === "road");
    if (!lane) return false;
    const centerX = x + CELL / 2;
    return lane.items.some((item) => centerX >= item.x && centerX < item.x + item.width);
  }

  // ── Ciclo de vida de la rana ──────────────────────────────────────────────
  function updateHud() {
    callbacks.onHudUpdate?.({
      score,
      lives,
      level,
      timeLeft: Math.max(0, timeLeft),
      timeLimit: TIME_LIMIT,
    });
  }

  function respawnFrog() {
    frogRow = START_ROW;
    frogX = START_COL * CELL;
    timeLeft = TIME_LIMIT;
    rowsVisited = new Set([START_ROW]);
  }

  function killFrog() {
    lives--;
    if (lives <= 0) {
      lives = 0;
      gameOver = true;
      updateHud();
      callbacks.onGameOver?.(score);
      return;
    }
    respawnFrog();
    updateHud();
  }

  function completeLevel() {
    score += LEVEL_POINTS;
    level++;
    homesFilled = GOAL_HOMES.map(() => false);
    respawnFrog();
    updateHud();
  }

  function fillHome(index: number) {
    score += HOME_POINTS + Math.floor(timeLeft) * 10;
    homesFilled[index] = true;
    if (homesFilled.every(Boolean)) {
      completeLevel();
    } else {
      respawnFrog();
      updateHud();
    }
  }

  function markRowVisited(row: number) {
    if (!rowsVisited.has(row)) {
      rowsVisited.add(row);
      score += ROW_POINTS;
    }
  }

  // ── Movimiento discreto por grilla ────────────────────────────────────────
  function tryMove(dc: number, dr: number) {
    if (paused || gameOver) return;
    const currentCol = Math.round(frogX / CELL);
    const newCol = Math.max(0, Math.min(COLS - 1, currentCol + dc));
    const newRow = Math.max(GOAL_ROW, Math.min(START_ROW, frogRow + dr));
    if (newCol === currentCol && newRow === frogRow) return;

    if (newRow === GOAL_ROW) {
      const homeIndex = GOAL_HOMES.indexOf(newCol as (typeof GOAL_HOMES)[number]);
      // Columna sin hueco de meta, u hueco ya ocupado: la fila de meta actúa
      // como pared invisible, el movimiento se bloquea sin matar a la rana.
      if (homeIndex === -1 || homesFilled[homeIndex]) return;
      frogX = newCol * CELL;
      frogRow = newRow;
      markRowVisited(newRow);
      fillHome(homeIndex);
      return;
    }

    frogX = newCol * CELL;
    frogRow = newRow;
    markRowVisited(newRow);
    updateHud();
  }

  // ── Bucle principal ───────────────────────────────────────────────────────
  function update(dt: number) {
    if (paused || gameOver) return;
    updateLanes(dt);

    timeLeft -= dt / 1000;
    if (timeLeft <= 0) {
      timeLeft = 0;
      killFrog();
      return;
    }

    const rowType = laneTypeAt(frogRow);
    if (rowType === "road") {
      if (checkRoadCollision(frogRow, frogX)) {
        killFrog();
        return;
      }
    } else if (rowType === "river") {
      const support = getSupport(frogRow, frogX);
      if (!support) {
        killFrog();
        return;
      }
      const lane = lanes.find((l) => l.row === frogRow && l.type === "river");
      if (lane) {
        const drift = lane.baseSpeed * speedMultiplier() * (dt / (1000 / 60));
        frogX += lane.dir * drift;
        if (frogX < 0 || frogX + CELL > W) {
          killFrog();
          return;
        }
      }
    }

    updateHud();
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────
  function drawZones() {
    for (let r = 0; r < ROWS; r++) {
      const type = laneTypeAt(r);
      const color =
        type === "road"
          ? "#0a0a0f"
          : type === "river"
            ? "#04203a"
            : type === "goal"
              ? "#083318"
              : "#062b12";
      ctx.fillStyle = color;
      ctx.fillRect(0, r * CELL, W, CELL);
    }
  }

  function drawGridLines() {
    const gridColor =
      getComputedStyle(document.documentElement).getPropertyValue("--line").trim() ||
      "rgba(0,245,255,0.12)";
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 0.35;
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

  function drawHomes() {
    const y = GOAL_ROW * CELL;
    GOAL_HOMES.forEach((col, i) => {
      const x = col * CELL;
      ctx.fillStyle = homesFilled[i] ? "#0f5c2a" : "#0a3018";
      ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
      ctx.strokeStyle = "#f5d90a";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
      if (homesFilled[i]) {
        ctx.fillStyle = "#39ff88";
        ctx.beginPath();
        ctx.ellipse(x + CELL / 2, y + CELL / 2, CELL * 0.28, CELL * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawCar(item: RuntimeItem, row: number) {
    const y = row * CELL;
    const pad = 5;
    ctx.fillStyle = "#ff3b3b";
    ctx.fillRect(item.x + pad, y + pad, item.width - pad * 2, CELL - pad * 2);
    ctx.fillStyle = "#111";
    const wheelY = y + CELL - pad;
    ctx.beginPath();
    ctx.arc(item.x + pad + 6, wheelY, 4, 0, Math.PI * 2);
    ctx.arc(item.x + item.width - pad - 6, wheelY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTruck(item: RuntimeItem, row: number) {
    const y = row * CELL;
    const pad = 4;
    ctx.fillStyle = "#8a8f9c";
    ctx.fillRect(item.x + pad, y + pad, item.width - pad * 2, CELL - pad * 2);
    const cabinW = CELL - pad * 2;
    ctx.fillStyle = "#4c5160";
    ctx.fillRect(item.x + item.width - pad - cabinW, y + pad, cabinW, CELL - pad * 2);
    ctx.fillStyle = "#111";
    const wheelY = y + CELL - pad;
    for (let wx = item.x + pad + 6; wx < item.x + item.width - pad; wx += 20) {
      ctx.beginPath();
      ctx.arc(wx, wheelY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLog(item: RuntimeItem, row: number) {
    const y = row * CELL;
    const pad = 4;
    ctx.fillStyle = "#7a4a24";
    ctx.fillRect(item.x + pad, y + pad, item.width - pad * 2, CELL - pad * 2);
    ctx.strokeStyle = "#5a3418";
    ctx.lineWidth = 1;
    for (let lx = item.x + pad + 6; lx < item.x + item.width - pad; lx += 10) {
      ctx.beginPath();
      ctx.moveTo(lx, y + pad + 2);
      ctx.lineTo(lx, y + CELL - pad - 2);
      ctx.stroke();
    }
  }

  function drawTurtle(item: RuntimeItem, row: number) {
    const y = row * CELL;
    const submerged = turtleSubmerged(item);
    const blinkOff = turtleBlinking(item) && Math.floor(item.cycleT / 150) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = submerged ? 0.22 : blinkOff ? 0.45 : 1;
    ctx.fillStyle = "#2ee6a8";
    ctx.strokeStyle = "#0a3d2c";
    ctx.lineWidth = 1;
    const count = Math.max(1, Math.round(item.width / CELL));
    const segW = item.width / count;
    for (let i = 0; i < count; i++) {
      const cx = item.x + segW * i + segW / 2;
      const cy = y + CELL / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, segW / 2 - 4, CELL / 2 - 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLaneItems() {
    const drawers: Record<LaneItemKind, (item: RuntimeItem, row: number) => void> = {
      car: drawCar,
      truck: drawTruck,
      log: drawLog,
      turtle: drawTurtle,
    };
    for (const lane of lanes) {
      for (const item of lane.items) drawers[item.kind](item, lane.row);
    }
  }

  function drawFrog() {
    const x = frogX;
    const y = frogRow * CELL;
    ctx.save();
    ctx.shadowColor = "#39ff14";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#39ff14";
    ctx.beginPath();
    ctx.ellipse(x + CELL / 2, y + CELL / 2, CELL * 0.34, CELL * 0.29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const eyeY = y + CELL / 2 - 10;
    for (const off of [-8, 8]) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + CELL / 2 + off, eyeY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0a0a0f";
      ctx.beginPath();
      ctx.arc(x + CELL / 2 + off, eyeY, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw() {
    drawZones();
    drawGridLines();
    drawHomes();
    drawLaneItems();
    drawFrog();
  }

  // ── Bucle RAF ─────────────────────────────────────────────────────────────
  function loop(ts: number) {
    const dt = Math.min(ts - lastTime, 200);
    lastTime = ts;
    update(dt);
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
    lanes = buildLanes();
    homesFilled = GOAL_HOMES.map(() => false);
    lives = LIVES_START;
    score = 0;
    level = 1;
    paused = false;
    gameOver = false;
    respawnFrog();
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

  // ── Input ─────────────────────────────────────────────────────────────────
  function handleKeyDown(e: KeyboardEvent) {
    // El campo de nombre de la pantalla de game over vive fuera del canvas;
    // mientras tiene el foco, el juego no debe reaccionar a ninguna tecla.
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
    // El repeat automático del sistema operativo al mantener la tecla no debe
    // mover la rana más de una celda: solo pulsaciones genuinas cuentan.
    if (e.repeat) return;

    const mv = MOVE_KEYS[e.code];
    if (!mv) return;
    tryMove(mv.dc, mv.dr);
  }

  window.addEventListener("keydown", handleKeyDown);
  restart();

  function destroy() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    window.removeEventListener("keydown", handleKeyDown);
  }

  return { destroy, restart };
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function RanariaGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<ReturnType<typeof createRanariaGame> | null>(null);
  const [hud, setHud] = useState<RanariaHud>({
    score: 0,
    lives: LIVES_START,
    level: 1,
    timeLeft: TIME_LIMIT,
    timeLimit: TIME_LIMIT,
  });
  const [paused, setPaused] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");

  useEffect(() => {
    if (!canvasRef.current) return;
    const game = createRanariaGame(canvasRef.current, {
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
      await submitRanariaScore(playerName, finalScore);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const isGameOver = finalScore !== null;
  const showOverlay = paused || isGameOver;
  const timePct = Math.max(0, Math.min(100, (hud.timeLeft / hud.timeLimit) * 100));
  const timeColor = timePct > 50 ? "#39ff14" : timePct > 20 ? "#f5ff00" : "#ff3b3b";

  return (
    <div className="ranaria-stage">
      <div className="ranaria-board-wrap">
        <canvas ref={canvasRef} width={W} height={H} className="ranaria-canvas" />
        {showOverlay && (
          <div className="ranaria-overlay">
            <div className="ranaria-overlay-box">
              <p className="pixel ranaria-overlay-title">{isGameOver ? "GAME OVER" : "PAUSA"}</p>
              {isGameOver ? (
                <>
                  <p className="ranaria-overlay-score">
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
                  <p className="ranaria-overlay-hint">ESPACIO PARA REINICIAR</p>
                </>
              ) : (
                <p className="ranaria-overlay-hint">P PARA CONTINUAR</p>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="ranaria-panel">
        <div className="hud-stat">
          <span className="l">SCORE</span>
          <span className="v">{hud.score.toLocaleString()}</span>
        </div>
        <div className="hud-stat level">
          <span className="l">NIVEL</span>
          <span className="v">{hud.level}</span>
        </div>
        <div className="hud-stat lives">
          <span className="l">VIDAS</span>
          <span className="v ranaria-lives-icons">
            {Array.from({ length: hud.lives }).map((_, i) => (
              <span key={i} className="ranaria-life-icon" aria-hidden />
            ))}
          </span>
        </div>
        <div className="hud-stat">
          <span className="l">TIEMPO</span>
          <div className="ranaria-timebar">
            <div
              className="ranaria-timebar-fill"
              style={{ width: `${timePct}%`, background: timeColor }}
            />
          </div>
        </div>

        <div className="hud-stat ranaria-controls">
          <span className="l">CONTROLS</span>
          <ul>
            <li>← ↑ ↓ → mover</li>
            <li>W A S D mover</li>
            <li>P pausa</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
