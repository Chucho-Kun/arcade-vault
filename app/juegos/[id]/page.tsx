import { notFound } from "next/navigation";
import { getGameById, getGameScores } from "@/lib/queries";
import GameDetail from "@/components/GameDetail";

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [game, scores] = await Promise.all([
    getGameById(id),
    getGameScores(id),
  ]);

  if (!game) {
    notFound();
  }

  return <GameDetail game={game} scores={scores} />;
}
