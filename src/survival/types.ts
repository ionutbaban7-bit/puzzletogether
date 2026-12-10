export type Stage =
  "lobby" | "individual" | "teams" | "consensus" | "results" | "closed";
export interface Participant {
  id: string;
  name: string;
  teamId: string | null;
  submitted: boolean;
  score?: number;
}
export interface Team {
  id: string;
  name: string;
  captainId: string | null;
  submitted: boolean;
  memberCount: number;
  ranking?: string[] | null;
  revision?: number;
}
export interface Result {
  teamId: string;
  name: string;
  complete: boolean;
  memberCount?: number;
  average?: number;
  best?: number;
  teamScore?: number;
  gain?: number;
  bestGain?: number;
  percentChange?: number | null;
  membersBetterThanTeam?: number;
  outcome?: "synergy" | "matched-best" | "improved" | "unchanged" | "loss";
}
export interface SurvivalSession {
  code: string;
  title: string;
  stage: Stage;
  revision: number;
  serverNow: number;
  createdAt: number;
  timer: { endsAt: number | null; remainingMs: number | null } | null;
  participants: Participant[];
  teams: Team[];
  me: {
    id: string;
    name: string;
    host: boolean;
    teamId: string | null;
    ranking: string[] | null;
    draft: string[] | null;
    submitted: boolean;
  };
  reference?: {
    id: string;
    rank: number;
    reason: { ro: string; en: string };
  }[];
  results?: { individual: number | null; teams: Result[] };
}
export interface Access {
  credential: string;
  session: SurvivalSession;
}
