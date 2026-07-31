import { notFound } from "next/navigation";
import { getGameById, getGameScores } from "@/lib/queries";
import GameDetail from "@/components/GameDetail";

export default async function AsteroidsDetailPage() {
  const [game, scores] = await Promise.all([
    getGameById("asteroids"),
    getGameScores("asteroids"),
  ]);

  if (!game) {
    notFound();
  }

  return <GameDetail game={game} scores={scores} />;
}
