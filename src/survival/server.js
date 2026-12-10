import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import activity from "../../shared/desert.json" with { type: "json" };
import {
  reference,
  validRanking,
  scoreRanking,
  teamResult,
} from "./reference.js";

const MAX_PARTICIPANTS = 60;
const MAX_SESSIONS = 100;
const TTL = 24 * 60 * 60_000;
const STAGES = [
  "lobby",
  "individual",
  "teams",
  "consensus",
  "results",
  "closed",
];
const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");
const token = () => crypto.randomBytes(32).toString("base64url");
const cleanName = (value, max = 32) =>
  typeof value === "string"
    ? value
        .trim()
        .replace(/[\x00-\x1f\x7f]/g, "")
        .slice(0, max)
    : "";
const fault = (status, code) =>
  Object.assign(new Error(code), { status, code });
const assert = (condition, status, code) => {
  if (!condition) throw fault(status, code);
};
const integer = (value, min, max) =>
  Number.isInteger(value) && value >= min && value <= max;

/** Independent activity domain: jigsaw rooms, credentials and protocol stay intact. */
export function installSurvival(app, { dataDir, rateLimit }) {
  const sessions = new Map();
  const file = path.join(dataDir, "survival.json");
  function persist() {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(`${file}.tmp`, JSON.stringify([...sessions.values()]), {
      mode: 0o600,
    });
    fs.renameSync(`${file}.tmp`, file);
  }
  try {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const session of Array.isArray(saved) ? saved : []) {
      if (
        !STAGES.includes(session.stage) ||
        !/^[A-Z2-9]{6}$/.test(session.code) ||
        !Array.isArray(session.participants) ||
        !Array.isArray(session.teams) ||
        !session.host?.authHash ||
        Date.now() - session.updatedAt >= TTL
      )
        continue;
      sessions.set(session.code, session);
    }
  } catch (error) {
    if (error.code !== "ENOENT")
      console.error("Could not restore survival sessions", error.message);
  }
  const cleanup = setInterval(() => {
    let changed = false;
    for (const [code, session] of sessions) {
      if (Date.now() - session.updatedAt >= TTL) {
        sessions.delete(code);
        changed = true;
      }
    }
    if (changed) persist();
  }, 60_000);
  cleanup.unref();

  function lookup(code) {
    const session = sessions.get(String(code).toUpperCase());
    assert(
      session && Date.now() - session.updatedAt < TTL,
      404,
      "session_missing",
    );
    return session;
  }
  function authenticate(session, req, hostOnly = false) {
    const credential = req.headers.authorization?.match(
      /^Bearer ([A-Za-z0-9_-]{43})$/,
    )?.[1];
    assert(credential, 401, "session_invalid");
    const candidate = hash(credential);
    const actor = [session.host, ...session.participants].find(
      (person) => person.authHash === candidate,
    );
    assert(actor, 401, "session_invalid");
    assert(!hostOnly || actor.id === session.host.id, 403, "host_required");
    return actor;
  }
  function ensureCaptains(session) {
    for (const team of session.teams) {
      const members = session.participants.filter(
        (person) => person.teamId === team.id,
      );
      if (!members.some((person) => person.id === team.captainId))
        team.captainId = members[0]?.id || null;
    }
  }
  function view(session, actor) {
    const host = actor.id === session.host.id;
    const revealed = ["results", "closed"].includes(session.stage);
    const ownTeam = session.teams.find((team) => team.id === actor.teamId);
    const roster = session.participants.map((person) => ({
      id: person.id,
      name: person.name,
      teamId: person.teamId,
      submitted: !!person.submitted,
      ...(host && revealed ? { score: scoreRanking(person.ranking) } : {}),
    }));
    const teamViews = session.teams.map((team) => ({
      id: team.id,
      name: team.name,
      captainId: team.captainId,
      submitted: !!team.submitted,
      memberCount: roster.filter((person) => person.teamId === team.id).length,
      // Other teams' rankings and all individual answers remain private.
      ...((host || ownTeam?.id === team.id) &&
      ["consensus", "results", "closed"].includes(session.stage)
        ? { ranking: team.ranking, revision: team.revision }
        : {}),
    }));
    return {
      code: session.code,
      title: session.title,
      stage: session.stage,
      revision: session.revision,
      serverNow: Date.now(),
      timer: session.timer,
      createdAt: session.createdAt,
      participants: roster,
      teams: teamViews,
      me: {
        id: actor.id,
        name: actor.name,
        host,
        teamId: actor.teamId || null,
        ranking: actor.ranking || null,
        draft: actor.draft || null,
        submitted: !!actor.submitted,
      },
      ...(revealed
        ? {
            reference,
            results: {
              individual: host ? null : scoreRanking(actor.ranking),
              teams: session.teams
                .filter(
                  (team) =>
                    (host || team.id === ownTeam?.id) &&
                    roster.some((person) => person.teamId === team.id),
                )
                .map((team) =>
                  teamResult(
                    team,
                    session.participants.filter(
                      (person) => person.teamId === team.id,
                    ),
                  ),
                ),
            },
          }
        : {}),
    };
  }
  function changed(session) {
    session.updatedAt = Date.now();
    session.revision += 1;
    persist();
  }
  function endpoint(fn) {
    return (req, res, next) => {
      try {
        return fn(req, res, next);
      } catch (error) {
        if (error.status)
          return res.status(error.status).json({ code: error.code });
        next(error);
      }
    };
  }
  app.use("/api/survival", rateLimit("survival-requests", 3000, 60_000));
  app.get("/api/survival/catalog", (_req, res) => res.json(activity));
  app.post(
    "/api/survival",
    rateLimit("survival-create", 12, 60 * 60_000),
    endpoint((req, res) => {
      assert(sessions.size < MAX_SESSIONS, 429, "server_busy");
      const {
        name,
        title,
        teamCount = 4,
        individualMinutes = 10,
        teamMinutes = 25,
      } = req.body || {};
      assert(cleanName(name), 400, "name_required");
      assert(
        integer(teamCount, 2, 8) &&
          integer(individualMinutes, 1, 60) &&
          integer(teamMinutes, 1, 90),
        400,
        "invalid_settings",
      );
      let code;
      do {
        code = Array.from(
          crypto.randomBytes(6),
          (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
        ).join("");
      } while (sessions.has(code));
      const credential = token();
      const session = {
        code,
        title: cleanName(title, 80),
        stage: "lobby",
        revision: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        host: {
          id: crypto.randomUUID(),
          name: cleanName(name),
          authHash: hash(credential),
        },
        participants: [],
        teams: Array.from({ length: teamCount }, (_, index) => ({
          id: crypto.randomUUID(),
          name: String(index + 1),
          captainId: null,
          ranking: null,
          submitted: false,
          revision: 0,
        })),
        individualMinutes,
        teamMinutes,
        timer: null,
      };
      sessions.set(code, session);
      persist();
      res
        .status(201)
        .json({ credential, session: view(session, session.host) });
    }),
  );
  app.post(
    "/api/survival/:code/join",
    rateLimit("survival-join", 180, 10 * 60_000),
    endpoint((req, res) => {
      const session = lookup(req.params.code);
      assert(
        ["lobby", "individual"].includes(session.stage),
        409,
        "joining_closed",
      );
      assert(
        session.participants.length < MAX_PARTICIPANTS,
        409,
        "session_full",
      );
      const name = cleanName(req.body?.name);
      assert(name, 400, "name_required");
      assert(
        !session.participants.some(
          (person) =>
            person.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
        ),
        409,
        "name_taken",
      );
      const credential = token();
      const person = {
        id: crypto.randomUUID(),
        name,
        authHash: hash(credential),
        teamId: null,
        ranking: null,
        draft: null,
        submitted: false,
      };
      session.participants.push(person);
      changed(session);
      res.status(201).json({ credential, session: view(session, person) });
    }),
  );
  app.get(
    "/api/survival/:code",
    endpoint((req, res) => {
      const session = lookup(req.params.code);
      res.json(view(session, authenticate(session, req)));
    }),
  );
  // The QR contains only the public invitation, never facilitator credentials.
  app.get("/api/survival/:code/qr", async (req, res, next) => {
    try {
      const session = lookup(req.params.code);
      const lang = req.query.lang === "ro" ? "ro" : "en";
      // Render terminates TLS before Express. req.protocol is unreliable unless
      // TRUST_PROXY is enabled; production invitations must still use HTTPS.
      const origin =
        process.env.PUBLIC_ORIGIN ||
        `${process.env.NODE_ENV === "production" ? "https" : req.protocol}://${req.get("host")}`;
      const url = new URL(
        `/coaching/desert/${session.code}?lang=${lang}`,
        origin,
      );
      const svg = await QRCode.toString(url.href, {
        type: "svg",
        margin: 4,
        errorCorrectionLevel: "M",
        width: 320,
      });
      res.type("image/svg+xml").send(svg);
    } catch (error) {
      if (error.status) res.status(error.status).json({ code: error.code });
      else next(error);
    }
  });
  app.post(
    "/api/survival/:code/action",
    endpoint((req, res) => {
      const session = lookup(req.params.code);
      const actor = authenticate(session, req);
      const host = actor.id === session.host.id;
      const body = req.body || {};
      const action = body.action;
      assert(session.stage !== "closed", 409, "session_closed");
      if (["individual-draft", "individual-submit"].includes(action)) {
        assert(
          !host && session.stage === "individual",
          403,
          "individual_locked",
        );
        assert(!actor.submitted, 409, "individual_locked");
        assert(validRanking(body.ranking), 400, "invalid_ranking");
        actor.draft = [...body.ranking];
        if (action === "individual-submit") {
          actor.ranking = [...body.ranking];
          actor.submitted = true;
        }
      } else if (["team-draft", "team-submit"].includes(action)) {
        assert(session.stage === "consensus", 409, "team_locked");
        const team = session.teams.find((entry) => entry.id === actor.teamId);
        assert(team && team.captainId === actor.id, 403, "captain_required");
        assert(!team.submitted, 409, "team_locked");
        assert(
          body.expectedRevision === team.revision,
          409,
          "ranking_conflict",
        );
        assert(validRanking(body.ranking), 400, "invalid_ranking");
        team.ranking = [...body.ranking];
        team.revision += 1;
        if (action === "team-submit") team.submitted = true;
      } else {
        assert(host, 403, "host_required");
        if (action === "advance") {
          const next = STAGES[STAGES.indexOf(session.stage) + 1];
          assert(next && next !== "closed", 409, "invalid_stage");
          assert(body.stage === session.stage, 409, "stage_changed");
          assert(session.participants.length > 0, 409, "participants_required");
          if (["teams", "consensus"].includes(next))
            assert(
              session.participants.every((person) => person.submitted),
              409,
              "individuals_pending",
            );
          if (next === "consensus") {
            assert(
              session.participants.every((person) =>
                session.teams.some((team) => team.id === person.teamId),
              ),
              409,
              "teams_pending",
            );
            ensureCaptains(session);
          }
          if (next === "results")
            assert(
              session.teams
                .filter((team) =>
                  session.participants.some(
                    (person) => person.teamId === team.id,
                  ),
                )
                .every((team) => team.submitted),
              409,
              "teams_unsubmitted",
            );
          session.stage = next;
          const duration =
            next === "individual"
              ? session.individualMinutes
              : next === "consensus"
                ? session.teamMinutes
                : null;
          session.timer = duration
            ? { endsAt: Date.now() + duration * 60_000, remainingMs: null }
            : null;
        } else if (
          action === "assign" ||
          action === "shuffle" ||
          action === "remove" ||
          action === "rename-team"
        ) {
          assert(
            ["lobby", "individual", "teams"].includes(session.stage),
            409,
            "assignments_locked",
          );
          if (action === "assign") {
            const person = session.participants.find(
              (entry) => entry.id === body.participantId,
            );
            assert(
              person &&
                (body.teamId === null ||
                  session.teams.some((team) => team.id === body.teamId)),
              400,
              "invalid_team",
            );
            person.teamId = body.teamId;
          } else if (action === "shuffle") {
            const shuffled = [...session.participants];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = crypto.randomInt(i + 1);
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            shuffled.forEach((person, i) => {
              person.teamId = session.teams[i % session.teams.length].id;
            });
          } else if (action === "remove") {
            assert(
              session.participants.some(
                (person) => person.id === body.participantId,
              ),
              404,
              "participant_missing",
            );
            session.participants = session.participants.filter(
              (person) => person.id !== body.participantId,
            );
          } else {
            const team = session.teams.find(
              (entry) => entry.id === body.teamId,
            );
            assert(team && cleanName(body.name, 24), 400, "invalid_team");
            team.name = cleanName(body.name, 24);
          }
          ensureCaptains(session);
        } else if (action === "captain") {
          assert(
            ["teams", "consensus"].includes(session.stage),
            409,
            "assignments_locked",
          );
          const team = session.teams.find((entry) => entry.id === body.teamId);
          assert(
            team &&
              session.participants.some(
                (person) =>
                  person.id === body.participantId && person.teamId === team.id,
              ),
            400,
            "invalid_team",
          );
          team.captainId = body.participantId;
        } else if (action === "reopen-individual") {
          assert(session.stage === "individual", 409, "individual_locked");
          const person = session.participants.find(
            (entry) => entry.id === body.participantId,
          );
          assert(person, 404, "participant_missing");
          person.submitted = false;
          person.ranking = null;
        } else if (action === "reopen-team") {
          assert(session.stage === "consensus", 409, "team_locked");
          const team = session.teams.find((entry) => entry.id === body.teamId);
          assert(team, 404, "invalid_team");
          team.submitted = false;
          team.revision += 1;
        } else if (action === "timer") {
          assert(
            session.timer &&
              ["individual", "consensus"].includes(session.stage),
            409,
            "invalid_stage",
          );
          const timer = session.timer;
          if (body.operation === "pause") {
            assert(timer.endsAt !== null, 409, "invalid_stage");
            timer.remainingMs = Math.max(0, timer.endsAt - Date.now());
            timer.endsAt = null;
          } else if (body.operation === "resume") {
            assert(timer.endsAt === null, 409, "invalid_stage");
            timer.endsAt = Date.now() + timer.remainingMs;
            timer.remainingMs = null;
          } else if (body.operation === "extend") {
            if (timer.endsAt !== null)
              timer.endsAt = Math.max(Date.now(), timer.endsAt) + 5 * 60_000;
            else timer.remainingMs += 5 * 60_000;
          } else throw fault(400, "invalid_action");
        } else if (action === "close") {
          assert(session.stage === "results", 409, "invalid_stage");
          session.stage = "closed";
        } else throw fault(400, "invalid_action");
      }
      changed(session);
      res.json(view(session, actor));
    }),
  );
  app.get(
    "/api/survival/:code/export",
    endpoint((req, res) => {
      const session = lookup(req.params.code);
      const host = authenticate(session, req, true);
      assert(
        ["results", "closed"].includes(session.stage),
        409,
        "results_locked",
      );
      const results = view(session, host).results;
      const lang = req.query.lang === "ro" ? "ro" : "en";
      // CSV formulas cannot execute even when a participant enters =... as a name.
      const cell = (value) => {
        let text = String(value ?? "");
        if (typeof value === "string" && /^[\s]*[=+@\-]/.test(text))
          text = "'" + text;
        return `"${text.replaceAll('"', '""')}"`;
      };
      const rows = [
        lang === "ro"
          ? [
              "Echipă",
              "Membri",
              "Medie individuală",
              "Cel mai bun individ",
              "Scor echipă",
              "Câștig",
              "Schimbare %",
              "Câștig față de cel mai bun",
              "Membri mai buni decât echipa",
            ]
          : [
              "Team",
              "Members",
              "Individual average",
              "Best individual",
              "Team score",
              "Gain",
              "Change %",
              "Gain over best",
              "Members better than team",
            ],
        ...results.teams.map((result) => [
          result.name,
          result.memberCount,
          result.average,
          result.best,
          result.teamScore,
          result.gain,
          result.percentChange,
          result.bestGain,
          result.membersBetterThanTeam,
        ]),
        [],
        lang === "ro"
          ? ["Participant", "Echipă", "Scor individual"]
          : ["Participant", "Team", "Individual score"],
        ...session.participants.map((person) => [
          person.name,
          session.teams.find((team) => team.id === person.teamId)?.name,
          scoreRanking(person.ranking),
        ]),
      ];
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="desert-${session.code}.csv"`,
      );
      res
        .type("text/csv")
        .send(
          "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n"),
        );
    }),
  );
  return { persist };
}
