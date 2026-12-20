import { NextRequest, NextResponse } from "next/server";
import { hasSupabase, supabase } from "../../../lib/supabase";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (!process.env.SYNC_SECRET || auth !== `Bearer ${process.env.SYNC_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasSupabase || !supabase) return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 });
  const { fetchCS2Matches } = await import("../../../lib/cs2-adapter");
  const { fetchPropLineOdds } = await import("../../../lib/propline-adapter");
  const { calculateWinProbability, scoreFromProbability } = await import("../../../lib/predictions");
  const payload = await fetchCS2Matches(supabase);
  const { data: rows, error: matchError } = await supabase.from("matches").select("id, external_id, start_time, status, score_a, score_b, team_a_id, team_b_id, team_a:teams!matches_team_a_id_fkey(*), team_b:teams!matches_team_b_id_fkey(*), predictions(*)").in("external_id", payload.matches.map(match => match.external_id));
  if (matchError) return NextResponse.json({ error: matchError.message }, { status: 502 });
  const propLineOdds = await fetchPropLineOdds((rows ?? []).map(row => { const item = row as Record<string, unknown>; return { external_id: String(item.external_id), start_time: String(item.start_time), team_a: item.team_a as { name?: string }, team_b: item.team_b as { name?: string } }; }));
  const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data: recentRows } = await supabase.from("matches").select("team_a_id, team_b_id, score_a, score_b, status, start_time").eq("status", "completed").gte("start_time", cutoff);
  const completedRecent = (recentRows ?? []).filter(match => match.score_a !== null && match.score_b !== null).sort((a, b) => new Date(String(a.start_time)).getTime() - new Date(String(b.start_time)).getTime());
  const ratings = new Map<string, number>();
  const ratingOf = (teamId: string) => ratings.get(teamId) ?? 1500;
  for (const match of completedRecent) {
    const teamAId = String(match.team_a_id);
    const teamBId = String(match.team_b_id);
    const ratingA = ratingOf(teamAId);
    const ratingB = ratingOf(teamBId);
    const expectedA = 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
    const actualA = Number(match.score_a) > Number(match.score_b) ? 1 : 0;
    const change = 24 * (actualA - expectedA);
    ratings.set(teamAId, ratingA + change);
    ratings.set(teamBId, ratingB - change);
  }
  const rankedTeams = [...ratings.entries()].sort((a, b) => b[1] - a[1]);
  const rankByTeam = new Map(rankedTeams.map(([teamId], index) => [teamId, index + 1]));
  const signals = new Map<string, { form: string[]; maps: number; weightedWins: number; weightedGames: number; rank: number; formRate: number }>();
  const opponentStrength = (rank: number) => rank <= 20 ? 1 : rank <= 50 ? .6 : .3;
  const addSignal = (teamId: string, won: boolean, opponentId: string) => {
    const opponentRank = rankByTeam.get(opponentId) ?? 99;
    const signal = signals.get(teamId) ?? { form: [], maps: 0, weightedWins: 0, weightedGames: 0, rank: rankByTeam.get(teamId) ?? 99, formRate: .5 };
    const weight = opponentStrength(opponentRank);
    signal.form.push(won ? "W" : "L");
    signal.maps += 3;
    signal.weightedWins += won ? weight : 0;
    signal.weightedGames += weight;
    signal.formRate = signal.weightedGames ? signal.weightedWins / signal.weightedGames : .5;
    signals.set(teamId, signal);
  };
  for (const match of completedRecent) {
    const teamAId = String(match.team_a_id);
    const teamBId = String(match.team_b_id);
    addSignal(teamAId, Number(match.score_a) > Number(match.score_b), teamBId);
    addSignal(teamBId, Number(match.score_b) > Number(match.score_a), teamAId);
  }
  const predictions = (rows ?? []).flatMap((raw) => {
    const row = raw as Record<string, unknown>;
    const existing = (Array.isArray(row.predictions) ? row.predictions[0] : row.predictions) as { is_locked?: boolean } | null;
    if (existing?.is_locked) return [];
    const teamA = row.team_a as { id: string; name: string; short_name: string; world_rank: number; roster?: string[] };
    const teamB = row.team_b as { id: string; name: string; short_name: string; world_rank: number; roster?: string[] };
    const signalA = signals.get(teamA.id) ?? { form: [], maps: 24, rank: teamA.world_rank ?? 99, formRate: .5 };
    const signalB = signals.get(teamB.id) ?? { form: [], maps: 24, rank: teamB.world_rank ?? 99, formRate: .5 };
    const a = { id: teamA.id, name: teamA.name, shortName: teamA.short_name, rank: signalA.rank, color: "#c7f36b", form: signalA.form, maps: {}, roster: teamA.roster ?? [] };
    const b = { id: teamB.id, name: teamB.name, shortName: teamB.short_name, rank: signalB.rank, color: "#63e6d7", form: signalB.form, maps: {}, roster: teamB.roster ?? [] };
    const probabilityA = calculateWinProbability(a, b, signalA.maps, signalB.maps, signalA.formRate, signalB.formRate);
    const locked = new Date(String(row.start_time)).getTime() <= Date.now();
    return [{ match_id: row.id, is_locked: locked, probability_a: probabilityA, probability_b: 100 - probabilityA, score_pick: scoreFromProbability(probabilityA, 0), winner_pick: probabilityA >= 50 ? a.name : b.name, has_roster_change: false }];
  });
  if (predictions.length) {
    const { error: predictionError } = await supabase.from("predictions").upsert(predictions, { onConflict: "match_id", ignoreDuplicates: false });
    if (predictionError) return NextResponse.json({ error: predictionError.message }, { status: 502 });
  }
  const { data: settings } = await supabase.from("betting_settings").select("default_stake, default_odds").limit(1).maybeSingle();
  const stake = Number(settings?.default_stake ?? 5);
  const odds = Number(settings?.default_odds ?? 1.9);
  const matchIds = (rows ?? []).map(row => String((row as Record<string, unknown>).id));
  const { data: existingBets } = matchIds.length ? await supabase.from("simulated_bets").select("id, match_id, status, stake, odds").in("match_id", matchIds) : { data: [] };
  const existing = new Map((existingBets ?? []).map(bet => [String(bet.match_id), bet]));
  const newBets = (rows ?? []).flatMap(raw => {
    const row = raw as Record<string, unknown>;
    const matchId = String(row.id);
    if (existing.has(matchId) || new Date(String(row.start_time)).getTime() <= Date.now()) return [];
    const prediction = (Array.isArray(row.predictions) ? row.predictions[0] : row.predictions) as Record<string, unknown> | null;
    if (!prediction?.winner_pick) return [];
    const oddsLine = propLineOdds.get(String(row.external_id));
    if (!oddsLine) return [];
    const completed = row.status === "completed" && row.score_a !== null && row.score_b !== null;
    const teamA = row.team_a as { name?: string };
    const teamB = row.team_b as { name?: string };
    const selectedOdds = String(prediction.winner_pick) === String(teamA.name) ? oddsLine.teamAOdds : oddsLine.teamBOdds;
    const won = completed && ((String(prediction.winner_pick) === String(teamA.name) && Number(row.score_a) > Number(row.score_b)) || (String(prediction.winner_pick) === String(teamB.name) && Number(row.score_b) > Number(row.score_a)));
    return [{ match_id: matchId, prediction_id: prediction.id, selection: String(prediction.winner_pick), stake, odds: selectedOdds, status: completed ? (won ? "won" : "lost") : "pending", pnl: completed ? (won ? stake * (odds - 1) : -stake) : 0, balance_before: 100, settled_at: completed ? new Date().toISOString() : null }];
  });
  if (newBets.length) {
    const { error: betError } = await supabase.from("simulated_bets").insert(newBets);
    if (betError) return NextResponse.json({ error: betError.message }, { status: 502 });
  }
  const pendingIds = (rows ?? []).flatMap(raw => {
    const row = raw as Record<string, unknown>;
    const bet = existing.get(String(row.id));
    if (!bet || bet.status !== "pending" || row.status !== "completed" || row.score_a === null || row.score_b === null) return [];
    const prediction = (Array.isArray(row.predictions) ? row.predictions[0] : row.predictions) as Record<string, unknown> | null;
    const teamA = row.team_a as { name?: string };
    const teamB = row.team_b as { name?: string };
    const won = (String(prediction?.winner_pick) === String(teamA.name) && Number(row.score_a) > Number(row.score_b)) || (String(prediction?.winner_pick) === String(teamB.name) && Number(row.score_b) > Number(row.score_a));
    const betStake = Number((bet as Record<string, unknown>).stake ?? stake);
    const betOdds = Number((bet as Record<string, unknown>).odds ?? odds);
    return [{ id: bet.id, status: won ? "won" : "lost", pnl: won ? betStake * (betOdds - 1) : -betStake, settled_at: new Date().toISOString() }];
  });
  await Promise.all(pendingIds.map(bet => supabase!.from("simulated_bets").update({ status: bet.status, pnl: bet.pnl, settled_at: bet.settled_at }).eq("id", bet.id)));
  return NextResponse.json({ ok: true, teams: payload.teams.length, matches: payload.matches.length, predictions: predictions.length, oddsMatches: propLineOdds.size, bets: newBets.length, settled: pendingIds.length });
}
