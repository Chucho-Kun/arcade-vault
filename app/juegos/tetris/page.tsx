import { notFound } from "next/navigation";
import { getGameById, getGameScores } from "@/lib/queries";
import GameDetail from "@/components/GameDetail";

export default async function TetrisDetailPage() {
  const [game, scores] = await Promise.all([
    getGameById("tetris"),
    getGameScores("tetris"),
  ]);

  if (!game) {
    notFound();
  }

  return <GameDetail game={game} scores={scores} />;
}
