import { appPaused, prepare } from "@/lib/server";
export const dynamic = "force-dynamic";

/** Indica a la app móvil si fue desactivada desde el panel. */
export async function GET() {
  await prepare();
  // Vercel reparte la misma respuesta durante 5 s y la base se consulta menos
  return Response.json({ paused: await appPaused() }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } });
}
