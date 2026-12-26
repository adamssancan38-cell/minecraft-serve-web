import { NextResponse, type NextRequest } from "next/server";
import { appPaused } from "@/lib/server";

let known = { paused: false, at: 0 };
async function isPaused() {
  // Se consulta la base como mucho cada 5 segundos
  if (Date.now() - known.at > 5000) known = { paused: await appPaused().catch(() => known.paused), at: Date.now() };
  return known.paused;
}

// Con la app en pausa, el servidor rechaza todo lo que venga del APK. El navegador no cambia.
export async function proxy(req: NextRequest) {
  const closing = req.nextUrl.pathname === "/api/auth" && req.method === "DELETE";
  if (!req.cookies.get("apk") || closing || !(await isPaused())) return NextResponse.next();
  return NextResponse.json({ error: "Error 404: la aplicación está desactivada." }, { status: 404 });
}
export const config = { matcher: ["/api/((?!estado).*)"] };
