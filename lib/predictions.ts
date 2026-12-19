import { Team } from "./types";

export const opponentStrength = (rank: number) => rank <= 20 ? 1 : rank <= 50 ? .6 : .3;
export const formWeight = (maps: number) => maps / (maps + 10);
export function calculateWinProbability(a: Team, b: Team, aMaps = 24, bMaps = 24, aFormOverride?: number, bFormOverride?: number) {
  const aForm = aFormOverride ?? (a.form.length ? a.form.filter(x => x === "W").length / a.form.length : .5);
  const bForm = bFormOverride ?? (b.form.length ? b.form.filter(x => x === "W").length / b.form.length : .5);
  const aScore = aForm * formWeight(aMaps) * opponentStrength(b.rank) + (1 - formWeight(aMaps)) * (a.rank >= 99 ? 0.5 : 1 / Math.max(a.rank, 1));
  const bScore = bForm * formWeight(bMaps) * opponentStrength(a.rank) + (1 - formWeight(bMaps)) * (b.rank >= 99 ? 0.5 : 1 / Math.max(b.rank, 1));
  return Math.round((aScore / (aScore + bScore)) * 100);
}

export function isRosterChange(previous: string[] | undefined, current: string[]) { return Boolean(previous && previous.slice().sort().join() !== current.slice().sort().join()); }
export function scoreFromProbability(probability: number, sharedTop3Maps: number) { if (probability >= 72) return "2:0"; if (probability >= 54) return sharedTop3Maps >= 2 ? "2:1" : "2:0"; if (probability >= 46) return "2:1"; if (probability >= 28) return "1:2"; return "0:2"; }
export function brierScore(probability: number, actualWinner: boolean) { const p = probability / 100; return Number(((p - (actualWinner ? 1 : 0)) ** 2).toFixed(4)); }
