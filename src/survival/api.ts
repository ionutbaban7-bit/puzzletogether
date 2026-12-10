import type { Access, SurvivalSession } from "./types";

const memory = new Map<string, string>();
const key = (code: string) => `pt.desert.auth.${code}`;
export function credentialFor(code: string): string {
  try {
    return localStorage.getItem(key(code)) || memory.get(code) || "";
  } catch {
    return memory.get(code) || "";
  }
}
export function remember(access: Access) {
  memory.set(access.session.code, access.credential);
  try {
    localStorage.setItem(key(access.session.code), access.credential);
  } catch {
    /* same-tab fallback */
  }
}
export function forget(code: string) {
  memory.delete(code);
  try {
    localStorage.removeItem(key(code));
  } catch {
    /* private browsing */
  }
}
export class SurvivalError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
async function request<T>(
  path: string,
  credential?: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/survival${path}`, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    signal,
    headers: {
      ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch(() => {
    throw new SurvivalError("network_error");
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new SurvivalError(
      result.code ||
        (response.status === 429 ? "rate_limited" : "request_failed"),
    );
  return result as T;
}
export const survivalApi = {
  create: (options: Record<string, unknown>) =>
    request<Access>("", undefined, options),
  join: (code: string, name: string) =>
    request<Access>(`/${encodeURIComponent(code)}/join`, undefined, { name }),
  get: (code: string, credential: string, signal?: AbortSignal) =>
    request<SurvivalSession>(
      `/${encodeURIComponent(code)}`,
      credential,
      undefined,
      signal,
    ),
  action: (code: string, credential: string, body: Record<string, unknown>) =>
    request<SurvivalSession>(
      `/${encodeURIComponent(code)}/action`,
      credential,
      body,
    ),
  async export(code: string, credential: string, lang: string) {
    const response = await fetch(
      `/api/survival/${encodeURIComponent(code)}/export?lang=${lang}`,
      { headers: { Authorization: `Bearer ${credential}` }, cache: "no-store" },
    );
    if (!response.ok) throw new SurvivalError("request_failed");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `desert-${code}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  },
};

const messages: Record<string, [string, string]> = {
  session_missing: [
    "Sesiunea nu există sau a expirat. Verifică codul.",
    "This session does not exist or has expired. Check the code.",
  ],
  session_invalid: [
    "Accesul a expirat. Intră din nou în sesiune.",
    "Your access has expired. Join the session again.",
  ],
  joining_closed: [
    "Înscrierile s-au închis. Dacă ai intrat deja, folosește același browser de pe același dispozitiv.",
    "Joining is closed. If you already joined, use the same browser on the same device.",
  ],
  session_full: [
    "Sesiunea are deja 60 de participanți.",
    "The session already has 60 participants.",
  ],
  name_taken: [
    "Numele este deja folosit. Adaugă inițiala numelui de familie.",
    "That name is already in use. Add your surname initial.",
  ],
  name_required: ["Scrie numele tău.", "Enter your name."],
  invalid_settings: [
    "Verifică numărul de echipe și durata etapelor.",
    "Check the team count and stage durations.",
  ],
  invalid_ranking: [
    "Fiecare dintre cele 15 obiecte trebuie să apară o singură dată.",
    "Each of the 15 objects must appear exactly once.",
  ],
  participants_required: [
    "Așteaptă să intre participanții.",
    "Wait for participants to join.",
  ],
  individuals_pending: [
    "Mai sunt clasamente individuale de trimis.",
    "Some individual rankings are still missing.",
  ],
  teams_pending: [
    "Repartizează fiecare participant într-o echipă.",
    "Assign every participant to a team.",
  ],
  teams_unsubmitted: [
    "Mai sunt clasamente de echipă de trimis.",
    "Some team rankings are still missing.",
  ],
  captain_required: [
    "Doar reprezentantul ales poate modifica clasamentul comun.",
    "Only the selected representative can edit the shared ranking.",
  ],
  ranking_conflict: [
    "Clasamentul a fost actualizat în altă fereastră. Verifică alegerile tale înainte de a salva din nou.",
    "The ranking changed in another window. Review your choices before saving again.",
  ],
  individual_locked: [
    "Clasamentul individual este blocat. Facilitatorul îl poate redeschide în etapa individuală.",
    "Your individual ranking is locked. The facilitator can reopen it during the individual stage.",
  ],
  team_locked: [
    "Clasamentul echipei este blocat. Cere facilitatorului să îl redeschidă.",
    "The team ranking is locked. Ask the facilitator to reopen it.",
  ],
  assignments_locked: [
    "Echipele sunt deja stabilite.",
    "Team assignments are already locked.",
  ],
  stage_changed: [
    "Etapa a fost schimbată din altă fereastră. Verifică starea curentă.",
    "The stage changed in another window. Check the current state.",
  ],
  session_closed: ["Sesiunea s-a încheiat.", "The session has ended."],
  rate_limited: [
    "Prea multe cereri. Încearcă din nou peste un minut.",
    "Too many requests. Try again in a minute.",
  ],
  network_error: [
    "Conexiunea a fost întreruptă. Alegerile locale sunt păstrate; încearcă din nou.",
    "The connection was interrupted. Local choices are kept; please try again.",
  ],
  request_failed: [
    "Nu am putut salva. Încearcă din nou.",
    "Could not save. Please try again.",
  ],
};
export function errorMessage(error: unknown, ro: boolean) {
  const code = error instanceof SurvivalError ? error.code : "request_failed";
  return (messages[code] || messages.request_failed)[ro ? 0 : 1];
}
