"use client";
import { useState } from "react";

export default function Verificar() {
  const [value, setValue] = useState("");
  const [result, setResult] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault();
    setResult("Procesando...");
    const token = new URLSearchParams(location.search).get("token");
    const r = await fetch("/api/verify", { method: "POST", body: JSON.stringify(token ? { token, password: value } : { adminKey: value }) });
    const d = await r.json().catch(() => ({}));
    setResult(d.message || d.error || "No se pudo completar.");
    if (d.next) location.replace(d.next);
  }
  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1>Verificación</h1>
      <p>Escribe tu nueva contraseña para confirmar o recuperar la cuenta. El administrador escribe aquí su clave para enviar las invitaciones.</p>
      <form onSubmit={send} className="space-y-3">
        <input type="password" required aria-label="Contraseña o clave" value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-md border border-line bg-ink px-3 py-2" />
        <button className="w-full rounded-md bg-grass py-3 font-semibold text-black">Confirmar</button>
      </form>
      <p role="status">{result}</p>
      <a href="/" className="underline">Volver al sitio</a>
    </main>
  );
}
