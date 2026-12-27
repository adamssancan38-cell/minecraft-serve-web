import { pool } from "@/db";
import { STATES } from "@/lib/info";
import { adminEmail, appPaused, clientIp, getAdmin, prepare, serverState } from "@/lib/server";
export const dynamic = "force-dynamic";
const no = (error: string, status = 403) => Response.json({ error }, { status });

export async function GET() {
  await prepare();
  if (!(await getAdmin())) return no("Solo el administrador puede ver este panel.");
  const q = async (sql: string, v: string[] = []) => (await pool.query(sql, v)).rows;
  const [messages, users, bans, chats] = await Promise.all([
    // "Posible bot" es una señal para revisar, no una certeza
    q(`SELECT c.id, c.name, c.message, c.ip, CASE WHEN u.expires_at IS NULL THEN c.user_id END AS "userId", c.created_at AS "createdAt", c.image IS NOT NULL AS file,
        COALESCE(u.email = $1, false) AS admin,
        (SELECT count(*) FROM comments x WHERE x.ip = c.ip AND x.created_at BETWEEN c.created_at - interval '10 minutes' AND c.created_at) >= 5
        OR (c.message <> '' AND (SELECT count(*) FROM comments x WHERE x.message = c.message) >= 3)
        OR c.message ~* 'https?://.*https?://' AS bot
      FROM comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.to_id IS NULL ORDER BY c.created_at DESC LIMIT 200`, [adminEmail()]),
    q("SELECT id, name, email FROM users WHERE expires_at IS NULL ORDER BY name"),
    q("SELECT value, label FROM bans ORDER BY created_at DESC"),
    // De los chats privados solo se muestra la actividad, nunca el contenido
    q(`SELECT a.name AS "from", b.name AS "to", count(*)::int AS total FROM comments c JOIN users a ON a.id = c.user_id JOIN users b ON b.id = c.to_id
      GROUP BY a.name, b.name ORDER BY total DESC LIMIT 50`),
  ]);
  const gifs = await q(`SELECT g.id, COALESCE(u.name, 'Cuenta eliminada') AS name, g.audio IS NOT NULL AS sound, g.created_at AS "createdAt"
    FROM gifs g LEFT JOIN users u ON u.id = g.owner WHERE g.created_at > now() - interval '2 days' ORDER BY g.created_at DESC`);
  return Response.json({ server: await serverState(), gifs, appPaused: await appPaused(), messages, users, bans, chats, mail: !!(process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SITE_URL) });
}

export async function POST(req: Request) {
  await prepare();
  const me = await getAdmin();
  if (!me) return no("Solo el administrador puede hacer esto.");
  const b = await req.json();
  if (typeof b.appPaused === "boolean") await pool.query("INSERT INTO settings (key, value) VALUES ('app_paused', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [b.appPaused ? "1" : "0"]);
  const save = (key: string, value: string) => pool.query("INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = $2", [key, value]);
  if (Object.hasOwn(STATES, b.serverStatus)) await save("server_status", b.serverStatus);
  if (typeof b.serverNote === "string") await save("server_note", b.serverNote.trim().slice(0, 300));
  if (b.removeGif) await pool.query("DELETE FROM gifs WHERE id = $1", [b.removeGif]);
  if (b.clearGifs === true) await pool.query("DELETE FROM gifs");
  if (b.remove) await pool.query("DELETE FROM comments WHERE id = $1 AND to_id IS NULL", [b.remove]);
  if (b.clear === true) await pool.query("DELETE FROM comments WHERE to_id IS NULL");
  if (b.ban) {
    if (b.ban === me || b.ban === clientIp(req)) return no("No puedes bloquearte a ti mismo.", 400);
    await pool.query("INSERT INTO bans (value, label) VALUES ($1,$2) ON CONFLICT DO NOTHING", [String(b.ban), String(b.label ?? "")]);
  }
  if (b.unban) await pool.query("DELETE FROM bans WHERE value = $1", [b.unban]);
  return Response.json({ ok: true });
}
