import { Logo } from "../components/ui";
import { LangToggle, useLang } from "../lib/i18n";
import { navigate } from "../lib/router";

const GALLERY = [
  { src: "/images/thumbs/great-wave.webp", ro: "Marele Val", en: "The Great Wave" },
  { src: "/images/thumbs/starry-night.webp", ro: "Noapte înstelată", en: "The Starry Night" },
  { src: "/images/thumbs/mona-lisa.webp", ro: "Mona Lisa", en: "Mona Lisa" },
  { src: "/images/thumbs/colosseum.webp", ro: "Colosseum", en: "Colosseum" },
  { src: "/images/thumbs/machu-picchu.webp", ro: "Machu Picchu", en: "Machu Picchu" },
  { src: "/images/thumbs/bucharest-calea-victoriei.webp", ro: "Calea Victoriei", en: "Calea Victoriei" },
];

export default function LandingPage() {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <div className="landing-page pt-home min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3 focus:text-black">
        {ro ? "Sari la conținut" : "Skip to content"}
      </a>
      <header className="pt-home-nav">
        <div className="pt-home-wrap flex items-center justify-between gap-4 py-4">
          <a href="/" aria-label="PuzzleTogether"><Logo dark size={36} /></a>
          <LangToggle />
        </div>
      </header>
      <main id="main">
        <section className="pt-home-hero">
          <div className="pt-home-wrap grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-[1.02fr_.98fr] lg:gap-16">
            <div className="pt-home-copy">
              <a className="sv-back" href="/">← {ro ? "Acasă" : "Home"}</a>
              <h1 className="pt-home-title">Puzzle</h1>
              <p className="pt-home-lead">{ro ? "Alege o imagine și numărul de piese, apoi invită ceilalți jucători." : "Choose a picture and piece count, then invite other players."}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button className="btn-primary" onClick={() => navigate("/create")}>{ro ? "Creează un puzzle" : "Create a puzzle"} <span aria-hidden>→</span></button>
                <button className="btn-secondary" onClick={() => navigate("/join")}>{ro ? "Am o invitație" : "I have an invitation"}</button>
              </div>
            </div>
            <figure className="pt-home-main-image mx-auto">
              <img src="/images/full/great-wave.webp" alt={ro ? "Marele Val de la Kanagawa" : "The Great Wave off Kanagawa"} />
            </figure>
          </div>
        </section>
        <section id="colectie" className="pt-home-section scroll-mt-24">
          <div className="pt-home-wrap">
            <div className="pt-home-section-head"><h2>{ro ? "Imagini pentru puzzle" : "Puzzle pictures"}</h2><p>{ro ? "Alege din colecție sau încarcă o fotografie." : "Choose from the collection or upload a photo."}</p></div>
            <div className="pt-home-gallery">{GALLERY.map((item, index) => (
              <button key={item.src} className="pt-home-gallery-card" onClick={() => navigate("/create")} aria-label={(ro ? "Alege " : "Choose ") + (ro ? item.ro : item.en)}>
                <img src={item.src} alt="" loading={index < 2 ? "eager" : "lazy"} /><span>{ro ? item.ro : item.en}</span>
              </button>
            ))}</div>
            <div className="pt-home-gallery-foot"><button onClick={() => navigate("/create")}>{ro ? "Vezi toate imaginile" : "See all pictures"} →</button></div>
          </div>
        </section>
      </main>
    </div>
  );
}
