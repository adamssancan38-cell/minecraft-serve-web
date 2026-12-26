import FloatingMobs from "@/components/FloatingMobs";
import Countdown from "@/components/Countdown";
import CommentsSection from "@/components/CommentsSection";
import BackgroundMusic from "@/components/BackgroundMusic";

const TEAM = [
  {
    name: "Adams",
    photo: "adams",
    role: "Developer & Admin",
    bio: "Developer y admin. Programa a las 3 a.m., rompe el sitio a las 3:05 y lo arregla a las 3:06 diciendo que era “a propósito”. Si algo funciona, fue él; si algo falla, fue el caché.",
  },
  {
    name: "Jimmy Álava",
    photo: "jimmy",
    role: "Editor de audio y video",
    bio: "Editor de audio y video. Le pone música épica hasta a cuando te caes al vacío. Si lo dejas, convierte a un creeper en película de Hollywood.",
  },
  {
    name: "Carlos Alberto “Culo Abierto”",
    photo: "carlos",
    role: "Cofundador",
    bio: "Jugador promedio: todo chill, todo bacán. Duerme en la cancha con el inventario lleno y, si lo invitas a pelear, responde “ahorita, déjame descansar”. Cobra en manzanas doradas.",
  },
  {
    name: "Donovan Suárez",
    photo: "donovan",
    role: "Cofundador",
    bio: "Su foto es un payaso y aun así es de los más serios del server. Llegó para animar el chat y se queda porque ni los creepers se atreven a explotarlo.",
  },
  {
    name: "“Michael Jackson”",
    photo: "michael",
    role: "Cofundador",
    bio: "Siempre te mira como si supiera quién se robó los diamantes. Aparece de la nada: no se sabe si es moonwalk o lag.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen text-white relative overflow-hidden">
      <BackgroundMusic />
      <FloatingMobs />

      <div className="relative z-10">
        {/* ========== HEADER / HERO ========== */}
        <header className="relative overflow-hidden border-b border-[#2f3a33] bg-[#1a1a1a] min-h-[85vh] flex items-center">
          {/* Video de fondo en bucle (solo en la parte de los títulos) */}
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover opacity-60"
          >
            <source src="/videos/background.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/70" />
          <div className="absolute top-0 left-0 right-0 h-[72px] grass-strip" />

          <div className="relative max-w-4xl mx-auto text-center px-4 pt-24 pb-16">
            {/* Logo: pico + creeper */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <img src="/img/pickaxe.png" alt="Pico de diamante" width={96} height={96} className="w-20 h-20 sm:w-24 sm:h-24 pixel-bg" />
              <img
                src="/img/creeper.png"
                alt="Creeper"
                width={96}
                height={96}
                className="w-20 h-20 sm:w-24 sm:h-24 pixel-bg border border-black"
              />
            </div>
            <h1
              className="text-xl sm:text-3xl md:text-4xl text-[#6fbf73] tracking-tight leading-relaxed mb-4"
            >
              Server de Minecraft para los Papupanas
            </h1>
            <h2
              className="text-xs sm:text-base text-[#d9b25f] tracking-wide mb-3"
            >
              Servidor privado
            </h2>
            <p className="text-sm text-[#E0E0E0] tracking-tight">
              Para los jugadores de Minecraft &amp; los Papupanas
            </p>

            <div className="flex justify-center gap-1 mt-6">
              {Array.from({ length: 9 }).map((_, i) => (
                <div
                  key={i}
                  className={`w-6 h-6 border border-[#2f3a33] ${
                    i === 4 ? "bg-[#6fbf73]" : i % 2 === 0 ? "bg-[#8B6914]" : "bg-[#757575]"
                  }`}
                />
              ))}
            </div>
          </div>
        </header>

        {/* ========== COUNTDOWN ========== */}
        <section className="py-12 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="reveal inline-block px-4 py-2 text-xl sm:text-2xl font-bold text-[#d9b25f] tracking-tight mb-4">
              Cuenta regresiva
            </h2>
            <p className="inline-block px-3 py-1 text-[#E0E0E0] mb-8 text-sm">
              Faltan para el <span className="text-[#6fbf73] font-bold">27 de Diciembre</span>
            </p>
            <Countdown />

            {/* ===== VERSIÓN DE PRUEBA (temporal) ===== */}
            <div
              className="mt-10 mx-auto max-w-xl p-5 border border-[#d9b25f] text-center"
            >
              <p className="text-[#d9b25f] font-bold text-sm tracking-tight mb-3">
                VERSIÓN DE PRUEBA
              </p>
              <p className="text-[#E0E0E0] text-sm mb-3">
                Versión: <span className="text-[#6fbf73] font-bold">1.21.1 NeoForge</span>
              </p>
              <p className="text-[#BDBDBD] text-xs sm:text-sm leading-relaxed mb-4">
                Esto es solo una versión de prueba. Todavía no es la fase final.
                Es únicamente para los usuarios que deseen ingresar con la
                siguiente dirección IP:
              </p>
              <p className="inline-block bg-[#1a1a1a] border-2 border-[#2f3a33] px-3 py-2 text-[#6fbf73] font-bold text-sm sm:text-base break-all select-all mb-4">
                tissues-priority.tun.ply.gg
              </p>
              <div>
                <a
                  href="https://drive.google.com/drive/folders/1P6OR-Y_fRU69Ov1TB2Up1fT-3crvScEZ?usp=drive_link"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#d9b25f] underline hover:text-[#6fbf73]"
                >
                  Ver los mods del servidor (Google Drive)
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ========== INFORMACIÓN ========== */}
        <section className="py-12 px-4 border-y border-[#2f3a33] bg-black/30">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8"><h2 className="reveal inline-block px-4 py-2 text-xl sm:text-2xl font-bold text-[#6fbf73] tracking-tight">
              Qué va a pasar
            </h2></div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Tarjeta 1 */}
              <div
                className="reveal lift rounded-lg p-6 bg-[#171d19] border border-[#2f3a33]"
              >
                <h3 className="text-lg font-bold text-[#6fbf73] mb-2">
                  Actualizaciones del Servidor
                </h3>
                <p className="text-[#BDBDBD] text-sm leading-relaxed">
                  Próximamente se implementarán actualizaciones importantes en el
                  servidor. Nuevos plugins, mejoras de rendimiento y
                  configuraciones optimizadas para una mejor experiencia de
                  juego.
                </p>
              </div>

              {/* Tarjeta 2 */}
              <div
                className="reveal lift rounded-lg p-6 bg-[#171d19] border border-[#2f3a33]"
              >
                <h3 className="text-lg font-bold text-[#6fbf73] mb-2">
                  Opiniones y Feedback
                </h3>
                <p className="text-[#BDBDBD] text-sm leading-relaxed">
                  Se abrirá un espacio para que los jugadores compartan sus
                  opiniones sobre el servidor. Tu voz importa y ayudará a
                  mejorar la experiencia para todos.
                </p>
              </div>

              {/* Tarjeta 3 */}
              <div
                className="reveal lift rounded-lg p-6 bg-[#171d19] border border-[#2f3a33]"
              >
                <h3 className="text-lg font-bold text-[#6fbf73] mb-2">
                  Retomando el Servidor
                </h3>
                <p className="text-[#BDBDBD] text-sm leading-relaxed">
                  El servidor será retomado con nuevas energías. Se planean
                  eventos especiales, nuevas modalidades de juego y una
                  comunidad más activa que nunca.
                </p>
              </div>

              {/* Tarjeta 4 */}
              <div
                className="reveal lift rounded-lg p-6 bg-[#171d19] border border-[#2f3a33]"
              >
                <h3 className="text-lg font-bold text-[#6fbf73] mb-2">
                  Nuevas Construcciones
                </h3>
                <p className="text-[#BDBDBD] text-sm leading-relaxed">
                  Se prepararán nuevas zonas de construcción, worlds
                  personalizados y proyectos colaborativos para que todos los
                  Papupanas puedan disfrutar.
                </p>
              </div>
            </div>

            {/* Mensaje destacado */}
            <div
              className="mt-8 p-4 bg-[#2E7D32]/20 border-2 border-[#6fbf73] text-center"
            >
              <p className="text-[#6fbf73] text-sm tracking-wide">
                <strong>27 de Diciembre</strong> — ¡La fecha del
                renacimiento del servidor! ¡Prepárate!
              </p>
            </div>
          </div>
        </section>

        {/* ========== FORO / COMENTARIOS ========== */}
        <section id="foro" className="py-12 px-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-3"><h2 className="reveal inline-block px-4 py-2 text-xl sm:text-2xl font-bold text-[#6fbf73] tracking-tight">
              Foro de la comunidad
            </h2></div>
            <p className="text-center mb-8"><span className="inline-block px-3 py-1 text-[#E0E0E0] text-sm">
              Escribe en el foro. Los mensajes públicos también llegan al
              administrador
            </span></p>

            <div
              className="reveal lift rounded-lg p-6 bg-[#171d19] border border-[#2f3a33]"
            >
              <CommentsSection />
            </div>
          </div>
        </section>

        {/* ========== EQUIPO ========== */}
        <section className="py-12 px-4">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-3">
              <h2 className="reveal inline-block px-4 py-2 text-xl sm:text-2xl font-bold text-[#d9b25f] tracking-tight">
                Los creadores
              </h2>
            </div>
            <p className="text-center mb-10">
              <span className="inline-block px-3 py-1 text-[#E0E0E0] text-sm">
                Los cofundadores del server (sí, los responsables de todo)
              </span>
            </p>

            <div className="flex flex-wrap justify-center gap-6">
              {TEAM.map((m) => (
                <article
                  key={m.name}
                  className="reveal lift w-full max-w-[260px] bg-[#171d19] border border-[#2f3a33]"
                >
                  <img
                    src={`/img/team/${m.photo}.jpg`}
                    alt={m.name}
                    width={260}
                    height={325}
                    loading="lazy"
                    className="w-full aspect-[4/5] object-cover border-b border-[#2f3a33]"
                  />
                  <div className="p-4 text-center">
                    <h3 className="text-[11px] leading-relaxed text-[#6fbf73] mb-2">{m.name}</h3>
                    <span className="inline-block bg-[#d9b25f] text-black text-xs font-bold px-2 py-1 mb-3">
                      {m.role}
                    </span>
                    <p className="text-[#E0E0E0] text-xs leading-relaxed">{m.bio}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ========== FOOTER ========== */}
        <footer className="py-8 px-4 border-t border-[#2f3a33] bg-[#171d19]">
          <div className="max-w-4xl mx-auto text-center">
            <div className="flex justify-center gap-3 mb-4">
              {["creeper", "enderman", "skeleton"].map((m) => (
                <img key={m} src={`/img/${m}.png`} alt="" width={40} height={40} className="w-10 h-10 pixel-bg border-2 border-black" />
              ))}
            </div>
            <div className="flex justify-center gap-1 mb-4">
              {Array.from({ length: 13 }).map((_, i) => (
                <div
                  key={i}
                  className={`w-4 h-4 border border-[#2f3a33] ${
                    i % 3 === 0
                      ? "bg-[#6fbf73]"
                      : i % 3 === 1
                        ? "bg-[#8B6914]"
                        : "bg-[#757575]"
                  }`}
                />
              ))}
            </div>
            <p className="mb-3 text-base font-bold text-[#d9b25f]">Este proyecto está culminando para proseguir a fases finales.</p>
            <p className="text-[#757575] text-xs tracking-tight">
              Server de Minecraft para los Papupanas © {new Date().getFullYear()}
            </p>
            <p className="text-[#555] text-xs mt-1">
              Para los jugadores de Minecraft &amp; los Papupanas
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
