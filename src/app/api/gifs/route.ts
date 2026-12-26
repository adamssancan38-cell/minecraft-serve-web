import { pool } from "@/db";
import { banned, clientIp, getCookie, limited, prepare } from "@/lib/server";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const LIVE = "created_at > now() - interval '2 days'";

export async function GET(req: Request) {
  await prepare();
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const g = /^[0-9a-f-]{36}$/i.test(id) ? (await pool.query(`SELECT image, audio FROM gifs WHERE id = $1 AND ${LIVE}`, [id])).rows[0] : null;
    return g ? Response.json(g, { headers: { "Cache-Control": "private, max-age=3600" } }) : fail("GIF no disponible", 404);
  }
  const me = await getCookie("uid");
  if (!me) return Response.json([]);
  return Response.json((await pool.query(`SELECT id, audio IS NOT NULL AS sound FROM gifs WHERE owner = $1 AND ${LIVE} ORDER BY created_at DESC`, [me])).rows);
}

export async function POST(req: Request) {
  await prepare();
  const me = await getCookie("uid");
  if (!me) return fail("Inicia sesión.", 401);
  if (limited("gif" + me) || (await banned(clientIp(req), me))) return fail("No puedes crear GIF ahora.", 429);
  const { image, audio } = await req.json();
  if (!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 700_000) return fail("El GIF pesa más de 500 KB.");
  if (audio && (!/^data:audio\/(mp4|webm|ogg)[^,]*;base64,[A-Za-z0-9+/=]+$/.test(audio) || audio.length > 400_000)) return fail("El audio no es válido.");
  if ((await pool.query(`SELECT count(*)::int AS n FROM gifs WHERE owner = $1 AND ${LIVE}`, [me])).rows[0].n >= 55) return fail("Llegaste al límite. Espera a que venzan algunos.");
  await pool.query("INSERT INTO gifs (owner, image, audio) VALUES ($1,$2,$3)", [me, image, audio || null]);
  return Response.json({ ok: true });
}
