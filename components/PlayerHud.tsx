"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { submitScore } from "@/app/juegos/[id]/jugar/actions";

export default function PlayerHud({
  gameId,
  username,
}: {
  gameId: string;
  username: string;
}) {
  const [score, setScore] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        setScore((s) => s + Math.floor(10 + Math.random() * 40));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleFinish = () => {
    startTransition(() => {
      submitScore(gameId, score);
    });
  };

  return (
    <>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
        <div className="hud-stat">
          <div className="l">Jugador</div>
          <div className="v" style={{ color: "var(--ink)" }}>
            {username}
          </div>
        </div>
        <div className="hud-stat">
          <div className="l">Puntuación</div>
          <div className="v">{score.toLocaleString("es-ES")}</div>
        </div>
        <div className="hud-stat lives">
          <div className="l">Vidas</div>
          <div className="v">♥ ♥ ♥</div>
        </div>
        <div className="hud-stat level">
          <div className="l">Nivel</div>
          <div className="v">01</div>
        </div>
      </div>
      <div className="hud-actions">
        <button type="button" className="btn yellow">
          PAUSA
        </button>
        <button
          type="button"
          className="btn magenta"
          onClick={handleFinish}
          disabled={pending}
        >
          {pending ? "GUARDANDO…" : "FIN"}
        </button>
        <Link href={`/juegos/${gameId}`} className="btn ghost">
          SALIR
        </Link>
      </div>
    </>
  );
}
