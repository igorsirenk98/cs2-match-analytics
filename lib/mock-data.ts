import { DashboardData, Match, Team } from "./types";

const team = (id: string, name: string, shortName: string, rank: number, color: string, form: string[], maps: Record<string, number>, roster: string[]): Team => ({ id, name, shortName, rank, color, form, maps, roster });
const spirit = team("spirit", "Team Spirit", "TS", 1, "#b9f36a", ["W", "W", "W", "W", "L"], { Mirage: 82, Nuke: 78, Anubis: 71, Inferno: 65 }, ["donk", "chopper", "sh1ro", "zont1x", "magixx"]);
const vitality = team("vitality", "Vitality", "VIT", 3, "#e8c15a", ["W", "W", "L", "W", "W"], { Mirage: 74, Nuke: 69, Anubis: 77, Inferno: 81 }, ["ZywOo", "apEX", "flameZ", "mezii", "Spinx"]);
const navi = team("navi", "Natus Vincere", "NAVI", 5, "#ffdf55", ["W", "L", "W", "L", "W"], { Mirage: 76, Ancient: 70, Nuke: 73, Inferno: 68 }, ["iM", "b1t", "w0nderful", "Aleksib", "jL"]);
const mouz = team("mouz", "MOUZ", "MOUZ", 8, "#ee7a54", ["L", "W", "W", "L", "W"], { Mirage: 68, Ancient: 79, Nuke: 65, Inferno: 72 }, ["siuhy", "torzsi", "xertioN", "Jimpphat", "Brollan"]);
const g2 = team("g2", "G2 Esports", "G2", 6, "#a9b5c5", ["W", "L", "W", "W", "L"], { Mirage: 73, Ancient: 75, Anubis: 66, Inferno: 70 }, ["malbsMd", "huNter-", "NiKo", "Snax", "m0NESY"]);
const liquid = team("liquid", "Team Liquid", "TL", 12, "#5ba7e8", ["L", "L", "W", "L", "W"], { Mirage: 61, Ancient: 67, Nuke: 72, Inferno: 63 }, ["NAF", "ultimate", " Twistzz", "jks", "YEKINDAR"]);

const upcoming = (id: string, startTime: string, event: string, a: Team, b: Team, probs: [number, number], scorePick: string, flags: Pick<Match, "hasRosterChange" | "lowSample">): Match => ({ id, startTime, status: "upcoming", event, format: "BO3", teamA: a, teamB: b, probabilities: { a: probs[0], b: probs[1] }, scorePick, winnerPick: probs[0] > probs[1] ? a.shortName : b.shortName, isLocked: false, mapStats: Object.keys({ ...a.maps, ...b.maps }).slice(0, 4).map(map => ({ map, a: a.maps[map] ?? 50, b: b.maps[map] ?? 50, played: 24 })), ...flags });
const completed = (id: string, daysAgo: number, event: string, a: Team, b: Team, pick: string, actual: string, winnerCorrect: boolean, scoreCorrect: boolean, brierScore: number): Match => ({ id, startTime: new Date(Date.now() - daysAgo * 86400000).toISOString(), status: "completed", event, format: "BO3", teamA: a, teamB: b, probabilities: { a: pick === a.shortName ? .68 : .34, b: pick === b.shortName ? .66 : .32 }, scorePick: scoreCorrect ? actual : pick === a.shortName ? "2:0" : "1:2", scoreActual: actual, winnerPick: pick, hasRosterChange: false, lowSample: false, isLocked: true, winnerCorrect, scoreCorrect, brierScore, mapStats: [{ map: "Mirage", a: a.maps.Mirage ?? 50, b: b.maps.Mirage ?? 50, played: 31 }, { map: "Nuke", a: a.maps.Nuke ?? 50, b: b.maps.Nuke ?? 50, played: 28 }, { map: "Inferno", a: a.maps.Inferno ?? 50, b: b.maps.Inferno ?? 50, played: 26 }] });

export const mockDashboard: DashboardData = { generatedAt: new Date().toISOString(), matches: [
  upcoming("m1", new Date(Date.now() + 2 * 3600000).toISOString(), "BLAST Premier Spring Final", spirit, vitality, [68, 32], "2:1", { hasRosterChange: false, lowSample: false }),
  upcoming("m2", new Date(Date.now() + 7 * 3600000).toISOString(), "IEM Katowice Play-in", navi, mouz, [56, 44], "2:1", { hasRosterChange: true, lowSample: false }),
  upcoming("m3", new Date(Date.now() + 27 * 3600000).toISOString(), "ESL Pro League S20", g2, liquid, [71, 29], "2:0", { hasRosterChange: false, lowSample: true }),
  completed("m4", 1, "BLAST Premier Spring Final", spirit, g2, "TS", "2:1", true, true, .19),
  completed("m5", 3, "IEM Katowice Play-in", vitality, navi, "VIT", "1:2", false, false, .44),
  completed("m6", 6, "ESL Pro League S20", mouz, liquid, "MOUZ", "2:0", true, true, .16),
  completed("m7", 9, "PGL Major Qualifier", g2, navi, "G2", "1:2", false, false, .51),
  completed("m8", 14, "BLAST Open", spirit, vitality, "TS", "2:0", true, false, .24),
], bets: [], startingBalance: 100 };
