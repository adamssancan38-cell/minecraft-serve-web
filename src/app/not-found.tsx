"use client";
import { useEffect, useState } from "react";
const TEXT = {es:["404","Página no encontrada.","El servidor todavía no está conectado. Próximamente estará disponible.","Reintentar"],
en:["404","Page not found.","The server is not connected yet. It will be available soon.","Retry"],
pt:["404","Página não encontrada.","O servidor ainda não está conectado. Em breve estará disponível.","Tentar novamente"],
fr:["404","Page introuvable.","Le serveur n’est pas encore connecté. Il sera bientôt disponible.","Réessayer"]};

export default function NotFound() {
  const [lang, setLang] = useState<keyof typeof TEXT>("es");
  useEffect(() => { const l = navigator.language.slice(0, 2); if (l in TEXT) setLang(l as keyof typeof TEXT); }, []);
  const [code, title, detail, retry] = TEXT[lang];
  return (
    <main lang={lang} className="grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center">
      <div className="flex items-center gap-4">
        <h1 className="border-r border-line pr-4 text-4xl">{code}</h1>
        <img src="/img/creeper.png" alt="Papupanas" className="h-14 w-14 object-contain" />
      </div>
      <p>{title}</p>
      <p className="max-w-sm text-muted">{detail}</p>
      <a href="/app" className="rounded-full border border-line px-5 py-2">{retry}</a>
    </main>
  );
}
