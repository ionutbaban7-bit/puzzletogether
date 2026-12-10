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
        <h1 className="pt-home-title">
          {ro ? "Activități" : "Activities"}
        </h1>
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
              <div>
                <h2>Puzzle</h2>
                <span className="activity-arrow" aria-hidden>
                  ↗
                </span>
              </div>
              <p>
                {ro
                  ? "Alege o imagine și rezolvă puzzle-ul cu ceilalți."
                  : "Choose a picture and solve the puzzle with others."}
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
              <img src="/illustrations/desert-survival.svg" alt="" />
            </div>
            <div className="activity-category-copy">
              <div>
                <h2>{ro ? "Coaching de grup" : "Group coaching"}</h2>
                <span className="activity-arrow" aria-hidden>
                  ↗
                </span>
              </div>
              <p>
                {ro
                  ? "Exerciții de colaborare și decizie în echipă."
                  : "Exercises in teamwork and group decision-making."}
              </p>
            </div>
          </a>
        </div>
      </main>
    </div>
  );
}
