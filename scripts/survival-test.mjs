import assert from "node:assert/strict";
import {
  scoreRanking,
  validRanking,
  teamResult,
  reference,
} from "../src/survival/reference.js";

const BASE = process.env.BASE || "http://127.0.0.1:3000";
let checks = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  checks++;
};
const perfect = reference.map((item) => item.id);
const reverse = [...perfect].reverse();
check(scoreRanking(perfect) === 0, "perfect score");
check(scoreRanking(reverse) === 112, "maximum distance is 112");
check(
  !validRanking([...perfect.slice(0, -1), perfect[0]]),
  "duplicates rejected",
);
check(
  scoreRanking([]) === null && scoreRanking([...perfect, "unknown"]) === null,
  "partial and unknown ranks rejected",
);
const zero = teamResult(
  { id: "t", name: "T", ranking: perfect, submitted: true },
  [{ ranking: perfect }],
);
check(
  zero.percentChange === null &&
    zero.gain === 0 &&
    zero.outcome === "matched-best",
  "zero average has no percentage or false synergy",
);
const synergy = teamResult(
  { id: "t", name: "T", ranking: perfect, submitted: true },
  [{ ranking: reverse }],
);
check(
  synergy.bestGain === 112 &&
    synergy.percentChange === 100 &&
    synergy.outcome === "synergy",
  "positive gain and synergy",
);
check(
  teamResult({ id: "t", name: "T", ranking: perfect, submitted: true }, [
    { ranking: null },
  ]).complete === false,
  "missing answers never become zero scores",
);

async function request(path, credential, body, status = 200) {
  const response = await fetch(BASE + "/api/survival" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  assert.equal(
    response.status,
    status,
    JSON.stringify({ path, data, status: response.status }),
  );
  checks++;
  return data;
}
const catalog = await request("/catalog");
check(
  catalog.items.length === 15 &&
    !JSON.stringify(catalog).match(/expertRank|"rank"|reason/),
  "public catalog contains no reference answers",
);
const host = await request(
  "",
  null,
  { name: "Facilitator", teamCount: 2, individualMinutes: 10, teamMinutes: 25 },
  201,
);
const code = host.session.code;
const hostToken = host.credential;
const action = (body, status = 200, credential = hostToken) =>
  request(`/${code}/action`, credential, body, status);
await request(`/${code}`, undefined, undefined, 401);
await request(`/${code}`, "x".repeat(43), undefined, 401);
await action({ action: "advance", stage: "lobby" }, 409);
const alice = await request(`/${code}/join`, null, { name: "=2+2" }, 201);
const bob = await request(`/${code}/join`, null, { name: "Bob" }, 201);
const charlie = await request(`/${code}/join`, null, { name: "Charlie" }, 201);
await request(`/${code}/join`, null, { name: "bob" }, 409);
await action({ action: "advance", stage: "lobby" }, 403, alice.credential);
await action({ action: "advance", stage: "lobby" });
await action({ action: "advance", stage: "lobby" }, 409);
await action(
  {
    action: "individual-submit",
    ranking: [...perfect.slice(0, -1), perfect[0]],
  },
  400,
  alice.credential,
);
await action(
  { action: "individual-draft", ranking: reverse },
  200,
  alice.credential,
);
const aliceDraft = await request(`/${code}`, alice.credential);
check(
  JSON.stringify(aliceDraft.me.draft) === JSON.stringify(reverse),
  "own draft resumes",
);
const bobView = await request(`/${code}`, bob.credential);
check(
  !JSON.stringify(bobView).includes('"draft":["salt"'),
  "other participants cannot read individual draft",
);
await action(
  { action: "individual-submit", ranking: reverse },
  200,
  alice.credential,
);
await action(
  { action: "individual-submit", ranking: perfect },
  409,
  alice.credential,
);
await action({ action: "advance", stage: "individual" }, 409);
await action({
  action: "reopen-individual",
  participantId: alice.session.me.id,
});
await action(
  { action: "individual-submit", ranking: reverse },
  200,
  alice.credential,
);
await action(
  { action: "individual-submit", ranking: reverse },
  200,
  bob.credential,
);
await action(
  { action: "individual-submit", ranking: perfect },
  200,
  charlie.credential,
);
const paused = await action({ action: "timer", operation: "pause" });
check(
  paused.timer.endsAt === null && paused.timer.remainingMs > 0,
  "shared timer pauses",
);
await action({ action: "timer", operation: "extend" });
await action({ action: "timer", operation: "resume" });
await action({ action: "advance", stage: "individual" });
await request(`/${code}/join`, null, { name: "Late" }, 409);
await action(
  { action: "individual-submit", ranking: perfect },
  403,
  bob.credential,
);
await action({ action: "advance", stage: "teams" }, 409);
const [teamA, teamB] = host.session.teams;
await action({
  action: "assign",
  participantId: alice.session.me.id,
  teamId: teamA.id,
});
await action({
  action: "assign",
  participantId: bob.session.me.id,
  teamId: teamA.id,
});
await action({
  action: "assign",
  participantId: charlie.session.me.id,
  teamId: teamB.id,
});
await action({ action: "rename-team", teamId: teamA.id, name: "Desert" });
await action(
  { action: "captain", teamId: teamA.id, participantId: charlie.session.me.id },
  400,
);
await action({
  action: "captain",
  teamId: teamA.id,
  participantId: bob.session.me.id,
});
const beforeReveal = await action({ action: "advance", stage: "teams" });
check(
  !beforeReveal.reference &&
    !beforeReveal.results &&
    beforeReveal.participants.every(
      (p) => p.score === undefined && p.ranking === undefined,
    ),
  "reference and individual scores withheld even from facilitator",
);
await action(
  { action: "assign", participantId: alice.session.me.id, teamId: teamB.id },
  409,
);
await action(
  { action: "team-draft", ranking: perfect, expectedRevision: 0 },
  403,
  alice.credential,
);
await action(
  { action: "team-draft", ranking: perfect, expectedRevision: 0 },
  200,
  bob.credential,
);
await action(
  { action: "team-draft", ranking: reverse, expectedRevision: 0 },
  409,
  bob.credential,
);
const shared = await request(`/${code}`, alice.credential);
check(
  shared.teams.find((t) => t.id === teamA.id).ranking.join() === perfect.join(),
  "teammates receive shared draft",
);
check(
  shared.teams.find((t) => t.id === teamB.id).ranking === undefined,
  "other team's draft withheld",
);
await action({ action: "advance", stage: "consensus" }, 409);
await action(
  { action: "team-submit", ranking: perfect, expectedRevision: 1 },
  200,
  bob.credential,
);
await action(
  { action: "team-draft", ranking: reverse, expectedRevision: 2 },
  409,
  bob.credential,
);
await action({ action: "reopen-team", teamId: teamA.id });
await action(
  { action: "team-submit", ranking: perfect, expectedRevision: 3 },
  200,
  bob.credential,
);
await action(
  { action: "team-submit", ranking: reverse, expectedRevision: 0 },
  200,
  charlie.credential,
);
await request(`/${code}/export`, alice.credential, undefined, 403);
await request(`/${code}/export`, hostToken, undefined, 409);
const results = await action({ action: "advance", stage: "consensus" });
check(
  results.results.teams.length === 2 && results.reference.length === 15,
  "facilitator receives all team results and reference only at reveal",
);
const winning = results.results.teams.find((t) => t.teamId === teamA.id);
check(
  winning.average === 112 &&
    winning.best === 112 &&
    winning.teamScore === 0 &&
    winning.gain === 112 &&
    winning.bestGain === 112 &&
    winning.percentChange === 100 &&
    winning.membersBetterThanTeam === 0,
  "all aggregate formulas are correct",
);
const losing = results.results.teams.find((t) => t.teamId === teamB.id);
check(
  losing.average === 0 &&
    losing.teamScore === 112 &&
    losing.percentChange === null &&
    losing.gain === -112 &&
    losing.membersBetterThanTeam === 1 &&
    losing.outcome === "loss",
  "loss and zero-denominator are handled correctly",
);
const personal = await request(`/${code}`, alice.credential);
check(
  personal.results.individual === 112 && personal.results.teams.length === 1,
  "participant sees personal score and own team only",
);
check(
  personal.participants.every((p) => p.score === undefined),
  "other participants' personal scores remain private after reveal",
);
const csv = await fetch(`${BASE}/api/survival/${code}/export?lang=ro`, {
  headers: { Authorization: `Bearer ${hostToken}` },
});
check(
  csv.ok && (await csv.text()).includes("'=2+2"),
  "CSV export neutralises spreadsheet formulas in names",
);
const qr = await fetch(`${BASE}/api/survival/${code}/qr?lang=ro`);
check(
  qr.ok &&
    qr.headers.get("content-type").includes("svg") &&
    !(await qr.text()).includes(hostToken),
  "local QR generation does not leak facilitator token",
);
await action(
  { action: "captain", teamId: teamA.id, participantId: alice.session.me.id },
  409,
);
const crossOrigin = await fetch(`${BASE}/api/survival/${code}/action`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${hostToken}`,
    "Content-Type": "application/json",
    Origin: "https://example.invalid",
  },
  body: JSON.stringify({ action: "close" }),
});
check(
  crossOrigin.status === 403,
  "existing origin protection applies to survival mutations",
);
await action({ action: "close" });
const closed = await request(`/${code}`, hostToken);
check(
  closed.stage === "closed" && closed.results.teams.length === 2,
  "closing preserves results and export",
);
await action({ action: "advance", stage: "closed" }, 409);
const capacity = await request(
  "",
  null,
  { name: "Capacity facilitator", teamCount: 8 },
  201,
);
await Promise.all(
  Array.from({ length: 60 }, (_, index) =>
    request(
      `/${capacity.session.code}/join`,
      null,
      { name: `Seat ${index + 1}` },
      201,
    ),
  ),
);
const full = await request(`/${capacity.session.code}`, capacity.credential);
check(
  full.participants.length === 60,
  "all 60 participants can join from the same network",
);
await request(`/${capacity.session.code}/join`, null, { name: "Seat 61" }, 409);
await request("", null, { name: "Invalid settings", teamCount: 9 }, 400);
console.log(
  `Survival scoring, privacy and complete workshop flow: ${checks} checks passed.`,
);
