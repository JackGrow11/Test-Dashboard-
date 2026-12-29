// Left to spend until payday, this month's debt payments and the debt-free month. The figures come from data.json.
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const GROUND = { light: "#0D2747", dark: "#081A31" }, INK = "#FFFFFF", GRAY = "#FFFFFFB8", MUTED = "#FFFFFF99", BLUE = "#6DB8F2", OVER = "#FF9A9A", TRACK = "#FFFFFF2E";
const PAGE = "https://claude.ai/artifact/AdCjrov65rczoeisZfRe1n";
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const soft = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: BLUE, color: INK, lineGap: 3, padding: 4, ...FULL };
const money = (v, pennies = v % 1 !== 0) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: pennies ? 2 : 0, maximumFractionDigits: pennies ? 2 : 0 }).format(v);
const num = v => (typeof v === "number" && isFinite(v) ? v : 0), list = v => (Array.isArray(v) ? v : []);

// All that the pictures need, worked out for the day of the picture. After a payday the budget starts again, and payments are open again.
function facts(ctx) {
  const d = ctx.state.data;
  if (!d) return null;
  const today = dayOf(ctx.now, ctx.timeZone), days = list(d.paydays).map(p => dayOf(p)).filter(n => !isNaN(n));
  const start = days.filter(n => n <= today).pop(), payday = days.find(n => n > today), fresh = start > dayOf(d.start);
  const budget = num(d.budget), spent = fresh ? 0 : num(d.spent), left = budget - spent, wait = payday ? payday - today : 0;
  // One dot for each month from the start of the plan to the debt-free month.
  const free = d.freeOn ? dayOf(d.freeOn) : NaN, first = d.firstMonth ? dayOf(d.firstMonth) : NaN, index = n => { const x = new Date(n * DAY); return x.getUTCFullYear() * 12 + x.getUTCMonth(); };
  const months = isNaN(free) || isNaN(first) ? 0 : Math.max(0, Math.min(120, index(free) - index(first) + 1)), gone = Math.max(0, Math.min(months, index(today) - index(first) + 1));   // the owed sum already has this month in it
  return { budget, spent, left, over: left < 0, wait, payday, due: fresh ? num(d.monthly) : num(d.due), months, gone, days: payday && start ? payday - start : 0, day: start ? today - start : 0,
    share: budget > 0 ? Math.max(0, Math.min(1, left / budget)) : 0, owed: num(d.owed), free, at: Date.parse(d.at), old: ctx.now - Date.parse(d.at) > 8 * DAY };
}
const perDay = f => (f.over ? "over budget" : f.wait > 1 ? money(Math.floor(f.left / f.wait)) + " a day" : "Last day");
const until = (f, ctx) => (f.payday ? "Payday " + sayDay(f.payday, ctx.locale, { day: "numeric", month: "short" }) : "Payday not set");
const freeMonth = (f, ctx, month = "long") => (isNaN(f.free) ? "Not set" : sayDay(f.free, ctx.locale, { month, year: "numeric" }));

const bar = (f, w, h = 12) => ZStack({ align: "leading", width: w, height: h, clip: "capsule", label: "Share of the budget that is left" },
  Rectangle({ fill: TRACK, width: w, height: h }), Rectangle({ fill: BLUE, width: Math.max(0.01, f.share * w), height: h, privacy: true, accentable: true }));
const hero = (f, font = 34) => VStack({ align: "leading", spacing: 2 }, soft(f.over ? "Overspent" : "Left to spend"),
  t(money(Math.abs(f.left)), font, "bold", { minScale: 0.7, color: f.over ? OVER : INK, privacy: true, accentable: true, contentTransition: "numericText" }));
const age = f => (f.old ? Text({ date: f.at, style: "relative", font: 13, color: MUTED, lineLimit: 1, fixedSize: true }) : null);
const open = node => Link(PAGE, node);
const fact = (label, value, align = "leading") => VStack({ align, spacing: 4 }, soft(label), t(value, 17, "semibold", { privacy: true, accentable: false }));
const owing = f => HStack({ spacing: 12, height: 44, maxWidth: "infinity", align: "top" }, fact("Still owed", money(Math.round(f.owed))), Spacer(), fact("Debt payments due", f.due ? money(f.due) : "All paid", "trailing"));
const run = (n, gone, w, columns, label) => { const rows = Math.max(1, Math.ceil(n / columns)), cell = w / columns;
  return Dots({ data: Array.from({ length: Math.max(1, n) }, (_, i) => (i < gone ? 1 : 0)), columns, gap: 0.35, color: BLUE, empty: "#FFFFFF38", width: w, height: Math.round(rows * cell), label }); };
const debt = (f, ctx, w) => VStack({ align: "leading", spacing: 12, width: w }, VStack({ align: "leading", spacing: 2 }, soft("Debt-free"), t(freeMonth(f, ctx), 28, "bold", { minScale: 0.7, privacy: true })),
  f.months ? run(f.months, f.gone, w, 18, "Months until debt-free") : null, soft(f.months ? f.months - f.gone + " months to go" : "Month not worked out", 13));
const top = (f, ctx, w) => open(VStack({ align: "leading", spacing: 12, width: w, height: 104, frameAlign: "topLeading" },
  HStack({ align: "bottom", spacing: 8, maxWidth: "infinity" }, hero(f), Spacer(), VStack({ align: "trailing", spacing: 6, padding: { bottom: 4 } }, t(perDay(f), 17, "semibold", { privacy: true }), soft(until(f, ctx)))),
  bar(f, w), HStack({ maxWidth: "infinity" }, soft(money(f.spent) + " of " + money(f.budget) + " spent", 13, { ...LEFT, privacy: true }), age(f))));
// The days from payday to payday.
const daysRun = (f, w) => VStack({ align: "leading", spacing: 12, width: w }, t(f.wait + (f.wait === 1 ? " day" : " days") + " to payday", 17, "semibold"), run(f.days, f.day, w, 16, "Days of this budget"));

widget = {
  layout: 2,
  initialState: { data: null },
  refreshMinutes: 60,
  async load(ctx) { const d = storage.get("data", null); if (d && typeof d === "object") ctx.state.data = d; },
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const W = ctx.width - 40, H = ctx.height - 40, f = facts(ctx), fam = ctx.family, col = { ...root, align: "leading", spacing: 0 };
    if (!f) return VStack({ ...root, align: "center", spacing: 8 }, Icon("wallet", { font: 34, style: "duotone", color: INK, fill: BLUE }), t("Left to spend", 17, "semibold"), soft("No figures yet"));
    if (fam === "small") return VStack({ ...col, frameAlign: "topLeading" }, hero(f), t(perDay(f), 15, "semibold", { margin: { top: 2 }, privacy: true }), Spacer({ minLength: 0 }), bar(f, W, 10), soft(until(f, ctx), 13, { margin: { top: 6 } }));
    if (fam === "medium") return HStack({ ...root, spacing: 24, align: "top", padding: { horizontal: 4, bottom: 4, top: 4 } },
      open(VStack({ align: "leading", spacing: 0, width: 118, height: H, frameAlign: "topLeading" }, hero(f), t(perDay(f), 15, "semibold", { margin: { top: 2 }, privacy: true }), Spacer({ minLength: 0 }), bar(f, 118, 10), soft(until(f, ctx), 13, { margin: { top: 6 } }))),
      VStack({ align: "leading", spacing: 0, width: W - 142, height: H, frameAlign: "topLeading" }, soft("Debt-free"), t(freeMonth(f, ctx, "short"), 20, "bold", { margin: { top: 2 }, privacy: true }), Spacer({ minLength: 0 }),
        t(f.due ? money(f.due) + " due" : "All paid", 15, "semibold", { privacy: true }), soft("Debt payments", 13, { margin: { top: 6 } }), soft(money(Math.round(f.owed)) + " owed", 13, { margin: { top: 6 }, privacy: true })));
    if (fam === "extraWide") { const c = Math.floor((W - 32) / 2);
      return HStack({ ...root, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 0, width: c, height: H, frameAlign: "topLeading" }, top(f, ctx, c), Spacer(), daysRun(f, c), Spacer({ minLength: 0 })),
        VStack({ align: "leading", spacing: 0, width: c, height: H, frameAlign: "topLeading" }, debt(f, ctx, c), Spacer(), owing(f))); }
    return VStack(col, top(f, ctx, W), Spacer(), fam === "extraLarge" ? daysRun(f, W) : null, fam === "extraLarge" ? Spacer() : null, debt(f, ctx, W), Spacer(), owing(f));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const f = facts(ctx); return f ? Gauge({ value: f.share, max: 1, valueLabel: "£" + Math.round(Math.abs(f.left)), label: "Left", style: "circularCapacity", privacy: true }) : Icon("wallet", { font: 24, label: "Left to spend" }); },
    rectangular: ctx => { const f = facts(ctx); return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(f ? money(Math.abs(f.left)) + (f.over ? " overspent" : " left") : "Left to spend", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true }),
      Text(f ? (f.over ? "" : perDay(f) + " · ") + (f.payday ? sayDay(f.payday, ctx.locale, { day: "numeric", month: "short" }) : "") : "No figures yet", { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary", privacy: true }), f ? Progress({ value: f.share, total: 1, privacy: true }) : null); },
    inline: ctx => { const f = facts(ctx); return Text(f ? money(Math.abs(f.left)) + (f.over ? " overspent" : " left to spend") : "Left to spend", { privacy: true }); },
  },
};
