/*
 * The strategy math: what breaks as the club grows, which tactics reach a goal, and how opportunities rank.
 * No page access, so every number here can be tested.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Strategy = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  /** What the club needs at one size, in four parts. Each use is measured against today's limit, so 1 means full. */
  function scale(members, x) {
    const perDay = (members * x.orders) / 365, peak = perDay * x.peak, contacts = peak * (x.contactsPer100 / 100), packs = members * x.packs, room = Math.floor((packs * x.maxCover) / x.minRun);
    return { members, perDay, peak, contacts, packs, room, makers: Math.max(1, Math.ceil(packs / x.makerPacks)), people: Math.max(1, Math.ceil(contacts / x.supportCapacity)), sites: Math.max(1, Math.ceil(peak / x.shipCapacity)), stockCash: Math.max(members * x.stockCost * x.coverMonths, x.products * x.minRun * x.packCost), postage: members * x.orders * x.postage, feeShare: x.renewFee > 0 ? Math.max(0, -x.net * x.orders) / x.renewFee : 0, use: { customers: contacts / x.supportCapacity, products: room > 0 ? x.products / room : Infinity, warehouse: peak / x.shipCapacity, maker: packs / x.makerPacks }, left: members * (x.renewFee + x.orders * x.net - x.service) };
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
    checkin: { title: "Check in before renewal", on: true, points: 0.03, cost: 1 },
    fix: { title: "Fix the top complaint", on: true, points: 0.02 },
    refill: { title: "Refill reminders", on: true, freq: 0.1 },
    product: { title: "Add a daily product", on: true, freq: 0.15 }
  };
  /* Which tactics make sense for which goal. */
  const FITS = { members: ["ads", "partners", "refer", "ship"], renew: ["checkin", "votes", "fix"], orders: ["refill", "product", "ship", "partners"], fees: ["ads", "partners", "refer", "checkin"] };
  /** The tactics that belong to one goal, including any added for it by hand. */
  const fitting = (goal, all) => Object.fromEntries([...(FITS[goal] || []).map((k) => [k, all[k]]), ...Object.entries(all).filter(([k, t]) => !TACTICS[k] && t.goal === goal)].filter(([, t]) => t));
  /* Starting tactics for a goal someone adds. Each share is the part of the gap it might close, as a placeholder. */
  const KINDS = {
    people: { name: "Get more people", list: [["Gym and creator partners", 0.3], ["Refer a friend", 0.25], ["Paid ads", 0.25]] },
    loyalty: { name: "Keep members", list: [["Check in before renewal", 0.3], ["Fix the top complaint", 0.25], ["Members vote on the next product", 0.15]] },
    orders: { name: "Sell more per member", list: [["Refill reminders", 0.3], ["Add a daily product", 0.3], ["Suggest items that fill the box", 0.2]] },
    cost: { name: "Cut costs", list: [["Better carrier rates", 0.4], ["Fuller boxes", 0.2], ["A second shipping site", 0.2]] },
    service: { name: "Improve service", list: [["Fix the top complaint", 0.35], ["Automate order status", 0.25], ["A reply target for every message", 0.2]] },
    other: { name: "Something else", list: [] }
  };
  const tidy = (v) => { if (!v) return 0; const p = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 1); return Number((Math.round(v / p) * p).toPrecision(2)); };
  /** A new goal, with tactics that fit its kind. */
  function newGoal(o, months) { const gap = num(o.target) - num(o.now); return { name: String(o.name), kind: KINDS[o.kind] ? o.kind : "other", now: num(o.now), target: num(o.target), unit: String(o.unit || ""), tactics: Object.fromEntries((KINDS[o.kind] || KINDS.other).list.map(([title, share], i) => ["k" + i, { title, on: true, add: tidy((gap * share) / months) }])) }; }
  /** Your own goal moves in a straight line: today, plus what each tactic adds a month. */
  function ownPlan(g, months) {
    const on = Object.values(g.tactics).filter((t) => t.on).reduce((s, t) => s + num(t.add), 0), path = Array.from({ length: months + 1 }, (_, i) => g.now + on * i), end = path[months], up = g.target >= g.now;
    return { path, base: { path: path.map(() => g.now) }, value: end, start: g.now, gap: up ? g.target - end : end - g.target, need: (g.target - end) / months, adds: Object.fromEntries(Object.entries(g.tactics).map(([k, t]) => [k, num(t.add) * months])) };
  }
  /* How long each fix takes to set up, in months. */
  const LEAD = { ship: 3, maker: 4, support: 2 };
  /** When each limit is reached on the growth plan, and when the fix has to start. */
  function timeline(b, tactics, months = 60) {
    return limits(b).map((l) => { const path = project(b, tactics, months).path, m = path.findIndex((n) => n >= l.at); return { ...l, month: m < 0 ? null : m, start: m < 0 ? null : m - LEAD[l.k] }; });
  }
  /* b.at(month) can add things that start later: joins, points of renewal, a cut in the cost to win a member, and paid joins bought at that cost. */
  /** Month by month members, by join month. Nobody leaves before a renewal date. The tactics that are switched on. extra adds joins a month, to solve for a gap. */
  function project(b, tactics, months, extra = 0) {
    const T = Object.entries(tactics).filter(([, t]) => t.on), get = (k) => (T.find(([id]) => id === k) || [])[1];
    const lift = T.reduce((s, [, t]) => s + num(t.lift), 0), points = T.reduce((s, [, t]) => s + num(t.points), 0), renew = clamp(b.renew + points, 0, 0.98), again = Math.max(renew, clamp(b.renewLater + points, 0, 0.98));
    const p = get("partners"), a = get("ads"), r = get("refer"), s = get("ship"), c = get("checkin"), own = T.reduce((n, [, t]) => n + num(t.joins), 0), freq = T.reduce((n, [, t]) => n + num(t.freq), 0);
    let m = b.members, spend = 0; const path = [m], rows = [], due = Array.from({ length: months + 13 }, () => []);
    for (let i = 0; i < 12; i++) due[i].push({ n: b.members / 12, first: true });
    for (let i = 0; i < months; i++) {
      const z = b.at ? b.at(i + 1) : {}; const fromP = p ? num(p.count) * num(p.each) : 0, cac = b.cac * (1 - num(z.cut)) * Math.pow(1 + num(b.cacRise), Math.log2(Math.max(1, m / Math.max(1, b.members)))), fromA = a && cac > 0 ? num(a.budget) / cac : 0, fromR = r ? (m * num(r.per100)) / 1200 : 0;
      const cost = (p ? fromP * num(p.cost) : 0) + (a ? num(a.budget) : 0) + (r ? fromR * num(r.cost) : 0) + (s ? ((m * b.orders) / 12) * num(s.small) * b.shipFee : 0) + (c ? (m * num(c.cost)) / 12 : 0) + num(z.paid) * cac;
      spend += cost;
      const signed = b.joins * (1 + lift) + fromP + fromA + fromR + own + extra + num(z.joins) + num(z.paid), joined = signed * (1 - num(b.refund)); let left = 0, back = 0;
      due[i].forEach((d) => { const stay = d.n * clamp((d.first ? renew : again) + num(z.renew), 0, 0.98); left += d.n - stay; back += stay; if (i + 12 < due.length) due[i + 12].push({ n: stay, first: false }); });
      if (i + 12 < due.length) due[i + 12].push({ n: joined, first: true });
      const before = m; m = Math.max(0, m + joined - left); path.push(m); rows.push({ signed, joined, back, cost, members: m, grew: m - before });
    }
    return { end: m, path, renew, spend, freq, rows };
  }
  /** Cash from the growth plan, month by month: fees in, less refunds, tactics, shipping, support, fixed costs, and the stock to serve new members. */
  function cash(b, tactics, months) {
    const r = project(b, tactics, months); let left = num(b.foundingLeft), sum = 0; const path = [0];
    r.rows.forEach((x) => {
      const early = Math.min(left, x.signed); left -= early;
      const fees = (early * b.foundingFee + (x.signed - early) * b.standardFee) * (1 - num(b.refund)) + x.back * b.renewFee, serve = (x.members * (b.orders * b.net * (1 + r.freq) - b.service)) / 12, fixed = b.fixed + (num(b.fixedStep) * Math.max(0, x.members - b.members)) / 10000;
      sum += fees + serve - x.cost - fixed - Math.max(0, x.grew) * b.stockCost * b.coverMonths; path.push(sum);
    });
    const low = Math.min(...path), at = path.indexOf(low);
    return { path, low, at, end: sum, turns: at < months ? at : null, members: r.end };
  }
  /** What one more member costs through a tactic, when that cost comes back, and what is left after two years. */
  function payback(b, cost, members) {
    if (!(members > 0)) return { each: null, when: "Not known", left: null };
    const keep = 1 - num(b.refund), run = b.orders * b.net - b.service, y1 = b.standardFee * keep + run, y2 = keep * b.renew * (b.renewFee + run), each = Math.max(0, cost) / members;
    return { each, when: each <= y1 ? "In year 1" : each <= y1 + y2 ? "In year 2" : "Not in 2 years", left: y1 + y2 - each };
  }
  /* Ways to fix each limit. Costs are placeholders: up is paid once, run is a month, or an order or message where it says so. */
  const FIXES = {
    shift: { area: "warehouse", name: "Add a shift", up: 10000, run: 25000, ready: "1 month", gives: 1, most: 2 },
    outside: { area: "warehouse", name: "Use an outside warehouse", up: 15000, run: 3.5, per: "an order", ready: "2 months", all: true },
    build: { area: "warehouse", name: "Open a bigger site", up: 500000, run: 40000, ready: "9 months", gives: 3, most: 20 },
    robot: { area: "warehouse", name: "Automate packing", up: 250000, run: 5000, ready: "6 months", gives: 0.5, most: 1 },
    status: { area: "customers", name: "Automate order status", up: 20000, run: 1000, ready: "2 months", cuts: 0.3 },
    cause: { area: "customers", name: "Fix the top cause", up: 15000, run: 0, ready: "3 months", cuts: 0.2 },
    hire: { area: "customers", name: "Hire more people", up: 3000, run: 5000, ready: "2 months", gives: 1, most: 99 },
    maker2: { area: "products", name: "Add another maker", up: 40000, run: 2000, ready: "4 months", gives: 1, most: 99 },
    bigger: { area: "products", name: "Move to a larger maker", up: 75000, run: 0, ready: "6 months", gives: 4, most: 5 },
    rates: { area: "logistics", name: "Better carrier rates", up: 5000, run: 0, ready: "2 months", saves: 0.15 },
    boxes: { area: "logistics", name: "Fuller boxes", up: 10000, run: 1000, ready: "2 months", saves: 0.08 },
    site2: { area: "logistics", name: "Ship from a second site", up: 30000, run: 12000, ready: "5 months", saves: 0.12 }
  };
  /** Compare the fixes for one area at one size. year spreads the one-time cost over three years. */
  function fixes(area, s, x, set) {
    const need = { warehouse: s.peak - x.shipCapacity, customers: s.contacts - x.supportCapacity, products: s.packs - x.makerPacks, logistics: 1 }[area], cap = { warehouse: x.shipCapacity, customers: x.supportCapacity, products: x.makerPacks }[area];
    if (!(need > 0)) return [];
    const L = Object.entries(FIXES).filter(([, f]) => f.area === area).map(([k, f]) => {
      const up = num(set[k]?.up ?? f.up), run = num(set[k]?.run ?? f.run);
      if (f.saves) { const save = s.postage * f.saves - run * 12 - up / 3; return { k, ...f, year: run * 12 + up / 3, save, enough: save > 0, rank: -save }; }
      if (f.cuts) { const cut = s.contacts * f.cuts; return { k, ...f, year: run * 12 + up / 3, enough: cut >= need, part: Math.min(1, cut / need), rank: 0 }; }
      if (f.all) { const over = Math.max(0, s.perDay - x.shipCapacity) * 365 + (s.perDay < x.shipCapacity ? need * 50 : 0); return { k, ...f, year: over * run + up / 3, enough: true, part: 1, rank: 0 }; }
      const n = Math.min(f.most, Math.ceil(need / (cap * f.gives))); return { k, ...f, n, year: n * (run * 12 + up / 3), enough: n * f.gives * cap >= need, part: Math.min(1, (n * f.gives * cap) / need), rank: 0 };
    });
    const ok = L.filter((f) => f.enough).sort((a, b) => (area === "logistics" ? a.rank - b.rank : a.year - b.year)); if (ok[0]) ok[0].best = true;
    return L;
  }
  const months = (f) => parseInt(f.ready, 10) || 0;
  /** The cheapest mix of fixes that covers one area. Tries every combination, because two small fixes can beat one big one.
      only limits it to some fixes, and by drops any that would not be ready in that many months. Null means nothing is needed, or nothing is enough. */
  function bestMix(area, s, x, set, only, by = Infinity) {
    const F = Object.entries(FIXES).filter(([k, f]) => f.area === area && !f.saves && (!only || only.includes(k)) && months(f) <= by).sort((a, b) => !!a[1].all - !!b[1].all), cap = { warehouse: x.shipCapacity, customers: x.supportCapacity, products: x.makerPacks }[area]; if (!F.length) return null;
    const load = { warehouse: s.peak, customers: s.contacts, products: s.packs }[area]; if (!(load > cap)) return null;
    let best = null; const up = (k, f) => num(set[k]?.up ?? f.up), run = (k, f) => num(set[k]?.run ?? f.run);
    const walk = (i, room, less, year, use) => {
      const short = load * (1 - less) - room;
      if (short <= 1e-9) { if (!best || year < best.year) best = { year, use }; return; }
      if (i === F.length || (best && year >= best.year)) return;
      const [k, f] = F[i], name = f.name;
      if (f.all) { const a = (Math.max(0, s.perDay - room) * 365 || short * 50) * run(k, f), y = year + a + up(k, f) / 3; if (!best || y < best.year) best = { year: y, use: [...use, { k, name, n: 1, up: up(k, f), run: a / 12 }] }; }
      const top = f.cuts ? 1 : f.all ? 0 : Math.min(f.most, Math.max(0, Math.ceil(short / (cap * f.gives)))), few = f.most > 20 ? Math.max(0, top - 3) : 0;
      for (let n = top; n >= few; n--) walk(i + 1, room + (f.gives ? n * f.gives * cap : 0), less + (f.cuts ? n * f.cuts : 0), year + n * (run(k, f) * 12 + up(k, f) / 3), n ? [...use, { k, name, n, up: n * up(k, f), run: n * run(k, f) }] : use);
      if (few) walk(i + 1, room, less, year, use);
    };
    walk(0, cap, 0, 0, []); return best;
  }
  /* Household spending is public. The four ratings run from 0 to 1 and are my own judgment. */
  const CATS = [
    { k: "care", name: "Beauty and personal care", spend: 986, again: ["Every 1 to 3 months", 0.6], ship: ["Easy", 1], make: ["Medium", 0.5], rival: ["Weaker here", 1] },
    { k: "food", name: "Groceries", spend: 6491, again: ["Every week", 1], ship: ["Hard, heavy or cold", 0], make: ["Hard, many products", 0], rival: ["Very strong", 0] },
    { k: "home", name: "Household essentials", spend: 844, again: ["Every month", 0.8], ship: ["Hard, bulky", 0.2], make: ["Easy", 1], rival: ["Very strong", 0] },
    { k: "pet", name: "Pet food", spend: 357, again: ["Every month", 0.8], ship: ["Hard, heavy", 0.1], make: ["Medium", 0.5], rival: ["Strong", 0.3] }
  ];
  /** Rank the categories by savings against the fee, reorders, shipping, making, and Costco. */
  const categories = (cheaper, fee) => CATS.map((c) => { const save = c.spend * cheaper; return { ...c, save, score: 0.3 * Math.min(1, fee > 0 ? save / fee : 0) + 0.2 * c.again[1] + 0.25 * c.ship[1] + 0.15 * c.make[1] + 0.1 * c.rival[1] }; }).sort((a, b) => b.score - a.score);
  const KPIS = {
    members: { name: "Active members", goal: 100000, max: 250000, step: 5000, of: (r) => r.end },
    renew: { name: "Renewal rate", goal: 0.9, max: 0.98, step: 0.01, of: (r) => r.renew },
    orders: { name: "Orders a month", goal: 25000, max: 100000, step: 1000, of: (r, b) => (r.end * b.orders * (1 + (r.freq || 0))) / 12 },
    fees: { name: "Membership fees a year", goal: 15000000, max: 40000000, step: 500000, of: (r, b) => r.end * b.renewFee }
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
  return { scale, limits, breakEven, LEAD, timeline, TACTICS, FITS, fitting, KINDS, newGoal, ownPlan, cash, payback, FIXES, fixes, bestMix, months, CATS, categories, project, KPIS, plan, rateImpact, rateCost, WEIGHT, score, order, ready };
});
