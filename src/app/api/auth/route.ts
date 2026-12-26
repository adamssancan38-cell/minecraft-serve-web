import { invite } from "@/lib/invite";
import { pool } from "@/db";
import { adminEmail, banned, clientIp, getCookie, hash, limited, prepare, setCookie, verify } from "@/lib/server";
import { cookies } from "next/headers";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET() {
  await prepare();
  const id = await getCookie("uid");
  if (!id) return Response.json({ user: null, people: [] });
  const user = (await pool.query("SELECT id, name, email, expires_at IS NOT NULL AS guest, color, links, CASE WHEN photo IS NOT NULL THEN '/api/photo/' || id || '?v=' || left(md5(photo), 8) END AS photo, friends, date_part('year', age(birth)) AS age, to_char(birth, 'MM-DD') = to_char(now() AT TIME ZONE 'America/Guayaquil', 'MM-DD') AS birthday FROM users WHERE id = $1", [id])).rows[0] ?? null;
  // Solo personas registradas que han escrito en el foro
  const people = (await pool.query("SELECT id, name, color, links, $1::uuid = ANY(u.friends) AS added, expires_at IS NOT NULL AS guest, CASE WHEN photo IS NOT NULL THEN '/api/photo/' || id || '?v=' || left(md5(photo), 8) END AS photo FROM users u WHERE id <> $1 AND EXISTS (SELECT 1 FROM comments c WHERE c.user_id = u.id AND c.to_id IS NULL) OR EXISTS (SELECT 1 FROM comments c WHERE c.user_id = u.id AND c.to_id = $1) OR (id <> $1 AND id = ANY((SELECT friends FROM users WHERE id = $1)::uuid[])) ORDER BY name", [id])).rows;
  // Amistad: ambos se agregaron. Solicitud: me agregó y todavía no respondo
  const requests = (await pool.query("SELECT u.id, u.name, CASE WHEN u.photo IS NOT NULL THEN '/api/photo/' || u.id || '?v=' || left(md5(u.photo), 8) END AS photo, u.color, u.links FROM users u JOIN users me ON me.id = $1 WHERE $1::uuid = ANY(u.friends) AND NOT u.id = ANY(me.friends)", [id])).rows;
  if (user) user.admin = !!adminEmail() && user.email === adminEmail();
  return Response.json({ user, people, requests });
}

export async function POST(req: Request) {
  if (limited("auth" + req.headers.get("x-forwarded-for"))) return fail("Demasiados intentos. Espera un minuto.", 429);
  await prepare();
  const b = await req.json();
  const email = String(b.email ?? "").trim().toLowerCase();
  const pass = String(b.password ?? "");
  const name = String(b.name ?? "").trim().slice(0, 40);
  if (b.guest) {
    if (await banned(clientIp(req))) return fail("No puedes entrar.", 403);
    const g = (await pool.query("INSERT INTO users (name, email, password, expires_at) VALUES ('Anónimo ' || floor(1000 + random() * 9000), gen_random_uuid() || '@invitado', $1, now() + interval '24 hours') RETURNING id", [hash(crypto.randomUUID())])).rows[0];
    await setCookie("uid", g.id);
    return Response.json({ ok: true });
  }
  if (!email.includes("@")) return fail("Escribe un correo válido.");
  const user = (await pool.query("SELECT * FROM users WHERE email = $1", [email])).rows[0];
  // Primer ingreso del administrador: solo el correo, y el enlace prueba que es suyo
  if (!user && email === adminEmail()) {
    try { await invite(email, "Adams"); }
    catch (e) { console.error(e); return fail("No se pudo enviar el correo. Revisa la configuración SMTP.", 500); }
    return Response.json({ message: "Eres el administrador. Abre el enlace de tu correo para crear tu contraseña." });
  }
  if (b.register) {
    if (await banned(clientIp(req))) return fail("No puedes registrarte.", 403);
    if (user) return fail("Ese correo ya tiene cuenta.");
    if (!name) return fail("Escribe tu nombre.");
    try { await invite(email, name, safePhoto(b.photo), safeDate(b.birth)); }
    catch (e) { console.error(e); return fail("No se pudo enviar el correo. Intenta más tarde.", 500); }
    return Response.json({ message: "Revisa tu correo (y el spam). El enlace dura 2 días." });
  }
  if (!user || !verify(pass, user.password)) return fail("Correo o contraseña incorrectos.", 401);
  // Si venía como invitado, sus conversaciones pasan a la cuenta
  const before = await getCookie("uid");
  if (before && (await pool.query("SELECT 1 FROM users WHERE id = $1 AND expires_at IS NOT NULL", [before])).rowCount) {
    await pool.query("UPDATE comments SET user_id = $1, expires_at = NULL WHERE user_id = $2", [user.id, before]);
    await pool.query("UPDATE comments SET to_id = $1 WHERE to_id = $2", [user.id, before]);
    await pool.query("DELETE FROM users WHERE id = $1", [before]);
  }
  await setCookie("uid", user.id);
  // Los mensajes anónimos de este navegador pasan a la cuenta y dejan de vencer
  const anon = await getCookie("anon");
  if (anon) await pool.query("UPDATE comments SET user_id = $1, expires_at = NULL, anon_id = NULL WHERE anon_id = $2", [user.id, anon]);
  return Response.json({ ok: true, next: email === adminEmail() ? "/admin" : undefined });
}

export async function DELETE() {
  (await cookies()).delete("uid");
  return Response.json({ ok: true });
}

const SITES: Record<string, string[]> = { Discord: ["discord.gg", "discord.com"], Facebook: ["facebook.com"], Instagram: ["instagram.com"], X: ["x.com"] };

export async function PUT(req: Request) {
  await prepare();
  const id = await getCookie("uid");
  if (!id) return fail("Inicia sesión.", 401);
  const b = await req.json();
  if (b.reject) {
    await pool.query("UPDATE users SET friends = array_remove(friends, $1::uuid) WHERE id = $2", [id, b.reject]);
    return Response.json({ ok: true });
  }
  if (b.friend) {
    await pool.query("UPDATE users SET friends = CASE WHEN $2::uuid = ANY(friends) THEN array_remove(friends, $2::uuid) ELSE array_append(friends, $2::uuid) END WHERE id = $1 AND id <> $2::uuid", [id, b.friend]);
    return Response.json({ ok: true });
  }
  const links: Record<string, string> = {};
  for (const [site, hosts] of Object.entries(SITES)) {
    const value = String(b.links?.[site] ?? "").trim();
    if (!value) continue;
    const url = URL.canParse(value) ? new URL(value) : null;
    if (url?.protocol !== "https:" || !hosts.includes(url.hostname.replace(/^www\./, ""))) return fail(`El enlace de ${site} debe empezar con https://${hosts[0]}/`);
    links[site] = url.href;
  }
  const color = /^#[0-9a-f]{6}$/i.test(b.color) ? b.color : null;
  await pool.query("UPDATE users SET color = $1, links = $2, photo = COALESCE($3, photo), birth = COALESCE($5, birth) WHERE id = $4", [color, JSON.stringify(links), safePhoto(b.photo), id, safeDate(b.birth)]);
  return Response.json({ ok: true });
}

function safePhoto(v: unknown) {
  return typeof v === "string" && v.length < 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
}

function safeDate(v: unknown) {
  return typeof v === "string" && /^(19|20)\d\d-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && Date.parse(v) < Date.now() ? v : null;
}
