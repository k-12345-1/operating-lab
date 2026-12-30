/*
 * One shared set of records for every desk, plus the values worked out from it.
 * Saved in this browser only. Demo records are marked demo or example.
 */
(function (root) {
  "use strict";
  const C = root.Core, D = root.Data, KEY = "operating-lab-4";
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const today = () => { const d = new Date(), t = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return t < "2026-12-29" ? "2026-12-29" : t; };
  const plusDays = (n, from) => C.isoDay(C.toDay(from || today()) + n);
  const seed = () => ({
    v: 4, A: { ...copy(D.ASSUME), today: today() }, products: copy(D.PRODUCTS), suppliers: copy(D.SUPPLIERS), quotes: copy(D.QUOTES), weights: Object.fromEntries(C.CRITERIA.map(([k, , w]) => [k, w])),
    stock: copy(D.STOCK), pos: { ...copy(D.POS), p1: { ...copy(D.POS.p1), eta: plusDays(24) }, p2: { ...copy(D.POS.p2), eta: plusDays(45) } }, orders: D.ORDERS, ref: "2026-12-29", limits: { pack: 1, hand: 1, transit: 5 }, issues: {}, projects: copy(D.PROJECTS), experiments: copy(D.EXPERIMENTS),
    feedback: [], decisions: {}, plan: { lines: { powder: 2, race: 1 }, orders: 12 }, ab: { av: 5000, aj: 100, bv: 5000, bj: 135, revenue: 0 }, tactics: copy(root.Strategy.TACTICS), kpi: "members", goals: Object.fromEntries(Object.entries(root.Strategy.KPIS).map(([k, v]) => [k, v.goal])), months: 24, own: {}, fix: Object.fromEntries(Object.entries(root.Strategy.FIXES).map(([k, f]) => [k, { up: f.up, run: f.run }])), life: {}, launch: {}, tests: Object.fromEntries(Object.entries(root.Model.TESTS).map(([k, t]) => [k, { budget: t.budget, weeks: t.weeks, got: null }])), finds: [], from: {}, race: {}, road: { a: 24, b: 36 }, runs: [], hand: null, pilotAI: null, reactions: copy(C.REACTIONS), path: { joined: 1000, first: 640, second: 410, active: 300, renewed: null }, log: [] });
  const plain = (x) => x && typeof x === "object" && !Array.isArray(x);
  /** Accept saved or imported work, but only in the shape this tool expects. */
  function adopt(raw) {
    const s = seed();
    if (!plain(raw) || raw.v !== 4) return null;
    Object.keys(s).forEach((k) => { if (raw[k] === undefined || typeof raw[k] !== typeof s[k] || Array.isArray(raw[k]) !== Array.isArray(s[k])) return; s[k] = plain(s[k]) && ["A", "weights", "limits", "plan", "ab", "reactions", "path", "goals", "fix", "tests", "road"].includes(k) ? { ...s[k], ...raw[k] } : raw[k]; });
    const fill = (set, blank) => Object.entries(set).forEach(([id, r]) => { if (!plain(r) || !/^[a-z0-9]+$/i.test(id)) delete set[id]; else set[id] = { ...blank(r), id }; });
    fill(s.products, (r) => { const b = { units: 1, yearly: 12, weight: 1, shelfMonths: 12, name: "Untitled", pack: "pack", unit: "unit", art: "bar", judge: {}, spec: "", needs: "", note: "", launch: "", ...D.blankProduct({}), ...r }; b.judge = { demand: 0.5, simple: 0.5, rules: 0.5, retention: 0.5, ...(plain(r.judge) ? r.judge : {}) }; b.docs = plain(r.docs) ? r.docs : {}; b.want = plain(r.want) ? r.want : {}; return b; });
    fill(s.quotes, (r) => D.blankQuote(r)); fill(s.projects, (r) => D.blankProject(r)); fill(s.experiments, (r) => D.blankExperiment(r)); ["suppliers", "stock", "pos"].forEach((k) => fill(s[k], (r) => r));
    /* Products outside the current focus are retired, and new starting products are added to older saved copies. */
    ["oil", "coffee", "wash"].forEach((k) => { delete s.products[k]; ["suppliers", "quotes"].forEach((t) => Object.values(s[t]).forEach((r) => r.product === k && delete s[t][r.id])); delete s.plan.lines[k]; delete s.decisions[k]; });
    Object.entries(D.PRODUCTS).forEach(([k, p]) => { if (!s.products[k]) s.products[k] = copy(p); else if (!s.products[k].cat) s.products[k].cat = p.cat; });
    /* The old idea list is retired. Growth now starts from a goal and a set of tactics. */
    s.experiments = {}; s.months = Math.max(1, Math.min(60, Math.round(Number(s.months)) || 24));
    Object.entries(s.own).forEach(([k, g]) => { if (!plain(g) || !plain(g.tactics) || !/^[a-z0-9]+$/i.test(k)) delete s.own[k]; }); if (!root.Strategy.KPIS[s.kpi] && !s.own[s.kpi]) s.kpi = "members";
    Object.entries(s.tactics).forEach(([k, t]) => { if (!plain(t) || !/^[a-z0-9]+$/i.test(k)) delete s.tactics[k]; else s.tactics[k] = { title: "Untitled", on: false, ...(root.Strategy.TACTICS[k] || {}), ...t }; });
    Object.entries(root.Strategy.TACTICS).forEach(([k, t]) => { if (!s.tactics[k]) s.tactics[k] = copy(t); });
    Object.entries(D.SUPPLIERS).forEach(([k, r]) => { if (!s.suppliers[k]) s.suppliers[k] = copy(r); else if (k === "s3") s.suppliers[k] = { ...s.suppliers[k], place: r.place, certs: r.certs, lead: r.lead, ask: r.ask }; });
    Object.entries(root.Strategy.FIXES).forEach(([k, f]) => { if (!plain(s.fix[k])) s.fix[k] = { up: f.up, run: f.run }; });
    Object.keys(s.tests).forEach((k) => { if (!root.Model.TESTS[k] || !plain(s.tests[k])) delete s.tests[k]; }); Object.entries(root.Model.TESTS).forEach(([k, t]) => { s.tests[k] = { budget: t.budget, weeks: t.weeks, got: null, ...(s.tests[k] || {}) }; });
    Object.keys(s.launch).forEach((k) => { if (!s.products[k] || !plain(s.launch[k])) delete s.launch[k]; }); s.finds = s.finds.filter((x) => plain(x) && root.Strategy.CATS.some((c) => c.k === x.cat) && Number(x.price) > 0 && Number(x.weight) > 0 && Number(x.yearly) > 0 && /^https:\/\//.test(x.url || "")).slice(0, 12);
    ["a", "b"].forEach((k) => { s.road[k] = Math.max(3, Math.min(60, Math.round(Number(s.road[k])) || 24)); });
    s.A.today = today();
    return s;
  }
  let S = null, saved = true;
  const load = () => { try { S = adopt(JSON.parse(localStorage.getItem(KEY))); } catch (x) { S = null; } S = S || seed(); return S; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saved = true; } catch (x) { saved = false; } };
  const reset = () => { S = seed(); save(); return S; };
  const replace = (raw) => { const n = adopt(raw); if (!n) return false; S = n; save(); return true; };
  const note = (text) => { S.log.unshift({ on: today(), text }); S.log.length = Math.min(S.log.length, 60); };
  const newId = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

  /* ---------- worked out from the records ---------- */
  const list = (k) => Object.values(S[k]);
  const suppliersOf = (id) => list("suppliers").filter((s) => s.product === id);
  const quotesOf = (id) => list("quotes").filter((q) => q.product === id);
  const chosen = (p) => (p.chosen && S.quotes[p.chosen] && S.quotes[p.chosen].product === p.id ? S.quotes[p.chosen] : null);
  const active = () => S.A.members + C.sum(list("experiments").filter((x) => x.include).map((x) => Number(x.addMembers) || 0));
  const share = (p) => C.demandEvidence(p, S.A).share ?? p.attach;
  const demand = (p) => (active() * share(p) * p.yearly) / p.units / 12;
  const landed = (p) => { const q = chosen(p); if (q) { const l = C.landedQuote(q, S.A).landed; if (l !== null) return { cost: l, basis: q.example ? "example" : "quote" }; } return C.known(p.estCost) ? { cost: Number(p.estCost), basis: p.costBasis } : { cost: null, basis: "none" }; };
  function money(p) {
    const A = S.A, c = C.priceCeiling(p, A), l = landed(p), price = C.memberPrice(l.cost, A);
    return { ...c, landed: l.cost, basis: l.basis, price, max: C.landedCeiling(c.regular, A), maxPromo: C.landedCeiling(c.duringPromo, A), pass: price === null || c.regular === null ? null : price <= c.regular + 0.005, passPromo: price === null || c.duringPromo === null ? null : price <= c.duringPromo + 0.005, target: price !== null && c.regular !== null ? Math.min(price, c.regular) : price ?? c.regular };
  }
  function rank() {
    return list("products").map((p) => {
      const sup = suppliersOf(p.id), min = sup.map((s) => Number(s.moq)).filter((x) => x >= 250), q = chosen(p), l = landed(p);
      const s = C.score({ ...p, estCost: l.cost, costBasis: q && !q.example && q.verified ? "quote" : p.costBasis }, S.weights, S.A, { suppliers: sup.length, moq: q && q.moq ? q.moq : min.length ? Math.min(...min) : null });
      return { p, ...s, state: approval(p) };
    }).sort((a, b) => b.total - a.total);
  }
  const approval = (p) => C.approvalState(p, chosen(p), { A: S.A, demand: demand(p) });
  /** Everything that can go in a box, with where its price comes from. */
  function item(k) {
    const c = D.CATALOG[k];
    if (c) return { ...c, basis: "Published" };
    const p = S.products[k]; if (!p) return null;
    const m = money(p); if (m.target === null || m.club === null) return null;
    return { id: k, name: p.name, art: p.art, price: m.price ?? m.regular, club: m.club, weight: p.weight, basis: m.price === null ? "Target" : m.basis === "quote" ? "Quote" : m.basis === "example" ? "Example quote" : "Estimate" };
  }
  const itemKeys = () => [...Object.keys(D.CATALOG), ...Object.keys(S.products)].filter((k) => item(k));
  const lines = () => Object.entries(S.plan.lines).filter(([k, q]) => q > 0 && item(k)).map(([k, q]) => ({ ...item(k), qty: q }));
  const planBox = (A) => C.basket(lines(), A || S.A);
  const overLimit = () => lines().filter((l) => (l.qty * S.plan.orders) / 12.17 > 3).map((l) => l.name);
  function stockView() {
    const t = C.toDay(S.A.today), act = active(), slips = Object.fromEntries(C.onTime(list("pos")).map((r) => [r.supplier, r.sd || 0]));
    return list("stock").map((s) => {
      const monthly = C.known(s.monthly) ? s.monthly * (act / S.A.members) : act * s.share * s.perMonth;
      const inc = list("pos").filter((p) => p.item === s.id && p.status === "On order").map((p) => ({ ...p, inDays: C.toDay(p.eta) - t }));
      const late = inc.filter((p) => !(p.inDays >= 0));
      return { s, monthly, late, ...C.inventory({ ...s, leadSd: slips[inc[0]?.supplier] || 0 }, monthly, inc.filter((p) => p.inDays >= 0), S.A) };
    }).sort((a, b) => b.risk - a.risk);
  }
  /** The cash plan, with one set of members behind both the fees and the packs sold. */
  const cashView = () => C.jointPlan(planBox(), stockView().map((r) => ({ id: r.s.id, free: r.free, monthly: r.monthly, cost: r.s.cost, leadDays: r.s.leadDays })), list("pos"), active(), S.A, 12);
  /** One member's yearly pattern, shared by Home, Operations, Growth, and Finance. */
  function perMember() { const A = S.A, b = planBox(), st = stockView(), n = C.sum(st.map((r) => r.monthly)), packs = (A.orders * b.n) / 12, packCost = n ? C.sum(st.map((r) => r.monthly * (r.s.cost || 0))) / n : 0; return { packs, packCost, stockCost: packs * packCost, postage: b.postage, net: b.net, members: active(), maxCover: A.maxCoverMonths, ...Object.fromEntries(["orders", "service", "renewFee", "shipFee", "contactsPer100", "shipCapacity", "supportCapacity", "makerPacks", "coverMonths", "joins", "renew", "cac", "peak", "fixed", "cacRise", "renewLater", "products", "minRun", "refund", "foundingFee", "foundingLeft", "standardFee", "fixedStep"].map((k) => [k, A[k]])) }; }
  const orderView = () => { const r = C.readOrders(S.orders); return { ...r, ...C.findExceptions(r.orders, S.limits, C.toDay(S.ref) ?? C.toDay(S.A.today)) }; };
  function themes(filter) {
    const f = filter || {}, rows = D.REVIEWS.filter((r) => (!f.product || r.product === f.product) && (!f.months || r.months <= f.months) && (!f.stars || r.stars === f.stars));
    return { n: rows.length, rows: Object.entries(D.THEMES).map(([k, t]) => { const h = rows.filter((r) => r.themes.includes(k)); return { k, label: t[0], note: t[1], n: h.length, also: h.filter((r) => r.themes.length > 1).length, stars: h.length ? C.sum(h.map((r) => r.stars)) / h.length : 0, products: [...new Set(h.map((r) => D.REVIEW_PRODUCTS[r.product]))] }; }).filter((x) => x.n).sort((a, b) => b.n - a.n) };
  }
  root.Store = { get S() { return S; }, get saved() { return saved; }, load, save, reset, replace, note, newId, today, plusDays, list, suppliersOf, quotesOf, chosen, active, demand, share, landed, money, rank, approval, item, itemKeys, lines, planBox, overLimit, stockView, cashView, perMember, orderView, themes };
})(typeof self !== "undefined" ? self : globalThis);
