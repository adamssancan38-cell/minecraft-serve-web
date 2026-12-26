"use client";

import { useEffect, useState } from "react";

const style = "absolute inset-0 w-full h-full object-cover opacity-60";

/** En el celular se muestra una imagen; el video solo se descarga en pantallas anchas. */
export default function BackgroundVideo() {
  const [wide, setWide] = useState(false);
  useEffect(() => setWide(window.matchMedia("(min-width: 768px)").matches), []);
  return wide ? (
    <video autoPlay loop muted playsInline poster="/img/fondo.jpg" className={style}>
      <source src="/videos/background.mp4" type="video/mp4" />
    </video>
  ) : (
    <img src="/img/fondo.jpg" alt="" className={style} />
  );
}
