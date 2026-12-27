"use client";
import { every } from "@/lib/every";
import { Gif, GifPicker, GifStudio } from "@/components/Gifs";
import ServerStatus from "@/components/ServerStatus";
import { DRIVE } from "@/lib/info";
// Vista de chat minimalista que usa la app Android; comparte servidor y cuentas con la web
import { useCallback, useEffect, useRef, useState } from "react";
type Msg = { id: string; name: string; message: string; kind: string; createdAt: string; userId?: string | null; mine: boolean; admin: boolean };
type User = { id: string; name: string; admin?: boolean; guest?: boolean; photo?: string | null; color?: string | null; links?: Record<string, string> | null; friends?: string[]; added?: boolean };
const SITES = ["Discord", "Facebook", "Instagram", "X"];

const Face = ({ u, big }: { u: User; big?: boolean }) => {
  const size = (big ? "h-28 w-28 text-4xl" : "h-12 w-12 text-lg") + " shrink-0 rounded-full";
  return u.photo ? <img src={u.photo} alt="" className={size + " object-cover"} /> : <span className={size + " grid place-items-center border border-line bg-[#1b221e]"}>{u.name[0]?.toUpperCase()}</span>;
};
const read = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
const field = "w-full rounded-full border border-line bg-ink px-4 py-2";
const round = "grid h-10 min-w-10 place-items-center rounded-full border border-line px-2 text-sm";

const ICONS = {
  sticker: "M14 3H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h10a4 4 0 0 0 4-4v-7zM14 3c0 5 2 7 7 7M8 14c2 3 6 3 8 0M8.5 9h.01",
  clip: "M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v3",
  send: "M4 4l17 8-17 8 3-8zM7 12h8",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  image: "M4 5h16v14H4zM4 16l5-5 5 5 2-2 4 4M15 9h.01",
  flip: "M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4",
};
const Icon = ({ n }: { n: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[n]} /></svg>;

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
  const [requests, setRequests] = useState<User[]>([]);
  const [friendsTab, setFriendsTab] = useState(false);
  const [asking, setAsking] = useState(false);
  const [profile, setProfile] = useState<User | null>(null);
  const press = useRef({ timer: 0, x: 0, y: 0, fired: false });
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
  const [perfil, setPerfil] = useState(false);
  const [gifs, setGifs] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [links, setLinks] = useState<Record<string, string> | null>(null);
  const touch = useRef({ x: 0, y: 0 });
  const [info, setInfo] = useState<{ notice: { body: string; drive: string }; discord: Record<string, string>; songs: Record<string, string> }>({ notice: { body: "", drive: "" }, discord: {}, songs: {} });
  const [share, setShare] = useState(false);
  const [inApk, setInApk] = useState(false);
  useEffect(() => { setInApk(!!native()); setShare(localStorage.getItem("spotify") === "si"); }, []);
  useEffect(() => {
    if (!share || !user?.id) return;
    const tick = () => fetch("/api/app", { method: "POST", body: JSON.stringify({ song: native()?.nowPlaying() ?? "" }) }).catch(() => {});
    tick();
    const t = setInterval(tick, 60000); // sigue con la pantalla apagada para compartir la canción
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
  useEffect(() => { loadInfo(); return every(loadInfo, 60000); }, [loadInfo, user?.id]);
  const [recording, setRecording] = useState("");
  const [emojis, setEmojis] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const con = chat && chat.id !== "foro" ? chat.id : "";
  const actual = useRef(con);
  actual.current = con;
  const cache = useRef<Record<string, Msg[]>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const pending = useRef("");
  const [secs, setSecs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [attach, setAttach] = useState(false);
  const [camera, setCamera] = useState<{ video: boolean; front: boolean } | null>(null);
  const after = useRef<"preview" | "send" | "drop">("preview");
  const cam = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!recording) return setSecs(0);
    if (paused) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording, paused]);
  // Vista en vivo de la cámara
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null, closed = false;
    navigator.mediaDevices.getUserMedia({ audio: camera.video, video: { facingMode: camera.front ? "user" : "environment", width: { ideal: camera.video ? 480 : 1280 } } })
      .then((x) => { if (closed) return x.getTracks().forEach((t) => t.stop()); stream = x; if (cam.current) cam.current.srcObject = x; })
      .catch(() => { setCamera(null); setNote("Permite la cámara y el micrófono y toca otra vez."); });
    return () => { closed = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [camera]);

  const retry = useRef(0);
  const session = useCallback(async () => {
    clearTimeout(retry.current); // un solo reintento pendiente a la vez
    const r = await fetch("/api/auth", { cache: "no-store", signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setUser(d.user); setPeople(d.people ?? []); setRequests(d.requests ?? []); setReady(true); if (d.user) localStorage.setItem("sesion", JSON.stringify(d)); else localStorage.removeItem("sesion"); }
    else retry.current = window.setTimeout(session, 10000);
  }, []);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem("sesion") ?? "null");
      if (d?.user) { setUser(d.user); setPeople(d.people ?? []); setRequests(d.requests ?? []); setReady(true); }
    } catch {}
  }, []);
  const load = useCallback(async () => {
    const key = con || "foro";
    if (pending.current === key) return;
    pending.current = key;
    try {
      const r = await fetch("/api/comments" + (con ? `?con=${con}` : ""), { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error();
      const d: Msg[] = (await r.json()).reverse();
      cache.current[con] = d;
      if (actual.current === con) { setList(d); setLoading(false); setFailed(false); }
    } catch { if (actual.current === con) setFailed(true); }
    finally { if (pending.current === key) pending.current = ""; }
  }, [con]);
  useEffect(() => { session(); const stop = every(session, 60000); return () => { stop(); clearTimeout(retry.current); }; }, [session]);
  useEffect(() => { if (!chat) return; setFailed(false); setList(cache.current[con] ?? []); setLoading(!cache.current[con]); load(); return every(load, 8000); }, [chat, con, load]);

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
    localStorage.removeItem("spotify"); localStorage.removeItem("sesion");
    cache.current = {};
    setShare(false); setList([]); setPeople([]); setRequests([]); setProfile(null); setFriendsTab(false); setUser(null); setChat(FORUM);
    setMode(""); setJoin(false); setLeaving(false); setPerfil(false); setMenu(false); setLinks(null); setText(""); setMedia(null); setNote("");
    setLogin({ name: "", email: "", password: "", birth: "" });
  }
  const salir = (
    <button type="button" className="text-sm text-red-300 underline" onClick={logout}>
      {!leaving ? "Cerrar sesión" : user?.guest ? "Perderás tus chats. Toca otra vez" : "Toca otra vez para salir"}
    </button>
  );
  async function saveProfile(photo: string | null | undefined) {
    const r = await fetch("/api/auth", { method: "PUT", body: JSON.stringify({ color: user?.color, links: links ?? user?.links ?? {}, photo }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setNote(r?.ok ? "Perfil guardado." : d?.error ?? "No se pudo guardar.");
    if (r?.ok) { setLinks(null); session(); }
  }
  async function newPhoto(f?: File) {
    if (!f) return;
    const img = await createImageBitmap(f);
    const side = Math.min(img.width, img.height);
    const c = document.createElement("canvas");
    c.width = c.height = 240;
    c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
    saveProfile(c.toDataURL("image/jpeg", 0.8));
  }
  const tab = chat?.id === "foro" ? 0 : chat ? 1 : friendsTab ? 2 : gifs ? 3 : perfil ? 4 : 1;
  function go(i: number) {
    if (rec.current) stop("drop");
    setAttach(false); setEmojis(false); setChat(i === 0 ? FORUM : null); setPerfil(i === 4); setGifs(i === 3); setFriendsTab(i === 2); setProfile(null); setCamera(null);
    setMenu(false); setLeaving(false); setMedia(null); setNote("");
  }
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => { touch.current = { x: (e.target as HTMLElement).closest("input,video,audio") ? NaN : e.touches[0].clientX, y: e.touches[0].clientY }; },
    onTouchEnd: (e: React.TouchEvent) => {
      const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y;
      if (!con && !recording && Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) go(Math.max(0, Math.min(4, tab + (dx < 0 ? 1 : -1))));
    },
  };
  const top = (<>
    <header className="relative flex items-center justify-between px-4 py-3">
      <h1 className="flex items-center gap-2 text-xl font-bold"><img src="/img/creeper.png" alt="" className="h-8 w-8" />Los Panas</h1>
      <button type="button" aria-label="Menú" className="px-3 text-2xl" onClick={() => { setMenu(!menu); setLeaving(false); }}>⋮</button>
      {menu && (
        <div className="absolute right-3 top-12 z-20 flex w-60 flex-col items-start gap-4 rounded-xl border border-line bg-[#1b221e] p-4">
          <a href="/">Sitio web</a>
          {user?.admin && <a href="/admin">Panel de administrador</a>}
          {salir}
        </div>
      )}
    </header>
    <ServerStatus className="border-b border-line px-4 pb-2" />
  </>);
  const bottom = (
    <nav className="grid grid-cols-5 border-t border-line">
      {["Foro", "Chats", "Amigos", "GIF", "Perfil"].map((label, i) => <button type="button" key={label} className={"py-4 text-sm font-bold " + (tab === i ? "text-grass" : "text-muted")} onClick={() => go(i)}>{label}{i === 2 && requests.length > 0 && ` (${requests.length})`}</button>)}
    </nav>
  );
  // Flecha del teléfono: primero cierra el perfil o la cámara, y luego vuelve al Foro
  const layer = !!profile || !!camera;
  const depth = (tab !== 0 ? 1 : 0) + (layer ? 1 : 0);
  const back = useRef({ depth, layer, go });
  back.current = { depth, layer, go };
  useEffect(() => {
    const current: number = history.state?.panas ?? 0;
    for (let i = current + 1; i <= depth; i++) history.pushState({ ...history.state, panas: i }, "");
    if (depth < current) history.go(depth - current);
  }, [depth]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const target: number = e.state?.panas ?? 0;
      const now = back.current;
      if (target >= now.depth) return;
      if (now.layer) { if (rec.current) stop("drop"); setProfile(null); setCamera(null); }
      if (target === 0) now.go(0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function openProfile(p: User) {
    if (p.id === user?.id) return go(4);
    setEmojis(false); setAttach(false); setProfile(p);
  }
  // Mantener presionado abre el perfil
  const cancel = () => clearTimeout(press.current.timer);
  const hold = (p: User | null) => ({
    onTouchStart: (e: React.TouchEvent) => {
      cancel(); press.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, fired: false, timer: window.setTimeout(() => { if (p) { press.current.fired = true; openProfile(p); } }, 500) };
    },
    onTouchMove: (e: React.TouchEvent) => { if (Math.hypot(e.touches[0].clientX - press.current.x, e.touches[0].clientY - press.current.y) > 10) cancel(); },
    onTouchEnd: cancel,
    onTouchCancel: cancel,
    onContextMenu: (e: React.MouseEvent) => { if (p) { e.preventDefault(); cancel(); openProfile(p); } },
    onClickCapture: (e: React.MouseEvent) => { if (press.current.fired) { press.current.fired = false; e.preventDefault(); e.stopPropagation(); } },
  });
  const find = (id: string, name: string): User => people.find((p) => p.id === id) ?? requests.find((p) => p.id === id) ?? { id, name };
  async function friendship(body: object) {
    const r = await fetch("/api/auth", { method: "PUT", body: JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) return setNote("No se pudo completar. Revisa tu conexión.");
    setNote(""); session();
  }
  const mine = (id: string) => !!user?.friends?.includes(id);
  const asked = (id: string) => requests.some((r) => r.id === id);
  const friendButtons = (p: User) => user?.guest || p.guest ? null : asked(p.id) ? (
    <span className="flex gap-2">
      <button type="button" className="rounded-full bg-grass px-4 py-2 text-sm font-bold text-ink" onClick={() => friendship({ friend: p.id })}>Aceptar</button>
      <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => friendship({ reject: p.id })}>Rechazar</button>
    </span>
  ) : (
    <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => friendship({ friend: p.id })}>
      {!mine(p.id) ? "Agregar" : p.added ? "Quitar de amigos" : "Cancelar solicitud"}
    </button>
  );
  const person = (p: User) => (
    <li key={p.id} className="flex select-none items-center gap-3 px-4 py-2" {...hold(p)}>
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => openProfile(p)}><Face u={p} /><span className="truncate font-bold">{p.name}</span></button>
      {friendButtons(p)}
    </li>
  );
  const shown = profile && { ...profile, ...find(profile.id, profile.name) };
  const sheet = shown && (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-ink p-4" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
      <button type="button" className={round} aria-label="Cerrar perfil" onClick={() => setProfile(null)}>←</button>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-center">
        <Face u={shown} big />
        <strong className="text-2xl">{shown.name}</strong>
        {shown.guest && <p className="text-muted text-sm">Cuenta temporal</p>}
        <Badges p={presence[shown.id]} />
        {info.songs[shown.id] && <p className="text-muted text-sm">Spotify: {info.songs[shown.id]}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          {Object.entries(shown.links ?? {}).map(([k, v]) => <a key={k} href={v} className="rounded-full border border-line px-4 py-2">{k}</a>)}
          {!Object.keys(shown.links ?? {}).length && <p className="text-muted text-sm">Sin enlaces todavía.</p>}
        </div>
        {friendButtons(shown)}
        <button type="button" className="w-full rounded-full bg-grass py-3 font-bold text-ink" onClick={() => { go(1); setChat(shown); }}>Enviar mensaje</button>
        {note && <p role="status" className="text-sm text-amber-200">{note}</p>}
      </div>
    </div>
  );
  const friends = people.filter((p) => mine(p.id) && p.added);
  const others = people.filter((p) => !(mine(p.id) && p.added) && !asked(p.id) && !p.guest && p.name.toLowerCase().includes(search.toLowerCase()));
  const amigos = (
    <div>
      <h2 className="px-4 text-3xl font-bold">Amigos</h2>
      {user?.guest ? <p className="text-muted p-4 text-sm">Regístrate para añadir amigos.</p> : <>
        <div className="grid grid-cols-2 gap-2 p-4">
          {["Mis amigos", `Solicitudes (${requests.length})`].map((label, i) => <button type="button" key={i} className={"rounded-full border border-line py-2 " + (asking === (i === 1) ? "bg-grass font-bold text-ink" : "")} onClick={() => setAsking(i === 1)}>{label}</button>)}
        </div>
        {asking ? <>
          <ul>{requests.map(person)}</ul>
          {!requests.length && <p className="text-muted px-4 text-sm">No tienes solicitudes.</p>}
        </> : <>
          <ul>{friends.map(person)}</ul>
          {!friends.length && <p className="text-muted px-4 text-sm">Todavía no tienes amigos añadidos.</p>}
          <h3 className="px-4 pt-4 font-bold">Añadir personas</h3>
          <div className="px-4 py-2"><input className={field} placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <ul>{others.map(person)}</ul>
          {!others.length && <p className="text-muted px-4 text-sm">No hay más personas por ahora.</p>}
        </>}
      </>}
    </div>
  );
  async function record(stream: MediaStream, kind: "audio" | "video") {
    const r = new MediaRecorder(stream, { audioBitsPerSecond: 32000, videoBitsPerSecond: 220000 });
    const parts: Blob[] = [];
    let left = 600;
    const limit = setInterval(() => { if (r.state === "recording" && --left <= 0) r.stop(); }, 100);
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = async () => {
      clearInterval(limit); stream.getTracks().forEach((t) => t.stop()); rec.current = null;
      setRecording(""); setPaused(false); setCamera(null);
      if (after.current === "drop") return;
      const data = await read(new Blob(parts, { type: r.mimeType.split(";")[0] }));
      if (after.current === "send") deliver(data); else setMedia(data);
    };
    after.current = "preview"; rec.current = r; r.start(); setRecording(kind);
  }
  async function voice() {
    setEmojis(false); setAttach(false); setNote("");
    try { record(await navigator.mediaDevices.getUserMedia({ audio: true }), "audio"); }
    catch { setNote("Permite el micrófono y toca otra vez."); }
  }
  const stop = (next: "preview" | "send" | "drop") => { after.current = next; rec.current?.stop(); };
  function shutter() {
    const v = cam.current;
    if (!v?.srcObject) return;
    if (camera?.video) return rec.current ? stop("preview") : void record(v.srcObject as MediaStream, "video");
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = v.videoWidth * k; c.height = v.videoHeight * k;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    setMedia(c.toDataURL("image/jpeg", 0.8)); setCamera(null);
  }
  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    setAttach(false); setCamera(null); setNote("");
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
  }
  const gallery = <input type="file" hidden accept="image/*,video/mp4,video/webm" onChange={pickFile} />;
  // Si "con" cambió mientras se grababa, el audio no se envía a otro chat
  async function deliver(file: string | null) {
    if (actual.current !== con) return;
    if ((text.trim() || file) && await post("/api/comments", { message: text, media: file, to: con || null })) {
      setText(""); setMedia(null); setEmojis(false); load(); session();
    }
  }
  function send(e: React.FormEvent) { e.preventDefault(); deliver(media); }

  if (!ready) return <p className="p-6 text-center">Cargando… <button type="button" className="underline" onClick={() => location.reload()}>Reintentar</button></p>;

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
    <main className="mx-auto flex h-dvh max-w-2xl flex-col lg:max-w-4xl" {...swipe}>
      {top}
      <div className="flex-1 overflow-y-auto">
        {friendsTab ? amigos : gifs ? <GifStudio /> : !perfil ? <>
          <h2 className="px-4 text-3xl font-bold">Chats</h2>
          <div className="p-4"><input className={field} placeholder="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          {people.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())).map((p) => (
            <button key={p.id} className="flex w-full select-none items-center gap-3 px-4 py-3 text-left" onClick={() => setChat(p)} {...hold(p)}>
              <Face u={p} />
              <span><span className="block font-bold">{p.name}</span><Badges p={presence[p.id]} />{info.songs[p.id] && <span className="text-muted block text-xs">Spotify: {info.songs[p.id]}</span>}</span>
            </button>
          ))}
          {!people.length && <p className="text-muted px-4 text-sm">Aún no hay chats. Las personas que escriban en el foro aparecerán aquí.</p>}
        </> : (
          <div className="space-y-4 p-4">
            <h2 className="text-3xl font-bold">Tu perfil</h2>
            <div className="flex flex-col items-center gap-2">
              <Face u={user} big />
              <strong className="text-2xl">{user.name}</strong>
              <Badges p={presence[user.id]} />
              {!user.guest && <label className="text-grass cursor-pointer underline">Cambiar foto<input type="file" accept="image/*" hidden onChange={(e) => { newPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>}
            </div>
            {!user.guest ? <>
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); saveProfile(user.photo); }}>
                <h3 className="font-bold">Tus enlaces</h3>
                {SITES.map((site) => <input key={site} className={field} placeholder={"Enlace de " + site} value={(links ?? user.links ?? {})[site] ?? ""} onChange={(e) => setLinks({ ...(links ?? user.links ?? {}), [site]: e.target.value })} />)}
                <button className="w-full rounded-full bg-grass py-2 font-bold text-ink">Guardar enlaces</button>
              </form>
              <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await post("/api/app", { discordId: form.discordId })) loadInfo(); }}>
                <h3 className="font-bold">Estado de Discord</h3>
                <p className="text-muted text-xs">Únete a <a className="underline" href="https://discord.gg/lanyard">discord.gg/lanyard</a> y pega tu ID. Vacío para desconectar.</p>
                <input className={field} placeholder={info.discord[user.id] ?? "ID o enlace de tu perfil de Discord"} value={form.discordId} onChange={(e) => setForm({ ...form, discordId: e.target.value })} />
                <button className="w-full rounded-full border border-line py-2">Guardar Discord</button>
              </form>
            </> : <p className="text-sm text-amber-200">Acceso temporal de 24 horas. <button className="underline" onClick={() => setJoin(true)}>Registrarme para conservar mis chats</button></p>}
            {inApk && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={share} onChange={(e) => {
                const on = e.target.checked;
                if (on && !native()?.hasMediaAccess()) native()?.openMediaAccess();
                setShare(on); localStorage.setItem("spotify", on ? "si" : "no");
                if (!on) post("/api/app", { song: "" });
              }} />Compartir lo que escucho en Spotify</label>
            )}
            <div className="border-t border-line pt-4 text-center">{salir}</div>
          </div>
        )}
      </div>
      {note && <p role="status" className="px-4 text-sm text-amber-200">{note}</p>}
      {bottom}
      {sheet}
    </main>
  );

  return (
    <main className="mx-auto flex h-dvh max-w-2xl flex-col lg:max-w-4xl" {...swipe}>
      {con ? (
        <header className="flex select-none items-center gap-3 border-b border-line p-3" {...hold(chat)}>
          <button className={round} aria-label="Volver" onClick={() => go(1)}>←</button>
          <button type="button" aria-label="Ver perfil" onClick={() => openProfile(chat)}><Face u={chat} /></button>
          <span><strong>{chat.name}</strong><Badges p={presence[con]} />
            {info.songs[con] && <span className="text-muted block text-xs">Spotify: {info.songs[con]}</span>}
            <span className="flex gap-3 text-xs">{Object.entries(chat.links ?? {}).map(([k, v]) => <a key={k} href={v} className="text-grass underline">{k}</a>)}</span></span>
        </header>
      ) : (
        <>
          {top}
          <h2 className="px-4 pb-2 text-3xl font-bold">Foro</h2>
          <div className="space-y-1 border-b border-line bg-[#14201a] px-4 py-2 text-sm">
            <p>{info.notice.body || "La hora de apertura del servidor se anunciará aquí."}</p>
            {/* El enlace anterior guardado en la base se sustituye por el nuevo */}
            <a className="text-grass underline" href={!info.notice.drive || info.notice.drive.includes("1P6OR-Y_fRU69Ov1TB2Up1fT-3crvScEZ") ? DRIVE : info.notice.drive}>Archivos en Drive</a>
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
          {!list.length && <p className="text-muted text-center text-sm">{failed ? <>El servidor no respondió. <button type="button" className="underline" onClick={() => { setFailed(false); load(); }}>Reintentar</button></> : loading ? "Cargando mensajes…" : "Aún no hay mensajes."}</p>}
          {list.map((m) => {
            const src = `/api/comments/${m.id}/image`;
            return (
              <div key={m.id} {...hold(!con && !m.mine && m.userId ? find(m.userId, m.name) : null)} className={(!con && !m.mine ? "select-none " : "") + "w-fit max-w-[80%] rounded-2xl px-3 py-2 " + (m.mine ? "ml-auto bg-[#1f4d2b]" : "bg-[#1b221e]")}>
                {!m.mine && !con && <p className="text-grass text-xs" onClick={() => m.userId && openProfile(find(m.userId, m.name))}>{m.name}{m.admin && " · Administrador"}</p>}
                {m.message.startsWith("[gif:") ? <Gif id={m.message.slice(5, -1)} /> : <p className="whitespace-pre-wrap break-words">{m.message}</p>}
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
      {media && (
        <div className="space-y-1 px-3 py-2 text-sm">
          {media.startsWith("data:image") && <img src={media} alt="Vista previa" className="max-h-48 rounded-lg" />}
          {media.startsWith("data:audio") && <audio src={media} controls />}
          {media.startsWith("data:video") && <video src={media} controls playsInline className="max-h-48 rounded-lg" />}
          <button type="button" className="underline" onClick={() => setMedia(null)}>Quitar</button>
        </div>
      )}
      {emojis && <GifPicker onEmoji={(x) => setText((t) => t + x)} onGif={async (id) => { if (await post("/api/comments", { message: `[gif:${id}]`, to: con || null })) { setEmojis(false); load(); session(); } }} />}
      {attach && (
        <div className="mx-2 mb-1 flex justify-around rounded-2xl bg-[#1f2622] p-4 text-xs">
          <label className="flex cursor-pointer flex-col items-center gap-1"><Icon n="image" />Galería{gallery}</label>
          <button type="button" className="flex flex-col items-center gap-1" onClick={() => { setAttach(false); setCamera({ video: false, front: false }); }}><Icon n="camera" />Cámara</button>
        </div>
      )}
      {recording === "audio" ? (
        <div className="space-y-3 bg-[#1f2622] p-3">
          <p className="flex items-center gap-3"><span className="h-3 w-3 rounded-full bg-red-500" />{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
            <span className="flex h-6 flex-1 items-center justify-end gap-1">{Array.from({ length: 24 }, (_, i) => <span key={i} className={"w-1 rounded bg-neutral-400 " + (paused ? "" : "animate-pulse")} style={{ height: 6 + ((i * 7) % 18), animationDelay: `${i * 90}ms` }} />)}</span></p>
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Borrar audio" className="p-2 text-red-400" onClick={() => stop("drop")}><Icon n="trash" /></button>
            <button type="button" className="rounded-full border border-line px-8 py-2" onClick={() => { if (paused) rec.current?.resume(); else rec.current?.pause(); setPaused(!paused); }}>{paused ? "Seguir" : "❚❚ Pausar"}</button>
            <button type="button" aria-label="Enviar audio" className="grid h-12 w-12 place-items-center rounded-full bg-grass text-ink" onClick={() => stop("send")}><Icon n="send" /></button>
          </div>
        </div>
      ) : (
        <form onSubmit={send} className="flex items-center gap-2 p-2">
          <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full bg-[#1f2622] px-2 text-white">
            <button type="button" className="p-2" aria-label="Emojis" onClick={() => { setEmojis(!emojis); setAttach(false); }}><Icon n="sticker" /></button>
            <input className="min-w-0 flex-1 bg-transparent py-3 outline-none" placeholder="Mensaje" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="button" className="p-2" aria-label="Adjuntar" onClick={() => { setAttach(!attach); setEmojis(false); }}><Icon n="clip" /></button>
            {!text && <button type="button" className="p-2" aria-label="Cámara" onClick={() => setCamera({ video: false, front: false })}><Icon n="camera" /></button>}
          </div>
          {text.trim() || media
            ? <button key="enviar" className="grid h-12 w-12 place-items-center rounded-full bg-grass text-ink" aria-label="Enviar"><Icon n="send" /></button>
            : <button key="voz" type="button" className="grid h-12 w-12 place-items-center rounded-full bg-grass text-ink" aria-label="Grabar audio" onClick={voice}><Icon n="mic" /></button>}
        </form>
      )}
      {camera && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
          <button type="button" className="self-start p-4 text-2xl" aria-label="Cerrar cámara" onClick={() => { if (rec.current) stop("drop"); setCamera(null); }}>✕</button>
          <video ref={cam} autoPlay muted playsInline className="min-h-0 flex-1 object-contain" />
          {recording && <p className="text-center text-red-400">● {secs} s / 60</p>}
          <div className="flex items-center justify-around p-4">
            <label className="cursor-pointer p-3" aria-label="Galería"><Icon n="image" />{gallery}</label>
            <button type="button" aria-label="Capturar" onClick={shutter} className={"h-20 w-20 rounded-full border-4 border-white " + (camera.video ? "bg-red-600" : "bg-white/80")} />
            <button type="button" className="p-3" aria-label="Cambiar cámara" disabled={!!recording} onClick={() => setCamera({ ...camera, front: !camera.front })}><Icon n="flip" /></button>
          </div>
          <div className="flex justify-center gap-8 pb-6">
            {["Video", "Foto"].map((m) => <button type="button" key={m} disabled={!!recording} className={(m === "Video") === camera.video ? "font-bold" : "opacity-60"} onClick={() => setCamera({ ...camera, video: m === "Video" })}>{m}</button>)}
          </div>
        </div>
      )}
      {!con && bottom}
      {sheet}
    </main>
  );
}
