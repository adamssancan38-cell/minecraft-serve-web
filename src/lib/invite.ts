import { randomBytes } from "crypto";
import nodemailer from "nodemailer";
import { pool } from "@/db";

// Crea (o renueva) el enlace de 2 días y lo envía al correo
export async function invite(email: string, name: string, photo: string | null = null, birth: string | Date | null = null) {
  const { SITE_URL, SMTP_USER, SMTP_PASS } = process.env;
  if (!SITE_URL || !SMTP_USER || !SMTP_PASS) throw new Error("Falta configurar el correo");
  const token = randomBytes(32).toString("hex");
  // Máximo 5 reenvíos por día; se reinicia a medianoche de Ecuador
  const today = "(now() AT TIME ZONE 'America/Guayaquil')::date";
  const saved = await pool.query(
    `INSERT INTO invites (email, name, photo, token, expires_at, day, birth) VALUES ($1,$2,$3,$4, now() + interval '2 days', ${today}, $5)
     ON CONFLICT (email) DO UPDATE SET token = $4, birth = COALESCE($5, invites.birth), expires_at = now() + interval '2 days', day = ${today},
       resends = CASE WHEN invites.day = ${today} THEN invites.resends + 1 ELSE 1 END
     WHERE invites.day IS DISTINCT FROM ${today} OR invites.resends < 5`,
    [email, name, photo, token, birth]);
  if (!saved.rowCount) throw new Error("LIMITE");
  const mail = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com", port: 465, secure: true,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await mail.sendMail({
    from: `"Server Papupanas" <${SMTP_USER}>`,
    to: email,
    subject: "Tu enlace de Papupanas",
    text: `Hola, ${name}. Usa este enlace en los próximos 2 días para confirmar tu cuenta o cambiar tu contraseña:\n${SITE_URL}/verificar?token=${token}\n\nSi no fuiste tú, ignora este mensaje.`,
  });
}

// Invita a los correos antiguos del foro que todavía no tienen cuenta ni invitación
export async function inviteOld() {
  const { rows } = await pool.query(
    `SELECT lower(email) AS email, max(name) AS name FROM comments c WHERE email LIKE '%@%'
     AND NOT EXISTS (SELECT 1 FROM users u WHERE u.email = lower(c.email))
     AND NOT EXISTS (SELECT 1 FROM invites i WHERE i.email = lower(c.email))
     GROUP BY lower(email) LIMIT 300`);
  let sent = 0;
  for (const r of rows) {
    try { await invite(r.email, r.name); sent++; }
    catch (e) { console.error(e); await pool.query("DELETE FROM invites WHERE email = $1", [r.email]); }
  }
  return { sent, failed: rows.length - sent };
}
