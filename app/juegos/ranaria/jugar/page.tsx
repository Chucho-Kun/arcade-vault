import Link from "next/link";
import RanariaGame from "@/components/games/RanariaGame";

export default function RanariaPlayPage() {
  return (
    <div className="av-ranaria-play fade-in">
      <Link href="/juegos/ranaria" className="btn ghost">
        ← VOLVER
      </Link>
      <RanariaGame />
    </div>
  );
}
