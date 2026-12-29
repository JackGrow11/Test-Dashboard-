// Reads the "Debt Payoff Plan" sheet and works out what extra payments would do to it. Money is in whole pence.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// cells: the sheet's rows, each a list of null, text, {number} or {formula, value}.
function readCalendar(cells) {
  const val = c => c == null ? null : typeof c === 'object' ? ('number' in c ? c.number : val(c.value)) : c;
  const rows = cells.map(r => r.map(val)), p = v => Math.round((typeof v === 'number' ? v : Number(String(v ?? '').replace(/[£,\s]/g, '')) || 0) * 100);
  const h = rows.findIndex(r => /^month$/i.test(String(r[0]).trim())); if (h < 0) throw Error('no Month row');
  const head = rows[h].map(v => String(v ?? '').trim()), col = re => head.findIndex(t => re.test(t));
  const tot = col(/^total to debt/i), buf = col(/buffer/i), left = col(/left after/i), note = col(/^notes?$/i);
  if (tot < 2 || left < 0) throw Error('columns not recognised');
  const debts = head.slice(1, tot).filter(Boolean), out = [];
  for (const r of rows.slice(h + 1)) {
    const m = String(r[0] ?? '').trim().match(/^([a-z]{3})[a-z]*\.?\s+(\d{4})$/i), i = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1; if (i < 0) continue;
    const pay = {}; debts.forEach((d, n) => { const v = p(r[n + 1]); if (v > 0) pay[d] = v; });
    out.push({ k: m[2] + '-' + String(i + 1).padStart(2, '0'), pay, buffer: buf < 0 ? 0 : p(r[buf]), left: p(r[left]), note: note < 0 || !r[note] ? '' : String(r[note]).slice(0, 200) });
  }
  if (!out.length) throw Error('no months found');
  const s = rows.slice(0, h).find(r => /^starting debt/i.test(String(r[0]))), first = out[0];
  return { debts, rows: out, start: s ? p(s[1]) : first.left + paid(first) };
}
const paid = r => Object.values(r.pay).reduce((a, v) => a + v, 0);

// Follow the calendar month by month from row i0 with a balance of b.
// Each month's interest rate is the one the calendar itself implies, so with nothing extra this repeats the calendar.
function follow(cal, i0, b, { extra = 0, once = 0, stop = 600 } = {}) {
  const { rows, start } = cal, series = [b]; let interest = 0, i = i0, usual = i0 ? paid(rows[Math.min(i0, rows.length) - 1]) : 0;
  while (b > 0 && i < stop) {
    const r = rows[i], prev = i ? rows[Math.min(i, rows.length) - 1].left : start;
    const rate = r && prev > 0 ? Math.max(0, (r.left - prev + paid(r)) / prev) : 0;
    usual = r ? Math.max(paid(r), i === rows.length - 1 ? usual : 0) : usual;
    const add = b * rate; interest += add; b = Math.max(0, b + add - usual - extra - (i === i0 ? once : 0));
    if (b < 1) b = 0; series.push(b); i++;
  }
  return { series, interest, end: b > 0 ? null : i };
}
