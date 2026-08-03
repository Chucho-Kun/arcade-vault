"use server";

import { createClient } from "@/lib/supabase/server";

export async function submitAsteroidsScore(playerName: string, score: number) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_asteroids_score", {
    p_player_name: playerName,
    p_score: score,
  });

  if (error) throw error;
}
