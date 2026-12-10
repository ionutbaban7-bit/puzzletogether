import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import net from "node:net";
import { reference } from "../src/survival/reference.js";

const directory = mkdtempSync(join(tmpdir(), "pt-desert-restart-"));
const port = await new Promise((resolve) => {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1", () => {
    const p = socket.address().port;
    socket.close(() => resolve(p));
  });
});
const base = `http://127.0.0.1:${port}/api/survival`;
let server;
let logs = "";
async function start() {
  server = spawn(process.execPath, ["src/server.js"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      NODE_ENV: "production",
      DATA_DIR: directory,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (value) => {
    logs += value;
  });
  server.stderr.on("data", (value) => {
    logs += value;
  });
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(logs);
    try {
      if ((await fetch(base + "/catalog")).ok) return;
    } catch {
      /* wait for listener */
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Server failed to start: " + logs);
}
async function stop() {
  if (server && server.exitCode === null) {
    const finished = new Promise((resolve) => server.once("exit", resolve));
    server.kill("SIGKILL");
    await finished;
  }
}
async function call(path, credential, body) {
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  assert.ok(response.ok, JSON.stringify(result));
  return result;
}
try {
  await start();
  const host = await call("", null, { name: "Facilitator", teamCount: 2 });
  const code = host.session.code;
  const player = await call(`/${code}/join`, null, {
    name: "Returning participant",
  });
  const act = (body, credential = host.credential) =>
    call(`/${code}/action`, credential, body);
  await act({ action: "advance", stage: "lobby" });
  await act(
    {
      action: "individual-submit",
      ranking: reference.map((item) => item.id).reverse(),
    },
    player.credential,
  );
  await act({ action: "advance", stage: "individual" });
  await act({
    action: "assign",
    participantId: player.session.me.id,
    teamId: host.session.teams[0].id,
  });
  await act({ action: "advance", stage: "teams" });
  await act(
    {
      action: "team-draft",
      ranking: reference.map((item) => item.id),
      expectedRevision: 0,
    },
    player.credential,
  );
  await act({ action: "timer", operation: "pause" });
  const snapshot = readFileSync(join(directory, "survival.json"), "utf8");
  assert.ok(
    !snapshot.includes(host.credential) &&
      !snapshot.includes(player.credential),
    "only hashed credentials are persisted",
  );
  await stop();
  await start();
  const restoredHost = await call(`/${code}`, host.credential);
  const restoredPlayer = await call(`/${code}`, player.credential);
  assert.equal(restoredHost.stage, "consensus");
  assert.equal(restoredPlayer.me.submitted, true);
  assert.equal(restoredHost.teams[0].captainId, player.session.me.id);
  assert.equal(restoredPlayer.teams[0].revision, 1);
  assert.deepEqual(
    restoredPlayer.teams[0].ranking,
    reference.map((item) => item.id),
  );
  assert.equal(restoredHost.timer.endsAt, null);
  assert.ok(restoredHost.timer.remainingMs > 0);
  assert.equal(restoredHost.reference, undefined);
  await act(
    {
      action: "team-submit",
      ranking: reference.map((item) => item.id),
      expectedRevision: 1,
    },
    player.credential,
  );
  const revealed = await act({ action: "advance", stage: "consensus" });
  assert.equal(revealed.results.teams[0].teamScore, 0);
  assert.equal(revealed.results.teams[0].gain, 112);
  await stop();
  await start();
  const final = await call(`/${code}`, player.credential);
  assert.equal(final.results.individual, 112);
  assert.equal(final.results.teams[0].outcome, "synergy");
  console.log(
    "PASS survival credentials, locked answers, teams, shared draft, paused timer and revealed results survive two process restarts.",
  );
} finally {
  await stop();
  rmSync(directory, { recursive: true, force: true });
}
