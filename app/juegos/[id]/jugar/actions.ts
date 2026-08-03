"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function submitScore(gameId: string, score: number) {
  const supabase = await createClient();
  await supabase.rpc("submit_score", {
    p_game_id: gameId,
    p_score: score,
  });

  redirect(`/juegos/${gameId}`);
}
