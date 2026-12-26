"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export const AVISO = "GIF temporales: se borran en 2 días para no colapsar el servidor.";
const EMOJIS = ["😀","😂","😍","😎","😢","😡","👍","🙏","🔥","🎉","❤️","⛏️"];
type Item = { id: string; sound: boolean };
type Data = { image: string; audio: string | null };
const seen = new Map<string, Data>();

// Mientras un sonido está sonando, tocarlo otra vez no lo repite encima
const playing = new Set<string>();
function play(id: string, src: string) {
  if (playing.has(id)) return;
  playing.add(id);
  const a = new Audio(src);
  const free = () => { playing.delete(id); };
  a.onended = a.onerror = a.onpause = free;
  a.play().catch(free);
}

export function Gif({ id, small, onPick }: { id: string; small?: boolean; onPick?: () => void }) {
  const [g, setG] = useState<Data | null | undefined>(seen.get(id));
  useEffect(() => {
    if (seen.has(id)) return;
    fetch("/api/gifs?id=" + id).then(async (r) => {
      if (r.status === 404) { seen.delete(id); return setG(null); }
      if (r.ok) { const d = await r.json(); seen.set(id, d); setG(d); }
    }).catch(() => {});
  }, [id]);
  if (g === null) return <span className="text-muted text-sm italic">GIF no disponible</span>;
  if (!g) return <span className="text-muted text-sm">Cargando GIF…</span>;
  return (
    <button type="button" className="relative block" onClick={() => (onPick ? onPick() : g.audio && play(id, g.audio))}>
      <img src={g.image} alt="Imagen dañada: crea el GIF otra vez" className={small ? "h-20 w-20 rounded-lg object-cover" : "h-40 w-40 rounded-lg"} />
      {g.audio && <span className="absolute bottom-1 right-1 rounded-full bg-black/70 px-1 text-xs">🔊</span>}
    </button>
  );
}

function useMine() {
  const [items, setItems] = useState<Item[]>([]);
  const reload = useCallback(() => { fetch("/api/gifs").then((r) => r.json()).then(setItems).catch(() => {}); }, []);
  useEffect(reload, [reload]);
  return { items, reload };
}

export function GifPicker({ onEmoji, onGif }: { onEmoji: (e: string) => void; onGif: (id: string) => void }) {
  const [tab, setTab] = useState(0);
  const { items } = useMine();
  const list = items.filter((i) => i.sound === (tab === 2));
  return (
    <div className="mx-2 rounded-2xl bg-[#1f2622] p-3">
      <div className="mb-2 flex justify-around text-sm">{["Emojis", "GIF", "GIF con audio"].map((t, i) => <button type="button" key={t} className={tab === i ? "font-bold text-grass" : ""} onClick={() => setTab(i)}>{t}</button>)}</div>
      <div className="flex max-h-44 flex-wrap gap-3 overflow-y-auto">
        {tab === 0 ? EMOJIS.map((e) => <button type="button" key={e} className="text-2xl" onClick={() => onEmoji(e)}>{e}</button>)
          : list.map((i) => <Gif key={i.id} id={i.id} small onPick={() => onGif(i.id)} />)}
        {tab > 0 && !list.length && <p className="text-muted text-sm">Crea uno en la pestaña GIF.</p>}
      </div>
      {tab > 0 && <p className="text-muted mt-2 text-xs">{AVISO}</p>}
    </div>
  );
}

const read = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => (n >> (8 * i)) & 255);
const chunk = (tag: string, data: number[]) => [...[...tag].map((c) => c.charCodeAt(0)), ...le(data.length, 4), ...data, ...(data.length % 2 ? [0] : [])];

// Une cuadros WebP en un WebP animado de 512 x 512
function animate(frames: Uint8Array[], ms: number) {
  const body = [...[..."WEBP"].map((c) => c.charCodeAt(0)), ...chunk("VP8X", [2, 0, 0, 0, ...le(511, 3), ...le(511, 3)]), ...chunk("ANIM", [0, 0, 0, 0, 0, 0])];
  for (const f of frames) {
    let at = 12, inner: number[] = [];
    while (at + 8 <= f.length) {
      const tag = String.fromCharCode(...f.slice(at, at + 4));
      const len = new DataView(f.buffer).getUint32(at + 4, true), end = at + 8 + len + (len % 2);
      // Dentro de un cuadro solo van los datos de imagen; un perfil de color dañaría el archivo
      if (["VP8 ", "VP8L", "ALPH"].includes(tag)) inner = inner.concat(Array.from(f.slice(at, end)));
      at = end;
    }
    const data = [0, 0, 0, 0, 0, 0, ...le(511, 3), ...le(511, 3), ...le(ms, 3), 2].concat(inner);
    for (const x of chunk("ANMF", data)) body.push(x);
  }
  return new Blob([new Uint8Array([82, 73, 70, 70, ...le(body.length, 4)]), new Uint8Array(body)], { type: "image/webp" });
}

// Ninguna espera queda colgada: si el teléfono no responde, se avisa
const wait = <T,>(p: Promise<T>, ms = 8000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("El teléfono no pudo leer este video. Prueba con un MP4.")), ms))]);
function open(src: string) {
  const v = document.createElement("video");
  v.playsInline = true; v.preload = "auto"; v.src = src;
  v.style.cssText = "position:fixed;right:8px;bottom:72px;width:96px;height:96px;object-fit:cover;border-radius:8px;z-index:60;pointer-events:none";
  document.body.appendChild(v);
  const ready = new Promise<void>((ok, no) => { v.onloadeddata = () => ok(); v.onerror = () => no(new Error("Este formato de video no es compatible.")); });
  v.load();
  return { v, ready };
}
// Quitar el elemento no basta: Android conserva el lector de video hasta vaciarlo
function close(v: HTMLVideoElement) { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); }
const seek = (v: HTMLVideoElement, t: number) => wait(new Promise((ok) => { v.onseeked = ok; v.currentTime = t; }));
// Espera a que el cuadro esté pintado antes de copiarlo
const painted = (v: HTMLVideoElement) => new Promise<void>((ok) => {
  const done = () => ok();
  if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(done);
  setTimeout(done, 60);
});

// Un cuadro totalmente negro indica que no se copió la imagen
function blank(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 404) if (d[i] > 12 || d[i + 1] > 12 || d[i + 2] > 12) return false;
  return true;
}

async function makeImage(v: HTMLVideoElement, start: number, secs: number, progress: (n: number) => void) {
    const side = Math.min(v.videoWidth, v.videoHeight);
    const fps = 8, total = Math.max(1, Math.floor(secs * fps));
    // El video se recorre una sola vez; luego solo se baja la calidad si pesa mucho
    const shots: HTMLCanvasElement[] = [];
    for (let i = 0; i < total; i++) {
      await seek(v, start + i / fps + 0.001);
      await painted(v);
      const shot = document.createElement("canvas");
      shot.width = shot.height = 320;
      shot.getContext("2d", { alpha: false })!.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, 320, 320);
      shots.push(shot);
      progress(Math.round((i / total) * 70));
    }
    if (shots.every(blank)) throw new Error("El teléfono no pudo capturar la imagen del video. Prueba con otro MP4.");
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    for (const [step, q] of [[1, 0.5], [1, 0.2], [2, 0.2], [2, 0.05], [4, 0.05]]) {
      const frames: Uint8Array[] = [];
      let size = 0;
      for (let i = 0; i < shots.length && size <= 500 * 1024; i += step) {
        c.getContext("2d", { alpha: false })!.drawImage(shots[i], 0, 0, 512, 512);
        const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", q));
        if (b?.type !== "image/webp") throw new Error("Este teléfono no puede crear WebP.");
        frames.push(new Uint8Array(await b.arrayBuffer()));
        size += b.size + 24;
      }
      progress(85);
      if (size > 500 * 1024) continue;
      const out = animate(frames, Math.round((1000 * step) / fps));
      if (out.size <= 500 * 1024) return read(out);
    }
    throw new Error("Aún pesa más de 500 KB. Elige un fragmento más corto.");
}

async function makeAudio(v: HTMLVideoElement, ctx: AudioContext, start: number, secs: number) {
  const out = ctx.createMediaStreamDestination();
  out.channelCount = 1;
  out.channelCountMode = "explicit";
  ctx.createMediaElementSource(v).connect(out);
  await seek(v, start);
  // Con Opus, la APK vuelve a empaquetar el sonido en un archivo Ogg limpio para WhatsApp
  const opus = MediaRecorder.isTypeSupported("audio/webm;codecs=opus");
  const type = opus ? "audio/webm" : "audio/mp4";
  const rec = new MediaRecorder(out.stream, { mimeType: opus ? "audio/webm;codecs=opus" : type, audioBitsPerSecond: 48000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise((ok) => (rec.onstop = ok));
  await wait(v.play());
  rec.start();
  await new Promise((ok) => setTimeout(ok, Math.min(secs, 9.7) * 1000)); // WhatsApp rechaza sonidos de más de 10 s
  rec.stop(); v.pause(); await done;
  return read(new Blob(parts, { type }));
}

async function makeGif(src: string, start: number, secs: number, sound: boolean, progress: (text: string) => void) {
  const { v, ready } = open(src);
  const ctx = sound ? new AudioContext() : null;
  try {
    // Todo esto ocurre de inmediato, mientras el toque del botón todavía cuenta
    v.muted = !sound;
    const unlock = v.play().then(() => v.pause()).catch(() => {});
    await wait(Promise.all([ready, unlock, ctx?.resume()]));
    if (ctx) progress("Grabando el audio…");
    const audio = ctx ? await makeAudio(v, ctx, start, secs) : null;
    const image = await makeImage(v, start, secs, (n) => progress(`Creando el GIF: ${n}%`));
    return { audio, image };
  } finally { close(v); await ctx?.close(); }
}

// Revisa cada archivo contra los límites que WhatsApp publica
async function check(g: Data, n: number) {
  const bytes = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
  const mark = (ok: boolean) => (ok ? "bien" : "MAL");
  const f = await bytes(g.image);
  const num = (at: number, size: number) => f.slice(at, at + size).reduce((t, b, i) => t + b * 256 ** i, 0);
  const tag = (at: number) => String.fromCharCode(...f.slice(at, at + 4));
  let w = 0, h = 0, frames = 0, total = 0, min = Infinity;
  for (let at = 12; at + 8 <= f.length; at += 8 + num(at + 4, 4) + (num(at + 4, 4) % 2)) {
    if (tag(at) === "VP8X") { w = num(at + 12, 3) + 1; h = num(at + 15, 3) + 1; }
    if (tag(at) === "ANMF") { const ms = num(at + 20, 3); frames++; total += ms; min = Math.min(min, ms); }
  }
  let text = `GIF ${n}: ${(f.length / 1024).toFixed(0)} KB ${mark(f.length <= 500 * 1024)}, ${w}x${h} ${mark(w === 512 && h === 512)}, ${frames} cuadros ${mark(frames > 1 && min >= 8)}, ${total} ms ${mark(total <= 10000)}`;
  if (!g.audio) return text + ", sin audio";
  const a = await bytes(g.audio);
  text += `\n  Audio: ${g.audio.slice(5, g.audio.indexOf(";"))}, ${(a.length / 1024).toFixed(0)} KB`;
  const ctx = new AudioContext();
  try {
    const d = await ctx.decodeAudioData(a.buffer);
    text += `, ${d.duration.toFixed(2)} s ${mark(d.duration <= 10)}, canales: ${d.numberOfChannels}`;
  } catch { text += ", no se pudo leer MAL"; }
  await ctx.close();
  return text;
}

export function GifStudio() {
  const { items, reload } = useMine();
  const [src, setSrc] = useState("");
  const [total, setTotal] = useState(0);
  const [start, setStart] = useState(0);
  const [secs, setSecs] = useState(5);
  const [sound, setSound] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const attach = useCallback((el: HTMLVideoElement | null) => {
    if (el) video.current = el;
    else if (video.current) { video.current.removeAttribute("src"); video.current.load(); video.current = null; }
  }, []);
  const length = Math.min(secs, total - start);
  const [picked, setPicked] = useState<string[]>([]);
  const [kind, setKind] = useState(false); // true: con audio
  const [apk, setApk] = useState(false);
  const [mute, setMute] = useState(false);
  const [report, setReport] = useState("");
  useEffect(() => setApk("Stickers" in window), []);
  const max = kind ? 25 : 30;
  function toggle(id: string, s: boolean) {
    if (s !== kind) { setKind(s); return setPicked([id]); }
    setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : p.length < max ? [...p, id] : p);
  }
  async function addPack() {
    setBusy(true); setNote("Preparando el paquete…"); setReport("");
    try {
      const stickers = await Promise.all(picked.map(async (id) => {
        const r = await fetch("/api/gifs?id=" + id);
        if (!r.ok) throw new Error("Un GIF ya no está disponible.");
        return r.json();
      }));
      const lines = await Promise.all(stickers.map((g, i) => check(g, i + 1).catch(() => `GIF ${i + 1}: no se pudo revisar`)));
      setReport([`Diagnóstico${mute ? " (enviado sin sonido)" : ""}`, ...lines, navigator.userAgent.match(/Android [^;)]+/)?.[0] ?? ""].join("\n"));
      const app = (window as unknown as { Stickers: { addPack(json: string): string } }).Stickers;
      setNote(app.addPack(JSON.stringify({ name: kind ? "Papupanas con audio" : "Papupanas", stickers: mute ? stickers.map((g) => ({ ...g, audio: null })) : stickers })) || "Confirma en WhatsApp.");
    } catch (e) { setNote(e instanceof Error ? e.message : "No se pudo preparar."); }
    setBusy(false);
  }

  async function create() {
    setBusy(true); setNote("Creando en tu teléfono…");
    video.current?.pause();
    try {
      const { audio, image } = await makeGif(src, start, length, sound, setNote);
      setNote("Subiendo…");
      const r = await fetch("/api/gifs", { method: "POST", body: JSON.stringify({ image, audio }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "No se pudo guardar.");
      setSrc(""); setNote("GIF guardado."); reload();
    } catch (e) { setNote(e instanceof Error ? e.message : "No se pudo crear con este video."); }
    setBusy(false);
  }

  return (
    <div className="space-y-4 p-4">
      <h2 className="text-3xl font-bold">GIF</h2>
      <p className="text-xs text-amber-200">{AVISO}</p>
      <label className="block cursor-pointer rounded-full bg-grass py-3 text-center font-bold text-ink">Crear GIF
        <input type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setSrc(URL.createObjectURL(f)); setStart(0); setTotal(0); setNote(""); } }} />
      </label>
      {src && !busy && (
        <div className="space-y-2 text-sm">
          <video ref={attach} src={src} controls playsInline className="mx-auto aspect-square w-64 rounded-lg object-cover" onLoadedMetadata={(e) => setTotal(e.currentTarget.duration)} />
          <label className="block">Inicio: {start.toFixed(1)} s<input type="range" className="w-full" min={0} max={Math.max(0, total - 1)} step={0.1} value={start} onChange={(e) => { setStart(+e.target.value); if (video.current) video.current.currentTime = +e.target.value; }} /></label>
          <label className="block">Duración: {length.toFixed(1)} s<input type="range" className="w-full" min={1} max={10} step={0.5} value={secs} onChange={(e) => setSecs(+e.target.value)} /></label>
          <label className="flex gap-2"><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />Con audio original</label>
          <button type="button" disabled={busy || !total} className="w-full rounded-full border border-line py-2 font-bold" onClick={create}>OK</button>
        </div>
      )}
      {note && <p role="status" className="text-sm">{note}</p>}
      <div className="space-y-2 text-sm">
        <p>Toca los GIF para elegirlos: {picked.length} de {max} (mínimo 3).</p>
        {apk && <label className="flex gap-2"><input type="checkbox" checked={mute} onChange={(e) => setMute(e.target.checked)} />Probar sin sonido</label>}
        {apk ? <button type="button" disabled={busy || picked.length < 3} className="w-full rounded-full bg-grass py-3 font-bold text-ink disabled:opacity-50" onClick={addPack}>Agregar a WhatsApp</button>
          : <p className="text-muted text-xs">Para agregarlos a WhatsApp usa la app v0.5.</p>}
      </div>
      {report && <pre className="whitespace-pre-wrap rounded-lg bg-black/70 p-3 text-xs">{report}</pre>}
      {[false, true].map((s) => (
        <section key={String(s)}>
          <h3 className="mb-2 font-bold">{s ? "GIF con audio" : "GIF"} ({items.filter((i) => i.sound === s).length})</h3>
          <div className="flex flex-wrap gap-2">{items.filter((i) => i.sound === s).map((i) => <div key={i.id} className={"rounded-lg " + (picked.includes(i.id) ? "ring-4 ring-grass" : "")}><Gif id={i.id} small onPick={() => toggle(i.id, s)} /></div>)}</div>
        </section>
      ))}
    </div>
  );
}
