"use client";

import { useRef } from "react";
import type { TouchEvent as ReactTouchEvent } from "react";

export type TouchControlConfig = {
  dpad: { up?: string; down?: string; left?: string; right?: string };
  actions: { code: string; label: string }[];
};

type Props = TouchControlConfig & {
  onPress: (code: string) => void;
  onRelease: (code: string) => void;
};

// Repite `onPress` mientras se mantiene un botón del D-pad, imitando el
// auto-repeat de teclado del sistema operativo (necesario para Tetris, que
// mueve la pieza una celda por cada llamada a `press`, no por frame).
const REPEAT_DELAY_MS = 260;
const REPEAT_INTERVAL_MS = 90;

export default function TouchControls({ dpad, actions, onPress, onRelease }: Props) {
  const timers = useRef<
    Record<string, { delay?: ReturnType<typeof setTimeout>; interval?: ReturnType<typeof setInterval> }>
  >({});

  function clearTimers(code: string) {
    const t = timers.current[code];
    if (!t) return;
    if (t.delay) clearTimeout(t.delay);
    if (t.interval) clearInterval(t.interval);
    delete timers.current[code];
  }

  function startRepeating(code: string) {
    onPress(code);
    clearTimers(code);
    timers.current[code] = {
      delay: setTimeout(() => {
        timers.current[code] = {
          ...timers.current[code],
          interval: setInterval(() => onPress(code), REPEAT_INTERVAL_MS),
        };
      }, REPEAT_DELAY_MS),
    };
  }

  function startOnce(code: string) {
    onPress(code);
  }

  function end(code: string) {
    clearTimers(code);
    onRelease(code);
  }

  function touchHandlers(code: string, repeat: boolean) {
    return {
      onTouchStart: (e: ReactTouchEvent) => {
        e.preventDefault();
        if (repeat) startRepeating(code);
        else startOnce(code);
      },
      onTouchEnd: (e: ReactTouchEvent) => {
        e.preventDefault();
        end(code);
      },
      onTouchCancel: (e: ReactTouchEvent) => {
        e.preventDefault();
        end(code);
      },
    };
  }

  function renderDpadButton(code: string | undefined, label: string, position: string) {
    if (!code) return null;
    return (
      <button
        key={position}
        type="button"
        aria-label={label}
        className={`touch-btn touch-dpad-btn touch-dpad-${position}`}
        style={{ touchAction: "none" }}
        {...touchHandlers(code, true)}
      />
    );
  }

  return (
    <div className="touch-controls">
      <div className="touch-dpad">
        {renderDpadButton(dpad.up, "Arriba", "up")}
        {renderDpadButton(dpad.left, "Izquierda", "left")}
        {renderDpadButton(dpad.right, "Derecha", "right")}
        {renderDpadButton(dpad.down, "Abajo", "down")}
      </div>
      <div className="touch-actions">
        {actions.map((action) => (
          <button
            key={action.code}
            type="button"
            className="touch-btn touch-action-btn"
            style={{ touchAction: "none" }}
            {...touchHandlers(action.code, false)}
          >
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}
