import { notFound } from "next/navigation";
import { getGameById, getAsteroidsScores } from "@/lib/queries";
import GameDetail from "@/components/GameDetail";

export default async function AsteroidsDetailPage() {
  const [game, scores] = await Promise.all([
    getGameById("asteroids"),
    getAsteroidsScores(),
  ]);

  if (!game) {
    notFound();
  }

  return <GameDetail game={game} scores={scores} />;
}
