import { Logo } from "../components/ui";
import { LangToggle, useLang } from "../lib/i18n";
import { navigate } from "../lib/router";
import "../survival/survival.css";

export default function CoachingPage() {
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
        <a className="sv-back" href="/">
          ← {ro ? "Acasă" : "Home"}
        </a>
        <p className="pt-home-kicker">
          {ro ? "PERSPECTIVE ÎN COMUN" : "SHARED PERSPECTIVES"}
        </p>
        <h1 className="sv-display">
          {ro ? "Coaching de grup" : "Group coaching"}
        </h1>
        <p className="activity-lead">
          {ro
            ? "Exerciții facilitate. Experiențe de dus mai departe."
            : "Facilitated exercises. Insights to take with you."}
        </p>
        <a
          className="coaching-exercise"
          href="/coaching/desert"
          onClick={(event) => {
            if (
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              event.button === 0
            ) {
              event.preventDefault();
              navigate("/coaching/desert");
            }
          }}
        >
          <img src="/images/desert-survival.svg" alt="" />
          <div>
            <p className="pt-home-kicker">
              {ro ? "DECIZIE ȘI COLABORARE" : "DECISIONS & COLLABORATION"}
            </p>
            <h2>{ro ? "Supraviețuire în deșert" : "Desert survival"}</h2>
            <p>
              {ro
                ? "15 obiecte. O decizie personală. O soluție împreună."
                : "15 objects. Your own decision. A shared solution."}
            </p>
            <div className="sv-meta">
              <span>60–90 min</span>
              <span>{ro ? "2–60 participanți" : "2–60 participants"}</span>
              <span>RO / EN</span>
            </div>
            <span className="sv-text-link">
              {ro ? "Deschide exercițiul" : "Open exercise"} →
            </span>
          </div>
        </a>
      </main>
    </div>
  );
}
