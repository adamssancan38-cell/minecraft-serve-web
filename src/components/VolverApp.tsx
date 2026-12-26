"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Solo dentro del APK: botón para volver de la web a la app
export default function VolverApp() {
  const path = usePathname();
  const [apk, setApk] = useState(false);
  useEffect(() => setApk("Papupanas" in window), []);
  if (!apk || path === "/app") return null;
  return <a href="/app" className="fixed bottom-4 left-4 z-50 rounded-full bg-grass px-4 py-2 font-bold text-ink">← Volver a la app</a>;
}
