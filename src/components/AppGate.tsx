"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

/** Dentro del APK muestra un aviso cuando el administrador pausa la app. En el navegador no cambia nada. */
export default function AppGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"web" | "checking" | "open" | "paused">("web");

  const check = useCallback(async () => {
    const r = await fetch("/api/estado", { cache: "no-store", signal: AbortSignal.timeout(15000) }).catch(() => null);
    const d = r?.ok ? await r.json().catch(() => null) : null;
    // Si no hay respuesta, se conserva el estado anterior
    setState((before) => (d ? (d.paused ? "paused" : "open") : before === "checking" ? "open" : before));
  }, []);

  useEffect(() => {
    if (!("Papupanas" in window) || location.pathname.startsWith("/admin")) return;
    setState("checking");
    check();
    const timer = setInterval(check, 60000);
    const back = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [check]);

  if (state === "web" || state === "open") return <>{children}</>;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <img src="/img/creeper.png" alt="" className="h-20 w-20" />
      {state === "checking" ? <p role="status">Cargando…</p> : (
        <>
          <p className="text-xl font-bold">La app está en pausa</p>
          <p>Estamos probando cosas nuevas. Vuelve más tarde.</p>
          <button type="button" className="rounded-full bg-grass px-6 py-2 font-bold text-ink" onClick={check}>Reintentar</button>
        </>
      )}
    </main>
  );
}
