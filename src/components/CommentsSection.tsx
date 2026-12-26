"use client";
import { useCallback, useEffect, useRef, useState } from "react";
type Msg = { id: string; name: string; message: string; anon: boolean; kind: string; createdAt: string };
type User = { id: string; name: string };
const box = "w-full rounded-md border border-line bg-ink px-3 py-2";
const btn = "rounded-md border border-line px-3 py-2 text-sm hover:border-grass disabled:opacity-50";

const read = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });

export default function CommentsSection() {
  const [user, setUser] = useState<User | null>(null);
  const [people, setPeople] = useState<User[]>([]);
  const [con, setCon] = useState("");
  const [list, setList] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [media, setMedia] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [auth, setAuth] = useState({ name: "", email: "", password: "" });
  const rec = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/comments" + (con ? `?con=${con}` : ""));
    if (r.ok) setList(await r.json());
  }, [con]);
  const session = useCallback(async () => {
    const r = await fetch("/api/auth");
    if (!r.ok) return;
    const d = await r.json();
    setUser(d.user);
    setPeople(d.people);
  }, []);
  useEffect(() => { session(); }, [session]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  async function post(url: string, body: object) {
    setError("");
    setBusy(true);
    try {
      const r = await fetch(url, { method: "POST", body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "No se pudo enviar.");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sin conexión.");
      return false;
    } finally { setBusy(false); }
  }

  async function record(video: boolean) {
    if (rec.current) return rec.current.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { width: 320 } : false });
      const r = new MediaRecorder(stream, { audioBitsPerSecond: 32000, videoBitsPerSecond: 220000 });
      const parts: Blob[] = [];
      const limit = setTimeout(() => r.state !== "inactive" && r.stop(), 60000);
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = async () => {
        clearTimeout(limit);
        stream.getTracks().forEach((t) => t.stop());
        rec.current = null;
        setRecording("");
        setMedia(await read(new Blob(parts, { type: r.mimeType.split(";")[0] })));
      };
      rec.current = r;
      r.start();
      setRecording(video ? "video" : "audio");
    } catch { setError("Permite el acceso al micrófono o la cámara."); }
  }

  async function pick(f?: File) {
    if (!f) return;
    setError("");
    if (f.size > 2 * 1024 * 1024) return setError("El archivo pesa más de 2 MB. Para audio o video largo, usa el botón Grabar.");
    if (!f.type.startsWith("image")) {
      const el = document.createElement("video");
      el.preload = "metadata";
      el.src = URL.createObjectURL(f);
      await new Promise((ok) => { el.onloadedmetadata = ok; el.onerror = ok; });
      if (!(el.duration <= 61)) return setError("Máximo 1 minuto.");
    }
    setMedia(await read(f));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (await post("/api/comments", { message: text, name, media, to: con || null })) {
      setText(""); setMedia(null); load(); session();
    }
  }
  async function enter(register: boolean) {
    if (await post("/api/auth", { ...auth, register })) { session(); load(); }
  }

  return (
    <div className="space-y-5">
      {user ? (
        <div className="flex flex-wrap items-center gap-3">
          <span>Sesión de <strong>{user.name}</strong></span>
          <select aria-label="Conversación" value={con} onChange={(e) => { setList([]); setMedia(null); setCon(e.target.value); }} className={box + " sm:w-auto"}>
            <option value="">Foro público</option>
            {people.map((p) => <option key={p.id} value={p.id}>Chat privado con {p.name}</option>)}
          </select>
          <button className={btn} onClick={async () => { await fetch("/api/auth", { method: "DELETE" }); setUser(null); setCon(""); }}>Cerrar sesión</button>
        </div>
      ) : (
        <details className="rounded-md border border-line p-3">
          <summary className="cursor-pointer">Crear cuenta o iniciar sesión</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {(["name", "email", "password"] as const).map((k) => (
              <input key={k} className={box} type={k === "name" ? "text" : k} value={auth[k]} onChange={(e) => setAuth({ ...auth, [k]: e.target.value })}
                placeholder={{ name: "Nombre (cuenta nueva)", email: "Correo", password: "Contraseña (mín. 8)" }[k]} />
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <button className={btn} disabled={busy} onClick={() => enter(true)}>Crear cuenta</button>
            <button className={btn} disabled={busy} onClick={() => enter(false)}>Iniciar sesión</button>
          </div>
        </details>
      )}

      <form onSubmit={send} className="space-y-3">
        {!user && (
          <>
            <p className="rounded-md border border-amber-400/60 p-3 text-sm text-amber-200">Sin cuenta, tu mensaje se borra para siempre en 24 horas. Crea una antes para conservarlo.</p>
            <input className={box} placeholder="Nombre (opcional)" value={name} onChange={(e) => setName(e.target.value)} />
          </>
        )}
        <textarea className={box} rows={3} placeholder="Escribe tu mensaje" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {["audio", "video"].map((k) => (
            <button key={k} type="button" className={btn} disabled={!!recording && recording !== k} onClick={() => record(k === "video")}>
              {recording === k ? "Detener grabación" : `Grabar ${k}`}
            </button>
          ))}
          <label className={btn + " cursor-pointer"}>Adjuntar foto, GIF o archivo
            <input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp,audio/*,video/mp4,video/webm" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {media && <button type="button" className={btn} onClick={() => setMedia(null)}>Quitar adjunto</button>}
        </div>
        {media && <p className="text-sm text-muted">Adjunto listo. Estará disponible 24 horas. Máximo 1 minuto.</p>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button disabled={busy || !!recording} className="w-full rounded-md bg-grass py-3 font-semibold text-ink disabled:opacity-50">Enviar</button>
      </form>

      <ul className="max-h-[32rem] space-y-3 overflow-y-auto">
        {list.length === 0 && <li className="text-muted">Todavía no hay mensajes.</li>}
        {list.map((m) => {
          const src = `/api/comments/${m.id}/image`;
          return (
            <li key={m.id} className="rounded-md border border-line bg-ink p-3">
              <p className="text-sm"><strong>{m.name}</strong> <span className="text-muted">{new Date(m.createdAt).toLocaleString("es-EC")}{m.anon && ", se borra en 24 h"}</span></p>
              <p className="whitespace-pre-wrap break-words">{m.message}</p>
              {m.kind === "image" && <img src={src} alt="Imagen adjunta" className="mt-2 max-h-72 max-w-full rounded" />}
              {m.kind === "audio" && <audio src={src} controls preload="none" className="mt-2 w-full" />}
              {m.kind === "video" && <video src={src} controls playsInline preload="metadata" className="mt-2 max-h-72 max-w-full rounded" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
