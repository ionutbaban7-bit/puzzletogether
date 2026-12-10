import { Logo } from "../components/ui";
import { LangToggle, useLang } from "../lib/i18n";
import { navigate } from "../lib/router";
import "../survival/survival.css";

export default function HomePage() {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <div className="landing-page pt-home activity-home min-h-dvh">
      <header className="pt-home-nav">
        <div className="pt-home-wrap flex items-center justify-between gap-4 py-4">
          <a href="/" aria-label="PuzzleTogether">
            <Logo dark size={36} />
          </a>
          <LangToggle />
        </div>
      </header>
      <main className="pt-home-wrap activity-main">
        <p className="pt-home-kicker">
          {ro ? "UN LOC PENTRU A FI ÎMPREUNĂ" : "A PLACE TO COME TOGETHER"}
        </p>
        <h1 className="pt-home-title">
          {ro ? "Mai bine" : "Better"}
          <br />
          <span>{ro ? "împreună." : "together."}</span>
        </h1>
        <p className="activity-lead">
          {ro
            ? "Un puzzle de construit. O perspectivă de descoperit."
            : "A puzzle to build. A perspective to discover."}
        </p>
        <div className="activity-categories">
          <a
            className="activity-category"
            href="/puzzles"
            onClick={(event) => {
              if (
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                event.button === 0
              ) {
                event.preventDefault();
                navigate("/puzzles");
              }
            }}
          >
            <div className="activity-cover">
              <img src="/images/full/great-wave.webp" alt="" />
            </div>
            <div className="activity-category-copy">
              <span className="pt-home-kicker">
                01 / {ro ? "JOACĂ" : "PLAY"}
              </span>
              <div>
                <h2>Puzzle</h2>
                <span className="activity-arrow" aria-hidden>
                  ↗
                </span>
              </div>
              <p>
                {ro
                  ? "Piesă cu piesă, în același ritm."
                  : "Piece by piece, in the same rhythm."}
              </p>
            </div>
          </a>
          <a
            className="activity-category"
            href="/coaching"
            onClick={(event) => {
              if (
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                event.button === 0
              ) {
                event.preventDefault();
                navigate("/coaching");
              }
            }}
          >
            <div className="activity-cover">
              <img src="/images/desert-survival.svg" alt="" />
            </div>
            <div className="activity-category-copy">
              <span className="pt-home-kicker">
                02 / {ro ? "DESCOPERĂ" : "EXPLORE"}
              </span>
              <div>
                <h2>{ro ? "Coaching de grup" : "Group coaching"}</h2>
                <span className="activity-arrow" aria-hidden>
                  ↗
                </span>
              </div>
              <p>
                {ro
                  ? "Decizii, perspective și conversații care contează."
                  : "Decisions, perspectives and conversations that matter."}
              </p>
            </div>
          </a>
        </div>
      </main>
      <footer className="activity-footer pt-home-wrap">
        <span>
          {ro
            ? "Fără cont. De pe orice dispozitiv."
            : "No account. Any device."}
        </span>
        <span>RO / EN</span>
      </footer>
    </div>
  );
}
