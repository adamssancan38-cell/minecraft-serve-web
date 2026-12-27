import { appPaused, prepare, serverState } from "@/lib/server";
export const dynamic = "force-dynamic";

/** Indica si la app fue desactivada y cómo está el servidor de Minecraft. */
export async function GET() {
  await prepare();
  // Vercel reparte la misma respuesta durante 5 s y la base se consulta menos
  return Response.json({ paused: await appPaused(), ...(await serverState()) }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } });
}
