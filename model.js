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
    return [{ ...b, renew: clamp(b.renew + c.renew, 0, 0.98), renewLater: clamp(b.renewLater + c.renew, 0, 0.98), cac: b.cac / c.deliver, fixed: b.fixed * c.cost, fixedStep: num(b.fixedStep) * c.cost }, t];
  }
  /** Shipping fixes cut postage. Each one works on what the others leave. */
  const cheaperPost = (fixes, on, month) => 1 - on.filter((k) => T.FIXES[k].saves && month >= T.months(T.FIXES[k])).reduce((s, k) => s * (1 - T.FIXES[k].saves), 1);

  /** Month by month cash for a set of joins, renewals, and choices. Used by both the plan and the road to one million. */
  function ledger(b, rows, o) {
    const on = o.fixes || [], set = o.set || {}, costs = o.cost || 1, launches = o.launches || [], paid = {}, sum = { fees: 0, growth: 0, ship: 0, support: 0, fixed: 0, fixes: 0, stock: 0 }, short = {}, path = [0], used = {};
    let left = num(b.foundingLeft), cash = 0, stock = 0; const held = launches.map(() => ({ sold: 0, stock: 0 }));
    on.filter((k) => T.FIXES[k].saves).forEach((k) => { const c = num(set[k]?.up ?? T.FIXES[k].up) * costs; cash -= c; sum.fixes -= c; });
    rows.forEach((r, i) => {
      const early = Math.min(left, r.signed); left -= early; const off = cheaperPost(on, on, i + 1), m = r.members, orders = (m * b.orders * (1 + num(o.freq))) / 12, add = (k, v) => { sum[k] += v; cash += v; };
      add("fees", (early * b.foundingFee + (r.signed - early) * b.standardFee) * (1 - num(b.refund)) + r.back * b.renewFee);
      add("growth", -r.cost); add("ship", orders * (b.net + num(b.postage) * off)); add("support", (-m * b.service) / 12); add("fixed", -(b.fixed + (num(b.fixedStep) * Math.max(0, m - b.members)) / 10000));
      on.filter((k) => T.FIXES[k].saves).forEach((k) => add("fixes", -num(set[k]?.run ?? T.FIXES[k].run) * costs));
      const s = T.scale(m, b); AREAS.forEach((a) => {
        const load = { warehouse: [s.peak, b.shipCapacity], customers: [s.contacts, b.supportCapacity], products: [s.packs, b.makerPacks] }[a]; if (!(load[0] > load[1])) return;
        const mix = T.bestMix(a, s, b, set, o.auto ? null : on); if (!mix) { if (short[a] === undefined) short[a] = i + 1; return; }
        used[a] = mix; mix.use.forEach((u) => { const more = Math.max(0, u.up - num(paid[u.k])); paid[u.k] = num(paid[u.k]) + more; add("fixes", -(more + u.run) * costs); });
      });
      const grew = Math.max(0, r.grew) * b.stockCost * b.coverMonths; stock += grew; add("stock", -grew);
      launches.forEach((p, n) => { const h = held[n], sell = (m * p.share * p.packs) / 12, want = Math.max(sell * b.coverMonths, p.first - h.sold) * p.cost; add("stock", h.stock - want); stock += want - h.stock; h.stock = want; h.sold += sell; add("ship", -(m * p.share * b.orders * p.post * (1 - off)) / 12); });
      path.push(cash);
    });
    const low = Math.min(...path), at = path.indexOf(low), back = path.findIndex((v, i) => i > at && v >= 0);
    return { path, low, at, end: cash, back: back < 0 ? null : back, sum, short, stock, used };
  }
  /** The plan as chosen on the other pages. */
  function run(base, o, which = "expected") {
    const c = CASES[which], lift = (o.launches || []).reduce((s, p) => s + num(p.renew), 0), [b, t] = bend({ ...base, renew: clamp(base.renew + lift, 0, 0.98) }, o.tactics, c), p = T.project(b, t, o.months), r = ledger(b, p.rows, { ...o, freq: p.freq, cost: c.cost });
    return { ...r, members: p.end, membersPath: p.path, need: Math.max(0, -r.low), renew: p.renew };
  }
  /** What one steady member leaves in a year, after the shipping fixes that are switched on. */
  const perYear = (b, fixes) => b.renewFee + b.orders * (b.net + num(b.postage) * cheaperPost(fixes, fixes, 99)) - b.service;
  /** Would launching a product pay? It is sold at cost, so it can only pay through renewals. */
  function launchCase(b, p) { const each = perYear(b, []), post = p.share * b.orders * p.post; return { cash: p.first * p.cost, post: post * b.members, points: each > 0 ? post / each : null }; }

  /** The road from today to the first goal, then to one million. Solves for the new members needed each month in each leg. */
  function road(b, legs, set) {
    const due = [], total = legs.reduce((s, l) => s + l.months, 0); for (let i = 0; i < total + 13; i++) due.push([]);
    for (let i = 0; i < 12; i++) due[i].push([b.members / 12, true]);
    const step = (from, m0, joins, n, keep) => { let m = m0; const rows = [], D = keep ? due : due.map((d) => d.slice()); for (let i = from; i < from + n; i++) { let gone = 0, back = 0; D[i].forEach(([k, f]) => { const s = k * (f ? b.renew : Math.max(b.renew, b.renewLater)); gone += k - s; back += s; if (D[i + 12]) D[i + 12].push([s, false]); }); const joined = joins * (1 - num(b.refund)); if (D[i + 12]) D[i + 12].push([joined, true]); const was = m; m = Math.max(0, m + joined - gone); const cac = b.cac * Math.pow(1 + num(b.cacRise), Math.log2(Math.max(1, was / Math.max(1, b.members)))); rows.push({ signed: joins, joined, back, cost: Math.max(0, joins - b.joins) * cac, members: m, grew: m - was }); } return { m, rows }; };
    let m = b.members, from = 0, rows = []; const out = [];
    legs.forEach((l) => { let lo = 0, hi = l.to; for (let k = 0; k < 50; k++) { const mid = (lo + hi) / 2; step(from, m, mid, l.months).m < l.to ? (lo = mid) : (hi = mid); } const r = step(from, m, hi, l.months, true); rows = rows.concat(r.rows); from += l.months; m = r.m; out.push({ ...l, joins: hi, end: m, until: from }); });
    const save = Object.keys(T.FIXES).filter((k) => T.FIXES[k].saves), L = ledger(b, rows, { fixes: save, set, auto: true }); let before = 0;
    out.forEach((l, i) => { const a = out[i - 1]?.until || 0, low = Math.min(...L.path.slice(a, l.until + 1)); l.need = Math.max(0, -low); l.more = Math.max(0, l.need - before); before = Math.max(before, l.need); l.cash = L.path[l.until]; const s = T.scale(l.to, b); l.fix = Object.fromEntries(AREAS.map((k) => [k, T.bestMix(k, s, b, set)])); l.room = s.room; });
    return { legs: out, path: L.path, rows, sum: L.sum };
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
  return { CASES, run, road, ledger, perYear, launchCase, cheaperPost, TESTS, passMark, verdict };
});
