"use client";
import { useCallback, useEffect, useRef, useState } from "react";
type Msg = { id: string; name: string; message: string; anon: boolean; temp: boolean; userId: string | null; kind: string; createdAt: string };
type User = { id: string; name: string; email?: string; color?: string; links?: Record<string, string>; photo?: string | null; friends?: string[] };
// Recorta la foto a un cuadrado de 160 px antes de subirla
async function shrink(file?: File) {
  if (!file) return null;
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 160;
  cv.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
  return cv.toDataURL("image/jpeg", 0.82);
}
const PhotoInput = ({ onPick }: { onPick: (photo: string | null) => void }) => (
  <label className="block text-sm">Foto de perfil (opcional)
    <input type="file" accept="image/*" className="mt-1 block w-full" onChange={async (e) => onPick(await shrink(e.target.files?.[0]).catch(() => null))} />
  </label>
);
const Avatar = ({ u, large }: { u: User; large?: boolean }) => u.photo ? (
  <img src={u.photo} alt={`Foto de ${u.name}`} className={(large ? "h-32 w-32" : "h-9 w-9") + " shrink-0 rounded-md object-cover"} />
) : (
  <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-md font-bold text-black" style={{ background: u.color || "#6fbf73" }}>
    {(u.email || u.name)[0].toUpperCase()}
  </span>
);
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
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [auth, setAuth] = useState({ name: "", email: "", password: "", photo: null as string | null });
  const rec = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState("");

  const [profile, setProfile] = useState<User | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  useEffect(() => { document.documentElement.style.setProperty("--color-grass", user?.color || "#6fbf73"); }, [user]);
  const open = (id: string | null) => { if (user && id) setProfile(id === user.id ? user : people.find((p) => p.id === id) ?? null); };
  async function toggleFriend(id: string) {
    await fetch("/api/auth", { method: "PUT", body: JSON.stringify({ friend: id }) });
    session();
  }
  async function save() {
    setError("");
    const r = await fetch("/api/auth", { method: "PUT", body: JSON.stringify(editing) });
    if (!r.ok) return setError((await r.json().catch(() => ({}))).error || "No se pudo guardar.");
    setEditing(null);
    session();
  }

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
      const d = await r.json().catch(() => ({}));
      if (d.message) setNotice(d.message);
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
      <nav className="fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-ink/90 px-4 py-2 pt-[max(.5rem,env(safe-area-inset-top))] backdrop-blur">
        <a href="#" className="flex items-center gap-2 font-bold"><img src="/img/creeper.png" alt="" className="h-7 w-7" />Papupanas</a>
        <div className="flex items-center gap-2">
          <a href="#foro" className={btn}>Foro</a>
          {user ? (
            <button className="flex items-center gap-2" onClick={() => setEditing({ ...user })}><Avatar u={user} /><span className="hidden sm:inline">{user.name}</span></button>
          ) : <a href="#foro" className={btn}>Iniciar sesión</a>}
        </div>
      </nav>

      {(editing || profile) && (
        <div className="pop fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="max-h-full w-full max-w-sm space-y-3 overflow-y-auto rounded-xl border border-line bg-ink p-5">
            <div className="flex items-center gap-3"><Avatar u={(editing || profile)!} large /><strong>{(editing || profile)!.name}</strong></div>
            {editing ? (
              <>
                <PhotoInput onPick={(photo) => photo && setEditing((v) => v && { ...v, photo })} />
                <label className="flex items-center justify-between">Color de tu interfaz
                  <input type="color" value={editing.color || "#6fbf73"} onChange={(e) => setEditing({ ...editing, color: e.target.value })} />
                </label>
                {["Discord", "Facebook", "Instagram", "X"].map((s) => (
                  <input key={s} className={box} aria-label={s} placeholder={`Enlace de ${s} (https://)`} value={editing.links?.[s] ?? ""}
                    onChange={(e) => setEditing({ ...editing, links: { ...editing.links, [s]: e.target.value } })} />
                ))}
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <button className={btn} onClick={save}>Guardar perfil</button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(profile!.links ?? {}).map(([s, url]) => <a key={s} className={btn} href={url} target="_blank" rel="noopener noreferrer">{s}</a>)}
                  {!Object.keys(profile!.links ?? {}).length && <p className="text-sm text-muted">Sin enlaces todavía.</p>}
                </div>
                {profile!.id !== user?.id && <button className={btn} onClick={() => toggleFriend(profile!.id)}>{user?.friends?.includes(profile!.id) ? "Quitar de amigos" : "Agregar a amigos"}</button>}
                {profile!.id !== user?.id && <button className={btn} onClick={() => { setList([]); setMedia(null); setCon(profile!.id); setProfile(null); }}>Escribir mensaje privado</button>}
              </>
            )}
            <button className={btn} onClick={() => { setEditing(null); setProfile(null); setError(""); }}>Cerrar</button>
          </div>
        </div>
      )}
      {user ? (
        <div className="flex flex-wrap items-center gap-3">
          <span>Sesión de <strong>{user.name}</strong></span>
          <select aria-label="Conversación" value={con} onChange={(e) => { if (e.target.value) open(e.target.value); else { setList([]); setCon(""); } }} className={box + " sm:w-auto"}>
            <option value="">Foro público</option>
            {con && <option hidden value={con}>Chat privado con {people.find((p) => p.id === con)?.name}</option>}
            {people.map((p) => <option key={p.id} value={p.id}>Ver perfil de {p.name}</option>)}
          </select>
          <button className={btn} onClick={async () => { await fetch("/api/auth", { method: "DELETE" }); setUser(null); setCon(""); }}>Cerrar sesión</button>
        </div>
      ) : (
        <details className="rounded-md border border-line p-3">
          <summary className="cursor-pointer">Crear cuenta o iniciar sesión</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {(["name", "email", "password"] as const).map((k) => (
              <input key={k} className={box} type={k === "name" ? "text" : k} value={auth[k]} onChange={(e) => setAuth({ ...auth, [k]: e.target.value })}
                placeholder={{ name: "Nombre (cuenta nueva)", email: "Correo", password: "Contraseña (para iniciar sesión)" }[k]} />
            ))}
          </div>
          <div className="mt-2"><PhotoInput onPick={(photo) => setAuth((a) => ({ ...a, photo }))} /></div>
          {notice && <p role="status" className="mt-2 text-sm text-grass">{notice}</p>}
          {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
          <div className="mt-2 flex gap-2">
            <button className={btn} disabled={busy} onClick={() => enter(true)}>Crear cuenta</button>
            <button className={btn} disabled={busy} onClick={() => enter(false)}>Iniciar sesión</button>
            <button className={btn} disabled={busy || !auth.email} onClick={() => post("/api/verify", { resend: auth.email })}>Reenviar enlace</button>
          </div>
        </details>
      )}

      {user && (
        <section className="rounded-md border border-line p-3">
          <h3 className="mb-2">Amigos</h3>
          <div className="flex flex-wrap gap-2">
            {people.filter((p) => user.friends?.includes(p.id)).map((p) => (
              <button key={p.id} className={btn + " flex items-center gap-2"} onClick={() => open(p.id)}><Avatar u={p} />{p.name}</button>
            ))}
            {!user.friends?.length && <p className="text-sm text-muted">Aún no tienes amigos agregados. Toca un nombre en el foro para agregarlo.</p>}
          </div>
        </section>
      )}

      <form onSubmit={send} className="space-y-3">
        {!user && (
          <>
            <p className="rounded-md border border-amber-400/60 p-3 text-sm text-amber-200">Solo puedes enviar mensajes. Se verán durante 24 horas; si no creas una cuenta antes, perderás la conversación.</p>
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
            <li key={m.id} className="pop rounded-md border border-line bg-ink p-3">
              <p className="text-sm">{user && m.userId ? (
                <span className="group relative inline-block">
                  <button className="font-bold underline" onClick={() => open(m.userId)}>{m.name}</button>
                  <span className="pop absolute left-0 top-full z-10 hidden w-48 flex-col gap-1 rounded-md border border-line bg-ink p-2 group-hover:flex group-focus-within:flex">
                    <button className={btn} onClick={() => open(m.userId)}>{m.userId === user.id ? "Mi cuenta" : "Ver perfil"}</button>
                    {m.userId === user.id ? <button className={btn} onClick={() => setEditing({ ...user })}>Personalizar</button> : (
                      <>
                        <button className={btn} onClick={() => { setList([]); setMedia(null); setCon(m.userId!); }}>Escribir mensaje</button>
                        <button className={btn} onClick={() => toggleFriend(m.userId!)}>{user.friends?.includes(m.userId) ? "Quitar de amigos" : "Agregar a amigos"}</button>
                      </>
                    )}
                  </span>
                </span>
              ) : <strong>{m.name}</strong>} <span className="text-muted">{new Date(m.createdAt).toLocaleString("es-EC")}{m.anon && ", anónimo"}{m.temp && ", se borra en 24 h"}</span></p>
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
