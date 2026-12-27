"use client";
import { every } from "@/lib/every";
import { STATES, type ServerState } from "@/lib/info";
import { useEffect, useState } from "react";

/** Puntito de estado y aviso que el administrador publica desde el panel. */
export default function ServerStatus({ className = "" }: { className?: string }) {
  const [data, setData] = useState<{ status: ServerState; note: string } | null>(null);
  useEffect(() => {
    const load = () => fetch("/api/estado", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) setData(d); }).catch(() => {});
    load();
    return every(load, 10000);
  }, []);
  if (!data) return null;
  const { label, color } = STATES[data.status] ?? STATES.off;
  return (
    <div role="status" className={className}>
      <p className="flex items-center justify-center gap-2 text-sm font-bold"><span aria-hidden className={"h-3 w-3 shrink-0 rounded-full " + color} />{label}</p>
      {data.note && <p className="mt-1 whitespace-pre-wrap break-words text-center text-sm">{data.note}</p>}
    </div>
  );
}
