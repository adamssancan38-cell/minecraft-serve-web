// Repite una consulta solo con la pantalla visible; al volver, consulta de inmediato
export function every(fn: () => unknown, ms: number) {
  const tick = () => { if (!document.hidden) fn(); };
  const t = setInterval(tick, ms);
  document.addEventListener("visibilitychange", tick);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
}
