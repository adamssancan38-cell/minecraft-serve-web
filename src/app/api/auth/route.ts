import { pool } from "@/db";
import { getCookie, hash, limited, prepare, setCookie, verify } from "@/lib/server";
import { cookies } from "next/headers";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET() {
  await prepare();
  const id = await getCookie("uid");
  if (!id) return Response.json({ user: null, people: [] });
  const user = (await pool.query("SELECT id, name FROM users WHERE id = $1", [id])).rows[0] ?? null;
  // Solo personas registradas que han escrito en el foro
  const people = (await pool.query("SELECT id, name FROM users u WHERE id <> $1 AND EXISTS (SELECT 1 FROM comments c WHERE c.user_id = u.id AND c.to_id IS NULL) ORDER BY name", [id])).rows;
  return Response.json({ user, people });
}

export async function POST(req: Request) {
  if (limited("auth" + req.headers.get("x-forwarded-for"))) return fail("Demasiados intentos. Espera un minuto.", 429);
  await prepare();
  const b = await req.json();
  const email = String(b.email ?? "").trim().toLowerCase();
  const pass = String(b.password ?? "");
  const name = String(b.name ?? "").trim().slice(0, 40);
  if (!email.includes("@") || pass.length < 8) return fail("Escribe un correo válido y una contraseña de 8 caracteres o más.");
  let user = (await pool.query("SELECT * FROM users WHERE email = $1", [email])).rows[0];
  if (b.register) {
    if (user) return fail("Ese correo ya tiene cuenta.");
    if (!name) return fail("Escribe tu nombre.");
    user = (await pool.query("INSERT INTO users (name, email, password) VALUES ($1,$2,$3) RETURNING *", [name, email, hash(pass)])).rows[0];
  } else if (!user || !verify(pass, user.password)) return fail("Correo o contraseña incorrectos.", 401);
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
