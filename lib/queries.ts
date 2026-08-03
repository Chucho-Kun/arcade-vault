import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

// games_with_best is a view, so Postgres reports every column as nullable
// even though they can't actually be null (games_with_best is a 1:1
// left join over games' own NOT NULL columns). This type is the shape
// components consume; mapGame() below strips the view's nullability.
export interface GameWithBest {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: "cyan" | "magenta" | "yellow" | "green";
  plays: string;
  best: number;
}

function mapGame(row: Tables<"games_with_best">): GameWithBest {
  return {
    id: row.id!,
    title: row.title!,
    short: row.short!,
    long: row.long!,
    cat: row.cat as GameCategory,
    cover: row.cover!,
    color: row.color as GameWithBest["color"],
    plays: row.plays!,
    best: row.best ?? 0,
  };
}

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};

export type LatestScoreRow = {
  player: string;
  game: string;
  score: number;
  timeAgo: string;
  color: "cyan" | "magenta" | "yellow" | "green";
};

export type TopPlayerRow = {
  rank: number;
  player: string;
  score: number;
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

function formatTimeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "hace instantes";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

export async function getGames(): Promise<GameWithBest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games_with_best")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return (data ?? []).map(mapGame);
}

export async function getGameById(id: string): Promise<GameWithBest | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games_with_best")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data ? mapGame(data) : null;
}

export async function getGameScores(
  gameId: string,
  limit = 12
): Promise<ScoreRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("player_name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row, i) => ({
    rank: i + 1,
    name: row.player_name,
    score: row.score,
    date: formatDate(row.created_at),
  }));
}

export async function getAsteroidsScores(limit = 12): Promise<ScoreRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("asteroids_scores")
    .select("player_name, score, created_at")
    .order("score", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row, i) => ({
    rank: i + 1,
    name: row.player_name,
    score: row.score,
    date: formatDate(row.created_at),
  }));
}

export async function getTopScores(limit = 12): Promise<ScoreRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("player_name, score, created_at")
    .order("score", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row, i) => ({
    rank: i + 1,
    name: row.player_name,
    score: row.score,
    date: formatDate(row.created_at),
  }));
}

export async function getLatestScores(limit = 7): Promise<LatestScoreRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scores")
    .select("player_name, score, created_at, games(title, color)")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    player: row.player_name,
    game: row.games?.title ?? "",
    score: row.score,
    timeAgo: formatTimeAgo(row.created_at),
    color: (row.games?.color ?? "cyan") as LatestScoreRow["color"],
  }));
}

export async function getCurrentUsername(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  return data?.username ?? null;
}

export async function getTopPlayers(limit = 5): Promise<TopPlayerRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("top_players_recent")
    .select("player_name, score")
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map((row, i) => ({
    rank: i + 1,
    player: row.player_name ?? "",
    score: row.score ?? 0,
  }));
}
