import { NextResponse, type NextRequest } from "next/server";
import { appPaused } from "@/lib/server";

// Con la app en pausa, el servidor rechaza todo lo que venga del APK. El navegador no cambia.
export async function proxy(req: NextRequest) {
  const closing = req.nextUrl.pathname === "/api/auth" && req.method === "DELETE";
  if (!req.cookies.get("apk") || closing || !(await appPaused().catch(() => false))) return NextResponse.next();
  return NextResponse.json({ error: "Error 404: la aplicación está desactivada." }, { status: 404 });
}
export const config = { matcher: ["/api/((?!estado).*)"] };
