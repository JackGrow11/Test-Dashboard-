// Debt projections. Money is in pence. Interest is added monthly at APR / 12, and rates and payments stay fixed.
// roll: when one debt clears, its payment moves to the next. Otherwise each debt only ever gets its own payment.
function payoff(debts, { extra = 0, order = 'rate', roll = true, lump = 0 } = {}) {
  const live = debts.map(d => ({ id: d.id, b: d.balance, r: d.apr / 1200, pay: d.pay }));
  const rank = [...live].sort((x, y) => order === 'rate' ? y.r - x.r || x.b - y.b : x.b - y.b || y.r - x.r);
  const sum = () => live.reduce((a, d) => a + d.b, 0);
  const series = [sum()], cleared = {};
  let interest = 0, m = 0;
  for (const d of live) if (d.b <= 0) cleared[d.id] = 0;
  while (sum() > 0 && m < 600) {
    m++;
    let pool = roll ? extra + (m === 1 ? lump : 0) : 0;
    for (const d of live) {
      if (d.b > 0) { const i = d.b * d.r; interest += i; d.b += i; }
      const p = Math.min(d.b, d.pay);
      d.b -= p;
      if (roll) pool += d.pay - p;
    }
    if (roll) for (const d of rank) { const p = Math.min(d.b, pool); d.b -= p; pool -= p; }
    for (const d of live) if (d.b < 0.5) { d.b = 0; cleared[d.id] ??= m; }
    series.push(sum());
  }
  const done = sum() === 0;
  return { series, cleared, interest, months: done ? m : null, first: rank.find(d => debts.find(x => x.id === d.id).balance > 0)?.id };
}
