import assert from "node:assert/strict";
import { chromium, devices } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { chromiumLaunchOptions } from "./playwright-runtime.mjs";

const BASE = process.env.BASE || "http://127.0.0.1:3000";
const browser = await chromium.launch(chromiumLaunchOptions());
const errors = [];
const pages = [];
mkdirSync("test-artifacts", { recursive: true });
async function page(options) {
  const context = await browser.newContext(options);
  const result = await context.newPage();
  result.on("pageerror", (error) => errors.push(error.message));
  pages.push(result);
  return result;
}
async function noOverflow(target) {
  assert.ok(
    await target.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "no horizontal page overflow",
  );
}
async function submit(target, ro, team = false) {
  const confirm = target.getByRole("checkbox");
  await confirm.check();
  const name = team
    ? ro
      ? "Trimite clasamentul echipei"
      : "Submit team ranking"
    : ro
      ? "Trimite clasamentul individual"
      : "Submit individual ranking";
  await target.getByRole("button", { name, exact: true }).click();
  await target
    .getByRole("heading", {
      name: team
        ? ro
          ? "Clasamentul echipei este salvat."
          : "Your team's ranking is saved."
        : ro
          ? "Clasamentul tău este salvat."
          : "Your ranking is saved.",
      exact: true,
    })
    .waitFor();
}
try {
  const host = await page({
    viewport: { width: 1440, height: 1000 },
    locale: "en-GB",
  });
  await host.goto(BASE + "/?lang=en");
  await host.locator('a[href="/puzzles"]').waitFor();
  assert.equal(await host.locator(".activity-category").count(), 2);
  await host.screenshot({
    path: "test-artifacts/desert-home-desktop.png",
    fullPage: true,
  });
  await host.setViewportSize({ width: 390, height: 844 });
  await host.getByRole("button", { name: "ro", exact: true }).click();
  await host
    .getByRole("heading", { name: "Coaching de grup", exact: true })
    .waitFor();
  await noOverflow(host);
  await host.screenshot({
    path: "test-artifacts/desert-home-phone.png",
    fullPage: true,
  });
  await host.getByRole("button", { name: "en", exact: true }).click();
  await host.setViewportSize({ width: 1440, height: 1000 });
  await host.locator('a[href="/coaching"]').click();
  await host.locator('a[href="/coaching/desert"]').click();
  await host
    .getByLabel("Your name", { exact: true })
    .nth(1)
    .fill("Facilitator");
  await host
    .getByText("Options · 4 teams · 10 + 25 min", { exact: true })
    .click();
  await host.getByLabel("Number of teams", { exact: true }).selectOption("2");
  await host.getByLabel("Session title (optional)").fill("Team workshop");
  await host.screenshot({
    path: "test-artifacts/desert-entry-desktop.png",
    fullPage: true,
  });
  await host
    .getByRole("button", { name: "Create session", exact: true })
    .click();
  await host.waitForURL(/\/coaching\/desert\/[A-Z2-9]{6}/);
  const code = new URL(host.url()).pathname.split("/").at(-1);
  await host.getByRole("button", { name: "Present", exact: true }).click();
  await host.getByRole("dialog").waitFor();
  await host
    .getByRole("dialog")
    .locator("img.sv-qr")
    .evaluate((image) => image.decode());
  assert.ok(
    await host
      .getByRole("dialog")
      .locator("img.sv-qr")
      .evaluate((image) => image.complete && image.naturalWidth > 0),
  );
  await host.screenshot({
    path: "test-artifacts/desert-projector-invite.png",
    fullPage: true,
  });
  await host.keyboard.press("Escape");
  assert.equal(await host.getByRole("dialog").count(), 0);
  const alice = await page({ ...devices["Pixel 7"], locale: "ro-RO" });
  const bob = await page({
    viewport: { width: 390, height: 844 },
    locale: "en-GB",
  });
  const cara = await page({
    viewport: { width: 360, height: 800 },
    locale: "en-GB",
  });
  await bob.context().addInitScript(() => {
    const now = Date.now;
    Date.now = () => now() + 3 * 3600_000;
  });
  for (const [participant, name, ro] of [
    [alice, "Alice", true],
    [bob, "Bob", false],
    [cara, "Cara", false],
  ]) {
    await participant.goto(
      `${BASE}/coaching/desert/${code}?lang=${ro ? "ro" : "en"}`,
    );
    await participant.locator("#sv-name").fill(name);
    await participant
      .getByRole("button", {
        name: ro ? "Intră în sesiune" : "Join session",
        exact: true,
      })
      .click();
    await participant
      .getByRole("heading", {
        name: ro ? "Ești în sesiune." : "You're in.",
        exact: true,
      })
      .waitFor();
    await noOverflow(participant);
  }
  await host.getByText("3 / 60", { exact: true }).waitFor();
  await host
    .getByRole("button", { name: "Start individual ranking", exact: true })
    .click();
  await bob
    .getByRole("timer", { name: "Time remaining", exact: true })
    .waitFor();
  assert.ok(
    parseInt(await bob.getByRole("timer").textContent(), 10) <= 10,
    "phone clock skew does not add three hours to the countdown",
  );
  const mirrorRO = "Poziție pentru Oglindă cosmetică";
  await alice
    .getByRole("combobox", { name: mirrorRO, exact: true })
    .selectOption("0");
  await alice.reload();
  await alice.getByRole("combobox", { name: mirrorRO, exact: true }).waitFor();
  assert.equal(
    await alice
      .getByRole("combobox", { name: mirrorRO, exact: true })
      .inputValue(),
    "0",
    "local personal draft survives refresh",
  );
  assert.equal(
    await alice
      .getByText("Reference ranking & reasoning", { exact: true })
      .count(),
    0,
  );
  await noOverflow(alice);
  await alice.screenshot({
    path: "test-artifacts/desert-individual-phone.png",
    fullPage: true,
  });
  await submit(alice, true);
  assert.equal(
    await host
      .getByRole("button", { name: "Finish individual stage", exact: true })
      .isEnabled(),
    false,
  );
  await submit(bob, false);
  await submit(cara, false);
  await host
    .getByRole("button", { name: "Finish individual stage", exact: true })
    .click();
  await host
    .getByRole("combobox", { name: "Team for Alice", exact: true })
    .selectOption({ label: "Team 1" });
  await host
    .getByRole("combobox", { name: "Team for Bob", exact: true })
    .selectOption({ label: "Team 1" });
  await host
    .getByRole("combobox", { name: "Team for Cara", exact: true })
    .selectOption({ label: "Team 2" });
  await host
    .locator('select[id^="captain-"]')
    .first()
    .selectOption({ label: "Bob" });
  await host.setViewportSize({ width: 390, height: 844 });
  await noOverflow(host);
  await host.screenshot({
    path: "test-artifacts/desert-facilitator-phone.png",
    fullPage: true,
  });
  await host.setViewportSize({ width: 1440, height: 1000 });
  await host.screenshot({
    path: "test-artifacts/desert-teams-desktop.png",
    fullPage: true,
  });
  await host
    .getByRole("button", { name: "Start team consensus", exact: true })
    .click();
  await bob
    .getByRole("combobox", { name: "Rank for Cosmetic mirror", exact: true })
    .selectOption("0");
  await alice
    .getByText("Urmărești clasamentul comun.", { exact: false })
    .waitFor();
  await alice
    .locator(".sv-ranking")
    .first()
    .locator(".sv-rank-item")
    .first()
    .filter({ hasText: "Oglindă cosmetică" })
    .waitFor();
  assert.equal(
    await alice.getByRole("combobox").count(),
    0,
    "only representative can edit shared ranking",
  );
  await host
    .locator('select[id^="captain-"]')
    .first()
    .selectOption({ label: "Alice" });
  await alice.getByRole("combobox", { name: mirrorRO, exact: true }).waitFor();
  await bob
    .getByText("You're viewing the shared ranking.", { exact: false })
    .waitFor();
  await alice.context().setOffline(true);
  await alice
    .getByRole("combobox", { name: "Poziție pentru Briceag", exact: true })
    .selectOption({ value: "1" });
  await alice
    .getByText(
      "Modificările nu sunt încă sincronizate. Reîncearcă după reconectare.",
      { exact: true },
    )
    .waitFor();
  assert.equal(
    await alice
      .getByRole("combobox", { name: "Poziție pentru Briceag", exact: true })
      .inputValue(),
    "1",
    "failed save keeps local team choices",
  );
  await alice.context().setOffline(false);
  await alice
    .getByRole("combobox", {
      name: "Poziție pentru Un palton de persoană",
      exact: true,
    })
    .selectOption({ value: "2" });
  await alice
    .getByText("Modificările sunt sincronizate cu echipa.", { exact: true })
    .waitFor();
  await alice.getByRole("checkbox").waitFor({ state: "visible" });
  await alice.screenshot({
    path: "test-artifacts/desert-consensus-phone.png",
    fullPage: true,
  });
  await submit(alice, true, true);
  await submit(cara, false, true);
  await host
    .getByRole("button", { name: "Reveal results", exact: true })
    .click();
  await host
    .getByRole("heading", { name: "Session results", exact: true })
    .waitFor();
  await alice
    .getByRole("heading", { name: "Rezultatele sesiunii", exact: true })
    .waitFor();
  assert.equal(
    await alice.getByText("SCORUL TĂU INDIVIDUAL", { exact: true }).count(),
    1,
  );
  await noOverflow(alice);
  await alice.screenshot({
    path: "test-artifacts/desert-results-phone.png",
    fullPage: true,
  });
  await host.screenshot({
    path: "test-artifacts/desert-results-desktop.png",
    fullPage: true,
  });
  const downloaded = host.waitForEvent("download");
  await host.getByRole("button", { name: "Export CSV", exact: false }).click();
  const download = await downloaded;
  assert.equal(download.suggestedFilename(), `desert-${code}.csv`);
  assert.ok(readFileSync(await download.path(), "utf8").includes('"Alice"'));
  await host.reload();
  await host
    .getByRole("button", { name: "Export CSV", exact: false })
    .waitFor();
  await host.getByRole("button", { name: "Present", exact: true }).click();
  await host.getByRole("dialog").waitFor();
  assert.equal(
    await host.getByRole("dialog").getByText("Alice", { exact: true }).count(),
    0,
    "projector displays aggregates only",
  );
  await host.screenshot({
    path: "test-artifacts/desert-projector-results.png",
    fullPage: true,
  });
  await host.keyboard.press("Escape");
  host.once("dialog", (dialog) => dialog.accept());
  await host.getByRole("button", { name: "End session", exact: false }).click();
  await alice
    .locator('[aria-current="step"]')
    .filter({ hasText: "Rezultate" })
    .waitFor();
  await alice.reload();
  await alice
    .getByRole("heading", { name: "Rezultatele sesiunii", exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS bilingual category navigation, desktop facilitator, three mobile participants, QR projection, local draft recovery, locked individual answers, manual team assignments, representative change, live consensus, private results, CSV and refresh recovery.",
  );
} catch (error) {
  for (let i = 0; i < pages.length; i++)
    await pages[i]
      .screenshot({
        path: `test-artifacts/desert-failure-${i}.png`,
        fullPage: true,
      })
      .catch(() => {});
  throw error;
} finally {
  await browser.close();
}
