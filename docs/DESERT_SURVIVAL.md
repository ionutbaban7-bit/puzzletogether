# Group coaching: desert survival

The home page now offers **Puzzle** (`/puzzles`, the existing jigsaw experience) and **Group coaching** (`/coaching`). The first coaching exercise is at `/coaching/desert`. Every surface uses the site's forest/cream/gold palette and the existing RO/EN preference. Share links carry the selected language.

## Running a session

1. Open **Group coaching → Desert survival**, enter your facilitator name, and create a session. The optional settings offer 2–8 teams, 1–60 individual minutes and 1–90 consensus minutes. Defaults are 4 teams, 10 individual minutes and 25 consensus minutes; up to 60 participants can join.
2. Share the participant link, code or locally generated QR. **Present** opens a projector view without exposing individual answers or credentials. Play the introductory video separately; the app does not download, host or embed it.
3. Start the individual stage. Each participant uses the position selector beside an object to move it in their ranking. They confirm and submit; their answer then locks. Unsubmitted edits stay on that device. A facilitator can reopen a submitted answer while the individual stage is still open.
4. Once everyone has submitted, finish the individual stage and assign teams. Either assign people manually or use the balanced random distribution. Rename teams if useful and choose one representative per team. Empty teams do not block progress or enter calculations.
5. Start consensus. Individual answers cannot change. A participant can refer to their own answer; only the team's representative can record the shared ranking. Changes save immediately and appear on teammates' phones on the next refresh (normally within 2.5 seconds). The server rejects stale draft revisions. Representatives can be changed and submitted team rankings can be reopened before results are revealed.
6. Once every occupied team submits, reveal results. The facilitator sees all team aggregates and can export a CSV. Each participant sees their own score, their team's aggregate and the reference explanations. Other people's individual scores remain hidden from participants. End the session when the debrief is complete; results remain accessible until session expiry.

Timers are advisory. Expiry never submits an answer or changes a stage. Pause/resume and +5 minutes are available in the facilitator's timer controls. Leave 20–30 minutes for discussion after the exercise.

## Scoring and interpretation

For each object, calculate the absolute difference between its assigned rank and reference rank, and sum all 15 differences. Lower is closer to reference. The range is 0–112, **not a probability of survival**.

| Metric | Formula |
| --- | --- |
| Individual mean | Sum of all team members' individual scores / team size |
| Best individual | Minimum individual score in the team |
| Team score | Sum of absolute rank differences for the submitted consensus |
| Gain over average | Individual mean − team score |
| Percentage change | Gain / individual mean × 100; undefined if the mean is zero |
| Gain over best | Best individual score − team score |
| Members better than team | Count of individual scores strictly lower than team score |
| Synergy in this app | Team score strictly lower than best individual score |

Missing answers are never scored as zero. Transitions require every participant's individual submission and every occupied team's consensus. The facilitator can remove an absent participant before the consensus stage; their answer is removed with them. Membership locks when consensus starts. Late joins are accepted only in the lobby and individual stages; returning credentials still work afterwards.

Feedback describes these measured differences and offers discussion prompts. It does not infer personalities, leadership styles, competence ratings or clinical traits. No unverified “excellent/poor” thresholds are used.

## Content and research

The 15 objects, scenario details and Alonzo W. Pond reference order originate from the HTML exercise supplied by the repository owner. RO/EN scenario text is adapted from that supplied material; short explanations are newly phrased for this app. The object quantities are consistent with that version (one quart of water and two quarts of 180-proof vodka), not other circulating variants. Review the supplied video's scenario against these details before running a workshop.

The app is independent and does not claim affiliation with Human Synergistics or Human Invest. It does not contain a downloaded publisher workbook or video. Reference ranks and explanations are kept in the server-only `src/survival/reference.js`, and are sent only after reveal. Public metadata in `shared/desert.json` contains no answer key.

Public sources consulted for the individual → team flow and scoring comparisons:

- [Human Synergistics: how the exercise works](https://www.desertsurvival.com/how-it-works).
- [Human Synergistics Australia: public Desert II sample, scoring page](https://www.human-synergistics.com.au/wp-content/uploads/Desert-II-Survival.pdf), steps 3–8. This sample supports aggregate score formulas; it is a **different exercise version**, not the source of this app's scenario or answer key.
- [Human Synergistics New Zealand: simulation feedback and confidentiality](https://hsnz.co.nz/privacy-policy/), explaining comparisons against mean and best individual performance.
- [node-qrcode documentation](https://github.com/soldair/node-qrcode), for local invitation QR generation without a third-party QR service.

## Operations

The existing Node/Express process serves the new API and client routes. No separate service, Firebase, account system or database is required. Install with `npm ci`, build with `npm run build`, and start with `npm start` as before. The new production dependency is `qrcode`.

Sessions are written atomically after each mutation to `survival.json` under the existing `DATA_DIR` (default `.data`). Only credential hashes are written; bearer credentials stay in the initiating browser's local storage. Keep that browser and its site data to resume facilitator access. Participant invitation links never grant facilitator privileges. Same-filesystem process restarts restore the full session, drafts, locked answers, timer, assignments and results. Sessions expire after 24 hours without a mutation. Polling does not extend expiry.

Render's ephemeral filesystem can be replaced during a redeploy or instance replacement. Persistence across those events requires a persistent `DATA_DIR`, just as for existing room snapshots. `PUBLIC_ORIGIN=https://your-host` is recommended for canonical QR links; production defaults to HTTPS even behind Render's TLS termination. Existing same-origin mutation protection and request throttling also cover the new routes.

## Verification

- `npm run build`: TypeScript and production bundles.
- `npm run test:survival`: score boundaries, malformed rankings, zero average, authentication, private answers, role checks, stage prerequisites, late joins, shared revisions, timer, CSV formula escaping, complete workshops and two process restarts.
- `npm run test:survival:browser`: desktop facilitator, separate mobile participants, RO/EN navigation, personal draft recovery, manual assignments, representative switching, shared consensus, reveal and export. Chromium can be supplied with the existing `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` override.
- Existing puzzle/security/protocol suites remain in place. The two browser entry tests now select the Puzzle category from the new home page.
