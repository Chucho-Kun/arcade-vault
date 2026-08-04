"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { submitTetrisScore } from "@/app/juegos/tetris/jugar/actions";
import TouchControls from "@/components/games/TouchControls";

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS: (string | null)[] = [
  null,
  "#4dd0e1", // I - cyan
  "#ffd54f", // O - yellow
  "#ba68c8", // T - purple
  "#81c784", // S - green
  "#e57373", // Z - red
  "#90caf9", // J - pale blue
  "#ffb74d", // L - orange
  "#9e9e9e", // N - tuerca (gris metálico)
];

const PIECES: (number[][] | null)[] = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                              // O
  [[0,3,0],[3,3,3],[0,0,0]],                 // T
  [[0,4,4],[4,4,0],[0,0,0]],                 // S
  [[5,5,0],[0,5,5],[0,0,0]],                 // Z
  [[6,0,0],[6,6,6],[0,0,0]],                 // J
  [[0,0,7],[7,7,7],[0,0,0]],                 // L
  [[8,8,8],[8,0,8],[8,8,8]],                 // N (tuerca)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const PREVENT_DEFAULT_CODES = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowDown",
  "ArrowUp",
  "Space",
]);

type Piece = { type: number; shape: number[][]; x: number; y: number };

type Hud = { score: number; lines: number; level: number };

type TetrisCallbacks = {
  onHudUpdate?: (hud: Hud) => void;
  onPauseChange?: (paused: boolean) => void;
  onGameOver?: (score: number) => void;
  onRestart?: () => void;
};

function createTetrisGame(
  boardCanvas: HTMLCanvasElement,
  nextCanvas: HTMLCanvasElement,
  callbacks: TetrisCallbacks = {}
) {
  const maybeCtx = boardCanvas.getContext("2d");
  const maybeNextCtx = nextCanvas.getContext("2d");
  if (!maybeCtx || !maybeNextCtx)
    throw new Error("No se pudo obtener el contexto 2D del canvas.");
  const ctx: CanvasRenderingContext2D = maybeCtx;
  const nextCtx: CanvasRenderingContext2D = maybeNextCtx;

  let board: number[][];
  let current: Piece;
  let next: Piece;
  let score: number;
  let lines: number;
  let level: number;
  let paused: boolean;
  let gameOver: boolean;
  let lastTime: number;
  let dropAccum: number;
  let dropInterval: number;
  let animId: number | null = null;

  function createBoard(): number[][] {
    return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
  }

  function randomPiece(): Piece {
    const type = Math.floor(Math.random() * 8) + 1;
    const shape = (PIECES[type] as number[][]).map((row) => [...row]);
    return {
      type,
      shape,
      x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
      y: 0,
    };
  }

  function collide(shape: number[][], ox: number, oy: number) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function rotateCW(shape: number[][]) {
    const rows = shape.length;
    const cols = shape[0].length;
    const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
    return result;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          board[current.y + r][current.x + c] = current.shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      lines += cleared;
      score += (LINE_SCORES[cleared] || 0) * level;
      level = Math.floor(lines / 10) + 1;
      dropInterval = Math.max(100, 1000 - (level - 1) * 90);
      updateHud();
    }
  }

  function ghostY() {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * 2;
    current.y = gy;
    lockPiece();
  }

  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 1;
      updateHud();
    } else {
      lockPiece();
    }
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) {
      endGame();
    }
    drawNext();
  }

  function updateHud() {
    callbacks.onHudUpdate?.({ score, lines, level });
  }

  function drawBlock(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    colorIndex: number,
    size: number,
    alpha?: number
  ) {
    if (!colorIndex) return;
    const color = COLORS[colorIndex];
    if (!color) return;
    context.globalAlpha = alpha ?? 1;
    context.fillStyle = color;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    context.fillStyle = "rgba(255,255,255,0.12)";
    context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    context.globalAlpha = 1;
  }

  function drawGrid() {
    const gridColor =
      getComputedStyle(document.documentElement).getPropertyValue("--line").trim() ||
      "rgba(255,255,255,0.08)";
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.5;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * BLOCK, 0);
      ctx.lineTo(c * BLOCK, ROWS * BLOCK);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * BLOCK);
      ctx.lineTo(COLS * BLOCK, r * BLOCK);
      ctx.stroke();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
    drawGrid();

    // board
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) drawBlock(ctx, c, r, board[r][c], BLOCK);

    // ghost
    const gy = ghostY();
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

    // current piece
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  }

  function drawNext() {
    const NB = 30;
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  }

  function endGame() {
    gameOver = true;
    if (animId !== null) cancelAnimationFrame(animId);
    callbacks.onGameOver?.(score);
  }

  function togglePause() {
    if (gameOver) return;
    paused = !paused;
    callbacks.onPauseChange?.(paused);
    if (!paused) {
      lastTime = performance.now();
      animId = requestAnimationFrame(loop);
    } else if (animId !== null) {
      cancelAnimationFrame(animId);
    }
  }

  function loop(ts: number) {
    const dt = ts - lastTime;
    lastTime = ts;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) {
        current.y++;
      } else {
        lockPiece();
      }
    }
    if (gameOver) return;
    draw();
    animId = requestAnimationFrame(loop);
  }

  function restart() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    paused = false;
    gameOver = false;
    dropInterval = 1000;
    dropAccum = 0;
    lastTime = performance.now();
    next = randomPiece();
    spawn();
    updateHud();
    callbacks.onPauseChange?.(false);
    if (animId !== null) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
    callbacks.onRestart?.();
  }

  // Lógica de una acción, compartida entre teclado y controles táctiles
  // (SPEC 10). No incluye preventDefault: eso solo aplica al evento real
  // de teclado, que decide por separado si debe bloquear el scroll.
  function runAction(code: string) {
    if (code === "KeyP") {
      togglePause();
      return;
    }
    if (paused || gameOver) return;
    switch (code) {
      case "ArrowLeft":
        if (!collide(current.shape, current.x - 1, current.y)) current.x--;
        break;
      case "ArrowRight":
        if (!collide(current.shape, current.x + 1, current.y)) current.x++;
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        hardDrop();
        break;
    }
    updateHud();
  }

  function handleKeyDown(e: KeyboardEvent) {
    // El campo de nombre en la pantalla de game over vive fuera del canvas;
    // mientras tiene el foco, el juego no debe reaccionar a estas teclas.
    if (document.activeElement instanceof HTMLInputElement) return;
    if (!(paused || gameOver) && PREVENT_DEFAULT_CODES.has(e.code)) e.preventDefault();
    runAction(e.code);
  }

  // Botones táctiles (SPEC 10): mismo camino de decisión que el teclado.
  // Tetris no sostiene estado de tecla entre frames, así que `release` no
  // hace nada — el auto-repeat mientras se mantiene un botón lo maneja
  // TouchControls llamando a `press` de nuevo, igual que el repeat del SO.
  function press(code: string) {
    if (document.activeElement instanceof HTMLInputElement) return;
    runAction(code);
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma uniforme con AsteroidsGame.press/release
  function release(code: string) {}

  window.addEventListener("keydown", handleKeyDown);

  restart();

  function destroy() {
    if (animId !== null) cancelAnimationFrame(animId);
    window.removeEventListener("keydown", handleKeyDown);
  }

  return { destroy, restart, press, release };
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function TetrisGame() {
  const boardRef = useRef<HTMLCanvasElement>(null);
  const nextRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<ReturnType<typeof createTetrisGame> | null>(null);
  const [hud, setHud] = useState<Hud>({ score: 0, lines: 0, level: 1 });
  const [paused, setPaused] = useState(false);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [status, setStatus] = useState<SaveStatus>("idle");

  useEffect(() => {
    if (!boardRef.current || !nextRef.current) return;
    const game = createTetrisGame(boardRef.current, nextRef.current, {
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
      await submitTetrisScore(playerName, finalScore);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  const isGameOver = finalScore !== null;
  const showOverlay = paused || isGameOver;

  return (
    <div className="tetris-stage">
      <div className="tetris-board-wrap">
        <canvas ref={boardRef} width={300} height={600} className="tetris-canvas" />
        <TouchControls
          dpad={{ left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown", up: "ArrowUp" }}
          actions={[
            { code: "Space", label: "CAÍDA" },
            { code: "KeyP", label: "PAUSA" },
          ]}
          onPress={(code) => gameRef.current?.press(code)}
          onRelease={(code) => gameRef.current?.release(code)}
        />
        {showOverlay && (
          <div className="tetris-overlay">
            <div className="tetris-overlay-box">
              <p className="pixel tetris-overlay-title">
                {isGameOver ? "GAME OVER" : "PAUSA"}
              </p>
              {isGameOver && (
                <>
                  <p className="tetris-overlay-score">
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
                </>
              )}
              <button
                type="button"
                className="btn yellow"
                onClick={() => gameRef.current?.restart()}
              >
                Reiniciar
              </button>
            </div>
          </div>
        )}
      </div>

      <aside className="tetris-panel">
        <div className="hud-stat">
          <span className="l">SCORE</span>
          <span className="v">{hud.score.toLocaleString()}</span>
        </div>
        <div className="hud-stat">
          <span className="l">LINES</span>
          <span className="v">{hud.lines}</span>
        </div>
        <div className="hud-stat level">
          <span className="l">LEVEL</span>
          <span className="v">{hud.level}</span>
        </div>

        <div className="hud-stat">
          <span className="l">NEXT</span>
          <canvas ref={nextRef} width={120} height={120} className="tetris-next-canvas" />
        </div>

        <div className="hud-stat tetris-controls">
          <span className="l">CONTROLS</span>
          <ul>
            <li>← → mover</li>
            <li>↑ / X rotar</li>
            <li>↓ bajar</li>
            <li>Espacio caída</li>
            <li>P pausa</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
