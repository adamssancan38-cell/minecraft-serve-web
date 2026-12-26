import { appPaused, getAdmin, prepare } from "@/lib/server";
export const dynamic = "force-dynamic";

/** Indica a la app móvil si está en pausa. El administrador siempre puede entrar. */
export async function GET() {
  await prepare();
  return Response.json({ paused: (await appPaused()) && !(await getAdmin()) });
}
