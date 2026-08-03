import Link from "next/link";
import AsteroidsGame from "@/components/games/AsteroidsGame";

export default function AsteroidsPlayPage() {
  return (
    <div className="av-asteroids-play fade-in">
      <Link href="/juegos/asteroids" className="btn ghost">
        ← VOLVER
      </Link>
      <AsteroidsGame />
    </div>
  );
}
