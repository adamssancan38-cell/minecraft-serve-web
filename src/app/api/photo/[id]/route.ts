import { pool } from "@/db";
import { getCookie } from "@/lib/server";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getCookie("uid")) || !/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const photo: string | undefined = (await pool.query("SELECT photo FROM users WHERE id = $1", [id])).rows[0]?.photo;
  if (!photo) return new Response(null, { status: 404 });
  // La dirección cambia cuando cambia la foto, así que se puede guardar en el dispositivo
  return new Response(Buffer.from(photo.slice(photo.indexOf(",") + 1), "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
