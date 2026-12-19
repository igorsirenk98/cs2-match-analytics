import { hasSupabase, supabase } from "./supabase";
import { DashboardData, SimulatedBet } from "./types";

export async function getDashboardData(): Promise<DashboardData> {
  if (!hasSupabase || !supabase) throw new Error("Supabase is not configured. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data, error }, { data: rawBets }, { data: settings }, { data: recentRows }] = await Promise.all([
    supabase.from("matches").select("*, team_a:teams!matches_team_a_id_fkey(*), team_b:teams!matches_team_b_id_fkey(*), predictions(*)").order("start_time", { ascending: true }),
    supabase.from("simulated_bets").select("*").order("placed_at", { ascending: false }),
    supabase.from("betting_settings").select("starting_balance").limit(1).maybeSingle(),
    supabase.from("matches").select("id, start_time, score_a, score_b, team_a_id, team_b_id, team_a:teams!matches_team_a_id_fkey(name), team_b:teams!matches_team_b_id_fkey(name)").eq("status", "completed").gte("start_time", cutoff).order("start_time", { ascending: false }).limit(300),
  ]);
  if (error) throw new Error(`Failed to load dashboard data: ${error.message}`);
  const normalizeTeam = (team: Record<string, unknown>) => ({ id: String(team.id ?? team.external_id), name: String(team.name ?? "Unknown team"), shortName: String(team.short_name ?? "TEAM"), rank: Number(team.world_rank ?? 99), color: "#c7f36b", form: [], maps: (team.map_stats as Record<string, number> | null) ?? {}, roster: (team.roster as string[] | null) ?? [] });
  const recentByTeam = new Map<string, { team: "a" | "b"; opponent: string; result: "W" | "L"; score: string; startTime: string }[]>();
  for (const recent of recentRows ?? []) {
    const item = recent as Record<string, unknown>;
    if (item.score_a === null || item.score_b === null) continue;
    const teamA = item.team_a as { name?: string };
    const teamB = item.team_b as { name?: string };
    const aWon = Number(item.score_a) > Number(item.score_b);
    const score = `${item.score_a}:${item.score_b}`;
    const aList = recentByTeam.get(String(item.team_a_id)) ?? [];
    aList.push({ team: "a", opponent: String(teamB?.name ?? "Unknown"), result: aWon ? "W" : "L", score, startTime: String(item.start_time) });
    recentByTeam.set(String(item.team_a_id), aList);
    const bList = recentByTeam.get(String(item.team_b_id)) ?? [];
    bList.push({ team: "b", opponent: String(teamA?.name ?? "Unknown"), result: aWon ? "L" : "W", score: `${item.score_b}:${item.score_a}`, startTime: String(item.start_time) });
    recentByTeam.set(String(item.team_b_id), bList);
  }
  const matches = data.map((row) => {
    const raw = row as Record<string, unknown>;
    const teamA = normalizeTeam(raw.team_a as Record<string, unknown>);
    const teamB = normalizeTeam(raw.team_b as Record<string, unknown>);
    const scoreA = raw.score_a as number | null;
    const scoreB = raw.score_b as number | null;
    const prediction = (Array.isArray(raw.predictions) ? raw.predictions[0] : raw.predictions) as Record<string, unknown> | null;
    return { id: String(raw.id ?? raw.external_id), startTime: String(raw.start_time), status: raw.status === "completed" ? "completed" as const : "upcoming" as const, event: String(raw.event ?? "CS2 match"), format: String(raw.format ?? "BO3") as "BO3", teamA, teamB, probabilities: { a: Number(prediction?.probability_a ?? 50), b: Number(prediction?.probability_b ?? 50) }, scorePick: String(prediction?.score_pick ?? "—"), scoreActual: scoreA !== null && scoreB !== null ? `${scoreA}:${scoreB}` : undefined, winnerPick: String(prediction?.winner_pick ?? "—"), hasRosterChange: Boolean(prediction?.has_roster_change), lowSample: false, isLocked: Boolean(prediction?.is_locked ?? raw.status === "completed"), mapStats: [], recentMatches: [...(recentByTeam.get(String(raw.team_a_id)) ?? []), ...(recentByTeam.get(String(raw.team_b_id)) ?? [])], winnerCorrect: typeof prediction?.is_winner_correct === "boolean" ? prediction.is_winner_correct : undefined, scoreCorrect: typeof prediction?.is_score_correct === "boolean" ? prediction.is_score_correct : undefined, brierScore: typeof prediction?.brier_score === "number" ? prediction.brier_score : undefined };
  });
  const bets: SimulatedBet[] = (rawBets ?? []).map((bet) => ({ id: String(bet.id), matchId: String(bet.match_id), placedAt: String(bet.placed_at), selection: String(bet.selection), stake: Number(bet.stake), odds: Number(bet.odds), status: bet.status, pnl: Number(bet.pnl), balanceBefore: Number(bet.balance_before), balanceAfter: bet.balance_after === null ? undefined : Number(bet.balance_after), settledAt: bet.settled_at ? String(bet.settled_at) : undefined }));
  return { generatedAt: new Date().toISOString(), matches, bets, startingBalance: Number(settings?.starting_balance ?? 100) };
}
