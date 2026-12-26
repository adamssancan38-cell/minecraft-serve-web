import { pool } from "@/db";
import { getAdmin, getCookie, prepare } from "@/lib/server";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });

// Aviso del servidor e identificadores de Discord que cada usuario decidió compartir
export async function GET() {
  await prepare();
  const notice = (await pool.query("SELECT body, drive FROM notice WHERE id = 1")).rows[0] ?? { body: "", drive: "" };
  const rows = (await getCookie("uid")) ? (await pool.query("SELECT id, discord_id FROM users WHERE discord_id IS NOT NULL")).rows : [];
  const playing = (await getCookie("uid")) ? (await pool.query("SELECT id, song FROM users WHERE song <> '' AND song_at > now() - interval '4 minutes'")).rows : [];
  return Response.json({ notice, songs: Object.fromEntries(playing.map((r) => [r.id, r.song])), discord: Object.fromEntries(rows.map((r) => [r.id, r.discord_id])) });
}

export async function POST(req: Request) {
  await prepare();
  const b = await req.json();
  if (b.notice !== undefined) {
    if (!(await getAdmin())) return fail("Solo el administrador puede publicar avisos.", 403);
    const drive = String(b.drive ?? "").trim();
    if (drive && !drive.startsWith("https://drive.google.com/")) return fail("El enlace debe empezar con https://drive.google.com/");
    await pool.query("INSERT INTO notice (id, body, drive) VALUES (1,$1,$2) ON CONFLICT (id) DO UPDATE SET body = $1, drive = $2", [String(b.notice).slice(0, 300), drive]);
    return Response.json({ message: "Aviso publicado." });
  }
  const me = await getCookie("uid");
  if (!me) return fail("Inicia sesión.", 401);
  // Canción detectada por la app Android; vacío deja de compartir
  if (b.song !== undefined) {
    await pool.query("UPDATE users SET song = $1, song_at = now() WHERE id = $2", [String(b.song).slice(0, 200), me]);
    return Response.json({ ok: true });
  }
  const id = String(b.discordId ?? "").trim().replace(/^https:\/\/discord(app)?\.com\/users\//, "").replace(/\/$/, "");
  if (id && !/^\d{17,20}$/.test(id)) return fail("Pega tu ID de Discord o el enlace https://discord.com/users/tu-ID.");
  await pool.query("UPDATE users SET discord_id = $1 WHERE id = $2 AND expires_at IS NULL", [id || null, me]);
  return Response.json({ message: id ? "Discord conectado." : "Discord desconectado." });
}
