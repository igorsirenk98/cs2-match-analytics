import type { SupabaseClient } from "@supabase/supabase-js";

type CitoMatch = { id?: string; eventName?: string; startsAt?: string; startTime?: string; bestOf?: number; status?: string; team1Id?: string; team2Id?: string; team1Name?: string; team2Name?: string; team1Score?: number | null; team2Score?: number | null };
type CitoResponse = { success?: boolean; data?: CitoMatch[] };
const baseUrl = process.env.CS2_API_BASE_URL ?? "https://api.citoapi.com/api/v1/cs2";

async function getMatches(path: string) {
  const response = await fetch(`${baseUrl}${path}`, { headers: { "x-api-key": process.env.CS2_API_KEY!, Accept: "application/json" }, cache: "no-store" });
  if (!response.ok) throw new Error(`Cito API ${response.status}: ${await response.text()}`);
  const body = await response.json() as CitoResponse;
  return body.data ?? [];
}

const shortName = (name: string) => name.replace(/[^A-Za-z0-9]/g, "").slice(0, 5).toUpperCase() || "TEAM";

export async function fetchCS2Matches(db: SupabaseClient) {
  if (!process.env.CS2_API_KEY) throw new Error("CS2_API_KEY is missing");
  const from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [upcoming, recent] = await Promise.all([getMatches("/matches/upcoming?limit=100&bestOf=3"), getMatches(`/matches/recent?limit=100&bestOf=3&from=${from}`)]);
  const valid = [...upcoming, ...recent].filter(match => match.id && match.team1Id && match.team2Id && match.team1Name && match.team2Name && (match.startsAt || match.startTime));
  const uniqueTeams = new Map<string, { external_id: string; name: string; short_name: string; world_rank: number }>();
  for (const match of valid) {
    uniqueTeams.set(match.team1Id!, { external_id: match.team1Id!, name: match.team1Name!, short_name: shortName(match.team1Name!), world_rank: 99 });
    uniqueTeams.set(match.team2Id!, { external_id: match.team2Id!, name: match.team2Name!, short_name: shortName(match.team2Name!), world_rank: 99 });
  }
  const teams = [...uniqueTeams.values()];
  if (teams.length) {
    const { error } = await db.from("teams").upsert(teams, { onConflict: "external_id" });
    if (error) throw new Error(`Teams upsert failed: ${error.message}`);
  }
  const { data: storedTeams, error: teamError } = await db.from("teams").select("id, external_id").in("external_id", teams.map(team => team.external_id));
  if (teamError) throw new Error(`Teams lookup failed: ${teamError.message}`);
  const teamIds = new Map((storedTeams ?? []).map(team => [team.external_id, team.id]));
  const matches = valid.map(match => ({ external_id: match.id!, team_a_id: teamIds.get(match.team1Id!), team_b_id: teamIds.get(match.team2Id!), event: match.eventName ?? "Cito API", format: `BO${match.bestOf ?? 3}`, start_time: match.startsAt ?? match.startTime!, status: ["finished", "completed", "ended"].includes((match.status ?? "").toLowerCase()) ? "completed" : "upcoming", score_a: match.team1Score ?? null, score_b: match.team2Score ?? null })).filter(match => match.team_a_id && match.team_b_id);
  if (matches.length) {
    const { error } = await db.from("matches").upsert(matches, { onConflict: "external_id", ignoreDuplicates: false });
    if (error) throw new Error(`Matches upsert failed: ${error.message}`);
  }
  return { teams, matches };
}
