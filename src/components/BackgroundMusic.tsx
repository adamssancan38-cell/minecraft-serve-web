"use client";

import { useRef, useState } from "react";

/** Música de fondo en bucle. Se descarga solo cuando se toca el botón. */
export default function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [available, setAvailable] = useState(true);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.volume = 0.4;
      audio.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        loop
        preload="none"
        onError={() => setAvailable(false)}
      >
        <source src="/audio/background.mp3" type="audio/mpeg" />
      </audio>
      {available && (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Silenciar música" : "Activar música"}
          className="fixed bottom-4 right-4 z-50 px-4 h-11 rounded-md text-xs bg-[#2d2d2d] border border-[#2f3a33] hover:border-[#6fbf73] cursor-pointer"
          style={{ boxShadow: "inset 2px 2px 0 #3d3d3d, 3px 3px 0 #0a0a0a" }}
        >
          {playing ? "Pausa" : "Música"}
        </button>
      )}
    </>
  );
}
