import Link from "next/link";
import TetrisGame from "@/components/games/TetrisGame";

export default function TetrisPlayPage() {
  return (
    <div className="av-tetris-play fade-in">
      <Link href="/juegos/tetris" className="btn ghost">
        ← VOLVER
      </Link>
      <TetrisGame />
    </div>
  );
}
