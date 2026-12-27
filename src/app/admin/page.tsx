"use client";
import { every } from "@/lib/every";
import { Gif } from "@/components/Gifs";
import { STATES, type ServerState } from "@/lib/info";
import { useCallback, useEffect, useState } from "react";
type M = { id: string; name: string; message: string; ip: string | null; userId: string | null; createdAt: string; file: boolean; admin: boolean; bot: boolean };
type Data = { server: { status: ServerState; note: string }; gifs: { id: string; name: string; sound: boolean; createdAt: string }[]; appPaused: boolean; messages: M[]; users: { id: string; name: string; email: string }[]; bans: { value: string; label: string }[]; chats: { from: string; to: string; total: number }[]; mail: boolean };
const btn = "rounded-md border border-line px-3 py-1 text-sm hover:border-grass";

export default function Admin() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [confirming, setConfirming] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [note, setNote] = useState<string | null>(null); // null: sin cambios por publicar
  const load = useCallback(async () => {
    const r = await fetch("/api/admin");
    const d = await r.json().catch(() => ({ error: "El servidor no respondió." }));
    if (r.ok) { setData(d); setError(""); } else setError(d.error);
  }, []);
  useEffect(() => { load(); return every(load, 30000); }, [load]);
  async function act(body: object) {
    const r = await fetch("/api/admin", { method: "POST", body: JSON.stringify(body) });
    if (!r.ok) return alert((await r.json().catch(() => ({}))).error || "No se pudo.");
    await load();
    return true;
  }
  const shown = data?.messages.filter((m) => filter === "Todos" || (filter === "Anónimos" ? !m.userId : filter === "Registrados" ? !!m.userId : m.bot)) ?? [];
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4">
      <h1>Panel del administrador</h1>
      <a href="/" className="underline">Volver al sitio</a>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {data && <>
        <p>Base de datos: funcionando. Correo: {data.mail ? "configurado" : "sin configurar"}. Usuarios registrados: {data.users.length}. Bloqueos: {data.bans.length}.</p>
        <section className="space-y-2 rounded-md border border-line p-3">
          <h2>Estado del servidor</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATES) as ServerState[]).map((k) => (
              <button key={k} className={btn + " flex items-center gap-2"} aria-pressed={data.server.status === k} style={data.server.status === k ? { borderColor: "var(--color-grass)", background: "#1f4d2b" } : undefined} onClick={() => act({ serverStatus: k })}>
                <span aria-hidden className={"h-3 w-3 rounded-full " + STATES[k].color} />{STATES[k].label}
              </button>
            ))}
          </div>
          <label className="block text-sm">Aviso: qué tiene el servidor (se ve en la web y en la app)
            <textarea className="mt-1 w-full rounded-md border border-line bg-ink p-2" rows={3} maxLength={300} value={note ?? data.server.note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <button className={btn} onClick={async () => { if (await act({ serverNote: note ?? data.server.note })) setNote(null); }}>Publicar aviso</button>
            {data.server.note && <button className={btn} onClick={async () => { if (await act({ serverNote: "" })) setNote(null); }}>Quitar aviso</button>}
          </div>
        </section>
        <section className="space-y-2 rounded-md border border-line p-3">
          <h2>Aplicación móvil</h2>
          <p role="status">{data.appPaused ? "Desactivada: en la app sale el error 404. El sitio web sigue funcionando." : "Aplicación activada."}</p>
          <button className={btn} onClick={() => act({ appPaused: !data.appPaused })}>{data.appPaused ? "Activar la app" : "Desactivar temporalmente"}</button>
        </section>
        <div className="flex flex-wrap gap-2">
          {["Todos", "Registrados", "Anónimos", "Posibles bots"].map((f) => <button key={f} className={btn} aria-pressed={filter === f} style={filter === f ? { borderColor: "var(--color-grass)" } : undefined} onClick={() => setFilter(f)}>{f}</button>)}
          {confirming
            ? <><button className={btn + " text-red-300"} onClick={() => { act({ clear: true }); setConfirming(false); }}>Sí, borrar todo el foro</button><button className={btn} onClick={() => setConfirming(false)}>Cancelar</button></>
            : <button className={btn + " text-red-300"} onClick={() => setConfirming(true)}>Vaciar foro</button>}
        </div>
        <ul className="space-y-2">
          {shown.map((m) => (
            <li key={m.id} className="space-y-1 rounded-md border border-line p-3">
              <p className="text-sm"><strong>{m.name}</strong> ({m.admin ? "administrador" : m.userId ? "registrado" : "anónimo"}){m.bot && <span className="text-amber-300"> posible bot</span>}
                <span className="text-muted"> {new Date(m.createdAt).toLocaleString("es-EC")}, IP {m.ip || "no registrada"}</span></p>
              <p className="whitespace-pre-wrap break-words">{m.message}</p>
              <div className="flex flex-wrap gap-2">
                {m.file && <a className={btn} href={`/api/comments/${m.id}/image`} target="_blank">Ver adjunto</a>}
                <button className={btn} onClick={() => act({ remove: m.id })}>Borrar</button>
                {!m.admin && m.ip && <button className={btn} onClick={() => act({ ban: m.ip, label: `IP de ${m.name}` })}>Bloquear IP</button>}
                {!m.admin && m.userId && <button className={btn} onClick={() => act({ ban: m.userId, label: `Cuenta de ${m.name}` })}>Bloquear cuenta</button>}
              </div>
            </li>
          ))}
          {!shown.length && <li className="text-muted">No hay mensajes en esta vista.</li>}
        </ul>
        <h2>GIF de los usuarios ({data.gifs.length})</h2>
        {data.gifs.length > 0 && (wiping
          ? <div className="flex gap-2"><button className={btn + " text-red-300"} onClick={() => { act({ clearGifs: true }); setWiping(false); }}>Sí, borrar todos los GIF</button><button className={btn} onClick={() => setWiping(false)}>Cancelar</button></div>
          : <button className={btn + " text-red-300"} onClick={() => setWiping(true)}>Borrar todos los GIF</button>)}
        <ul className="flex flex-wrap gap-3">
          {data.gifs.map((g) => (
            <li key={g.id} className="w-44 space-y-1 rounded-md border border-line p-2 text-sm">
              <Gif id={g.id} />
              <p><strong>{g.name}</strong>{g.sound && " · con audio"}</p>
              <p className="text-muted text-xs">{new Date(g.createdAt).toLocaleString("es-EC")}</p>
              <button className={btn} onClick={() => act({ removeGif: g.id })}>Borrar</button>
            </li>
          ))}
        </ul>
        {!data.gifs.length && <p className="text-muted">No hay GIF guardados.</p>}
        <h2>Usuarios registrados</h2>
        {data.users.map((u) => {
          const blocked = data.bans.some((b) => b.value === u.id);
          return (
            <p key={u.id} className="flex flex-wrap items-center gap-2">{u.name} <span className="text-muted break-all">{u.email}</span>
              <button className={btn} onClick={() => act(blocked ? { unban: u.id } : { ban: u.id, label: `Cuenta de ${u.name}` })}>{blocked ? "Desbloquear" : "Bloquear"}</button>
            </p>
          );
        })}
        <h2>Bloqueados</h2>
        {data.bans.map((b) => <p key={b.value} className="flex items-center gap-2">{b.label} <button className={btn} onClick={() => act({ unban: b.value })}>Desbloquear</button></p>)}
        {!data.bans.length && <p className="text-muted">Nadie bloqueado.</p>}
        <h2>Actividad en chats privados</h2>
        {data.chats.map((c) => <p key={c.from + c.to}>{c.from} a {c.to}: {c.total} mensajes</p>)}
        {!data.chats.length && <p className="text-muted">Sin actividad.</p>}
      </>}
    </main>
  );
}
