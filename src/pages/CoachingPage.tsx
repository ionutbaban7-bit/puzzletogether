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
        <h1 className="sv-display">
          {ro ? "Coaching de grup" : "Group coaching"}
        </h1>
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
          <img src="/illustrations/desert-survival.svg" alt="" />
          <div>
            <h2>{ro ? "Supraviețuire în deșert" : "Desert survival"}</h2>
            <p>
              {ro
                ? "Ordonează 15 obiecte individual, apoi stabilește un clasament cu echipa."
                : "Rank 15 objects on your own, then agree on a team ranking."}
            </p>
            <div className="sv-meta">
              <span>60–90 min</span>
              <span>{ro ? "2–60 participanți" : "2–60 participants"}</span>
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
