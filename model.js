/*
 * One model of the whole business. Products, fixes, and tactics all change the same members and the same cash.
 * No page access, so every number here can be tested.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(require("./strategy.js")); else root.Model = factory(root.Strategy); })(typeof self !== "undefined" ? self : this, function (T) {
  "use strict";
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), AREAS = ["warehouse", "customers", "products"];
  /* Three versions of the same plan. deliver is how much of each tactic's result shows up. */
  const CASES = { cautious: { name: "Cautious", renew: -0.1, deliver: 0.7, cost: 1.2 }, expected: { name: "Expected", renew: 0, deliver: 1, cost: 1 }, hopeful: { name: "Hopeful", renew: 0.1, deliver: 1.2, cost: 0.9 } };
  function bend(b, tactics, c) {
    const t = {}; Object.entries(tactics).forEach(([k, x]) => { t[k] = { ...x }; ["each", "per100", "lift", "points", "joins", "freq"].forEach((f) => { if (Number.isFinite(x[f])) t[k][f] = x[f] * c.deliver; }); });
    return [{ ...b, renew: clamp(b.renew + c.renew, 0, 0.98), renewLater: clamp(b.renewLater + c.renew, 0, 0.98), cac: b.cac / c.deliver, fixed: b.fixed * c.cost, fixedStep: num(b.fixedStep) * c.cost, ...(b.at ? { at: (i) => { const z = b.at(i); return { joins: num(z.joins) * c.deliver, renew: num(z.renew) * c.deliver, cut: Math.min(0.9, num(z.cut) * c.deliver), paid: num(z.paid) }; } } : {}) }, t];
  }
  /** What new products do to membership once they are on sale: people who join for them, longer stays, and cheaper sign-ups. */
  const withProducts = (b, launches) => (!launches.length ? b : { ...b, at: (i) => launches.reduce((z, p) => (i >= num(p.from) ? { joins: z.joins + num(p.joins), renew: z.renew + num(p.renew), cut: 1 - (1 - z.cut) * (1 - num(p.cut)) } : z), { joins: 0, renew: 0, cut: 0 }) });
  /** Shipping fixes cut postage. Each one works on what the others leave. */
  const cheaperPost = (fixes, on, month) => 1 - on.filter((k) => T.FIXES[k].saves && month >= T.months(T.FIXES[k])).reduce((s, k) => s * (1 - T.FIXES[k].saves), 1);

  /** Month by month cash for a set of joins, renewals, and choices. Used by both the plan and the path to one million.
      A fix is paid for when it starts, and it adds room only when it is ready. rows can run past o.months, so a fix needed soon after the end is still started on time. */
  function ledger(b, rows, o) {
    const on = o.fixes || [], set = o.set || {}, costs = o.cost || 1, launches = o.launches || [], end = o.months || rows.length, sum = { fees: 0, growth: 0, ship: 0, support: 0, fixed: 0, fixes: 0, stock: 0 }, short = {}, clear = {}, path = [0], starts = {}, bill = {}, run = {}, mixes = { warehouse: [], customers: [], products: [] }, save = on.filter((k) => T.FIXES[k].saves);
    const owe = (m, v) => { const at = Math.max(1, m); bill[at] = num(bill[at]) + v; };
    save.forEach((k) => { owe(1, num(set[k]?.up ?? T.FIXES[k].up)); starts[k] = 1; });
    AREAS.forEach((a) => {
      const paid = {}, mine = on.filter((k) => T.FIXES[k].area === a);
      rows.forEach((r, i) => {
        const month = i + 1, s = T.scale(r.members, b), load = { warehouse: [s.peak, b.shipCapacity], customers: [s.contacts, b.supportCapacity], products: [s.packs, b.makerPacks] }[a]; if (!(load[0] > load[1])) return;
        const pick = (keys) => T.bestMix(a, s, b, set, keys, month - 1), mix = (o.auto ? (mine.length ? pick(mine) : null) || pick(null) : pick(mine));
        if (!mix) { if (month <= end) { if (short[a] === undefined) short[a] = month; clear[a] = undefined; } return; }
        if (short[a] !== undefined && clear[a] === undefined) clear[a] = month; mixes[a][month] = mix;
        mix.use.forEach((u) => { const more = u.up - num(paid[u.k]), at = Math.max(1, month - T.months(T.FIXES[u.k])); if (more > 0) { paid[u.k] = u.up; if (at <= end) { owe(at, more); if (starts[u.k] === undefined) starts[u.k] = at; } } run[month] = num(run[month]) + u.run; });
      });
    });
    let left = num(b.foundingLeft), cash = 0, stock = 0; const held = launches.map(() => ({ sold: 0, stock: 0 }));
    rows.slice(0, end).forEach((r, i) => {
      const month = i + 1, early = Math.min(left, r.signed); left -= early; const off = cheaperPost(on, on, i), m = r.members, orders = (m * b.orders * (1 + num(o.freq))) / 12, add = (k, v) => { sum[k] += v; cash += v; };
      add("fees", (early * b.foundingFee + (r.signed - early) * b.standardFee) * (1 - num(b.refund)) + r.back * b.renewFee);
      add("growth", -r.cost); add("ship", orders * (b.net + num(b.postage) * off)); add("support", (-m * b.service) / 12); add("fixed", -(b.fixed + (num(b.fixedStep) * Math.max(0, m - b.members)) / 10000));
      add("fixes", -(num(bill[month]) + num(run[month]) + save.reduce((q, k) => q + (i >= T.months(T.FIXES[k]) ? num(set[k]?.run ?? T.FIXES[k].run) : 0), 0)) * costs);
      const grew = Math.max(0, r.grew) * b.stockCost * b.coverMonths; stock += grew; add("stock", -grew);
      launches.forEach((p, n) => { if (month < (p.order || 1)) return; const h = held[n], sell = month >= num(p.from) ? (m * p.share * p.packs) / 12 : 0, want = Math.max(sell * b.coverMonths, p.first - h.sold) * p.cost; add("stock", h.stock - want); stock += want - h.stock; h.stock = want; h.sold += sell; if (sell) add("ship", -(m * p.share * b.orders * p.post * (1 - off)) / 12); });
      path.push(cash);
    });
    const low = Math.min(...path), at = path.indexOf(low), back = path.findIndex((v, i) => i > at && v >= 0);
    return { path, low, at, end: cash, back: back < 0 ? null : back, sum, short, clear, stock, starts, mixes };
  }
  /** The plan as chosen on the other pages. */
  function run(base, o, which = "expected") {
    const c = CASES[which], [b, t] = bend(withProducts(base, o.launches || []), o.tactics, c), p = T.project(b, t, o.months + 9), r = ledger(b, p.rows, { ...o, freq: p.freq, cost: c.cost });
    return { ...r, members: p.path[o.months], membersPath: p.path.slice(0, o.months + 1), need: Math.max(0, -r.low), renew: p.renew };
  }
  /** What one steady member leaves in a year, after the shipping fixes that are switched on. */
  const perYear = (b, fixes) => b.renewFee + b.orders * (b.net + num(b.postage) * cheaperPost(fixes, fixes, 99)) - b.service;
  /** Would launching a product pay? It is sold at cost, so it pays by bringing members in or by keeping them. Gives the size of either one that covers its postage. */
  function launchCase(b, p) { const each = perYear(b, []), post = p.share * b.orders * p.post; return { cash: p.first * p.cost, post: post * b.members, points: each > 0 ? post / each : null, joins: T.payback(b, 0, 1).left > 0 ? (post * b.members) / 12 / T.payback(b, 0, 1).left : null }; }

  /** How many new members a month, or how many points of renewal, a product must add to break even inside the plan. Unsold stock counts at cost. */
  function launchNeeds(b, o, p) {
    const base = run(b, o), worth = (x) => { const r = run(b, { ...o, launches: [...o.launches, { ...p, joins: 0, renew: 0, ...x }] }); return r.end + r.stock - base.end - base.stock; }, solve = (k, top) => { if (worth({}) >= 0) return 0; if (worth({ [k]: top }) < 0) return null; let lo = 0, hi = top; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; worth({ [k]: m }) < 0 ? (lo = m) : (hi = m); } return hi; };
    return { joins: solve("joins", 5000), renew: solve("renew", 0.3) };
  }
  /** The path to the first goal, then to one million, on the same model as the plan. The chosen tactics, products, and fixes come first.
      New members the tactics do not bring are bought at the going cost. Where no fix is chosen, or it is not enough, the cheapest mix is assumed. */
  function road(base, legs, o) {
    const b = withProducts(base, o.launches || []), total = legs.reduce((s, l) => s + l.months, 0), buy = legs.map(() => 0), ends = []; legs.reduce((s, l, i) => (ends[i] = s + l.months), 0);
    const leg = (m) => ends.findIndex((e) => m <= e), go = (n) => T.project({ ...b, at: (m) => ({ ...(b.at ? b.at(m) : {}), paid: buy[leg(m)] || 0 }) }, o.tactics, n);
    legs.forEach((l, i) => { let lo = 0, hi = l.to; for (let k = 0; k < 45; k++) { buy[i] = (lo + hi) / 2; go(ends[i]).end < l.to ? (lo = buy[i]) : (hi = buy[i]); } buy[i] = hi < 0.5 ? 0 : hi; });
    const p = go(total), L = ledger(b, p.rows, { ...o, auto: true, freq: p.freq }); let before = 0;
    return { ...L, rows: p.rows, legs: legs.map((l, i) => { const a = i ? ends[i - 1] : 0, need = Math.max(0, -Math.min(...L.path.slice(a, ends[i] + 1))), more = Math.max(0, need - before), R = p.rows.slice(a, ends[i]), joins = R.reduce((s, r) => s + r.signed, 0) / R.length; before = Math.max(before, need); return { ...l, from: a, until: ends[i], end: p.path[ends[i]], joins, bought: buy[i], need, more, cash: L.path[ends[i]], fix: Object.fromEntries(AREAS.map((k) => [k, L.mixes[k][ends[i]] || null])) }; }) };
  }

  /* How each tactic is tested. Lower is better for a cost, and higher is better for the rest. */
  const TESTS = {
    ads: { m: "Cost for each new member", unit: "$", low: true, budget: 5000, weeks: 6 }, partners: { m: "Cost for each new member", unit: "$", low: true, budget: 3000, weeks: 8 }, refer: { m: "Cost for each new member", unit: "$", low: true, budget: 2000, weeks: 8 },
    ship: { m: "More people who join", unit: "%", set: "lift", budget: 3000, weeks: 4 }, checkin: { m: "Points added to renewal", unit: "points", set: "points", budget: 1000, weeks: 12 }, votes: { m: "Points added to renewal", unit: "points", set: "points", budget: 500, weeks: 12 }, fix: { m: "Points added to renewal", unit: "points", set: "points", budget: 15000, weeks: 12 },
    refill: { m: "Extra orders from each member", unit: "%", set: "freq", budget: 1000, weeks: 8 }, product: { m: "Extra orders from each member", unit: "%", set: "freq", budget: 15000, weeks: 12 }
  };
  /** The result a test has to beat, worked out from the model where it can be. */
  function passMark(k, b, tactics) {
    const y1 = b.standardFee * (1 - num(b.refund)) + b.orders * b.net - b.service, each = b.renewFee + b.orders * b.net - b.service, t = tactics[k] || {};
    if (TESTS[k].low) return Math.max(1, Math.round(y1));
    if (k === "ship") { const lost = b.members * b.orders * num(t.small) * b.shipFee, gain = b.joins * 12 * (y1 + (1 - num(b.refund)) * b.renew * each); return gain > 0 ? Math.ceil((lost / gain) * 100) / 100 : 1; }
    if (k === "checkin") return each > 0 ? Math.max(0.01, Math.ceil((num(t.cost) / each) * 100) / 100) : 1;
    return { votes: 0.01, fix: 0.02, refill: 0.05, product: 0.1 }[k];
  }
  /** Scale it, change it, or stop it. Within a quarter of the mark is worth another try. */
  function verdict(k, got, mark) { if (got === null || got === undefined || got === "" || !Number.isFinite(Number(got))) return null; const v = Number(got), pass = TESTS[k].low ? v <= mark : v >= mark, near = TESTS[k].low ? v <= mark * 1.25 : v >= mark * 0.75; return pass ? "Scale it" : near ? "Change it" : "Stop it"; }
  return { CASES, run, road, ledger, withProducts, launchNeeds, perYear, launchCase, cheaperPost, TESTS, passMark, verdict };
});
