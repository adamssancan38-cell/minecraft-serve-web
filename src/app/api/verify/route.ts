import { pool } from "@/db";
import { invite, inviteOld } from "@/lib/invite";
import { adminEmail, getCookie, hash, limited, prepare, setCookie } from "@/lib/server";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (limited("verify" + req.headers.get("x-forwarded-for"))) return fail("Espera un minuto.", 429);
  await prepare();
  const b = await req.json();

  if (b.adminKey !== undefined) {
    if (!process.env.ADMIN_KEY || b.adminKey !== process.env.ADMIN_KEY) return fail("Clave incorrecta.", 401);
    const r = await inviteOld();
    return Response.json({ message: `Enviados: ${r.sent}. Con error: ${r.failed}.` });
  }

  if (b.forgot !== undefined) {
    const u = (await pool.query("SELECT email, name FROM users WHERE email = $1", [String(b.forgot).trim().toLowerCase()])).rows[0];
    if (u) await invite(u.email, u.name).catch(console.error);
    return Response.json({ message: "Si ese correo tiene cuenta, te enviamos un enlace para cambiar la contraseña." });
  }

  if (b.resend !== undefined) {
    const i = (await pool.query("SELECT * FROM invites WHERE email = $1", [String(b.resend).trim().toLowerCase()])).rows[0];
    if (!i) return fail("No hay un registro pendiente con ese correo.");
    try { await invite(i.email, i.name, i.photo, i.birth); }
    catch (e) {
      if (e instanceof Error && e.message === "LIMITE") return fail("Ya usaste los 5 reenvíos de hoy. Inténtalo mañana.", 429);
      console.error(e);
      return fail("No se pudo enviar el correo.", 500);
    }
    return Response.json({ message: "Enlace reenviado. Revisa también el spam." });
  }

  const pass = String(b.password ?? "");
  if (pass.length < 8) return fail("La contraseña necesita 8 caracteres o más.");
  const i = (await pool.query("DELETE FROM invites WHERE token = $1 AND expires_at > now() RETURNING *", [String(b.token)])).rows[0];
  if (!i) return fail("El enlace venció o ya se usó.");
  const user = (await pool.query(
    "INSERT INTO users (name, email, password, photo, birth) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO UPDATE SET password = $3 RETURNING id",
    [i.name, i.email, hash(pass), i.photo, i.birth])).rows[0];
  await setCookie("uid", user.id);
  // Sus mensajes anteriores pasan a la cuenta verificada
  const anon = await getCookie("anon");
  await pool.query("UPDATE comments SET user_id = $1, expires_at = NULL, anon_id = NULL WHERE user_id IS NULL AND (lower(email) = $2 OR anon_id = $3)", [user.id, i.email, anon]);
  return Response.json({ message: "Listo. Tu contraseña quedó guardada.", next: i.email === adminEmail() ? "/admin" : "/" });
}
