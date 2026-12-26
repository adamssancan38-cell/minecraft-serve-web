import { invite } from "@/lib/invite";
import { pool } from "@/db";
import { getCookie, hash, limited, prepare, setCookie, verify } from "@/lib/server";
import { cookies } from "next/headers";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET() {
  await prepare();
  const id = await getCookie("uid");
  if (!id) return Response.json({ user: null, people: [] });
  const user = (await pool.query("SELECT id, name, email, color, links, photo, friends FROM users WHERE id = $1", [id])).rows[0] ?? null;
  // Solo personas registradas que han escrito en el foro
  const people = (await pool.query("SELECT id, name, color, links, photo FROM users u WHERE id <> $1 AND EXISTS (SELECT 1 FROM comments c WHERE c.user_id = u.id AND c.to_id IS NULL) OR (id <> $1 AND id = ANY((SELECT friends FROM users WHERE id = $1)::uuid[])) ORDER BY name", [id])).rows;
  return Response.json({ user, people });
}

export async function POST(req: Request) {
  if (limited("auth" + req.headers.get("x-forwarded-for"))) return fail("Demasiados intentos. Espera un minuto.", 429);
  await prepare();
  const b = await req.json();
  const email = String(b.email ?? "").trim().toLowerCase();
  const pass = String(b.password ?? "");
  const name = String(b.name ?? "").trim().slice(0, 40);
  if (!email.includes("@")) return fail("Escribe un correo válido.");
  const user = (await pool.query("SELECT * FROM users WHERE email = $1", [email])).rows[0];
  if (b.register) {
    if (user) return fail("Ese correo ya tiene cuenta.");
    if (!name) return fail("Escribe tu nombre.");
    try { await invite(email, name, safePhoto(b.photo)); }
    catch (e) { console.error(e); return fail("No se pudo enviar el correo. Intenta más tarde.", 500); }
    return Response.json({ message: "Revisa tu correo (y el spam). El enlace dura 2 días." });
  }
  if (!user || !verify(pass, user.password)) return fail("Correo o contraseña incorrectos.", 401);
  await setCookie("uid", user.id);
  // Los mensajes anónimos de este navegador pasan a la cuenta y dejan de vencer
  const anon = await getCookie("anon");
  if (anon) await pool.query("UPDATE comments SET user_id = $1, expires_at = NULL, anon_id = NULL WHERE anon_id = $2", [user.id, anon]);
  return Response.json({ ok: true });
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
  await pool.query("UPDATE users SET color = $1, links = $2, photo = $3 WHERE id = $4", [color, JSON.stringify(links), safePhoto(b.photo), id]);
  return Response.json({ ok: true });
}

function safePhoto(v: unknown) {
  return typeof v === "string" && v.length < 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
}
