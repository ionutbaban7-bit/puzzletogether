// Server-only reference. Never import this file into the browser bundle.
// Item order and ranks follow the participant material supplied by the owner.
export const reference = [
  [
    "mirror",
    1,
    "Semnalizare vizuală în timpul zilei: prioritatea este să puteți fi găsiți.",
    "Daytime visual signalling: the priority is being found.",
  ],
  [
    "coat",
    2,
    "În logica scenariului, îmbrăcămintea protejează de expunerea la soare și aerul fierbinte.",
    "Within this scenario, clothing protects against sun exposure and hot air.",
  ],
  [
    "water",
    3,
    "Apa disponibilă susține grupul în timp ce își organizează protecția și semnalizarea.",
    "Available water supports the group while it organises protection and signalling.",
  ],
  [
    "torch",
    4,
    "Completează oglinda: permite semnalizarea după lăsarea întunericului.",
    "Complements the mirror by allowing signalling after dark.",
  ],
  [
    "parachute",
    5,
    "Material pentru umbră și un reper vizibil pentru cei care caută grupul.",
    "Provides material for shade and a visible marker for searchers.",
  ],
  [
    "knife",
    6,
    "Unealtă pentru adaptarea materialelor și amenajarea unui adăpost.",
    "A tool for adapting materials and setting up shelter.",
  ],
  [
    "raincoat",
    7,
    "Material reutilizabil pentru protecție sau colectare; utilitatea depinde de efortul necesar.",
    "Reusable material for protection or collection; its usefulness depends on the effort required.",
  ],
  [
    "pistol",
    8,
    "Referința îi atribuie o utilitate limitată de semnalizare, împreună cu riscuri pentru grup.",
    "The reference assigns it limited signalling value alongside risks to the group.",
  ],
  [
    "sunglasses",
    9,
    "Protecție suplimentară împotriva luminii, după prioritățile de semnalizare și adăpost.",
    "Extra protection from glare, after signalling and shelter priorities.",
  ],
  [
    "firstaid",
    10,
    "Nimeni nu este rănit în scenariu; materialele pot avea utilizări secundare.",
    "Nobody is injured in the scenario; the materials can have secondary uses.",
  ],
  [
    "compass",
    11,
    "Devine mai puțin utilă când strategia aleasă este să rămâneți la locul accidentului.",
    "Less useful when the chosen strategy is to stay near the crash site.",
  ],
  [
    "map",
    12,
    "Distanța mare până la așezare limitează valoarea navigației pe jos.",
    "The long distance to the settlement limits the value of navigating on foot.",
  ],
  [
    "book",
    13,
    "Căutarea hranei nu rezolvă prioritățile imediate din acest scenariu.",
    "Searching for food does not address the immediate priorities in this scenario.",
  ],
  [
    "vodka",
    14,
    "Nu înlocuiește apa; referința îi acordă doar câteva utilizări secundare.",
    "It does not replace water; the reference gives it only a few secondary uses.",
  ],
  [
    "salt",
    15,
    "Referința nu îi atribuie un beneficiu în condițiile în care apa este foarte limitată.",
    "The reference assigns no benefit under conditions of very limited water.",
  ],
].map(([id, rank, ro, en]) => ({ id, rank, reason: { ro, en } }));

const ranks = new Map(reference.map((item) => [item.id, item.rank]));
export function validRanking(ranking) {
  return (
    Array.isArray(ranking) &&
    ranking.length === ranks.size &&
    new Set(ranking).size === ranks.size &&
    ranking.every((id) => ranks.has(id))
  );
}
export function scoreRanking(ranking) {
  if (!validRanking(ranking)) return null;
  return ranking.reduce(
    (sum, id, index) => sum + Math.abs(index + 1 - ranks.get(id)),
    0,
  );
}
export function teamResult(team, members) {
  const scores = members.map((member) => scoreRanking(member.ranking));
  const complete =
    members.length > 0 &&
    scores.every((score) => score !== null) &&
    !!team.submitted;
  const teamScore = team.submitted ? scoreRanking(team.ranking) : null;
  if (!complete || teamScore === null)
    return { teamId: team.id, name: team.name, complete: false };
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const best = Math.min(...scores);
  const gain = average - teamScore;
  const bestGain = best - teamScore;
  const outcome =
    bestGain > 0
      ? "synergy"
      : bestGain === 0
        ? "matched-best"
        : gain > 0
          ? "improved"
          : gain === 0
            ? "unchanged"
            : "loss";
  return {
    teamId: team.id,
    name: team.name,
    complete: true,
    memberCount: members.length,
    average,
    best,
    teamScore,
    gain,
    bestGain,
    percentChange: average === 0 ? null : (gain / average) * 100,
    membersBetterThanTeam: scores.filter((score) => score < teamScore).length,
    outcome,
  };
}
