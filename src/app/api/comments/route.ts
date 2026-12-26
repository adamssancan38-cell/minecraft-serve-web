import { randomUUID } from "crypto";
import { pool } from "@/db";
import { avisarAdmin } from "@/lib/mail";
import { adminEmail, banned, clientIp, getCookie, limited, prepare, setCookie } from "@/lib/server";
export const dynamic = "force-dynamic";
const MEDIA = /^data:(image\/(png|jpeg|gif|webp)|audio\/(webm|mp4|mpeg|ogg)|video\/(webm|mp4))(;codecs=[\w.,"-]+)?;base64,[A-Za-z0-9+/=]+$/;
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET(req: Request) {
  await prepare();
  const con = new URL(req.url).searchParams.get("con");
  const me = await getCookie("uid");
  if (con && !me) return fail("Inicia sesión.", 401);
  const where = con ? "(user_id = $1 AND to_id = $2) OR (user_id = $2 AND to_id = $1)" : "to_id IS NULL";
  const { rows } = await pool.query(
    `SELECT id, user_id AS "userId", name, message, user_id IS NULL AS anon, expires_at IS NOT NULL AS temp, created_at AS "createdAt", split_part(substr(image, 6, 40), '/', 1) AS kind,
     user_id IS NOT NULL AND user_id = (SELECT id FROM users WHERE email = $${con ? 3 : 1}) AS admin,
     user_id IS NOT NULL AND user_id = $${con ? 4 : 2} AS mine
     FROM comments WHERE ${where} ORDER BY created_at DESC LIMIT 50`, con ? [me, con, adminEmail(), me] : [adminEmail(), me]);
  return Response.json(rows);
}

export async function POST(req: Request) {
  if (limited("msg" + req.headers.get("x-forwarded-for"))) return fail("Vas muy rápido. Espera un minuto.", 429);
  await prepare();
  const b = await req.json();
  const message = String(b.message ?? "").trim().slice(0, 2000);
  const media = b.media ? String(b.media) : null;
  const to = b.to ? String(b.to) : null;
  if (!message && !media) return fail("Escribe un mensaje o adjunta un archivo.");
  if (media && (media.length > 3_000_000 || !MEDIA.test(media))) return fail("El archivo no es válido o pesa más de 2 MB.");
  const uid = await getCookie("uid");
  const user = uid ? (await pool.query("SELECT name, email, expires_at IS NOT NULL AS guest FROM users WHERE id = $1", [uid])).rows[0] : null;
  const ip = clientIp(req);
  if (await banned(ip, uid)) return fail("El administrador bloqueó tus mensajes.", 403);
  if (to && !user) return fail("Inicia sesión para usar el chat privado.", 401);
  let anon: string | null = null;
  if (!user) {
    anon = (await getCookie("anon")) ?? randomUUID();
    await setCookie("anon", anon);
  }
  const name = user?.name ?? (String(b.name ?? "").trim().slice(0, 40) || "Anónimo");
  await pool.query(
    `INSERT INTO comments (name, email, message, image, user_id, to_id, anon_id, expires_at, media_expires_at, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN $5::uuid IS NULL THEN now() + interval '24 hours' ELSE (SELECT expires_at FROM users WHERE id = $5) END, CASE WHEN $4::text IS NOT NULL THEN now() + interval '24 hours' END, $8)`,
    [name, user && !user.guest ? user.email : "", message, media, user ? uid : null, to, anon, ip]);
  if (!to) await avisarAdmin(name, user?.email ?? "anónimo", message, media?.startsWith("data:image") ? media : null);
  return Response.json({ ok: true }, { status: 201 });
}
