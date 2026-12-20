"use client";

import { SimulatedBet } from "../lib/types";

const money = (value: number) => `${value >= 0 ? "+" : "-"}${Math.abs(value).toFixed(2)}`;

export default function BettingSimulation({ bets, startingBalance }: { bets: SimulatedBet[]; startingBalance: number }) {
  const rows = [...bets].sort((a, b) => new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime());
  let balance = startingBalance;
  const withBalance = rows.map((bet) => { balance += bet.pnl; return { ...bet, balance }; });
  const settled = withBalance.filter((bet) => bet.status === "won" || bet.status === "lost");
  const pnl = settled.reduce((sum, bet) => sum + bet.pnl, 0);
  const turnover = settled.reduce((sum, bet) => sum + bet.stake, 0);
  const current = startingBalance + pnl;
  return <div className="space-y-5">
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-cyan">PropLine odds</p><h2 className="mt-1 text-xl font-semibold">Симуляция ставок</h2><p className="mt-1 text-sm text-muted">Что было бы с балансом, если следовать прогнозам приложения.</p></div><div className="rounded-xl border border-cyan/20 bg-cyan/10 px-4 py-3 text-right text-xs text-cyan">Фиксированная модель<br/><span className="font-semibold">Ставка $5 · коэффициент PropLine</span></div></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Стартовый баланс", `${startingBalance.toFixed(2)}`], ["Текущий баланс", `${current.toFixed(2)}`], ["P&L", money(pnl)], ["ROI", `${turnover ? (pnl / turnover * 100).toFixed(1) : "0.0"}%`]].map(([label, value], i) => <div key={label} className="rounded-xl border border-line bg-ink/30 p-4"><p className="text-xs text-muted">{label}</p><p className={`mt-2 text-xl font-semibold ${i > 1 && pnl < 0 ? "text-danger" : i > 0 ? "text-lime" : "text-white"}`}>{value}</p></div>)}
      </div>
      <p className="mt-4 text-xs text-muted">P&L рассчитывается по сохранённому коэффициенту каждой ставки. Рассчитано ставок: {settled.length}.</p>
    </section>
    <section className="overflow-hidden rounded-2xl border border-line bg-panel"><div className="border-b border-line px-5 py-4"><h3 className="font-semibold">История ставок</h3></div>{withBalance.length === 0 ? <div className="px-5 py-10 text-center text-sm text-muted">Ставки появятся после следующей синхронизации матчей.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-ink/30 text-xs uppercase tracking-wider text-muted"><tr><th className="px-5 py-3">Дата</th><th className="px-5 py-3">Прогноз</th><th className="px-5 py-3">Ставка</th><th className="px-5 py-3">Статус</th><th className="px-5 py-3">P&L</th><th className="px-5 py-3">Баланс</th></tr></thead><tbody className="divide-y divide-line">{[...withBalance].reverse().map(bet => <tr key={bet.id} className="text-slate-300"><td className="px-5 py-3">{new Date(bet.placedAt).toLocaleDateString("ru-RU")}</td><td className="px-5 py-3 font-medium text-white">{bet.selection} <span className="ml-1 text-xs text-muted">@ {bet.odds.toFixed(2)}</span></td><td className="px-5 py-3">${bet.stake.toFixed(2)}</td><td className="px-5 py-3"><span className={`rounded-full px-2 py-1 text-xs ${bet.status === "won" ? "bg-[#1d3420] text-lime" : bet.status === "lost" ? "bg-[#351d22] text-danger" : "bg-[#332b17] text-[#f0c868]"}`}>{bet.status === "won" ? "Выигрыш" : bet.status === "lost" ? "Проигрыш" : "Ожидает"}</span></td><td className={`px-5 py-3 font-semibold ${bet.pnl >= 0 ? "text-lime" : "text-danger"}`}>{bet.status === "pending" ? "—" : money(bet.pnl)}</td><td className="px-5 py-3 font-medium text-white">${bet.balance.toFixed(2)}</td></tr>)}</tbody></table></div>}</section>
  </div>;
}
