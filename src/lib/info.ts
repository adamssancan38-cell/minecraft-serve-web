// Datos del servidor que comparten la web, la app y el panel
export const DRIVE = "https://drive.google.com/drive/folders/1XU1QMIOhiVgwNzSPhyMHIVk1JCmMobU3?usp=drive_link";
export const SERVER_IP = "tissues-priority.tun.ply.gg";
export const VERSION = "1.21.1 NeoForge";
// 27 de diciembre de 2026, 6:30 p. m. (hora de Ecuador)
export const OPENING = new Date("2026-12-27T18:30:00-05:00").getTime();

export const STATES = {
  on: { label: "Servidor encendido", color: "bg-green-500" },
  off: { label: "Servidor apagado", color: "bg-red-500" },
  error: { label: "Problemas en el servidor", color: "bg-yellow-400" },
};
export type ServerState = keyof typeof STATES;
