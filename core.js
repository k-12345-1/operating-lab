/*
 * Operating Lab calculation engine.
 * Pure functions only: no page access, no storage, no network. Everything here is covered by tests/core.test.js.
 * Convention: null means "not known". It is never treated as zero.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const DAY = 864e5;
  const known = (x) => x !== null && x !== undefined && x !== "" && Number.isFinite(Number(x));
  const num = (x) => (known(x) ? Number(x) : null);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const sum = (a) => a.reduce((t, x) => t + x, 0);

  /* ---------- dates ---------- */
  function toDay(value) {
    if (!value) return null;
    const text = String(value).trim();
    let y, m, d, hit;
    if ((hit = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/))) [, y, m, d] = hit;
    else if ((hit = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s.*)?$/))) [, m, d, y] = hit;
    else return null;
    const t = Date.UTC(+y, +m - 1, +d), back = new Date(t);
    return back.getUTCMonth() === +m - 1 && back.getUTCDate() === +d ? t / DAY : null;
  }
  const isoDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  function businessDays(from, to) {
    let n = 0;
    for (let d = from + 1; d <= to; d++) { const w = new Date(d * DAY).getUTCDay(); if (w !== 0 && w !== 6) n++; }
    return n;
  }

  /* ---------- benchmarks and price ceilings ---------- */
  /** Scale a shelf price to the pack being planned. */
  function scaled(b, units) {
    if (!b || !known(b.price) || !known(b.units) || b.units <= 0 || b.price <= 0) return null;
    return (b.price / b.units) * units;
  }
  /** A comparison counts as validated only when a person checked the match and the price is fresh. */
  function benchmarkStatus(b, today, maxAge) {
    if (!b || !known(b.price) || b.price <= 0) return { ok: false, label: "Missing", why: "No usable price." };
    const seen = toDay(b.date), age = toDay(today) - seen;
    if (seen === null) return { ok: false, label: "No date", why: "The price has no date." };
    if (age > maxAge) return { ok: false, label: "Stale", why: `The price is ${Math.round(age)} days old.` };
    if (!b.matched) return { ok: false, label: "Provisional", why: b.gap || "Nobody has confirmed that the products match." };
    return { ok: true, label: "Validated", why: "Fresh, and confirmed as like for like." };
  }
  /** Aonic's public rule: 15% below Costco and 40% below the leading brand. */
  function priceCeiling(p, A) {
    const club = scaled(p.club, p.units), brand = scaled(p.brand, p.units), promo = scaled(p.promo, p.units);
    const parts = [];
    if (club !== null) parts.push(club * (1 - A.belowClub));
    if (brand !== null) parts.push(brand * (1 - A.belowBrand));
    const regular = parts.length ? Math.min(...parts) : null;
    const duringPromo = promo === null || regular === null ? null : Math.min(regular, promo * (1 - A.belowClub));
    return { club, brand, promo, regular, duringPromo };
  }
  /** What a member pays, from a landed supplier cost. */
  const memberPrice = (landed, A) => (landed === null ? null : (landed + A.fulfillPerPack) * (1 + A.handling));
  /** The most Aonic can pay, landed at its warehouse. */
  const landedCeiling = (ceiling, A) => (ceiling === null ? null : ceiling / (1 + A.handling) - A.fulfillPerPack);

  /* ---------- supplier quotes ---------- */
  const QUOTE_FIELDS = [["price", "price"], ["moq", "minimum order"], ["packaging", "whether packaging is included"], ["terms", "freight terms"], ["deposit", "deposit"], ["lead", "lead time"]];
  /** Bring a quote to one basis: US dollars per finished pack, landed at the warehouse. */
  function landedQuote(q, A) {
    const missing = QUOTE_FIELDS.filter(([k]) => q[k] === null || q[k] === undefined || q[k] === "" || q[k] === "unknown").map(([, l]) => l);
    if (q.terms && q.terms !== "delivered" && q.terms !== "unknown") {
      if (!known(q.freight)) missing.push("freight cost");
      if (!known(q.duty)) missing.push("duty");
    }
    if (q.packaging === "no" && !known(q.packCost)) missing.push("packaging cost");
    if (!known(q.testing)) missing.push("testing cost");
    if (!known(q.price)) return { landed: null, missing };
    const base = q.price * (known(q.fx) ? q.fx : 1);
    const extra = (q.packaging === "no" ? num(q.packCost) || 0 : 0) + (q.terms === "delivered" ? 0 : num(q.freight) || 0) + (q.terms === "delivered" ? 0 : base * ((num(q.duty) || 0) / 100));
    const testing = known(q.testing) && known(q.moq) && q.moq > 0 ? q.testing / q.moq : 0;
    return { landed: base + extra + testing, base, extra, testing, missing };
  }
  function quoteCash(q, monthlyDemand, shelfMonths, A) {
    const l = landedQuote(q, A);
    if (l.landed === null || !known(q.moq) || q.moq <= 0) return null;
    const total = l.landed * q.moq, upfront = known(q.deposit) ? l.base * q.moq * (q.deposit / 100) + (num(q.testing) || 0) : null;
    const months = monthlyDemand > 0 ? q.moq / monthlyDemand : null, half = monthlyDemand * A.downside;
    const soldLow = shelfMonths ? Math.min(q.moq, half * shelfMonths * A.usableShelf) : q.moq;
    return { total, upfront, remaining: upfront === null ? null : total - upfront, months, recoverMonths: months === null ? null : months + (num(q.lead) || 0) / 4.345, unsoldLow: q.moq - soldLow, lossLow: (q.moq - soldLow) * l.landed };
  }
  /** Pull terms from a supplier email and keep the words that support each one. */
  function extractQuote(text) {
    const find = (re) => { const h = text.match(re); return h ? { value: Number(h[1].replace(/,/g, "")), text: h[0].trim() } : null; };
    const prices = [...text.matchAll(/\$\s*([\d,]+(?:\.\d+)?)\s*(?:usd\s*)?(?:per|\/|a|each)\s*(kg|kilo|unit|pack|bag|bottle|box|piece|lb|pound)?/gi)];
    const out = { terms: {}, flags: [] };
    if (prices.length) {
      out.terms.price = { value: Number(prices[0][1].replace(/,/g, "")), text: prices[0][0].trim() };
      if (/kg|kilo|lb|pound/i.test(prices[0][2] || "")) out.flags.push("The price is by weight, not per finished pack.");
      if (prices.length > 1) out.flags.push(`The email has ${prices.length} prices. Check which quantity each one is for.`);
    }
    out.terms.moq = find(/(?:minimum|moq)[^\d$%]{0,40}([\d,]+)/i) || find(/([\d,]+)\s*(?:units?|packs?|bags?|bottles?|pieces?)\s*(?:minimum|moq)/i);
    out.terms.deposit = find(/(\d{1,3})\s*%\s*(?:deposit|up ?front|down|in advance)/i) || find(/deposit[^\d$]{0,15}(\d{1,3})\s*%/i);
    const lead = text.match(/(\d+)(?:\s*(?:to|-)\s*(\d+))?\s*weeks?/i);
    if (lead) { out.terms.lead = { value: Number(lead[2] || lead[1]), text: lead[0] }; if (lead[2]) out.flags.push("The lead time is a range. The longer end is used."); }
    const terms = text.match(/\b(ddp|delivered|fob|exw|ex works|cif)\b/i);
    if (terms) out.terms.terms = { value: /ddp|delivered/i.test(terms[0]) ? "delivered" : "pickup", text: terms[0] };
    if (/\b(cif)\b/i.test(text)) out.flags.push("CIF includes ocean freight but not duty or delivery from the port.");
    if (/€|eur\b|£|gbp|cny|rmb/i.test(text)) out.flags.push("The email mentions another currency.");
    const pack = text.match(/(?:including|includes|with)\s+(?:the\s+)?(?:bags?|bottles?|packaging|pouch(?:es)?)|packaging\s+(?:is\s+)?(?:not included|extra|excluded)/i);
    if (pack) out.terms.packaging = { value: /not included|extra|excluded/i.test(pack[0]) ? "no" : "yes", text: pack[0] };
    Object.keys(out.terms).forEach((k) => out.terms[k] || delete out.terms[k]);
    out.missing = QUOTE_FIELDS.filter(([k]) => !out.terms[k]).map(([, l]) => l);
    return out;
  }

  /* ---------- opportunity score ---------- */
  const CRITERIA = [
    ["savings", "Member savings a year", 12], ["headroom", "Room under the price rule", 14], ["demand", "Evidence of demand", 8], ["frequency", "How often it is bought", 8],
    ["suppliers", "Suppliers found", 8], ["costKnown", "Confidence in the cost", 14], ["simple", "Easy to make", 6], ["light", "Cheap to ship", 10],
    ["shelf", "Shelf life", 4], ["rules", "Light quality and safety rules", 6], ["moq", "Small first order", 5], ["cash", "Low cash at risk", 5]];
  function score(p, weights, A, extra) {
    const c = priceCeiling(p, A), landed = num(p.estCost), price = memberPrice(landed, A);
    const head = c.regular !== null && price !== null ? (c.regular - price) / c.regular : null;
    const target = price !== null && c.regular !== null ? Math.min(price, c.regular) : c.regular;
    const saved = c.club !== null && target !== null ? ((c.club - target) / p.units) * p.yearly : null;
    const v = {
      savings: saved === null ? null : clamp(saved / 120, 0, 1), headroom: head === null ? null : clamp((head + 0.1) / 0.4, 0, 1), demand: p.judge.demand, frequency: clamp(p.yearly / p.units / 12, 0, 1),
      suppliers: clamp((extra?.suppliers || 0) / 4, 0, 1), costKnown: { quote: 1, published: 0.6, estimate: 0.3, none: 0 }[p.costBasis] ?? 0, simple: p.judge.simple, light: clamp(1 - (p.weight - 1) / 5, 0, 1),
      shelf: clamp(p.shelfMonths / 24, 0, 1), rules: p.judge.rules, moq: extra?.moq ? clamp(1 - (extra.moq - 500) / 6000, 0, 1) : null, cash: extra?.moq && landed !== null ? clamp(1 - (extra.moq * landed) / 60000, 0, 1) : null };
    let got = 0, max = 0, blank = 0, all = 0;
    CRITERIA.forEach(([k]) => { const w = Math.max(0, Number(weights[k]) || 0); all += w; if (v[k] === null) { blank += w; return; } got += w * v[k]; max += w; });
    /* Unknown inputs count as zero in the total, so thin evidence can never raise a rank. */
    const total = all ? (got / all) * 100 : 0;
    const proven = (known(p.estCost) ? (p.costBasis === "quote" ? 1 : 0.4) : 0) * 0.5 + (benchmarkStatus(p.club, A.today, A.maxAge).ok ? 0.3 : 0.1) + ((extra?.suppliers || 0) >= 3 ? 0.2 : 0.1);
    return { total, values: v, unknown: all ? blank / all : 1, confidence: !known(p.estCost) ? "Low" : proven >= 0.75 ? "High" : proven >= 0.45 ? "Medium" : "Low", saved, headroom: head };
  }

  /* ---------- shipping and a member's box ---------- */
  function postage(weight, A) {
    if (!(weight > 0)) return 0;
    const [a, b, c] = A.postRates; // 1 lb, 5 lb, 10 lb
    const raw = weight <= 1 ? a : weight <= 5 ? a + ((weight - 1) * (b - a)) / 4 : b + ((weight - 5) * (c - b)) / 5;
    return raw * (1 - A.postDiscount);
  }
  const shippingCharge = (subtotal, hasShake, A) => (subtotal <= 0 || subtotal >= A.freeShip ? 0 : hasShake ? A.shipFeeShake : A.shipFee);
  /** Real cost to pick, pack, and take payment. Order costs and item costs are kept apart. */
  const fulfillCost = (items, subtotal, A) => (items <= 0 ? 0 : A.pickOrder + A.pickItem * items + A.payFixed + A.payRate * subtotal);
  function basket(lines, A) {
    const n = sum(lines.map((l) => l.qty)), subtotal = sum(lines.map((l) => l.price * l.qty)), club = sum(lines.map((l) => l.club * l.qty)), weight = sum(lines.map((l) => l.weight * l.qty));
    const ship = shippingCharge(subtotal, lines.some((l) => l.shake && l.qty > 0), A), post = n ? postage(weight, A) : 0;
    const recovered = A.fulfillPerPack * n, spent = fulfillCost(n, subtotal + ship, A);
    return { n, subtotal, club, weight, ship, delivered: subtotal + ship, saves: club - subtotal - ship, shelfSaves: club - subtotal, postage: post, fulfillGap: recovered - spent, net: ship - post + recovered - spent };
  }

  /* ---------- membership economics ---------- */
  /** One member, one year. The 10% handling fee is matched to the costs it covers, so it adds no profit. */
  function memberYear(box, orders, A) {
    return { orders, shipNet: (box.ship - box.postage) * orders, fulfillNet: box.fulfillGap * orders, service: -A.service, operating: box.net * orders - A.service, saves: box.saves * orders };
  }
  function twoYear(box, orders, fee, A) {
    const y = memberYear(box, orders, A), keep = 1 - A.refund;
    const first = fee * keep - A.cac + y.operating * (1 - A.refund / 2), second = keep * A.renew * (A.renewFee + y.operating);
    return { first, second, total: first + second, year: y };
  }
  function cohort(box, orders, A, months) {
    const rows = [], joined = []; let founding = A.foundingLeft, cash = 0;
    const y = memberYear(box, orders, A);
    for (let i = 0; i < months; i++) {
      const j = A.joins, f = Math.min(founding, j); founding -= f; joined.push({ f, s: j - f });
      const gross = f * A.foundingFee + (j - f) * A.standardFee, refunds = gross * A.refund;
      const r = i >= 12 ? joined[i - 12] : null, renewers = r ? (r.f + r.s) * (1 - A.refund) * A.renew : 0, renewal = renewers * A.renewFee;
      let active = 0; joined.forEach((c, k) => { const age = i - k, n = (c.f + c.s) * (1 - A.refund); active += age < 12 ? n : n * A.renew; });
      const operating = (active * y.operating) / 12, acquisition = -j * A.cac, contribution = gross - refunds + renewal + operating + acquisition;
      cash += contribution; rows.push({ month: i + 1, founding: f, standard: j - f, gross, refunds, renewal, operating, acquisition, contribution, cash, active, orders: (active * orders) / 12 });
    }
    const t = (k) => sum(rows.map((r) => r[k]));
    const gross = t("gross") + t("renewal"), net = gross - t("refunds"), contribution = t("contribution");
    return { rows, gross, net, contribution, profit: known(A.overhead) ? contribution - A.overhead * months : null, low: Math.min(...rows.map((r) => r.cash)) };
  }
  const SCENARIOS = { conservative: { renew: 0.55, cac: 80, refund: 0.15, postDiscount: 0 }, base: {}, optimistic: { renew: 0.85, cac: 35, refund: 0.04, postDiscount: 0.3 } };
  /** Change one input at a time and see what moves the two-year value of a member. */
  function sensitivity(lines, orders, fee, A) {
    const val = (o, n = orders, k = 1, dc = 0) => { const X = { ...A, ...o }; const b = basket(lines.map((l) => ({ ...l, qty: l.qty * k, price: l.price + dc })), X); return twoYear(b, n, fee, X).total; };
    const base = val({}), pct = (v) => Math.round(v * 100) + "%";
    const T = [["Members who renew", val({ renew: A.renew * 0.8 }), val({ renew: Math.min(1, A.renew * 1.2) }), `${pct(A.renew * 0.8)} to ${pct(Math.min(1, A.renew * 1.2))}`],
      ["Cost to win a member", val({ cac: A.cac * 1.5 }), val({ cac: A.cac * 0.5 }), `$${Math.round(A.cac * 0.5)} to $${Math.round(A.cac * 1.5)}`],
      ["Orders a year", val({}, orders * 1.25), val({}, orders * 0.75), `${+(orders * 0.75).toFixed(1)} to ${+(orders * 1.25).toFixed(1)}`],
      ["Postage", val({ postRates: A.postRates.map((r) => r * 1.2) }), val({ postRates: A.postRates.map((r) => r * 0.7) }), "30% lower to 20% higher"],
      ["Free shipping minimum", val({ freeShip: 35 }), val({ freeShip: 75 }), "$35 to $75"],
      ["Refunds on the first fee", val({ refund: Math.min(1, A.refund * 2) }), val({ refund: A.refund / 2 }), `${pct(A.refund / 2)} to ${pct(Math.min(1, A.refund * 2))}`],
      ["Items in each box", val({}, orders, 1.5), val({}, orders, 0.5), "half to 1.5 times"]];
    return { base, rows: T.map(([name, a, b, range]) => ({ name, low: Math.min(a, b), high: Math.max(a, b), range, swing: Math.abs(a - b) })).sort((x, y) => y.swing - x.swing) };
  }
  /** How many joins or renewals could be lost before a higher shipping minimum stops paying. */
  function thresholdTest(lines, orders, fee, A, next) {
    const now = twoYear(basket(lines, A), orders, fee, A), B = { ...A, freeShip: next }, then = twoYear(basket(lines, B), orders, fee, B);
    const gain = then.total - now.total;
    const joinDrop = gain <= 0 ? 0 : now.total <= 0 ? null : 1 - now.total / then.total;
    let renewAt = null;
    if (gain > 0) { const per = then.second / (A.renew || 1); renewAt = per > 0 ? Math.max(0, A.renew - gain / per) : null; }
    return { now, then, gain, joinDrop, renewAt, memberCost: (now.year.saves - then.year.saves) };
  }

  /* ---------- inventory ---------- */
  const cdf = (z) => { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-z * z) / 2); return z >= 0 ? (1 + e) / 2 : (1 - e) / 2; };
  function inventory(item, monthly, incoming, A) {
    const daily = monthly / 30.4, lead = num(item.leadDays) ?? 0, free = item.onHand - item.committed;
    const sd = daily * A.demandVar * Math.sqrt(Math.max(lead, 1) * 7), safety = A.serviceZ * sd, reorder = daily * lead + safety;
    const due = sum(incoming.filter((p) => p.inDays <= lead).map((p) => p.qty)), all = sum(incoming.map((p) => p.qty));
    const cover = daily > 0 ? free / daily : Infinity;
    const risk = daily > 0 ? (sd > 0 ? 1 - cdf((free + due - daily * lead) / sd) : free + due < daily * lead ? 1 : 0) : 0;
    const life = known(item.shelfDays) ? item.shelfDays : null, spoil = life === null ? null : Math.max(0, free + all - daily * life * A.usableShelf);
    return { daily, free, safety, reorder, cover, incoming: all, projected: free + due - daily * lead, risk, spoil, cash: (free + all) * (num(item.cost) || 0), status: free < 0 ? "Oversold" : free + due <= reorder ? "Reorder" : cover > A.maxCoverDays ? "Too much" : "Healthy" };
  }

  /* ---------- growth and capacity ---------- */
  function capacity(members, orders, box, A) {
    const perDay = (members * orders) / 365, contacts = perDay * (A.contactsPer100 / 100);
    return { perDay, perMonth: (members * orders) / 12, items: perDay * box.n, use: perDay / A.shipCapacity, contacts, supportUse: contacts / A.supportCapacity, postage: box.postage * members * orders, over: perDay > A.shipCapacity || contacts > A.supportCapacity };
  }
  function abTest(t) {
    const { av, aj, bv, bj } = t, bad = (m) => ({ ok: false, message: m });
    if (![av, aj, bv, bj].every(known)) return bad("Fill in all four numbers.");
    if (av <= 0 || bv <= 0) return bad("Each version needs at least one visitor.");
    if (aj < 0 || bj < 0 || aj > av || bj > bv) return bad("Joins must be between zero and the number of visitors.");
    const p = aj / av, q = bj / bv, diff = q - p, pool = (aj + bj) / (av + bv);
    const se0 = Math.sqrt(pool * (1 - pool) * (1 / av + 1 / bv)), pv = se0 > 0 ? 2 * (1 - cdf(Math.abs(diff) / se0)) : 1;
    /* Newcombe interval for a difference in rates. It behaves well with small and zero counts. */
    const z = 1.96, W = (k, n) => { const r = k / n, d = 1 + (z * z) / n, c = (r + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((r * (1 - r)) / n + (z * z) / (4 * n * n))) / d; return [c - h, c + h]; };
    const [l1, u1] = W(aj, av), [l2, u2] = W(bj, bv);
    const lo = diff - Math.sqrt((q - l2) ** 2 + (u1 - p) ** 2), hi = diff + Math.sqrt((u2 - q) ** 2 + (p - l1) ** 2);
    return { ok: true, p, q, diff, relative: p > 0 ? diff / p : null, lo, hi, pv, small: Math.min(aj, bj, av - aj, bv - bj) < 10 };
  }
  /** Visitors needed in each group: 5% false alarm rate, 80% chance to see the effect. */
  function sampleSize(rate, lift) {
    const q = rate * (1 + lift);
    if (!(rate > 0 && rate < 1 && q > 0 && q < 1 && lift !== 0)) return null;
    return Math.ceil(((1.96 + 0.8416) ** 2 * (rate * (1 - rate) + q * (1 - q))) / (q - rate) ** 2);
  }

  /* ---------- order files ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", quoted = false; const s = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const first = s.split("\n")[0] || "", sep = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? "\t" : ",";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"') quoted = true; else if (c === sep) { row.push(cell.trim()); cell = ""; }
      else if (c === "\n") { row.push(cell.trim()); if (row.some((x) => x)) rows.push(row); row = []; cell = ""; } else cell += c;
    }
    row.push(cell.trim()); if (row.some((x) => x)) rows.push(row);
    return rows;
  }
  const NAMES = { id: /^(order( id| number| no)?|name|#)$/i, item: /^(item|sku|product|lineitem (name|sku))$/i, stock: /^(stock|on hand|stock at order)$/i, supplier: /^(supplier|vendor)$/i, placed: /^(placed|created( at)?|order date|paid at)$/i, packed: /^(packed( at)?)$/i, shipped: /^(shipped( at)?|fulfilled at|ship date)$/i, delivered: /^(delivered( at)?|delivery date)$/i };
  function readOrders(text) {
    const rows = parseCSV(text), problems = [], orders = [], seen = new Set();
    if (rows.length < 2) return { orders, problems: ["Add a header row and at least one order."] };
    const col = {}; rows[0].forEach((h, i) => Object.entries(NAMES).forEach(([k, re]) => { if (col[k] === undefined && re.test(h)) col[k] = i; }));
    if (col.id === undefined || col.placed === undefined) return { orders, problems: ["The header needs at least an order column and a placed date column."] };
    rows.slice(1).forEach((r, i) => {
      const line = i + 2, get = (k) => (col[k] === undefined ? "" : r[col[k]] || ""), id = get("id"), key = id + "|" + get("item");
      if (!id) return void problems.push(`Line ${line}: no order number. Skipped.`);
      if (seen.has(key)) return void problems.push(`Line ${line}: order ${id} is a duplicate. Skipped.`);
      const o = { id, item: get("item") || "Not given", supplier: get("supplier") || null, stock: known(get("stock")) ? Number(get("stock")) : null };
      for (const k of ["placed", "packed", "shipped", "delivered"]) { const raw = get(k); o[k] = toDay(raw); if (raw && o[k] === null) return void problems.push(`Line ${line}: "${raw}" is not a date I can read. Skipped.`); }
      if (o.placed === null) return void problems.push(`Line ${line}: order ${id} has no placed date. Skipped.`);
      const seq = [o.placed, o.packed, o.shipped, o.delivered].filter((x) => x !== null);
      if (seq.some((x, n) => n && x < seq[n - 1])) return void problems.push(`Line ${line}: order ${id} has dates out of order. Skipped.`);
      seen.add(key); orders.push(o);
    });
    return { orders, problems };
  }
  const STAGES = { pack: "Waiting to be packed", hand: "Waiting for the carrier", transit: "In transit" };
  function findExceptions(orders, limits, refDay) {
    const list = [];
    orders.filter((o) => o.placed <= refDay).forEach((o) => {
      const check = (stage, a, b, limit) => { if (a === null) return; const days = businessDays(a, b === null ? refDay : Math.min(b, refDay)); if (days > limit) list.push({ id: o.id, item: o.item, supplier: o.supplier, stage, days, limit, open: b === null || b > refDay, confirmed: stage === "pack" && o.stock === 0 ? "Stock was zero when the order was placed." : null }); };
      check("pack", o.placed, o.packed, limits.pack); check("hand", o.packed, o.shipped, limits.hand); check("transit", o.shipped, o.delivered, limits.transit);
    });
    const count = (k) => { const m = {}; list.forEach((x) => { const v = x[k]; if (v) m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    return { list, open: list.filter((x) => x.open), past: list.filter((x) => !x.open), byStage: count("stage"), byItem: count("item"), affected: new Set(list.map((x) => x.id)).size, late: sum(list.map((x) => x.days - x.limit)) };
  }

  /* ---------- customer messages ---------- */
  const TOPICS = [
    ["safety", "Possible safety report", /\b(allerg\w*|hospital|rash|vomit\w*|swelling|breath\w*|sick|ill|stomach|cramps?|recall\w*|expired|spoiled|mold\w*|smells? (?:bad|off))\b/i, 0],
    ["billing", "Billing or refund", /\b(refunds?|money back|charged?|billing|invoice|double charge\w*)\b/i, 1],
    ["cancel", "Cancellation", /\b(cancel\w*|unsubscribe|stop (?:my|the) (?:subscription|membership))\b/i, 1],
    ["delivery", "Delivery", /\b(track\w*|where is|not arrived|never (?:received|arrived|came)|late|delay\w*|missing|lost)\b/i, 2],
    ["product", "Product quality or taste", /\b(clump\w*|mix\w*|thick|foam\w*|dissolv\w*|texture|taste\w*|flavou?r\w*|sweet|leak\w*)\b/i, 3]];
  function triage(text) {
    const hits = TOPICS.map(([k, label, re, rank]) => { const m = text.match(re); return m ? { k, label, rank, words: m[0] } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank);
    return { issues: hits, urgent: hits.some((h) => h.k === "safety"), urgency: !hits.length ? "Low" : hits[0].rank === 0 ? "Now" : hits[0].rank === 1 ? "Today" : hits[0].rank === 2 ? "Today" : "This week" };
  }
  /** Phrases a draft must not contain, because they promise something nobody has approved. */
  const promises = (t) => (String(t).match(/\b(we will refund|you will (?:be refunded|receive a (?:refund|replacement))|we(?:'ll| will) (?:send|ship) (?:you )?a (?:new|replacement)|guarantee\w*|will arrive (?:by|on)|is safe for you|will cure)\b/gi) || []);

  /* ---------- approvals ---------- */
  function approvalGates(p, q, ctx) {
    const A = ctx.A, c = priceCeiling(p, A), b = benchmarkStatus(p.club, A.today, A.maxAge), l = q ? landedQuote(q, A) : null, price = l ? memberPrice(l.landed, A) : null, cash = q ? quoteCash(q, ctx.demand, p.shelfMonths, A) : null;
    const eta = q && known(q.lead) ? toDay(A.today) + q.lead * 7 + 14 : null, launch = toDay(p.launch);
    return [
      { k: "benchmark", label: "Price comparison is fresh and like for like", ok: b.ok, why: b.why },
      { k: "quote", label: "Supplier quote is complete and checked by a person", ok: !!(q && q.verified && !q.example && !l.missing.length), why: !q ? "No quote is chosen." : q.example ? "This is an example quote." : l.missing.length ? "Missing: " + l.missing.join(", ") + "." : q.verified ? "Every term is confirmed." : "Nobody has confirmed the terms." },
      { k: "economics", label: "Price passes the rule", ok: price !== null && c.regular !== null && price <= c.regular + 0.005, why: price === null || c.regular === null ? "Not enough data to price it." : `Members would pay $${price.toFixed(2)}. The most allowed is $${c.regular.toFixed(2)}.` },
      { k: "quality", label: "Quality documents are on file", ok: !!(p.checks.quality || "").trim(), why: p.checks.quality || "Nothing is recorded." },
      { k: "testing", label: "Samples and lab tests passed", ok: !!(p.checks.testing || "").trim(), why: p.checks.testing || "Nothing is recorded." },
      { k: "dates", label: "Stock can arrive before launch", ok: eta !== null && launch !== null && eta <= launch, why: eta === null ? "The lead time is not known." : launch === null ? "Set a launch date." : `Earliest arrival is ${isoDay(eta)}. Launch is ${p.launch}.` },
      { k: "exposure", label: `First order covers ${A.maxCoverMonths} months or less`, ok: !!(cash && cash.months !== null && cash.months <= A.maxCoverMonths), why: cash && cash.months !== null ? `It covers ${cash.months.toFixed(1)} months of expected demand.` : "Not enough data." }];
  }
  /** If any of these inputs change, an earlier approval no longer stands. */
  function fingerprint(p, q, ctx) {
    const c = p.club || {}, r = p.brand || {}, k = q || {};
    return JSON.stringify([p.units, c.price, c.units, c.date, c.matched, r.price, r.units, p.launch, p.checks.quality, p.checks.testing, k.id, k.price, k.moq, k.deposit, k.lead, k.terms, k.freight, k.duty, k.packaging, k.packCost, k.testing, k.fx, k.verified, ctx.A.handling, ctx.A.fulfillPerPack, ctx.A.belowClub, ctx.A.belowBrand, Math.round(ctx.demand)]);
  }
  function approvalState(p, q, ctx) {
    const gates = approvalGates(p, q, ctx), ready = gates.every((g) => g.ok), a = p.approval;
    if (a && a.print !== fingerprint(p, q, ctx)) return { gates, ready, status: "Back in review", why: "Something changed after it was approved." };
    if (a && ready) return { gates, ready, status: "Approved", why: `Approved by ${a.by} on ${a.on}.` };
    if (a) return { gates, ready, status: "Back in review", why: "A requirement no longer passes." };
    return { gates, ready, status: ready ? "Ready for a decision" : "In research", why: ready ? "Every requirement passes. A person must still approve it." : `${gates.filter((g) => !g.ok).length} requirements are open.` };
  }

  return { known, num, sum, toDay, isoDay, businessDays, scaled, benchmarkStatus, priceCeiling, memberPrice, landedCeiling, landedQuote, quoteCash, extractQuote, CRITERIA, score, postage, shippingCharge, fulfillCost, basket, memberYear, twoYear, cohort, SCENARIOS, sensitivity, thresholdTest, inventory, capacity, abTest, sampleSize, parseCSV, readOrders, STAGES, findExceptions, triage, promises, approvalGates, fingerprint, approvalState };
});
