// Al arrancar el servidor, envía las invitaciones pendientes a los correos antiguos
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.SMTP_PASS || !process.env.SITE_URL || process.env.INVITAR_ANTIGUOS !== "si") return;
  const { prepare } = await import("@/lib/server");
  const { inviteOld } = await import("@/lib/invite");
  prepare().then(inviteOld).then((r) => console.log("Invitaciones:", r)).catch(console.error);
}
