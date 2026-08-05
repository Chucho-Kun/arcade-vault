import { notFound } from "next/navigation";
import { getGameById, getGameScores } from "@/lib/queries";
import GameDetail from "@/components/GameDetail";

export default async function RanariaDetailPage() {
  const [game, scores] = await Promise.all([
    getGameById("ranaria"),
    getGameScores("ranaria"),
  ]);

  if (!game) {
    notFound();
  }

  return <GameDetail game={game} scores={scores} />;
}
