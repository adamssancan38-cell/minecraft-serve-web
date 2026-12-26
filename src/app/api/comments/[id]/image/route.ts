export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCookie, prepare } from "@/lib/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Devuelve la imagen/GIF de un comentario como archivo normal.
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return new NextResponse("No encontrado", { status: 404 });

  try {
    await prepare();
    const me = await getCookie("uid");
    const [row] = await db
      .select({ image: comments.image, from: comments.userId, to: comments.toId })
      .from(comments)
      .where(eq(comments.id, id))
      .limit(1);

    if (row?.to && me !== row.to && me !== row.from) return new NextResponse("No encontrado", { status: 404 });
    const m = row?.image?.match(/^data:((?:image|audio|video)\/[\w-]+)[^,]*;base64,(.+)$/);
    if (!m) return new NextResponse("No encontrado", { status: 404 });

    const data = Buffer.from(m[2], "base64");
    const headers: Record<string, string> = { "Content-Type": m[1], "Cache-Control": "private, max-age=3600", "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff" };
    const r = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
    if (r) {
      const start = Number(r[1]), end = Math.min(r[2] ? Number(r[2]) : data.length - 1, data.length - 1);
      if (start > end) return new NextResponse(null, { status: 416 });
      headers["Content-Range"] = `bytes ${start}-${end}/${data.length}`;
      return new NextResponse(data.subarray(start, end + 1), { status: 206, headers });
    }
    return new NextResponse(data, { headers });
  } catch {
    return new NextResponse("Error", { status: 500 });
  }
}
