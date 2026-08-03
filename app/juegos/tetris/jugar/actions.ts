"use server";

import { createClient } from "@/lib/supabase/server";

export async function submitTetrisScore(playerName: string, score: number) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_game_score", {
    p_game_id: "tetris",
    p_player_name: playerName,
    p_score: score,
  });

  if (error) throw error;
}
