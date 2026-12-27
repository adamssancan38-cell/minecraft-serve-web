"use client";
import Countdown from "@/components/Countdown";
import ServerStatus from "@/components/ServerStatus";
import { DRIVE, OPENING, SERVER_IP, VERSION } from "@/lib/info";
import { useEffect, useState } from "react";

/** Antes de las 6:30 p. m. muestra el contador; al llegar a 0, la bienvenida. */
export default function Opening() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setOpen(Date.now() >= OPENING);
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="py-12 px-4">
      <div className="max-w-4xl mx-auto text-center">
        <ServerStatus className="mx-auto mb-8 max-w-xl text-[#E0E0E0]" />
        {open ? (
          <h2 className="px-4 py-2 text-xl sm:text-2xl font-bold text-[#d9b25f] tracking-tight">
            Bienvenido a la inauguración del servidor
          </h2>
        ) : (
          <>
            <h2 className="inline-block px-4 py-2 text-xl sm:text-2xl font-bold text-[#d9b25f] tracking-tight mb-4">
              Cuenta regresiva
            </h2>
            <p className="mb-8 px-3 py-1 text-[#E0E0E0] text-sm">
              El servidor se abre el <span className="text-[#6fbf73] font-bold">27 de Diciembre a las 6:30 p. m.</span> (hora de Ecuador)
            </p>
            <Countdown />
          </>
        )}

        <div className="mt-10 mx-auto max-w-xl p-5 border border-[#d9b25f] text-center">
          {!open && <p className="text-[#d9b25f] font-bold text-sm tracking-tight mb-3">VERSIÓN DE PRUEBA</p>}
          <p className="text-[#E0E0E0] text-sm mb-3">
            Versión: <span className="text-[#6fbf73] font-bold">{VERSION}</span>
          </p>
          {open ? (
            <p className="text-[#BDBDBD] text-sm mb-2">IP del servidor:</p>
          ) : (
            <p className="text-[#BDBDBD] text-xs sm:text-sm leading-relaxed mb-4">
              Esto es solo una versión de prueba. Todavía no es la fase final.
              Es únicamente para los usuarios que deseen ingresar con la
              siguiente dirección IP:
            </p>
          )}
          <p className="inline-block bg-[#1a1a1a] border-2 border-[#2f3a33] px-3 py-2 text-[#6fbf73] font-bold text-sm sm:text-base break-all select-all mb-4">
            {SERVER_IP}
          </p>
          <div>
            <a href={DRIVE} target="_blank" rel="noopener noreferrer" className="text-sm text-[#d9b25f] underline hover:text-[#6fbf73]">
              Ver los mods del servidor (Google Drive)
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
