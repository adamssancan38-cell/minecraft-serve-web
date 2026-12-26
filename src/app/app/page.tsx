"use client";
// Vista de chat minimalista que usa la app Android; comparte servidor y cuentas con la web
import { useCallback, useEffect, useRef, useState } from "react";
type Msg = { id: string; name: string; message: string; kind: string; createdAt: string; mine: boolean; admin: boolean };
type User = { id: string; name: string; admin?: boolean; guest?: boolean };
const read = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
const row = "flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left";
const field = "w-full rounded-full border border-line bg-ink px-4 py-2";
const round = "grid h-10 min-w-10 place-items-center rounded-full border border-line px-2 text-sm";

const FORUM: User = { id: "foro", name: "Foro Papupanas" };
type Presence = { discord_status: string; active_on_discord_web: boolean; listening_to_spotify: boolean; spotify: { song: string; artist: string } | null };

// Estado de Discord y Spotify mediante Lanyard (solo de quien lo conectó)
function Badges({ p }: { p?: Presence }) {
  if (!p) return null;
  if (p.discord_status === "offline") return <span className="text-muted block text-xs">Discord: desconectado</span>;
  return (
    <span className="flex flex-wrap items-center gap-1 text-xs">
      <img src="/img/discord.png" alt="Discord" className="h-5 w-auto rounded" />{p.active_on_discord_web && <span className="text-muted">desde la web</span>}
      {p.listening_to_spotify && p.spotify && <><img src="/img/spotify.png" alt="Spotify" className="h-5 w-auto rounded" /><span className="text-muted">{p.spotify.song}, {p.spotify.artist}</span></>}
    </span>
  );
}

// Puente que solo existe dentro del APK
type Native = { hasMediaAccess(): boolean; openMediaAccess(): void; nowPlaying(): string };
const native = () => (window as unknown as { Papupanas?: Native }).Papupanas;

export default function AppChat() {
  const [user, setUser] = useState<User | null>(null);
  const [people, setPeople] = useState<User[]>([]);
  const [chat, setChat] = useState<User | null>(FORUM);
  const [list, setList] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [login, setLogin] = useState({ name: "", email: "", password: "", birth: "" });
  const [mode, setMode] = useState<"" | "login" | "register">("");
  const [join, setJoin] = useState(false);
  const [sent, setSent] = useState(false);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [info, setInfo] = useState<{ notice: { body: string; drive: string }; discord: Record<string, string>; songs: Record<string, string> }>({ notice: { body: "", drive: "" }, discord: {}, songs: {} });
  const [share, setShare] = useState(false);
  const [inApk, setInApk] = useState(false);
  useEffect(() => { setInApk(!!native()); setShare(localStorage.getItem("spotify") === "si"); }, []);
  useEffect(() => {
    if (!share || !user?.id) return;
    const tick = () => fetch("/api/app", { method: "POST", body: JSON.stringify({ song: native()?.nowPlaying() ?? "" }) }).catch(() => {});
    tick();
    const t = setInterval(tick, 20000);
    return () => clearInterval(t);
  }, [share, user?.id]);
  const [presence, setPresence] = useState<Record<string, Presence>>({});
  const [form, setForm] = useState({ discordId: "", notice: "", drive: "" });

  const loadInfo = useCallback(async () => {
    const r = await fetch("/api/app");
    if (!r.ok) return;
    const d: typeof info = await r.json();
    setInfo(d);
    const entries = await Promise.all(Object.entries(d.discord).map(async ([id, discord]) => {
      const x = await fetch(`https://api.lanyard.rest/v1/users/${discord}`).then((y) => y.json()).catch(() => null);
      return [id, x?.data] as const;
    }));
    setPresence(Object.fromEntries(entries.filter((e) => e[1])));
  }, []);
  useEffect(() => { loadInfo(); const t = setInterval(loadInfo, 30000); return () => clearInterval(t); }, [loadInfo, user?.id]);
  const [recording, setRecording] = useState("");
  const [emojis, setEmojis] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const con = chat && chat.id !== "foro" ? chat.id : "";
  const actual = useRef(con);
  actual.current = con;
  const cache = useRef<Record<string, Msg[]>>({});
  const [loading, setLoading] = useState(true);
  const [secs, setSecs] = useState(0);
  const cam = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!recording) return setSecs(0);
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  useEffect(() => { if (recording === "video" && cam.current) cam.current.srcObject = rec.current?.stream ?? null; }, [recording]);

  const session = useCallback(async () => {
    const r = await fetch("/api/auth", { cache: "no-store" }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setUser(d.user); setPeople(d.people ?? []); setReady(true); }
    else setTimeout(session, 3000);
  }, []);
  const load = useCallback(async () => {
    const r = await fetch("/api/comments" + (con ? `?con=${con}` : ""));
    if (!r.ok) return;
    const d: Msg[] = (await r.json()).reverse();
    cache.current[con] = d;
    if (actual.current === con) { setList(d); setLoading(false); }
  }, [con]);
  useEffect(() => { session(); const t = setInterval(session, 30000); return () => clearInterval(t); }, [session]);
  useEffect(() => { if (!chat) return; setList(cache.current[con] ?? []); setLoading(!cache.current[con]); load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [chat, con, load]);

  async function post(url: string, body: object) {
    setNote("");
    try {
      const r = await fetch(url, { method: "POST", body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      setNote(d.message || d.error || (r.ok ? "" : "No se pudo completar."));
      return r.ok;
    } catch { setNote("Sin conexión."); return false; }
  }
  async function logout() {
    if (!leaving) return setLeaving(true);
    if (share) await post("/api/app", { song: "" });
    const r = await fetch("/api/auth", { method: "DELETE" }).catch(() => null);
    if (!r?.ok) return setNote("No se pudo cerrar la sesión. Revisa tu conexión.");
    localStorage.removeItem("spotify");
    cache.current = {};
    setShare(false); setList([]); setPeople([]); setUser(null); setChat(FORUM);
    setMode(""); setJoin(false); setLeaving(false); setText(""); setMedia(null); setNote("");
    setLogin({ name: "", email: "", password: "", birth: "" });
  }
  const salir = (
    <button type="button" className="text-sm text-red-300 underline" onClick={logout}>
      {!leaving ? "Cerrar sesión" : user?.guest ? "Perderás tus chats. Toca otra vez" : "Toca otra vez para salir"}
    </button>
  );
  async function record(video: boolean) {
    if (rec.current) return rec.current.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { width: 320 } : false });
      const r = new MediaRecorder(stream, { audioBitsPerSecond: 32000, videoBitsPerSecond: 220000 });
      const parts: Blob[] = [];
      const limit = setTimeout(() => r.state !== "inactive" && r.stop(), 60000);
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = async () => {
        clearTimeout(limit); stream.getTracks().forEach((t) => t.stop()); rec.current = null; setRecording("");
        setMedia(await read(new Blob(parts, { type: r.mimeType.split(";")[0] })));
      };
      rec.current = r; r.start(); setRecording(video ? "video" : "audio");
    } catch { setNote("Permite el micrófono o la cámara y toca otra vez."); }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if ((text.trim() || media) && await post("/api/comments", { message: text, media, to: con || null })) {
      setText(""); setMedia(null); setEmojis(false); load(); session();
    }
  }

  if (!ready) return <p className="p-6 text-center">Cargando…</p>;

  // Bienvenida: iniciar sesión, crear cuenta o entrar como anónimo temporal
  if (!user || join) return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 p-6 text-center">
      <img src="/img/creeper.png" alt="Creeper" className="mx-auto h-20 w-20 [image-rendering:pixelated]" />
      <h1 className="text-2xl">Papupanas</h1>
      {!mode && <>
        <button className="w-full rounded-full bg-grass py-3 font-bold text-ink" onClick={() => setMode("login")}>Iniciar sesión</button>
        <button className="w-full rounded-full border border-line py-3 font-bold" onClick={() => setMode("register")}>Crear cuenta</button>
        {!user && <button className="w-full rounded-full border border-line py-3 font-bold" onClick={() => post("/api/auth", { guest: true, email: "" }).then((ok) => { if (ok) session(); })}>Anónimo temporal (24 horas)</button>}
      </>}
      {mode && (
        <form className="space-y-2" onSubmit={async (e) => {
          e.preventDefault();
          if (await post("/api/auth", { ...login, register: mode === "register" })) {
            if (mode === "register") setSent(true); else { setJoin(false); setMode(""); session(); }
          }
        }}>
          {mode === "register" && <input className={field} placeholder="Nombre" value={login.name} onChange={(e) => setLogin({ ...login, name: e.target.value })} required />}
          <input className={field} type="email" placeholder="Correo" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} required />
          {mode === "register"
            ? <label className="block text-left text-sm">Fecha de nacimiento<input className={field} type="date" value={login.birth} onChange={(e) => setLogin({ ...login, birth: e.target.value })} required /></label>
            : <input className={field} type="password" placeholder="Contraseña" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} />}
          <button className="w-full rounded-full bg-grass py-3 font-bold text-ink">{mode === "register" ? "Enviar enlace" : "Entrar"}</button>
          {sent && <>
            <button type="button" className="w-full rounded-full border border-line py-3 font-bold" onClick={() => post("/api/verify", { resend: login.email })}>Reenviar enlace</button>
            <p className="text-muted text-sm">Abre el enlace, crea tu contraseña y vuelve aquí a iniciar sesión. Máximo 5 reenvíos por día.</p>
            <button type="button" className="text-sm underline" onClick={() => { setMode("login"); setSent(false); setNote(""); }}>Ya creé mi contraseña</button>
          </>}
        </form>
      )}
      {(mode || join) && <button className="text-sm underline" onClick={() => { setNote(""); setSent(false); if (mode) setMode(""); else setJoin(false); }}>Volver</button>}
      {note && <p role="status" className="text-sm text-amber-200">{note}</p>}
    </main>
  );

  if (!chat) return (
    <main className="mx-auto min-h-dvh max-w-2xl lg:max-w-4xl">
      <header className="flex items-center justify-between border-b border-line p-4">
        <h1 className="text-xl">Papupanas</h1>
        {salir}
        {user?.admin ? <a href="/admin" className="text-sm underline">Panel de administrador</a> : <span className="text-muted text-sm">{user?.name ?? "Anónimo"}</span>}
      </header>
      <nav className="grid grid-cols-2 border-b border-line">
        {([["Foro", FORUM], ["Chats", null]] as const).map(([label, value]) => (
          <button key={label} className={"py-3 font-bold " + ((chat as User | null)?.id === value?.id ? "border-b-2 border-grass text-grass" : "text-muted")} onClick={() => { setChat(value); setMedia(null); setNote(""); }}>{label}</button>
        ))}
      </nav>
      {people.map((p) => <button key={p.id} className={row} onClick={() => setChat(p)}><span className={round}>{p.name[0]?.toUpperCase()}</span><span>{p.name}<Badges p={presence[p.id]} />{info.songs[p.id] && <span className="flex items-center gap-1 text-xs"><img src="/img/spotify.png" alt="Spotify" className="h-5 w-auto rounded" /><span className="text-muted">{info.songs[p.id]}</span></span>}</span></button>)}
      {!people.length && <p className="text-muted p-4 text-sm">Aún no hay chats. Las personas que escriban en el foro aparecerán aquí.</p>}
      {inApk && (
        <div className="space-y-2 border-b border-line p-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={share} onChange={(e) => {
            const on = e.target.checked;
            if (on && !native()?.hasMediaAccess()) native()?.openMediaAccess();
            setShare(on); localStorage.setItem("spotify", on ? "si" : "no");
            if (!on) post("/api/app", { song: "" });
          }} />Compartir lo que escucho en Spotify</label>
          <p className="text-muted text-xs">Los demás usuarios verán la canción y el artista. Necesita el permiso «Acceso a notificaciones».</p>
        </div>
      )}
      {!user.guest && (
        <form className="space-y-2 p-4" onSubmit={async (e) => { e.preventDefault(); if (await post("/api/app", { discordId: form.discordId })) loadInfo(); }}>
          <p className="text-sm">Conectar Discord y Spotify <Badges p={presence[user.id]} /></p>
          <p className="text-muted text-xs">Únete a <a className="underline" href="https://discord.gg/lanyard">discord.gg/lanyard</a>, vincula Spotify en Discord y pega tu ID. Los usuarios del sitio verán tu estado y canción. Déjalo vacío y guarda para desconectar.</p>
          <input className={field} placeholder={info.discord[user.id] ?? "ID o enlace de tu perfil de Discord"} value={form.discordId} onChange={(e) => setForm({ ...form, discordId: e.target.value })} />
          <button className="w-full rounded-full border border-line py-2">Guardar</button>
        </form>
      )}
      {user?.guest && <p className="p-4 text-sm text-amber-200">Acceso temporal de 24 horas. <button className="underline" onClick={() => setJoin(true)}>Registrarme para conservar mis chats</button></p>}
      {note && <p role="status" className="px-4 text-sm text-amber-200">{note}</p>}
    </main>
  );

  return (
    <main className="mx-auto flex h-dvh max-w-2xl flex-col lg:max-w-4xl">
      {con ? (
        <header className="flex items-center gap-3 border-b border-line p-3">
          <button className={round} aria-label="Volver" onClick={() => { setChat(null); setMedia(null); setNote(""); }}>←</button>
          <span><strong>{chat.name}</strong><Badges p={presence[con]} />{info.songs[con] && <span className="flex items-center gap-1 text-xs"><img src="/img/spotify.png" alt="Spotify" className="h-5 w-auto rounded" /><span className="text-muted">{info.songs[con]}</span></span>}</span>
        </header>
      ) : (
        <>
      <nav className="grid grid-cols-2 border-b border-line">
        {([["Foro", FORUM], ["Chats", null]] as const).map(([label, value]) => (
          <button key={label} className={"py-3 font-bold " + ((chat as User | null)?.id === value?.id ? "border-b-2 border-grass text-grass" : "text-muted")} onClick={() => { setChat(value); setMedia(null); setNote(""); }}>{label}</button>
        ))}
      </nav>
          <div className="space-y-1 border-b border-line bg-[#14201a] px-4 py-2 text-sm">
            <p>{info.notice.body || "La hora de apertura del servidor se anunciará aquí."}</p>
            <p className="flex flex-wrap gap-3">
              {salir}
              {info.notice.drive && <a className="text-grass underline" href={info.notice.drive}>Archivos en Drive</a>}
              <a className="underline" href="/">Qué va a pasar: web oficial</a>
              {user.admin && <a className="underline" href="/admin">Panel de administrador</a>}
            </p>
            {user.admin && (
              <details><summary>Editar aviso</summary>
                <form className="space-y-2 pt-2" onSubmit={async (e) => { e.preventDefault(); if (await post("/api/app", { notice: form.notice, drive: form.drive })) loadInfo(); }}>
                  <input className={field} placeholder="Aviso y hora de apertura" value={form.notice} onChange={(e) => setForm({ ...form, notice: e.target.value })} required />
                  <input className={field} placeholder="Enlace de Drive (opcional)" value={form.drive} onChange={(e) => setForm({ ...form, drive: e.target.value })} />
                  <button className="rounded-full border border-line px-4 py-1">Publicar</button>
                </form>
              </details>
            )}
          </div>
        </>
      )}
      {user.guest && con && <p className="border-b border-line bg-amber-900/30 px-3 py-2 text-xs text-amber-200">Este chat se eliminará en 24 horas. Si no te registras, toda tu conversación con esta persona se perderá. <button className="underline" onClick={() => { setChat(null); setJoin(true); }}>Registrarme</button></p>}
      {/* column-reverse mantiene la vista en el mensaje más reciente */}
      <div className="flex flex-1 flex-col-reverse overflow-y-auto p-3">
        <div className="space-y-2">
          {!list.length && <p className="text-muted text-center text-sm">{loading ? "Cargando mensajes…" : "Aún no hay mensajes."}</p>}
          {list.map((m) => {
            const src = `/api/comments/${m.id}/image`;
            return (
              <div key={m.id} className={"w-fit max-w-[80%] rounded-2xl px-3 py-2 " + (m.mine ? "ml-auto bg-[#1f4d2b]" : "bg-[#1b221e]")}>
                {!m.mine && !con && <p className="text-grass text-xs">{m.name}{m.admin && " · Administrador"}</p>}
                <p className="whitespace-pre-wrap break-words">{m.message}</p>
                {m.kind === "image" && <img src={src} alt="Imagen" className="max-h-64 rounded-lg" />}
                {m.kind === "audio" && <audio src={src} controls preload="metadata" />}
                {m.kind === "video" && <video src={src} controls playsInline className="max-h-64 rounded-lg" />}
                <p className="text-muted text-right text-[10px]">{new Date(m.createdAt).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })}</p>
              </div>
            );
          })}
        </div>
      </div>
      {note && <p role="status" className="px-3 text-sm text-amber-200">{note}</p>}
      {recording && (
        <div className="space-y-2 px-3 py-2">
          {recording === "video" && <video ref={cam} autoPlay muted playsInline className="max-h-48 rounded-lg" />}
          <p className="flex items-center gap-2 text-sm"><span className="h-3 w-3 animate-pulse rounded-full bg-red-500" />{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
            <span className="flex h-5 items-center gap-1">{[8, 16, 12, 20, 10, 18, 9, 14].map((h, i) => <span key={i} className="w-1 animate-pulse rounded bg-grass" style={{ height: h, animationDelay: `${i * 120}ms` }} />)}</span></p>
        </div>
      )}
      {media && (
        <div className="space-y-1 px-3 py-2 text-sm">
          {media.startsWith("data:image") && <img src={media} alt="Vista previa" className="max-h-48 rounded-lg" />}
          {media.startsWith("data:audio") && <audio src={media} controls />}
          {media.startsWith("data:video") && <video src={media} controls playsInline className="max-h-48 rounded-lg" />}
          <button type="button" className="underline" onClick={() => setMedia(null)}>Quitar</button>
        </div>
      )}
      {emojis && <div className="flex flex-wrap gap-3 px-3 text-2xl">{["😀","😂","😍","😎","😢","😡","👍","🙏","🔥","🎉","❤️","⛏️"].map((x) => <button key={x} onClick={() => setText((t) => t + x)}>{x}</button>)}</div>}
      <form onSubmit={send} className="flex flex-wrap items-center gap-2 border-t border-line p-2">
        <button type="button" className={round} aria-label="Emojis" onClick={() => setEmojis(!emojis)}>🙂</button>
        <input className="min-w-0 flex-1 rounded-full border border-line bg-ink px-4 py-2" placeholder="Mensaje" value={text} onChange={(e) => setText(e.target.value)} />
        <label className={round + " cursor-pointer"} aria-label="Abrir galería">
          <img src="/img/galeria.png" alt="" className="h-6 w-6 rounded" />
          <input type="file" hidden accept="image/*,video/mp4,video/webm" onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = "";
            if (!f) return;
            if (f.type.startsWith("image") && f.type !== "image/gif") {
              const img = await createImageBitmap(f);
              const k = Math.min(1, 1280 / Math.max(img.width, img.height));
              const c = document.createElement("canvas");
              c.width = img.width * k; c.height = img.height * k;
              c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
              return setMedia(c.toDataURL("image/jpeg", 0.8));
            }
            if (f.size > 3 * 1024 * 1024) return setNote("El archivo pesa más de 3 MB. Prueba uno más corto.");
            if (f.type.startsWith("video")) {
              const v = document.createElement("video");
              v.preload = "metadata"; v.src = URL.createObjectURL(f);
              await new Promise((ok) => { v.onloadedmetadata = ok; v.onerror = ok; });
              if (!(v.duration <= 61)) return setNote("Máximo 1 minuto.");
            }
            setMedia(await read(f));
          }} />
        </label>
        {["audio", "video"].map((k) => <button key={k} type="button" className={round} disabled={!!recording && recording !== k} onClick={() => record(k === "video")}>{recording === k ? "■" : k === "audio" ? "🎙" : "🎥"}</button>)}
        <button className={round + " bg-grass text-ink"} aria-label="Enviar" disabled={!!recording}>➤</button>
      </form>
    </main>
  );
}
