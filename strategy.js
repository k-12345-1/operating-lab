/*
 * The strategy math: what breaks as the club grows, which tactics reach a goal, and how opportunities rank.
 * No page access, so every number here can be tested.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Strategy = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const MILES = [10000, 100000, 1000000];

  /** What the club needs at one size. x holds the inputs for one member and today's limits. */
  function scale(members, x) {
    const perDay = (members * x.orders) / 365, peak = perDay * x.peak, contacts = peak * (x.contactsPer100 / 100), packs = members * x.packs;
    const alone = contacts > x.supportCapacity ? 1 - x.supportCapacity / contacts : 0;
    return { members, perDay, peak, fixed: x.fixed * 12, contacts, packs, alone, shipUse: peak / x.shipCapacity, supportUse: contacts / x.supportCapacity, makers: Math.max(1, Math.ceil(packs / x.makerPacks)), makerUse: packs / x.makerPacks, stockCash: members * x.stockCost * x.coverMonths, postage: members * x.orders * x.postage, fees: members * x.renewFee, left: members * (x.renewFee + x.orders * x.net - x.service) };
  }
  /** Members needed for renewal fees to cover shipping, service, and fixed costs. */
  const breakEven = (x) => { const each = x.renewFee + x.orders * x.net - x.service; return each > 0 ? (x.fixed * 12) / each : null; };
  /** The club size where each of today's limits is reached, smallest first. */
  function limits(x) {
    const L = [["ship", x.orders > 0 ? (x.shipCapacity * 365) / (x.orders * x.peak) : Infinity], ["support", x.orders > 0 && x.contactsPer100 > 0 ? (x.supportCapacity * 365 * 100) / (x.orders * x.contactsPer100 * x.peak) : Infinity], ["maker", x.packs > 0 ? x.makerPacks / x.packs : Infinity]];
    return L.map(([k, at]) => ({ k, at })).sort((a, b) => a.at - b.at);
  }

  /** The tactics. Every starting number is a placeholder to replace with a test result. */
  const TACTICS = {
    ship: { title: "Free shipping under $50", on: true, lift: 0.1, small: 0.3 },
    partners: { title: "Gym and creator partners", on: true, count: 20, each: 25, cost: 20 },
    ads: { title: "Paid ads", on: true, budget: 50000 },
    refer: { title: "Refer a friend", on: true, per100: 20, cost: 20 },
    votes: { title: "Members vote on the next product", on: true, points: 0.02 },
    checkin: { title: "Check in before renewal", on: true, points: 0.03, cost: 1 }
  };
  /* How each case bends the plan: how fast people join, and how many renew. */
  const CASES = { careful: { name: "Careful", grow: 0.6, renew: -0.05 }, base: { name: "Base", grow: 1, renew: 0 }, fast: { name: "Fast", grow: 1.75, renew: 0.03 } };
  /* How long each fix takes to set up, in months. */
  const LEAD = { ship: 3, maker: 4, support: 2 };
  /** When each limit is reached in one case, and when the fix has to start. */
  function timeline(b, tactics, months = 60) {
    return limits(b).map((l) => { const path = project(b, tactics, months).path, m = path.findIndex((n) => n >= l.at); return { ...l, month: m < 0 ? null : m, start: m < 0 ? null : m - LEAD[l.k] }; });
  }
  /** Month by month members, by join month. Nobody leaves before a renewal date. The tactics that are switched on. extra adds joins a month, to solve for a gap. */
  function project(b, tactics, months, extra = 0) {
    const T = Object.entries(tactics).filter(([, t]) => t.on), get = (k) => (T.find(([id]) => id === k) || [])[1];
    const C = CASES[b.kase] || CASES.base, lift = T.reduce((s, [, t]) => s + num(t.lift), 0), points = T.reduce((s, [, t]) => s + num(t.points), 0), renew = clamp(b.renew + C.renew + points, 0, 0.98), again = Math.max(renew, clamp(b.renewLater + C.renew + points, 0, 0.98));
    const p = get("partners"), a = get("ads"), r = get("refer"), s = get("ship"), c = get("checkin"), own = T.reduce((n, [, t]) => n + num(t.joins), 0);
    let m = b.members, spend = 0; const path = [m], due = Array.from({ length: months + 13 }, () => []), groups = [];
    for (let i = 0; i < 12; i++) due[i].push({ n: b.members / 12, first: true });
    for (let i = 0; i < months; i++) {
      const fromP = p ? num(p.count) * num(p.each) : 0, cac = b.cac * Math.pow(1 + num(b.cacRise), Math.log2(Math.max(1, m / Math.max(1, b.members)))), fromA = a && cac > 0 ? num(a.budget) / cac : 0, fromR = r ? (m * num(r.per100)) / 1200 : 0;
      spend += (p ? fromP * C.grow * num(p.cost) : 0) + (a ? num(a.budget) : 0) + (r ? fromR * C.grow * num(r.cost) : 0) + (s ? ((m * b.orders) / 12) * num(s.small) * b.shipFee : 0) + (c ? (m * num(c.cost)) / 12 : 0);
      const joined = (b.joins * (1 + lift) + fromP + fromA + fromR + own) * C.grow + extra; let left = 0;
      due[i].forEach((d) => { const stay = d.n * (d.first ? renew : again); left += d.n - stay; if (d.g) d.g.stayed = stay; if (i + 12 < due.length) due[i + 12].push({ n: stay, first: false }); });
      const g = { month: i + 1, joined, stayed: null }; groups.push(g); if (i + 12 < due.length) due[i + 12].push({ n: joined, first: true, g });
      m = Math.max(0, m + joined - left); path.push(m);
    }
    return { end: m, path, renew, spend, groups };
  }
  const KPIS = {
    members: { name: "Active members", goal: 100000, max: 250000, step: 5000, of: (r) => r.end },
    renew: { name: "Renewal rate", goal: 0.9, max: 0.98, step: 0.01, of: (r) => r.renew },
    orders: { name: "Orders a month", goal: 25000, max: 100000, step: 1000, of: (r, b) => (r.end * b.orders) / 12 },
    fees: { name: "Yearly fees at the renewal price", goal: 15000000, max: 40000000, step: 500000, of: (r, b) => r.end * b.renewFee }
  };
  /** Where the plan lands against the goal, what each tactic adds, and what would close the gap. */
  function plan(b, tactics, kpi, goal, months) {
    const K = KPIS[kpi], val = (t, x) => K.of(project(b, t, months, x), b), now = project(b, tactics, months), end = K.of(now, b), none = project(b, {}, months);
    const adds = Object.fromEntries(Object.entries(tactics).map(([k, t]) => { const flip = val({ ...tactics, [k]: { ...t, on: !t.on } }); return [k, t.on ? end - flip : flip - end]; }));
    const costs = Object.fromEntries(Object.entries(tactics).map(([k, t]) => { const flip = project(b, { ...tactics, [k]: { ...t, on: !t.on } }, months).spend; return [k, t.on ? now.spend - flip : flip - now.spend]; }));
    let need = null;
    if (kpi !== "renew" && end < goal) { let lo = 0, hi = 1e6; if (val(tactics, hi) >= goal) { for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; val(tactics, mid) < goal ? (lo = mid) : (hi = mid); } need = hi; } }
    return { ...now, value: end, gap: goal - end, start: K.of({ end: b.members, renew: b.renew }, b), without: K.of(none, b), base: none, adds, costs, need, added: now.end - none.end };
  }

  /** Dollars a year turned into a 1 to 5 rating. */
  const rateImpact = (d) => (!Number.isFinite(d) ? 1 : [100000, 300000, 1000000, 3000000].filter((x) => d >= x).length + 1);
  const rateCost = (d) => 5 - [5000, 15000, 50000, 150000].filter((x) => d > x).length;
  const WEIGHT = { keep: 0.3, save: 0.2, sure: 0.2, cost: 0.15, speed: 0.15 };
  const score = (o) => Object.entries(WEIGHT).reduce((s, [k, w]) => s + o[k] * w, 0);
  /** Highest first. by is overall, or one of the four ratings. Ties fall back to the overall score. */
  const order = (list, by) => list.map((o) => ({ ...o, score: score(o) })).sort((a, b) => (WEIGHT[by] ? b[by] - a[by] : 0) || b.score - a.score);
  /** Act when the evidence is at least fair. Everything else gets looked into first. */
  const ready = (o) => o.sure >= 3;
  return { MILES, scale, limits, breakEven, CASES, LEAD, timeline, TACTICS, project, KPIS, plan, rateImpact, rateCost, WEIGHT, score, order, ready };
});
