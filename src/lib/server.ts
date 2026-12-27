import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { pool } from "@/db";
import type { ServerState } from "@/lib/info";

const sign = (v: string) => {
  const key = process.env.SESSION_SECRET || process.env.DATABASE_URL;
  if (!key) throw new Error("Falta SESSION_SECRET");
  return createHmac("sha256", key).update(v).digest("hex");
};
const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 };

export async function setCookie(name: "uid" | "anon", id: string) {
  (await cookies()).set(name, `${id}.${sign(name + id)}`, opts);
}
export async function getCookie(name: "uid" | "anon") {
  const [id, mac] = ((await cookies()).get(name)?.value ?? "").split(".");
  return id && mac === sign(name + id) ? id : null;
}
export function hash(pass: string, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(pass, salt, 32).toString("hex")}`;
}
export const verify = (pass: string, saved: string) =>
  timingSafeEqual(Buffer.from(hash(pass, saved.split(":")[0])), Buffer.from(saved));

const hits = new Map<string, number[]>();
export function limited(key: string, max = 8) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

let ready: Promise<unknown> | null = null;
let cleaned = 0;
export async function prepare() {
  // Si agregas tablas o columnas, cambia también esta comprobación
  ready ??= pool.query("SELECT to_regclass('gifs') IS NOT NULL AND to_regclass('comments_chat') IS NOT NULL AND to_regclass('settings') IS NOT NULL AS ok").then((r) => r.rows[0].ok ? null : pool.query(`
    CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text UNIQUE NOT NULL, password text NOT NULL);
    ALTER TABLE comments ADD COLUMN IF NOT EXISTS image text, ADD COLUMN IF NOT EXISTS user_id uuid, ADD COLUMN IF NOT EXISTS to_id uuid,
      ADD COLUMN IF NOT EXISTS anon_id text, ADD COLUMN IF NOT EXISTS expires_at timestamptz, ADD COLUMN IF NOT EXISTS media_expires_at timestamptz;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS color text, ADD COLUMN IF NOT EXISTS links jsonb, ADD COLUMN IF NOT EXISTS photo text, ADD COLUMN IF NOT EXISTS friends uuid[] NOT NULL DEFAULT '{}';
    CREATE TABLE IF NOT EXISTS invites (email text PRIMARY KEY, name text NOT NULL, photo text, token text NOT NULL, expires_at timestamptz NOT NULL);
    ALTER TABLE invites ADD COLUMN IF NOT EXISTS day date, ADD COLUMN IF NOT EXISTS resends int NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS birth date; ALTER TABLE invites ADD COLUMN IF NOT EXISTS birth date;
    ALTER TABLE comments ADD COLUMN IF NOT EXISTS ip text;
    CREATE TABLE IF NOT EXISTS bans (value text PRIMARY KEY, label text, created_at timestamptz NOT NULL DEFAULT now());
    ALTER TABLE users ADD COLUMN IF NOT EXISTS expires_at timestamptz;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS discord_id text;
    CREATE TABLE IF NOT EXISTS gifs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL, image text NOT NULL, audio text, created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value text NOT NULL);
    CREATE TABLE IF NOT EXISTS notice (id int PRIMARY KEY, body text NOT NULL DEFAULT '', drive text NOT NULL DEFAULT '');
    ALTER TABLE users ADD COLUMN IF NOT EXISTS song text, ADD COLUMN IF NOT EXISTS song_at timestamptz;
    CREATE INDEX IF NOT EXISTS comments_chat ON comments (to_id, user_id, created_at DESC);
  `)).catch((e) => { ready = null; throw e; });
  await ready;
  // La limpieza corre como mucho una vez por minuto, no en cada petición
  if (Date.now() - cleaned < 60000) return;
  cleaned = Date.now();
  await pool.query("DELETE FROM gifs WHERE created_at < now() - interval '2 days'");
  // Los invitados de 24 h se borran junto con sus conversaciones
  await pool.query(`DELETE FROM comments c USING users u WHERE u.expires_at < now() AND (c.user_id = u.id OR c.to_id = u.id);
    DELETE FROM users WHERE expires_at < now()`);
  // Borrado permanente: mensajes anónimos vencidos y archivos con más de 24 h
  await pool.query("DELETE FROM comments WHERE expires_at < now(); UPDATE comments SET image = NULL WHERE media_expires_at < now()");
}

// El administrador es la cuenta verificada cuyo correo coincide con ADMIN_EMAIL
export const adminEmail = () => (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
export const clientIp = (req: Request) => req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "";
export async function getAdmin() {
  const id = await getCookie("uid");
  if (!id || !adminEmail()) return null;
  return (await pool.query("SELECT id FROM users WHERE id = $1 AND email = $2", [id, adminEmail()])).rowCount ? id : null;
}
export async function banned(ip: string, uid: string | null = null) {
  return !!(await pool.query("SELECT 1 FROM bans WHERE value = $1 OR value = $2", [ip, uid])).rowCount;
}
export async function appPaused() {
  return (await pool.query("SELECT 1 FROM settings WHERE key = 'app_paused' AND value = '1'")).rowCount === 1;
}
// Estado y aviso del servidor de Minecraft, guardados desde el panel
export async function serverState() {
  const rows = (await pool.query("SELECT key, value FROM settings WHERE key IN ('server_status', 'server_note')")).rows;
  const get = (key: string) => rows.find((r) => r.key === key)?.value as string | undefined;
  return { status: (get("server_status") ?? "off") as ServerState, note: get("server_note") ?? "" };
}
