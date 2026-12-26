"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

/** Dentro del APK muestra un error 404 cuando el administrador desactiva la app. En el navegador no cambia nada. */
export default function AppGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"web" | "checking" | "open" | "paused" | "back">("web");

  const check = useCallback(async () => {
    const r = await fetch("/api/estado", { cache: "no-store", signal: AbortSignal.timeout(15000) }).catch(() => null);
    const d = r?.ok ? await r.json().catch(() => null) : null;
    // Si no hay respuesta, se conserva el estado anterior
    if (!d) return setState((before) => (before === "checking" ? "paused" : before));
    if (d.paused) {
      // Cierra la sesión solo en la app; la del navegador es aparte
      if (!localStorage.getItem("pausada") && (await fetch("/api/auth", { method: "DELETE" }).then((x) => x.ok).catch(() => false))) localStorage.setItem("pausada", "1");
      localStorage.removeItem("sesion");
      return setState("paused");
    }
    setState(localStorage.getItem("pausada") ? "back" : "open");
  }, []);

  useEffect(() => {
    if (!("Papupanas" in window)) return;
    document.cookie = "apk=1; path=/; max-age=31536000; SameSite=Lax";
    if (localStorage.getItem("pausada")) setState("checking");
    check();
    const timer = setInterval(check, 10000);
    const back = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [check]);

  if (state === "web" || state === "open") return <>{children}</>;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      {state !== "paused" && <img src="/img/creeper.png" alt="" className="h-20 w-20" />}
      {state === "checking" && <p role="status">Cargando…</p>}
      {state === "paused" && (
        <>
          <div className="flex items-center gap-4"><p className="border-r border-line pr-4 text-4xl font-bold">404</p><img src="/img/creeper.png" alt="Papupanas" className="h-14 w-14" /></div>
          <p className="text-xl font-bold">Aplicación desactivada</p>
          <p>La app no está disponible por ahora. El sitio web sigue funcionando.</p>
        </>
      )}
      {state === "back" && (
        <>
          <p className="text-xl font-bold">Aplicación activada</p>
          <button type="button" className="rounded-full bg-grass px-6 py-3 font-bold text-ink" onClick={() => { localStorage.removeItem("pausada"); location.replace("/app"); }}>Iniciar sesión</button>
        </>
      )}
    </main>
  );
}
