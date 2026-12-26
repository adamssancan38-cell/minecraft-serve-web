"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Solo dentro del APK: botón para volver de la web a la app
export default function VolverApp() {
  const path = usePathname();
  const [apk, setApk] = useState(false);
  useEffect(() => setApk("Papupanas" in window), []);
  if (!apk || path === "/app") return null;
  function volver(e: React.MouseEvent) {
    e.preventDefault();
    type Nav = { entries(): { key: string; url: string | null }[]; traverseTo(key: string): unknown };
    const nav = (window as unknown as { navigation?: Nav }).navigation;
    const before = nav?.entries().filter((x) => x.url && new URL(x.url).pathname === "/app").pop();
    if (nav && before) nav.traverseTo(before.key); else location.replace("/app");
  }
  return <a href="/app" onClick={volver} className="fixed bottom-4 left-4 z-50 rounded-full bg-grass px-4 py-2 font-bold text-ink">← Volver a la app</a>;
}
