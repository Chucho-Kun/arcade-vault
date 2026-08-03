import { notFound } from "next/navigation";
import { getCurrentUsername, getGameById } from "@/lib/queries";
import PlayerHud from "@/components/PlayerHud";

export default async function GamePlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [game, username] = await Promise.all([
    getGameById(id),
    getCurrentUsername(),
  ]);

  if (!game) {
    notFound();
  }

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <PlayerHud gameId={game.id} username={username ?? "INVITADO"} />
      </div>

      <div className="crt">
        <div className="crt-screen">
          <div className="game-arena">
            <div className="grid-floor"></div>
            <div className="enemy e1"></div>
            <div className="enemy e2"></div>
            <div className="enemy e3"></div>
            <div className="player-ship"></div>
          </div>
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>
            {game.title} · CRT-83 · 60 HZ
          </span>
          <span>CARGA · 1MB</span>
        </div>
      </div>
    </div>
  );
}
