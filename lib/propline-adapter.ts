type PropLineOutcome = { name?: string; price?: number; price_decimal?: number };
type PropLineMarket = { key?: string; outcomes?: PropLineOutcome[] };
type PropLineBookmaker = { markets?: PropLineMarket[] };
type PropLineEvent = { home_team?: string; away_team?: string; commence_time?: string; bookmakers?: PropLineBookmaker[] };

type MatchForOdds = { external_id: string; start_time: string; team_a?: { name?: string } | null; team_b?: { name?: string } | null };

const normalize = (value: string) => value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");

const toDecimal = (price: number, priceDecimal?: number) => {\n  if (typeof priceDecimal === "number" && priceDecimal > 1) return priceDecimal;\n  return price > 0 ? 1 + price / 100 : price < 0 ? 1 + 100 / Math.abs(price) : price;\n};

const sameTeam = (left: string, right: string) => {
  const a = normalize(left);
  const b = normalize(right);
  return a === b || a.includes(b) || b.includes(a);
};

export async function fetchPropLineOdds(matches: MatchForOdds[]) {
  const result = new Map<string, { teamAOdds: number; teamBOdds: number; eventTime: string }>();
  const apiKey = process.env.PROPLINE_API_KEY;
  if (!apiKey || !matches.length) return result;

  const response = await fetch("https://api.prop-line.com/v1/sports/esports/odds?markets=h2h", {
    headers: { "X-API-Key": apiKey, Accept: "application/json", "Accept-Encoding": "gzip" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`PropLine API ${response.status}: ${await response.text()}`);
  const body = await response.json() as PropLineEvent[] | { data?: PropLineEvent[] };
  const events = Array.isArray(body) ? body : body.data ?? [];

  for (const event of events) {
    if (!event.home_team || !event.away_team || !event.commence_time) continue;
    const match = matches.find(candidate => {
      const a = candidate.team_a?.name ?? "";
      const b = candidate.team_b?.name ?? "";
      const timeDiff = Math.abs(new Date(candidate.start_time).getTime() - new Date(event.commence_time!).getTime());
      return timeDiff <= 12 * 60 * 60 * 1000 && ((sameTeam(a, event.home_team!) && sameTeam(b, event.away_team!)) || (sameTeam(a, event.away_team!) && sameTeam(b, event.home_team!)));
    });
    if (!match) continue;

    const best = { home: 0, away: 0 };
    for (const bookmaker of event.bookmakers ?? []) {
      const market = (bookmaker.markets ?? []).find(item => item.key === "h2h");
      for (const outcome of market?.outcomes ?? []) {
        if (typeof outcome.price !== "number") continue;
        const decimal = toDecimal(outcome.price, outcome.price_decimal);
        if (sameTeam(outcome.name ?? "", event.home_team!)) best.home = Math.max(best.home, decimal);
        if (sameTeam(outcome.name ?? "", event.away_team!)) best.away = Math.max(best.away, decimal);
      }
    }
    if (!best.home || !best.away) continue;
    const aIsHome = sameTeam(match.team_a?.name ?? "", event.home_team!);
    result.set(match.external_id, { teamAOdds: aIsHome ? best.home : best.away, teamBOdds: aIsHome ? best.away : best.home, eventTime: event.commence_time });
  }
  return result;
}
