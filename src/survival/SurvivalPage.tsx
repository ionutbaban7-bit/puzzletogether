import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import activity from "../../shared/desert.json";
import { Logo } from "../components/ui";
import { LangToggle, pick, useLang } from "../lib/i18n";
import { navigate } from "../lib/router";
import {
  credentialFor,
  errorMessage,
  forget,
  remember,
  survivalApi,
  SurvivalError,
} from "./api";
import type { Access, Result, Stage, SurvivalSession, Team } from "./types";
import "./survival.css";

const ITEM_IDS = activity.items.map((item) => item.id);
const itemById = new Map(activity.items.map((item) => [item.id, item]));
const STAGES: Stage[] = [
  "lobby",
  "individual",
  "teams",
  "consensus",
  "results",
];
const validOrder = (order: unknown): order is string[] =>
  Array.isArray(order) &&
  order.length === ITEM_IDS.length &&
  new Set(order).size === ITEM_IDS.length &&
  order.every((id) => ITEM_IDS.includes(id));
const stageName = (stage: Stage, ro: boolean) =>
  ({
    lobby: ro ? "Pregătire" : "Welcome",
    individual: ro ? "Individual" : "Individual",
    teams: ro ? "Echipe" : "Teams",
    consensus: ro ? "Consens" : "Consensus",
    results: ro ? "Rezultate" : "Results",
    closed: ro ? "Încheiat" : "Ended",
  })[stage];
const teamName = (team: Pick<Team, "name">, ro: boolean) =>
  `${ro ? "Echipa" : "Team"} ${team.name}`;
const number = (value: number | null | undefined, ro: boolean) =>
  value == null
    ? "—"
    : new Intl.NumberFormat(ro ? "ro-RO" : "en-GB", {
        maximumFractionDigits: 1,
      }).format(value);
const signed = (value: number | undefined, ro: boolean) =>
  value == null ? "—" : `${value > 0 ? "+" : ""}${number(value, ro)}`;

function Shell({
  children,
  name,
  extra,
}: {
  children: ReactNode;
  name?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="sv-page">
      <header className="sv-wrap sv-nav">
        <a href="/" aria-label="PuzzleTogether">
          <Logo dark size={34} />
        </a>
        <div className="sv-nav-actions">
          <span className="sv-small">{name}</span>
          {extra}
          <LangToggle dark />
        </div>
      </header>
      <main className="sv-wrap sv-main">{children}</main>
    </div>
  );
}
function Scenario() {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <details className="sv-details">
      <summary>{ro ? "Scenariul și regulile" : "Scenario & rules"}</summary>
      <div className="sv-sub">
        {activity.scenario.map((paragraph, index) => (
          <p key={index}>{pick(paragraph, lang)}</p>
        ))}
        <ul>
          {activity.assumptions.map((rule, index) => (
            <li key={index}>{pick(rule, lang)}</li>
          ))}
        </ul>
        <p className="sv-note">
          {ro
            ? "Mai întâi decide fiecare, fără consultare. Apoi construiți un singur clasament prin consens: comparați argumentele, nu votați și nu calculați media pozițiilor."
            : "First decide individually, without discussion. Then build one ranking by consensus: compare reasoning rather than voting or averaging positions."}
        </p>
      </div>
    </details>
  );
}
function Entry({
  code: preset,
  onJoined,
}: {
  code?: string;
  onJoined?: (access: Access) => void;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const [code, setCode] = useState(preset || "");
  const [name, setName] = useState("");
  const [hostName, setHostName] = useState("");
  const [title, setTitle] = useState("");
  const [teamCount, setTeamCount] = useState(4);
  const [individualMinutes, setIndividualMinutes] = useState(10);
  const [teamMinutes, setTeamMinutes] = useState(25);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function enter(create: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const access = create
        ? await survivalApi.create({
            name: hostName.trim(),
            title,
            teamCount,
            individualMinutes,
            teamMinutes,
          })
        : await survivalApi.join(code.trim().toUpperCase(), name.trim());
      remember(access);
      if (onJoined && preset === access.session.code) onJoined(access);
      else navigate(`/coaching/desert/${access.session.code}?lang=${lang}`);
    } catch (error) {
      setError(errorMessage(error, ro));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell>
      <a className="sv-back" href="/coaching">
        ← {ro ? "Coaching de grup" : "Group coaching"}
      </a>
      <p className="sv-kicker">
        {ro ? "DECIZIE ȘI COLABORARE" : "DECISIONS & COLLABORATION"}
      </p>
      <h1 className="sv-display mt-3">{pick(activity.title, lang)}</h1>
      <p className="sv-sub mt-4">{pick(activity.intro, lang)}</p>
      {error && (
        <div role="alert" className="sv-error">
          {error}
        </div>
      )}
      <div className={preset ? "sv-personal sv-section" : "sv-entry"}>
        <section className="sv-panel">
          <h2>{ro ? "Participă" : "Join in"}</h2>
          <p className="sv-sub">
            {ro
              ? "Intră cu numele tău și codul de pe ecran."
              : "Enter your name and the code on the screen."}
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void enter(false);
            }}
          >
            <fieldset disabled={busy}>
              <label className="sv-field" htmlFor="sv-join-code">
                {ro ? "Codul sesiunii" : "Session code"}
                <input
                  id="sv-join-code"
                  className="sv-input sv-code-input"
                  required
                  maxLength={6}
                  minLength={6}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  pattern="[A-Za-z2-9]{6}"
                  value={code}
                  readOnly={!!preset}
                  onChange={(event) =>
                    setCode(event.target.value.toUpperCase())
                  }
                  placeholder="ABC234"
                />
              </label>
              <label className="sv-field" htmlFor="sv-name">
                {ro ? "Numele tău" : "Your name"}
                <input
                  id="sv-name"
                  className="sv-input"
                  required
                  maxLength={32}
                  autoComplete="nickname"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <button
                className="sv-button sv-wide"
                disabled={busy || !name.trim()}
              >
                {busy
                  ? ro
                    ? "Se conectează…"
                    : "Connecting…"
                  : ro
                    ? "Intră în sesiune"
                    : "Join session"}{" "}
                <span aria-hidden>→</span>
              </button>
            </fieldset>
          </form>
        </section>
        {!preset && (
          <section className="sv-panel">
            <h2>{ro ? "Facilitează" : "Facilitate"}</h2>
            <p className="sv-sub">
              {ro
                ? "Creează sesiunea. Tu alegi ritmul și echipele."
                : "Create a session. You set the pace and the teams."}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void enter(true);
              }}
            >
              <fieldset disabled={busy}>
                <label className="sv-field" htmlFor="sv-host-name">
                  {ro ? "Numele tău" : "Your name"}
                  <input
                    id="sv-host-name"
                    className="sv-input"
                    required
                    maxLength={32}
                    autoComplete="nickname"
                    value={hostName}
                    onChange={(event) => setHostName(event.target.value)}
                  />
                </label>
                <details className="mb-5">
                  <summary className="sv-small cursor-pointer py-2">
                    {ro
                      ? `Opțiuni · ${teamCount} echipe · ${individualMinutes} + ${teamMinutes} min`
                      : `Options · ${teamCount} teams · ${individualMinutes} + ${teamMinutes} min`}
                  </summary>
                  <div className="mt-3">
                    <label className="sv-field" htmlFor="sv-title">
                      {ro
                        ? "Numele sesiunii (opțional)"
                        : "Session title (optional)"}
                      <input
                        id="sv-title"
                        className="sv-input"
                        maxLength={80}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                      />
                    </label>
                    <label className="sv-field" htmlFor="sv-team-count">
                      {ro ? "Număr de echipe" : "Number of teams"}
                      <select
                        id="sv-team-count"
                        aria-label={ro ? "Număr de echipe" : "Number of teams"}
                        className="sv-select"
                        value={teamCount}
                        onChange={(event) =>
                          setTeamCount(Number(event.target.value))
                        }
                      >
                        {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label
                        className="sv-field"
                        htmlFor="sv-individual-minutes"
                      >
                        {ro ? "Individual · minute" : "Individual · minutes"}
                        <input
                          id="sv-individual-minutes"
                          className="sv-input"
                          type="number"
                          min={1}
                          max={60}
                          required
                          value={individualMinutes}
                          onChange={(event) =>
                            setIndividualMinutes(Number(event.target.value))
                          }
                        />
                      </label>
                      <label className="sv-field" htmlFor="sv-team-minutes">
                        {ro ? "Consens · minute" : "Consensus · minutes"}
                        <input
                          id="sv-team-minutes"
                          className="sv-input"
                          type="number"
                          min={1}
                          max={90}
                          required
                          value={teamMinutes}
                          onChange={(event) =>
                            setTeamMinutes(Number(event.target.value))
                          }
                        />
                      </label>
                    </div>
                  </div>
                </details>
                <button
                  className="sv-button sv-button-quiet sv-wide"
                  disabled={busy || !hostName.trim()}
                >
                  {busy
                    ? ro
                      ? "Se creează…"
                      : "Creating…"
                    : ro
                      ? "Creează sesiune"
                      : "Create session"}{" "}
                  <span aria-hidden>→</span>
                </button>
              </fieldset>
            </form>
          </section>
        )}
      </div>
      <div className="sv-personal sv-section">
        <Scenario />
        <p className="sv-small mt-4">
          {ro
            ? "60–90 min, cu discuția finală. Filmul se prezintă separat, de către facilitator."
            : "60–90 minutes including debrief. The facilitator presents the video separately."}
        </p>
      </div>
    </Shell>
  );
}

function useLiveSession(code: string, credential: string) {
  const [session, setSession] = useState<SurvivalSession | null>(null);
  const [online, setOnline] = useState(true);
  const [fatal, setFatal] = useState<unknown>(null);
  const accept = useCallback((next: SurvivalSession) => {
    setSession((current) =>
      !current || next.revision >= current.revision ? next : current,
    );
    setOnline(true);
    setFatal(null);
  }, []);
  const reload = useCallback(async () => {
    if (!credential) return;
    const next = await survivalApi.get(code, credential);
    accept(next);
  }, [code, credential, accept]);
  useEffect(() => {
    if (!credential) return;
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    let inFlight = false;
    async function poll() {
      if (!active || inFlight) return;
      inFlight = true;
      controller = new AbortController();
      const abort = setTimeout(() => controller?.abort(), 20_000);
      try {
        const next = await survivalApi.get(code, credential, controller.signal);
        if (active) accept(next);
      } catch (error) {
        if (active) {
          setOnline(false);
          if (
            error instanceof SurvivalError &&
            ["session_invalid", "session_missing"].includes(error.code)
          )
            setFatal(error);
        }
      } finally {
        clearTimeout(abort);
        inFlight = false;
        if (active) timeout = setTimeout(poll, document.hidden ? 10_000 : 2500);
      }
    }
    const wake = () => {
      if (document.hidden) return;
      clearTimeout(timeout);
      void poll();
    };
    void poll();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      active = false;
      clearTimeout(timeout);
      controller?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [code, credential, accept]);
  return { session, online, fatal, accept, reload };
}
function Timer({ session }: { session: SurvivalSession }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const [, tick] = useState(0);
  const offset = useMemo(
    () => session.serverNow - Date.now(),
    [session.serverNow],
  );
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!session.timer) return null;
  const { endsAt, remainingMs } = session.timer;
  const seconds = Math.max(
    0,
    Math.ceil(
      (endsAt === null ? remainingMs || 0 : endsAt - Date.now() - offset) /
        1000,
    ),
  );
  return (
    <div
      className="sv-timer"
      role="timer"
      aria-label={ro ? "Timp rămas" : "Time remaining"}
    >
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:
      {String(seconds % 60).padStart(2, "0")}
      <small>
        {endsAt === null
          ? ro
            ? "Cronometru în pauză"
            : "Timer paused"
          : seconds === 0
            ? ro
              ? "Așteptăm facilitatorul"
              : "Waiting for facilitator"
            : ro
              ? "Timp orientativ"
              : "Suggested time"}
      </small>
    </div>
  );
}
function Progress({ stage }: { stage: Stage }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const current = stage === "closed" ? 4 : STAGES.indexOf(stage);
  return (
    <ol
      className="sv-progress"
      aria-label={ro ? "Etapele sesiunii" : "Session stages"}
    >
      {STAGES.map((entry, index) => (
        <li
          key={entry}
          aria-current={index === current ? "step" : undefined}
          data-done={index < current}
        >
          {String(index + 1).padStart(2, "0")} · {stageName(entry, ro)}
        </li>
      ))}
    </ol>
  );
}
type Act = (body: Record<string, unknown>) => Promise<boolean>;
function nextState(session: SurvivalSession, ro: boolean) {
  const total = session.participants.length;
  const submitted = session.participants.filter(
    (person) => person.submitted,
  ).length;
  const used = session.teams.filter((team) => team.memberCount > 0);
  const teamsDone = used.filter((team) => team.submitted).length;
  const info = {
    lobby: [
      total > 0,
      ro ? "Pornește etapa individuală" : "Start individual ranking",
      ro
        ? "Prezintă filmul și scenariul înainte de a porni."
        : "Present the video and scenario before starting.",
    ],
    individual: [
      submitted === total && total > 0,
      ro ? "Încheie etapa individuală" : "Finish individual stage",
      `${submitted} / ${total} ${ro ? "clasamente trimise" : "rankings submitted"}`,
    ],
    teams: [
      total > 0 && session.participants.every((person) => !!person.teamId),
      ro ? "Pornește consensul" : "Start team consensus",
      ro
        ? "Repartizează participanții și alege cine introduce consensul."
        : "Assign participants and choose who records the consensus.",
    ],
    consensus: [
      used.length > 0 && teamsDone === used.length,
      ro ? "Deschide rezultatele" : "Reveal results",
      `${teamsDone} / ${used.length} ${ro ? "echipe au trimis" : "teams submitted"}`,
    ],
    results: [
      true,
      ro ? "Încheie sesiunea" : "End session",
      ro
        ? "Rezultatele și exportul rămân disponibile în această sesiune."
        : "Results and export remain available in this session.",
    ],
    closed: [false, ro ? "Sesiune încheiată" : "Session ended", ""],
  }[session.stage];
  return {
    ready: info[0] as boolean,
    label: info[1] as string,
    hint: info[2] as string,
  };
}
function StageControl({
  session,
  act,
  busy,
}: {
  session: SurvivalSession;
  act: Act;
  busy: boolean;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const next = nextState(session, ro);
  return (
    <section className="sv-stage-box">
      <div className="sv-row">
        <div>
          <p className="sv-kicker">{ro ? "ETAPA CURENTĂ" : "CURRENT STAGE"}</p>
          <h2 className="sv-heading mt-2">{stageName(session.stage, ro)}</h2>
          <p className="sv-small mt-3">{next.hint}</p>
        </div>
        <Timer session={session} />
      </div>
      <button
        className="sv-button"
        disabled={busy || !next.ready}
        onClick={() => {
          if (
            session.stage === "results" &&
            !window.confirm(
              ro
                ? "Închei sesiunea? Rezultatele rămân accesibile."
                : "End the session? Results will remain accessible.",
            )
          )
            return;
          void act(
            session.stage === "results"
              ? { action: "close" }
              : { action: "advance", stage: session.stage },
          );
        }}
      >
        {busy ? (ro ? "Se salvează…" : "Saving…") : next.label}{" "}
        <span aria-hidden>→</span>
      </button>
      {session.timer && (
        <details className="mt-3">
          <summary className="sv-small cursor-pointer py-2">
            {ro ? "Cronometru" : "Timer"}
          </summary>
          <div className="sv-actions">
            <button
              className="sv-button sv-button-quiet"
              disabled={busy}
              onClick={() =>
                void act({
                  action: "timer",
                  operation:
                    session.timer?.endsAt === null ? "resume" : "pause",
                })
              }
            >
              {session.timer.endsAt === null
                ? ro
                  ? "Continuă"
                  : "Resume"
                : ro
                  ? "Pauză"
                  : "Pause"}
            </button>
            <button
              className="sv-button sv-button-quiet"
              disabled={busy}
              onClick={() => void act({ action: "timer", operation: "extend" })}
            >
              +5 min
            </button>
          </div>
          <p className="sv-small mt-2">
            {ro
              ? "Cronometrul este orientativ. Tu decizi când se schimbă etapa."
              : "The timer is advisory. You decide when the stage changes."}
          </p>
        </details>
      )}
    </section>
  );
}
function Invite({ session }: { session: SurvivalSession }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const link = `${window.location.origin}/coaching/desert/${session.code}?lang=${lang}`;
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="sv-invite">
      <img
        className="sv-qr"
        src={`/api/survival/${session.code}/qr?lang=${lang}`}
        alt={
          ro ? "Cod QR pentru participanți" : "Participant invitation QR code"
        }
        width={150}
        height={150}
      />
      <div>
        <p className="sv-small">{ro ? "Codul sesiunii" : "Session code"}</p>
        <p className="sv-code">{session.code}</p>
        <p className="sv-link">{link}</p>
        <button
          className="sv-button sv-button-quiet"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setCopyError(false);
            } catch {
              setCopyError(true);
            }
          }}
        >
          {copied
            ? ro
              ? "Copiat"
              : "Copied"
            : ro
              ? "Copiază invitația"
              : "Copy invite"}
        </button>
        {copyError && (
          <p className="sv-small mt-2" role="status">
            {ro
              ? "Selectează și copiază linkul afișat mai sus."
              : "Select and copy the link shown above."}
          </p>
        )}
      </div>
    </div>
  );
}
function Roster({
  session,
  act,
  busy,
}: {
  session: SurvivalSession;
  act: Act;
  busy: boolean;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <section className="sv-panel">
      <div className="sv-row">
        <h2>
          {ro ? "Participanți" : "Participants"}{" "}
          <span className="sv-small">{session.participants.length} / 60</span>
        </h2>
        {session.stage === "teams" && (
          <button
            className="sv-button sv-button-quiet"
            disabled={busy}
            onClick={() => {
              if (
                session.participants.some((p) => p.teamId) &&
                !window.confirm(
                  ro
                    ? "Redistribui aleatoriu toți participanții?"
                    : "Randomly reassign all participants?",
                )
              )
                return;
              void act({ action: "shuffle" });
            }}
          >
            {ro ? "Împarte automat" : "Auto-assign"}
          </button>
        )}
      </div>
      {!session.participants.length ? (
        <p className="sv-sub mt-4">
          {ro
            ? "Distribuie invitația. Participanții vor apărea aici."
            : "Share the invitation. Participants will appear here."}
        </p>
      ) : (
        <table className="sv-roster">
          <thead>
            <tr>
              <th>{ro ? "Nume" : "Name"}</th>
              <th>
                {session.stage === "teams"
                  ? ro
                    ? "Echipă"
                    : "Team"
                  : ro
                    ? "Individual"
                    : "Individual"}
              </th>
              <th>
                <span className="sr-only">{ro ? "Acțiuni" : "Actions"}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {session.participants.map((person) => (
              <tr key={person.id}>
                <td>{person.name}</td>
                <td>
                  {session.stage === "teams" ? (
                    <select
                      className="sv-select"
                      aria-label={`${ro ? "Echipă pentru" : "Team for"} ${person.name}`}
                      disabled={busy}
                      value={person.teamId || ""}
                      onChange={(event) =>
                        void act({
                          action: "assign",
                          participantId: person.id,
                          teamId: event.target.value || null,
                        })
                      }
                    >
                      <option value="">{ro ? "Alege" : "Choose"}</option>
                      {session.teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {teamName(team, ro)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={person.submitted ? "sv-done" : "sv-small"}>
                      {person.submitted
                        ? ro
                          ? "Trimis"
                          : "Submitted"
                        : ro
                          ? "În lucru"
                          : "In progress"}
                    </span>
                  )}
                </td>
                <td>
                  <button
                    className="sv-remove"
                    disabled={busy}
                    aria-label={`${ro ? "Elimină" : "Remove"} ${person.name}`}
                    onClick={() => {
                      if (
                        window.confirm(
                          `${ro ? "Elimini participantul și răspunsul său?" : "Remove this participant and their response?"} (${person.name})`,
                        )
                      )
                        void act({
                          action: "remove",
                          participantId: person.id,
                        });
                    }}
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {session.stage === "individual" &&
        session.participants.some((p) => p.submitted) && (
          <details className="mt-3">
            <summary className="sv-small cursor-pointer py-2">
              {ro
                ? "Redeschide un răspuns trimis"
                : "Reopen a submitted response"}
            </summary>
            <div className="sv-actions mt-2">
              {session.participants
                .filter((p) => p.submitted)
                .map((person) => (
                  <button
                    key={person.id}
                    className="sv-button sv-button-quiet"
                    disabled={busy}
                    onClick={() =>
                      void act({
                        action: "reopen-individual",
                        participantId: person.id,
                      })
                    }
                  >
                    {person.name} ↻
                  </button>
                ))}
            </div>
          </details>
        )}
    </section>
  );
}
function TeamPanel({
  session,
  act,
  busy,
}: {
  session: SurvivalSession;
  act: Act;
  busy: boolean;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const assigning = session.stage === "teams";
  return (
    <section className="sv-panel">
      <h2>{ro ? "Echipe" : "Teams"}</h2>
      <p className="sv-small">
        {ro
          ? "Reprezentantul introduce decizia întregii echipe."
          : "The representative records the whole team's decision."}
      </p>
      {session.teams.map((team) => {
        const members = session.participants.filter(
          (person) => person.teamId === team.id,
        );
        return (
          <article className="sv-team" key={team.id}>
            <div className="sv-row">
              <h3 className="sv-team-name">
                {teamName(team, ro)}{" "}
                <span className="sv-small">· {members.length}</span>
              </h3>
              {session.stage === "consensus" && (
                <span
                  className={team.submitted ? "sv-done sv-small" : "sv-small"}
                >
                  {team.submitted
                    ? ro
                      ? "Trimis"
                      : "Submitted"
                    : ro
                      ? "În discuție"
                      : "Discussing"}
                </span>
              )}
            </div>
            <ul>
              {members.map((person) => (
                <li key={person.id}>
                  {person.name}
                  {person.id === team.captainId && (
                    <span aria-label={ro ? "Reprezentant" : "Representative"}>
                      {" "}
                      *
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {!members.length && (
              <p className="sv-small mt-2">
                {ro
                  ? "Niciun participant repartizat."
                  : "No participants assigned."}
              </p>
            )}
            {!!members.length && (
              <label className="sv-field mb-0" htmlFor={`captain-${team.id}`}>
                {ro ? "Reprezentant" : "Representative"}
                <select
                  id={`captain-${team.id}`}
                  className="sv-select"
                  disabled={busy}
                  value={team.captainId || ""}
                  onChange={(event) =>
                    void act({
                      action: "captain",
                      teamId: team.id,
                      participantId: event.target.value,
                    })
                  }
                >
                  {members.map((person) => (
                    <option value={person.id} key={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {assigning && (
              <details className="mt-2">
                <summary className="sv-small cursor-pointer py-2">
                  {ro ? "Redenumește" : "Rename"}
                </summary>
                <label className="sv-field" htmlFor={`name-${team.id}`}>
                  {ro ? "Numele echipei" : "Team name"}
                  <input
                    id={`name-${team.id}`}
                    className="sv-input"
                    maxLength={24}
                    defaultValue={team.name}
                    disabled={busy}
                    onBlur={(event) => {
                      const name = event.target.value.trim();
                      if (name && name !== team.name)
                        void act({
                          action: "rename-team",
                          teamId: team.id,
                          name,
                        });
                    }}
                  />
                </label>
              </details>
            )}
            {session.stage === "consensus" && team.submitted && (
              <button
                className="sv-text-link"
                disabled={busy}
                onClick={() =>
                  void act({ action: "reopen-team", teamId: team.id })
                }
              >
                {ro ? "Redeschide clasamentul" : "Reopen ranking"} ↻
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
function RankingList({ ranking }: { ranking: string[] }) {
  const { lang } = useLang();
  return (
    <ol className="sv-ranking sv-summary-list">
      {ranking.map((id, index) => (
        <li className="sv-rank-item" key={id}>
          <b className="sv-rank-number">{index + 1}</b>
          <span>{pick(itemById.get(id)!.label, lang)}</span>
        </li>
      ))}
    </ol>
  );
}
function RankingEditor({
  ranking,
  storageKey,
  busy,
  onDraft,
  onSubmit,
  team = false,
}: {
  ranking?: string[] | null;
  storageKey?: string;
  busy: boolean;
  onDraft?: (ranking: string[]) => Promise<boolean>;
  onSubmit: (ranking: string[]) => Promise<boolean>;
  team?: boolean;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const [order, setOrder] = useState<string[]>(() => {
    try {
      if (storageKey) {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (validOrder(saved)) return saved;
      }
    } catch {
      /* optional draft */
    }
    return ranking || ITEM_IDS;
  });
  const [confirmed, setConfirmed] = useState(false);
  const [localSaved, setLocalSaved] = useState(false);
  // A delayed poll must never replace choices whose save failed or is pending.
  const unsaved = useRef(false);
  const [sharedSave, setSharedSave] = useState<"saved" | "failed" | "none">(
    "none",
  );
  const remoteKey = ranking?.join("|");
  useEffect(() => {
    if (!storageKey && ranking && !unsaved.current) {
      setOrder(ranking);
      setConfirmed(false);
    }
  }, [remoteKey, storageKey]);
  const change = (id: string, position: number) => {
    const next = order.filter((entry) => entry !== id);
    next.splice(position, 0, id);
    setOrder(next);
    setConfirmed(false);
    unsaved.current = true;
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setLocalSaved(true);
      } catch {
        setLocalSaved(false);
      }
    }
    if (onDraft)
      void onDraft(next).then((saved) => {
        if (saved) unsaved.current = false;
        setSharedSave(saved ? "saved" : "failed");
      });
  };
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (!confirmed || busy) return;
        if (await onSubmit(order)) {
          if (storageKey) {
            try {
              localStorage.removeItem(storageKey);
            } catch {
              /* private browsing */
            }
          }
        }
      }}
    >
      <fieldset disabled={busy}>
        <p className="sv-small mt-4">
          {ro
            ? "Alege poziția fiecărui obiect. Lista se reordonează automat."
            : "Choose each object's position. The list rearranges automatically."}{" "}
          <strong>
            {ro
              ? "1 = cel mai important · 15 = cel mai puțin important"
              : "1 = most important · 15 = least important"}
          </strong>
        </p>
        <ol
          className="sv-ranking"
          aria-label={ro ? "Clasamentul obiectelor" : "Object ranking"}
        >
          {order.map((id, index) => (
            <li className="sv-rank-item" key={id}>
              <select
                className="sv-rank-select"
                aria-label={`${ro ? "Poziție pentru" : "Rank for"} ${pick(itemById.get(id)!.label, lang)}`}
                value={index}
                onChange={(event) => change(id, Number(event.target.value))}
              >
                {ITEM_IDS.map((_, n) => (
                  <option value={n} key={n}>
                    {n + 1}
                  </option>
                ))}
              </select>
              <span>{pick(itemById.get(id)!.label, lang)}</span>
            </li>
          ))}
        </ol>
        <div className="sv-submit-area">
          <label className="sv-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>
              {team
                ? ro
                  ? "Toată echipa este de acord cu acest clasament final."
                  : "The whole team agrees with this final ranking."
                : ro
                  ? "Acesta este clasamentul meu final. După trimitere, răspunsul se blochează."
                  : "This is my final ranking. My response will be locked after submission."}
            </span>
          </label>
          <button className="sv-button" disabled={!confirmed || busy}>
            {busy
              ? ro
                ? "Se salvează…"
                : "Saving…"
              : team
                ? ro
                  ? "Trimite clasamentul echipei"
                  : "Submit team ranking"
                : ro
                  ? "Trimite clasamentul individual"
                  : "Submit individual ranking"}
          </button>
          <p className="sv-status" role="status">
            {busy
              ? ro
                ? "Se salvează…"
                : "Saving…"
              : team
                ? sharedSave === "saved"
                  ? ro
                    ? "Modificările sunt sincronizate cu echipa."
                    : "Changes are synced with your team."
                  : sharedSave === "failed"
                    ? ro
                      ? "Modificările nu sunt încă sincronizate. Reîncearcă după reconectare."
                      : "Changes are not synced yet. Retry after reconnecting."
                    : ""
                : localSaved
                  ? ro
                    ? "Ciornă păstrată pe acest dispozitiv."
                    : "Draft kept on this device."
                  : ""}
          </p>
        </div>
      </fieldset>
    </form>
  );
}
function Wait({ title, text }: { title: string; text: string }) {
  return (
    <section className="sv-wait">
      <div className="sv-wait-mark" aria-hidden>
        ✓
      </div>
      <h2 className="sv-heading">{title}</h2>
      <p className="sv-sub mt-4">{text}</p>
    </section>
  );
}
function ParticipantView({
  session,
  act,
  busy,
}: {
  session: SurvivalSession;
  act: Act;
  busy: boolean;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const team = session.teams.find((entry) => entry.id === session.me.teamId);
  const captain = session.participants.find(
    (person) => person.id === team?.captainId,
  );
  if (session.results) return <Results session={session} />;
  return (
    <div className="sv-personal">
      <div className="sv-row">
        <div>
          <p className="sv-kicker">{stageName(session.stage, ro)}</p>
          <h1 className="sv-heading mt-2">{session.me.name}</h1>
        </div>
        <Timer session={session} />
      </div>
      {session.stage === "lobby" && (
        <Wait
          title={ro ? "Ești în sesiune." : "You're in."}
          text={
            ro
              ? "Urmărește filmul și indicațiile facilitatorului. Etapa individuală va apărea aici automat."
              : "Watch the video and follow the facilitator. Your individual stage will appear here automatically."
          }
        />
      )}
      {session.stage === "individual" && !session.me.submitted && (
        <>
          <p className="sv-note mt-5">
            {ro
              ? "Decide singur, fără să discuți cu ceilalți. Scorul se dezvăluie la final."
              : "Decide on your own, without discussing with others. Your score will be revealed at the end."}
          </p>
          <Scenario />
          <RankingEditor
            storageKey={`pt.desert.draft.${session.code}.${session.me.id}`}
            ranking={session.me.draft}
            busy={busy}
            onSubmit={(ranking) =>
              act({ action: "individual-submit", ranking })
            }
          />
        </>
      )}
      {session.stage === "individual" && session.me.submitted && (
        <Wait
          title={ro ? "Clasamentul tău este salvat." : "Your ranking is saved."}
          text={
            ro
              ? "Răspunsul este blocat. Așteaptă formarea echipelor."
              : "Your response is locked. Wait for team assignments."
          }
        />
      )}
      {session.stage === "teams" && (
        <>
          <Wait
            title={
              team
                ? teamName(team, ro)
                : ro
                  ? "Se formează echipele."
                  : "Teams are being formed."
            }
            text={
              team
                ? ro
                  ? "Găsește-ți colegii. Consensul începe când facilitatorul deschide etapa."
                  : "Find your teammates. Consensus starts when the facilitator opens the stage."
                : ro
                  ? "Facilitatorul te va repartiza într-o echipă."
                  : "The facilitator will assign you to a team."
            }
          />
          {team && (
            <section className="sv-panel">
              <p className="sv-sub">
                {session.participants
                  .filter((person) => person.teamId === team.id)
                  .map((person) => person.name)
                  .join(" · ")}
              </p>
              <p className="sv-small mt-3">
                {ro ? "Introduce clasamentul:" : "Records the ranking:"}{" "}
                <strong>{captain?.name || "—"}</strong>
              </p>
            </section>
          )}
        </>
      )}
      {session.stage === "consensus" && team && (
        <>
          <h2 className="sv-heading mt-6">{teamName(team, ro)}</h2>
          <p className="sv-sub mt-3">
            {ro
              ? "Comparați argumentele. Construiți un singur clasament acceptat de toți."
              : "Compare your reasoning. Build one ranking that everyone can support."}
          </p>
          <p className="sv-small mt-3">
            {ro ? "Reprezentant:" : "Representative:"}{" "}
            <strong>{captain?.name || "—"}</strong>
          </p>
          <Scenario />
          {team.submitted ? (
            <Wait
              title={
                ro
                  ? "Clasamentul echipei este salvat."
                  : "Your team's ranking is saved."
              }
              text={
                ro
                  ? "Așteptăm rezultatele. Facilitatorul le va deschide pentru toți."
                  : "Waiting for results. The facilitator will reveal them for everyone."
              }
            />
          ) : team.captainId === session.me.id ? (
            <RankingEditor
              ranking={team.ranking}
              busy={busy}
              team
              onDraft={(ranking) =>
                act({
                  action: "team-draft",
                  ranking,
                  expectedRevision: team.revision,
                })
              }
              onSubmit={(ranking) =>
                act({
                  action: "team-submit",
                  ranking,
                  expectedRevision: team.revision,
                })
              }
            />
          ) : (
            <>
              <p className="sv-note mt-5">
                {ro
                  ? "Urmărești clasamentul comun. Reprezentantul introduce alegerile echipei; pagina se actualizează automat."
                  : "You're viewing the shared ranking. The representative records the team's choices; this page updates automatically."}
              </p>
              <RankingList ranking={team.ranking || ITEM_IDS} />
            </>
          )}
        </>
      )}
      {session.me.ranking && (
        <details className="sv-details">
          <summary>
            {ro ? "Clasamentul meu individual" : "My individual ranking"}
          </summary>
          <div>
            <RankingList ranking={session.me.ranking} />
          </div>
        </details>
      )}
      {["lobby", "teams"].includes(session.stage) && <Scenario />}
    </div>
  );
}
const outcomeText = (result: Result, ro: boolean) => {
  switch (result.outcome) {
    case "synergy":
      return ro
        ? "Sinergie: echipa a depășit cel mai bun rezultat individual."
        : "Synergy: the team outperformed its best individual result.";
    case "matched-best":
      return ro
        ? "Echipa a egalat cel mai bun rezultat individual."
        : "The team matched its best individual result.";
    case "improved":
      return ro
        ? "Echipa a depășit media individuală. Unele soluții individuale au fost mai apropiate de referință."
        : "The team improved on the individual average. Some individual solutions were closer to the reference.";
    case "unchanged":
      return ro
        ? "Scorul echipei este egal cu media individuală."
        : "The team score equals the individual average.";
    default:
      return ro
        ? "Scorul echipei este mai departe de referință decât media individuală."
        : "The team score is further from the reference than the individual average.";
  }
};
function ComparisonBars({ result }: { result: Result }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <div className="sv-comparison">
      {[
        [ro ? "Media individuală" : "Individual mean", result.average],
        [ro ? "Cel mai bun" : "Best individual", result.best],
        [ro ? "Echipa" : "Team", result.teamScore],
      ].map(([label, value], index) => (
        <div className="sv-bar-row" key={String(label)}>
          <span>{label}</span>
          <div className="sv-bar-track">
            <div
              className="sv-bar"
              data-team={index === 2}
              style={{ width: `${(Number(value) / 112) * 100}%` }}
            />
          </div>
          <span>{number(value as number, ro)}</span>
        </div>
      ))}
    </div>
  );
}
function TeamFeedback({ result }: { result: Result }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const prompts = ["synergy", "matched-best", "unchanged"].includes(
    result.outcome || "",
  )
    ? [
        ro
          ? "Ce argument a schimbat o decizie importantă?"
          : "Which argument changed an important decision?",
        ro
          ? "Cum ați făcut loc contribuțiilor diferite?"
          : "How did you make room for different contributions?",
      ]
    : [
        ro
          ? "Ce argument bun s-a pierdut în discuție?"
          : "Which useful argument got lost in the discussion?",
        ro
          ? "Cum ați verificat acordul, dincolo de tăcere sau vot?"
          : "How did you check agreement beyond silence or voting?",
      ];
  return (
    <>
      <p className="sv-outcome">{outcomeText(result, ro)}</p>
      <ComparisonBars result={result} />
      <div className="sv-metrics">
        <div className="sv-metric">
          <strong>{signed(result.gain, ro)}</strong>
          <span>{ro ? "Câștig față de medie" : "Gain over average"}</span>
        </div>
        <div className="sv-metric">
          <strong>
            {result.percentChange == null
              ? "—"
              : `${signed(result.percentChange, ro)}%`}
          </strong>
          <span>{ro ? "Schimbare relativă" : "Relative change"}</span>
        </div>
        <div className="sv-metric">
          <strong>{result.membersBetterThanTeam}</strong>
          <span>
            {ro
              ? "Membri cu scor mai bun decât echipa"
              : "Members who outperformed the team"}
          </span>
        </div>
      </div>
      <ol className="sv-prompts">
        {prompts.map((prompt) => (
          <li key={prompt}>{prompt}</li>
        ))}
      </ol>
    </>
  );
}
function ResultsTable({ results }: { results: Result[] }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  return (
    <div className="sv-table-scroll">
      <table className="sv-results-table">
        <caption className="sr-only">
          {ro ? "Comparația rezultatelor echipelor" : "Team results comparison"}
        </caption>
        <thead>
          <tr>
            {[
              ro ? "Echipa" : "Team",
              ro ? "Medie individuală" : "Individual mean",
              ro ? "Cel mai bun" : "Best individual",
              ro ? "Scor echipă" : "Team score",
              ro ? "Câștig vs. medie" : "Gain vs. average",
              ro ? "Câștig vs. cel mai bun" : "Gain vs. best",
            ].map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {results.map((result) => (
            <tr key={result.teamId}>
              <th scope="row">{teamName(result, ro)}</th>
              <td>{number(result.average, ro)}</td>
              <td>{number(result.best, ro)}</td>
              <td>
                <strong>{number(result.teamScore, ro)}</strong>
              </td>
              <td>{signed(result.gain, ro)}</td>
              <td>{signed(result.bestGain, ro)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Results({ session }: { session: SurvivalSession }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const results = session.results!;
  const reference = session.reference!;
  const ownTeam = session.teams.find((team) => team.id === session.me.teamId);
  const Heading = session.me.host ? "h2" : "h1";
  return (
    <section>
      <p className="sv-kicker">
        {ro ? "CE AM CONSTRUIT ÎMPREUNĂ" : "WHAT WE BUILT TOGETHER"}
      </p>
      <Heading className="sv-heading mt-2">
        {ro ? "Rezultatele sesiunii" : "Session results"}
      </Heading>
      <p className="sv-sub mt-4">
        {ro
          ? "Scor mai mic = mai aproape de clasamentul de referință. 0 este potrivire exactă; 112 este diferența maximă."
          : "Lower scores are closer to the reference ranking. 0 is an exact match; 112 is the maximum difference."}
      </p>
      {!session.me.host && (
        <div className="sv-panel sv-section">
          <p className="sv-kicker">
            {ro ? "SCORUL TĂU INDIVIDUAL" : "YOUR INDIVIDUAL SCORE"}
          </p>
          <p className="sv-score">{number(results.individual, ro)}</p>
          <p className="sv-small">
            {ro
              ? "Suma diferențelor absolute dintre pozițiile tale și referință."
              : "The sum of absolute differences between your ranks and the reference."}
          </p>
        </div>
      )}
      {session.me.host && (
        <div className="sv-section">
          <ResultsTable results={results.teams} />
        </div>
      )}
      {results.teams
        .filter((result) => result.complete)
        .map((result, index) => (
          <details
            className="sv-details"
            key={result.teamId}
            open={index === 0}
          >
            <summary>
              {teamName(result, ro)} · {ro ? "Scor" : "Score"}{" "}
              {number(result.teamScore, ro)}
            </summary>
            <div>
              <TeamFeedback result={result} />
            </div>
          </details>
        ))}
      <details className="sv-details">
        <summary>
          {ro
            ? "Clasamentul de referință și explicațiile"
            : "Reference ranking & reasoning"}
        </summary>
        <div>
          <div className="sv-table-scroll">
            <table className="sv-results-table sv-comparison-table">
              <thead>
                <tr>
                  <th>{ro ? "Obiect" : "Object"}</th>
                  {session.me.ranking && <th>{ro ? "Eu" : "Me"}</th>}
                  {ownTeam?.ranking && <th>{ro ? "Echipă" : "Team"}</th>}
                  <th>{ro ? "Referință" : "Reference"}</th>
                </tr>
              </thead>
              <tbody>
                {reference.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {pick(itemById.get(item.id)!.label, lang)}
                      <p className="sv-reason mt-2">
                        {pick(item.reason, lang)}
                      </p>
                    </td>
                    {session.me.ranking && (
                      <td>{session.me.ranking.indexOf(item.id) + 1}</td>
                    )}
                    {ownTeam?.ranking && (
                      <td>{ownTeam.ranking.indexOf(item.id) + 1}</td>
                    )}
                    <td>
                      <strong>{item.rank}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
      <details className="sv-details">
        <summary>
          {ro ? "Cum citim scorurile" : "How to read the scores"}
        </summary>
        <div className="sv-small">
          <p>
            {ro
              ? "Scor = Σ |poziția aleasă − poziția de referință|. Media folosește toate răspunsurile individuale ale membrilor echipei. Câștigul = media individuală − scorul echipei. Un câștig pozitiv arată o îmbunătățire."
              : "Score = Σ |chosen rank − reference rank|. The average includes all individual responses in the team. Gain = individual average − team score. A positive gain indicates improvement."}
          </p>
          <p>
            {ro
              ? "Sinergia apare când scorul echipei este mai mic decât cel mai bun scor individual. Schimbarea procentuală = câștig ÷ media individuală × 100. Când media este 0, procentul nu este definit."
              : "Synergy occurs when the team score is lower than the best individual score. Percentage change = gain ÷ individual average × 100. When the average is 0, the percentage is undefined."}
          </p>
          <p>
            {ro
              ? "Aceste rezultate descriu deciziile din acest exercițiu. Întrebările sunt puncte de pornire pentru conversație, nu evaluări ale personalității sau probabilități de supraviețuire."
              : "These results describe decisions in this exercise. The prompts are starting points for conversation, not personality assessments or survival probabilities."}
          </p>
          <p>
            {ro
              ? "Clasamentul de referință urmează materialul furnizat pentru această sesiune, atribuit lui Alonzo W. Pond. Aplicație independentă de facilitare, fără afiliere cu Human Synergistics."
              : "The reference ranking follows the material supplied for this session, attributed to Alonzo W. Pond. An independent facilitation app, not affiliated with Human Synergistics."}
          </p>
        </div>
      </details>
      <p className="sv-note mt-6">
        {ro
          ? "De dus la birou: ce comportament din această discuție vreți să păstrați la următoarea decizie reală?"
          : "Back at work: which behaviour from this discussion will you bring to your next real decision?"}
      </p>
    </section>
  );
}
function Presentation({
  session,
  onClose,
}: {
  session: SurvivalSession;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="sv-dialog"
      aria-labelledby="presentation-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        autoFocus
        className="sv-button sv-button-quiet sv-dialog-close"
        onClick={onClose}
      >
        {ro ? "Înapoi la panou" : "Back to dashboard"} ×
      </button>
      <div className="sv-presentation">
        <p className="sv-kicker">
          PuzzleTogether · {stageName(session.stage, ro)}
        </p>
        <h2 id="presentation-title" className="sv-heading mt-3">
          {session.title || pick(activity.title, lang)}
        </h2>
        {session.results ? (
          <div className="sv-section">
            <ResultsTable results={session.results.teams} />
            <p className="sv-small mt-5">
              {ro
                ? "Scor mai mic = mai aproape de referință. Câștig pozitiv = îmbunătățire."
                : "Lower score = closer to the reference. Positive gain = improvement."}
            </p>
          </div>
        ) : session.stage === "lobby" ? (
          <>
            <img
              className="sv-qr"
              src={`/api/survival/${session.code}/qr?lang=${lang}`}
              alt={ro ? "Scanează pentru a participa" : "Scan to join"}
              width={260}
              height={260}
            />
            <p className="sv-code">{session.code}</p>
            <p className="sv-sub mt-4">
              {ro
                ? "Scanează codul și scrie numele tău."
                : "Scan the code and enter your name."}
            </p>
            <p className="sv-small mt-4">
              {session.participants.length}{" "}
              {ro ? "participanți conectați" : "participants joined"}
            </p>
          </>
        ) : (
          <div className="py-10">
            <Timer session={session} />
            <p className="sv-sub mt-8">{nextState(session, ro).hint}</p>
          </div>
        )}
      </div>
    </dialog>
  );
}
function Room({ code }: { code: string }) {
  const { lang } = useLang();
  const ro = lang === "ro";
  const [credential, setCredential] = useState(() => credentialFor(code));
  const { session, online, fatal, accept, reload } = useLiveSession(
    code,
    credential,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [presenting, setPresenting] = useState(false);
  const lock = useRef(false);
  const act: Act = async (body) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const next = await survivalApi.action(code, credential, body);
      accept(next);
      return true;
    } catch (error) {
      setError(errorMessage(error, ro));
      try {
        await reload();
      } catch {
        /* next poll retries */
      }
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (!credential)
    return (
      <Entry
        code={code}
        onJoined={(access) => {
          setCredential(access.credential);
          accept(access.session);
        }}
      />
    );
  if (fatal)
    return (
      <Shell>
        <div className="sv-personal sv-section">
          <div className="sv-error" role="alert">
            {errorMessage(fatal, ro)}
          </div>
          <button
            className="sv-button"
            onClick={() => {
              forget(code);
              setCredential("");
            }}
          >
            {ro ? "Înapoi la înscriere" : "Back to join"}
          </button>
        </div>
      </Shell>
    );
  if (!session)
    return (
      <Shell>
        <div className="sv-wait">
          <p className="sv-sub" role="status">
            {online
              ? ro
                ? "Se deschide sesiunea…"
                : "Opening session…"
              : ro
                ? "Reconectare… Serverul poate avea nevoie de câteva secunde pentru a porni."
                : "Reconnecting… The server may need a few seconds to start."}
          </p>
        </div>
      </Shell>
    );
  return (
    <Shell
      name={session.me.name}
      extra={
        session.me.host ? (
          <button
            className="sv-button sv-button-quiet"
            onClick={() => setPresenting(true)}
          >
            {ro ? "Proiectează" : "Present"}
          </button>
        ) : undefined
      }
    >
      {!online && (
        <p className="sv-reconnect" role="status">
          {ro
            ? "Reconectare… Nu închide pagina; alegerile sunt păstrate."
            : "Reconnecting… Keep this page open; your choices are kept."}
        </p>
      )}
      <Progress stage={session.stage} />
      {error && (
        <div className="sv-error" role="alert">
          {error}
        </div>
      )}
      {session.me.host ? (
        <>
          <div className="sv-row">
            <div>
              <p className="sv-kicker">
                {ro ? "FACILITATOR" : "FACILITATOR"} · {session.code}
              </p>
              <h1 className="sv-heading mt-2">
                {session.title || pick(activity.title, lang)}
              </h1>
            </div>
            {session.results && (
              <button
                className="sv-button sv-button-quiet"
                onClick={async () => {
                  try {
                    await survivalApi.export(code, credential, lang);
                  } catch (error) {
                    setError(errorMessage(error, ro));
                  }
                }}
              >
                {ro ? "Exportă CSV" : "Export CSV"} ↓
              </button>
            )}
          </div>
          {session.stage !== "closed" && (
            <StageControl session={session} act={act} busy={busy} />
          )}
          {session.stage === "lobby" ? (
            <Invite session={session} />
          ) : (
            !session.results && (
              <details className="sv-details">
                <summary>
                  {ro ? "Invitație și cod QR" : "Invite & QR code"}
                </summary>
                <div>
                  <Invite session={session} />
                </div>
              </details>
            )
          )}
          {session.results ? (
            <div className="sv-section">
              <Results session={session} />
            </div>
          ) : (
            <>
              <div className="sv-section">
                <Scenario />
              </div>
              {["lobby", "individual", "teams"].includes(session.stage) && (
                <div
                  className={
                    session.stage === "teams"
                      ? "sv-host-grid sv-section"
                      : "sv-section"
                  }
                >
                  <Roster session={session} act={act} busy={busy} />
                  {session.stage === "teams" && (
                    <TeamPanel session={session} act={act} busy={busy} />
                  )}
                </div>
              )}
              {session.stage === "consensus" && (
                <div className="sv-personal sv-section">
                  <TeamPanel session={session} act={act} busy={busy} />
                </div>
              )}
            </>
          )}
          <details className="sv-details">
            <summary>
              {ro ? "Ghid scurt de facilitare" : "Quick facilitation guide"}
            </summary>
            <div className="sv-small">
              <p>
                {ro
                  ? "1. Prezintă filmul și scenariul (5–10 min). Participanții intră cu codul QR. Păstrează acest browser pentru a reveni la panou."
                  : "1. Present the video and scenario (5–10 min). Participants join using the QR code. Keep this browser to return to the dashboard."}
              </p>
              <p>
                {ro
                  ? "2. Deschide etapa individuală (10 min). Fără consultare. Poți redeschide un răspuns cât timp această etapă este activă."
                  : "2. Open the individual stage (10 min). No discussion. You can reopen a response while this stage is active."}
              </p>
              <p>
                {ro
                  ? "3. Închide etapa individuală, apoi repartizează echipele. Alege câte un reprezentant care introduce consensul; îl poți schimba în timpul discuției."
                  : "3. Close the individual stage, then assign teams. Choose one representative to record consensus; you can change them during discussion."}
              </p>
              <p>
                {ro
                  ? "4. Deschide consensul (25 min). Cere argumente și acord real. Deschide rezultatele doar după ce toate echipele au trimis; poți prezenta separat explicația video."
                  : "4. Open consensus (25 min). Ask for reasoning and real agreement. Reveal results after all teams submit; you can present the explanation video separately."}
              </p>
              <p>
                {ro
                  ? "5. Compară media, cel mai bun rezultat și echipa. Discută procesul (20–30 min), apoi un comportament concret de aplicat la birou."
                  : "5. Compare the average, best individual and team result. Debrief the process (20–30 min), then choose one concrete behaviour to apply at work."}
              </p>
            </div>
          </details>
        </>
      ) : (
        <ParticipantView session={session} act={act} busy={busy} />
      )}
      {presenting && (
        <Presentation session={session} onClose={() => setPresenting(false)} />
      )}
    </Shell>
  );
}
export default function SurvivalPage({ code }: { code?: string }) {
  return code ? <Room code={code} /> : <Entry />;
}
