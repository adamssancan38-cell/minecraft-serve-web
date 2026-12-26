import { appPaused, prepare } from "@/lib/server";
export const dynamic = "force-dynamic";

/** Indica a la app móvil si fue desactivada desde el panel. */
export async function GET() {
  await prepare();
  return Response.json({ paused: await appPaused() });
}
