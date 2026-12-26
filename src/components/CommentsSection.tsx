"use client";
import { Gif } from "@/components/Gifs";
import { useCallback, useEffect, useRef, useState } from "react";
type Msg = { admin: boolean; id: string; name: string; message: string; anon: boolean; temp: boolean; userId: string | null; kind: string; createdAt: string };
type User = { id: string; name: string; email?: string; color?: string; links?: Record<string, string>; photo?: string | null; friends?: string[]; age?: number; birthday?: boolean; birth?: string; admin?: boolean };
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
  const [auth, setAuth] = useState({ name: "", email: "", password: "", photo: null as string | null, birth: "" });
  const [panel, setPanel] = useState(false);
  const [checking, setChecking] = useState(true);
  const [signup, setSignup] = useState(false);
  const [menu, setMenu] = useState("");
  const [requests, setRequests] = useState<User[]>([]);
  const rec = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState("");

  const [profile, setProfile] = useState<User | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  useEffect(() => { document.documentElement.style.setProperty("--color-grass", user?.color || "#6fbf73"); }, [user]);
  const open = (id: string | null) => { if (user && id) setProfile(id === user.id ? user : people.find((p) => p.id === id) ?? null); };
  // El sitio se encoge para dejar sitio al panel lateral
  useEffect(() => { document.body.style.paddingRight = panel && !user && window.innerWidth > 700 ? "22rem" : ""; }, [panel, user]);
  async function reject(id: string) {
    await fetch("/api/auth", { method: "PUT", body: JSON.stringify({ reject: id }) });
    session();
  }
  const friends = people.filter((p) => user?.friends?.includes(p.id) && !requests.some((r) => r.id === p.id));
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

  const pending = useRef("");
  const [down, setDown] = useState(false);
  const load = useCallback(async () => {
    const key = con || "foro";
    // No se lanza otra consulta mientras la anterior no termine
    if (pending.current === key) return;
    pending.current = key;
    try {
      const r = await fetch("/api/comments" + (con ? `?con=${con}` : ""), { signal: AbortSignal.timeout(20000) }).catch(() => null);
      const d = r?.ok ? await r.json().catch(() => null) : null;
      if (d) setList(d);
      setDown(!d);
    } finally { if (pending.current === key) pending.current = ""; }
  }, [con]);
  const session = useCallback(async () => {
    // Si la carga falla se reintenta: un fallo de red no significa que se cerró la sesión
    let d;
    for (let i = 0; i < 3 && !d; i++) {
      const r = await fetch("/api/auth", { cache: "no-store", signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (r?.ok) d = await r.json().catch(() => null);
      else await new Promise((ok) => setTimeout(ok, 2000));
    }
    setChecking(false);
    if (!d) return;
    setUser(d.user?.guest ? null : d.user);
    setPeople(d.people);
    setRequests(d.requests ?? []);
  }, []);
  useEffect(() => {
    session();
    const back = () => { if (document.visibilityState === "visible") session(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [session]);
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  async function post(url: string, body: object) {
    setError("");
    setBusy(true);
    try {
      const r = await fetch(url, { method: "POST", body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "No se pudo enviar.");
      const d = await r.json().catch(() => ({}));
      if (d.message) setNotice(d.message);
      if (d.next) location.assign(d.next);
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
      <nav className="fixed inset-x-0 top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-ink/90 px-4 py-2 pt-[max(.5rem,env(safe-area-inset-top))] backdrop-blur">
        <a href="#" className="flex items-center gap-2 font-bold">{user ? <Avatar u={user} /> : <img src="/img/creeper.png" alt="" className="h-7 w-7" />}Papupanas</a>
        <div className="flex flex-wrap items-center gap-2">
          <a href="#foro" className={btn}>Foro</a>
          {user?.admin && <a href="/admin" className={btn}>Panel de administrador</a>}
          {user && [["friends", "Amigos"], ["requests", `Solicitudes (${requests.length})`], ["chat", "Chat"]].map(([k, label]) => (
            <button key={k} className={btn} aria-expanded={menu === k} onClick={() => setMenu(menu === k ? "" : k)}>{label}</button>
          ))}
          {user ? (
            <button className="flex items-center gap-2" onClick={() => setEditing({ ...user })}><Avatar u={user} /><span className="hidden sm:inline">{user.name}</span><span className="text-sm underline">Editar perfil</span></button>
          ) : <button className={btn} disabled={checking} onClick={() => setPanel(true)}>{checking ? "Cargando…" : "Iniciar sesión"}</button>}
        </div>
        {user && menu && (
          <div className="pop absolute right-2 top-full max-h-80 w-72 space-y-2 overflow-y-auto rounded-md border border-line bg-ink p-3">
            {(menu === "requests" ? requests : menu === "friends" ? friends : people).map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <Avatar u={p} /><span className="flex-1 truncate">{p.name}</span>
                {menu === "requests" ? (
                  <><button className={btn} onClick={() => toggleFriend(p.id)}>Aceptar</button><button className={btn} onClick={() => reject(p.id)}>No</button></>
                ) : (
                  <button className={btn} onClick={() => { setList([]); setCon(p.id); setMenu(""); location.hash = "foro"; }}>Escribir</button>
                )}
              </div>
            ))}
            {!(menu === "requests" ? requests : menu === "friends" ? friends : people).length && <p className="text-sm text-muted">Nada por ahora.</p>}
          </div>
        )}
      </nav>

      {user?.birthday && <p role="status" className="pop rounded-md border border-grass p-4 text-center font-bold">¡Feliz cumpleaños, {user.name}! Cumples {user.age} años.</p>}

      {panel && !user && (
        <aside className="pop fixed inset-y-0 right-0 z-50 w-full space-y-3 overflow-y-auto border-l border-line bg-ink p-5 sm:w-[22rem]">
          <h3>{signup ? "Crear cuenta" : "Iniciar sesión"}</h3>
          {signup && <input className={box} placeholder="Nombre" value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} />}
          <input className={box} type="email" placeholder="Correo electrónico" value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} />
          {signup ? (
            <>
              <label className="block text-sm">Fecha de nacimiento<input className={box} type="date" value={auth.birth} onChange={(e) => setAuth({ ...auth, birth: e.target.value })} /></label>
              <PhotoInput onPick={(photo) => setAuth((a) => ({ ...a, photo }))} />
              {auth.photo && <img src={auth.photo} alt="Vista previa de tu foto" className="h-24 w-24 rounded-md object-cover" />}
              <p className="text-sm text-muted">Crearás tu contraseña desde el enlace que te llegue al correo.</p>
            </>
          ) : <input className={box} type="password" placeholder="Contraseña" value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} />}
          {notice && <p role="status" className="text-sm text-grass">{notice}</p>}
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <button className={btn + " w-full"} disabled={busy || (signup && !auth.birth)} onClick={() => enter(signup)}>{signup ? "Enviar enlace" : "Entrar"}</button>
          <button className={btn + " w-full"} disabled={busy || !auth.email} onClick={() => post("/api/verify", signup ? { resend: auth.email } : { forgot: auth.email })}>{signup ? "Reenviar enlace" : "Olvidé mi contraseña"}</button>
          <button className="block underline" onClick={() => { setSignup(!signup); setError(""); setNotice(""); }}>{signup ? "Ya tengo cuenta" : "Crear cuenta nueva"}</button>
          <button className="block underline" onClick={() => setPanel(false)}>Cerrar</button>
        </aside>
      )}

      {(editing || profile) && (
        <div className="pop fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="max-h-full w-full max-w-sm space-y-3 overflow-y-auto rounded-xl border border-line bg-ink p-5">
            <div className="flex items-center gap-3"><Avatar u={(editing || profile)!} large /><strong>{(editing || profile)!.name}</strong></div>
            {editing ? (
              <>
                <PhotoInput onPick={(photo) => photo && setEditing((v) => v && { ...v, photo })} />
                <label className="block text-sm">Fecha de nacimiento<input className={box} type="date" value={editing.birth ?? ""} onChange={(e) => setEditing({ ...editing, birth: e.target.value })} /></label>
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
        <button className={btn} onClick={() => setPanel(true)}>Crear cuenta o iniciar sesión</button>
      )}

      <form onSubmit={send} className="space-y-3">
        <p className="text-sm text-muted">Para moderar el foro, el administrador puede ver la IP de cada mensaje público y bloquearla.</p>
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
          <label className={btn + " cursor-pointer"} title="Adjuntar foto, GIF o archivo" aria-label="Abrir galería"><img src="/img/galeria.png" alt="" className="inline-block h-6 w-6 rounded" />
            <input type="file" hidden accept="image/png,image/jpeg,image/gif,image/webp,audio/*,video/mp4,video/webm" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {media && <button type="button" className={btn} onClick={() => setMedia(null)}>Quitar adjunto</button>}
        </div>
        {media && <p className="text-sm text-muted">Adjunto listo. Estará disponible 24 horas. Máximo 1 minuto.</p>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button disabled={busy || !!recording} className="w-full rounded-md bg-grass py-3 font-semibold text-ink disabled:opacity-50">Enviar</button>
      </form>

      <ul className="max-h-[32rem] space-y-3 overflow-y-auto">
        {list.length === 0 && <li className="text-muted">{down ? <>El foro no respondió. <button type="button" className="underline" onClick={load}>Reintentar</button></> : "Todavía no hay mensajes."}</li>}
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
              ) : <strong>{m.name}</strong>}{m.admin && <span className="ml-2 rounded bg-grass px-2 py-0.5 text-xs font-bold text-black">Administrador del servidor</span>} <span className="text-muted">{new Date(m.createdAt).toLocaleString("es-EC")}{m.anon && ", anónimo"}{m.temp && ", se borra en 24 h"}</span></p>
              <p className="whitespace-pre-wrap break-words">{m.message.startsWith("[gif:") ? <Gif id={m.message.slice(5, -1)} /> : m.message}</p>
              {user?.admin && !con && <button className="text-sm text-red-300 underline" onClick={async () => { await fetch("/api/admin", { method: "POST", body: JSON.stringify({ remove: m.id }) }); load(); }}>Borrar</button>}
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
