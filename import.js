/*
 * Reads exported files and turns them into the numbers the model needs. Files are read in the browser and are never sent anywhere.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Import = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function parse(text) { const rows = [[""]]; let q = false; const s = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"); for (let i = 0; i < s.length; i++) { const c = s[i], r = rows[rows.length - 1]; if (q) { if (c === '"') { if (s[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else q = false; } else r[r.length - 1] += c; } else if (c === '"') q = true; else if (c === ",") r.push(""); else if (c === "\n") rows.push([""]); else r[r.length - 1] += c; } return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean)); }
  const num = (v) => { const t = String(v ?? "").replace(/[$,%\s]/g, ""); return t !== "" && Number.isFinite(Number(t)) ? Number(t) : null; }, time = (v) => { const d = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v) || (() => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v); return m && [0, m[3], m[1], m[2]]; })(); return d ? Date.UTC(+d[1], d[2] - 1, +d[3]) / 864e5 : null; }, yes = (v) => /^(y|yes|true|1)$/i.test(v), no = (v) => /^(n|no|false|0)$/i.test(v);
  const KINDS = {
    orders: { name: "Orders", need: ["member", "date", "total"], cols: "order, member, date, total" }, members: { name: "Members", need: ["joined"], cols: "member, joined, renewed, refunded" }, marketing: { name: "Marketing", need: ["channel", "spend", "newMembers"], cols: "channel, spend, new members" },
    quotes: { name: "Supplier quotes", need: ["product", "supplier", "price"], cols: "product, supplier, price, minimum, lead weeks, deposit" }, inventory: { name: "Inventory", need: ["product", "onHand"], cols: "product, on hand, monthly sales, unit cost" }, costs: { name: "Costs", need: ["month", "category", "amount"], cols: "month, category, amount" }
  };
  const COL = { member: /^(member|customer)/i, date: /^(order.?)?(date|placed|created)/i, total: /^(order.?)?(total|subtotal)/i, joined: /^(joined|join.?date|signed)/i, renewed: /^renew/i, refunded: /^refund/i, channel: /^(channel|campaign|source)/i, spend: /^(spend|spent|ad.?spend)/i, newMembers: /^(new.?members|sign.?ups|conversions|members.?won)/i, product: /^(product|item|sku)/i, supplier: /^(supplier|maker|vendor)/i, price: /^(price|unit.?price)/i, moq: /^(moq|minimum)/i, lead: /^lead/i, deposit: /^deposit/i, onHand: /^(on.?hand|stock|quantity)/i, sales: /^(monthly.?sales|sold)/i, unitCost: /^(unit.?cost|cost)/i, month: /^(month|period)/i, category: /^(category|account|type)/i, amount: /^(amount|cost|total)/i };
  /** Read one file. Gives back what kind it is, what it found, and any lines it could not use. */
  function read(text) {
    const rows = parse(text), head = rows[0] || [], at = {}, bad = []; if (rows.length < 2) return { error: "This file has no rows." };
    Object.entries(COL).forEach(([k, re]) => { const i = head.findIndex((h) => re.test(h)); if (i >= 0) at[k] = i; });
    const kind = ["marketing", "quotes", "inventory", "costs", "orders", "members"].find((k) => KINDS[k].need.every((n) => at[n] !== undefined)); if (!kind) return { error: "The column names were not recognized." };
    const L = rows.slice(1).map((r, i) => ({ line: i + 2, g: (k) => (at[k] === undefined ? "" : r[at[k]] || "") })), found = [], put = (key, label, value, unit) => { if (Number.isFinite(value)) found.push({ key, label, value, unit }); }, skip = (r) => bad.push(r.line), out = { kind, found, bad, rows: L.length };
    if (kind === "orders") {
      const O = L.map((r) => ({ m: r.g("member"), d: time(r.g("date")), t: num(r.g("total")), line: r.line })).filter((o) => (o.m && o.d !== null && o.t !== null ? true : (skip(o), false))); if (!O.length) return { error: "No usable orders were found." };
      const lo = Math.min(...O.map((o) => o.d)), hi = Math.max(...O.map((o) => o.d)), days = hi - lo + 1, per = {}; O.forEach((o) => (per[o.d] = (per[o.d] || 0) + 1)); out.buyers = new Set(O.map((o) => o.m)).size; out.perYear = days >= 28 ? (O.length * 365) / days : null;
      if (days >= 28) { put("orders", "Orders a member places a year", out.perYear / out.buyers, ""); put("peak", "Busiest day, compared with average", Math.max(...Object.values(per)) / (O.length / days), "x"); } else out.note = "It covers under four weeks, so yearly orders were left alone.";
      put("small", "Orders under $50", O.filter((o) => o.t < 50).length / O.length, "%"); out.note = out.note || "Members with no orders are not in this file, so add the member file too.";
    }
    if (kind === "members") {
      const M = L.map((r) => ({ d: time(r.g("joined")), r: r.g("renewed"), f: r.g("refunded"), line: r.line })).filter((m) => (m.d !== null ? true : (skip(m), false))); if (!M.length) return { error: "No usable members were found." };
      const hi = Math.max(...M.map((m) => m.d)), lo = Math.min(...M.map((m) => m.d)), gone = (m) => yes(m.f) || no(m.r), due = M.filter((m) => yes(m.r) || no(m.r)), old = M.filter((m) => yes(m.f) || no(m.f)); put("members", "Active members", M.filter((m) => !gone(m)).length, ""); put("joins", "New members a month", M.length / Math.max(1, (hi - lo + 1) / 30.42), "");
      if (due.length) put("renew", "Members who renew", due.filter((m) => yes(m.r)).length / due.length, "%"); if (old.length) put("refund", "First-year refunds", old.filter((m) => yes(m.f)).length / old.length, "%");
    }
    if (kind === "marketing") {
      const by = {}; L.forEach((r) => { const c = r.g("channel").toLowerCase(), s = num(r.g("spend")), n = num(r.g("newMembers")); if (!c || s === null || n === null) return skip(r); const k = /refer|friend/.test(c) ? "refer" : /partner|creator|gym|influenc|affiliate/.test(c) ? "partners" : "ads"; by[k] = by[k] || [0, 0]; by[k][0] += s; by[k][1] += n; });
      Object.entries({ ads: "Paid ads", partners: "Partners", refer: "Referrals" }).forEach(([k, l]) => by[k] && by[k][1] > 0 && put(k === "ads" ? "cac" : k, `${l}: cost for each new member`, by[k][0] / by[k][1], "$"));
    }
    if (kind === "costs") {
      const by = { fixed: 0, support: 0 }, ms = new Set(), left = new Set(); L.forEach((r) => { const a = num(r.g("amount")), c = r.g("category").toLowerCase(), m = r.g("month"); if (a === null || !c || !m) return skip(r); ms.add(m); if (/support|service/.test(c)) by.support += a; else if (/ship|postage|freight|ads|marketing|inventory|product|refund/.test(c)) left.add(r.g("category")); else by.fixed += a; });
      const n = Math.max(1, ms.size); put("fixed", "Fixed costs a month", by.fixed / n, "$"); if (by.support) put("supportMonth", "Support cost a month", by.support / n, "$"); if (left.size) out.note = `Left out of fixed costs: ${[...left].join(", ")}.`;
    }
    if (kind === "quotes") { out.quotes = L.map((r) => ({ product: r.g("product"), supplier: r.g("supplier"), price: num(r.g("price")), moq: num(r.g("moq")), lead: num(r.g("lead")), deposit: num(r.g("deposit")), line: r.line })).filter((q) => (q.product && q.supplier && q.price > 0 ? true : (skip(q), false))); if (!out.quotes.length) return { error: "No usable quotes were found." }; }
    if (kind === "inventory") { out.stock = L.map((r) => ({ product: r.g("product"), onHand: num(r.g("onHand")), monthly: num(r.g("sales")), cost: num(r.g("unitCost")), line: r.line })).filter((q) => (q.product && q.onHand !== null ? true : (skip(q), false))); if (!out.stock.length) return { error: "No usable stock lines were found." }; }
    return out;
  }
  /** Files read together fix each other: orders per member needs the full member count, and support cost is per member. */
  function join(files, now) {
    const get = (k) => files.flatMap((f) => f.found || []).find((x) => x.key === k)?.value, members = get("members") ?? now.members, set = {}; files.forEach((f) => (f.found || []).forEach((x) => (set[x.key] = { value: x.value, label: x.label, unit: x.unit, file: f.file })));
    const o = files.find((f) => f.kind === "orders" && f.perYear); if (o && get("members")) set.orders.value = o.perYear / Math.max(members, o.buyers);
    if (set.supportMonth) { set.service = { value: (set.supportMonth.value * 12) / Math.max(1, members), label: "Support cost a member a year", unit: "$", file: set.supportMonth.file }; delete set.supportMonth; }
    return set;
  }
  /* Made-up files that show the shape. */
  function samples() {
    const line = (a) => a.join(","), d = (n) => new Date(Date.UTC(2026, 9, 1) + n * 864e5).toISOString().slice(0, 10), orders = ["order,member,date,total"], members = ["member,joined,renewed,refunded"]; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4800; i++) members.push(line([`M${i}`, new Date(Date.UTC(2026, 1, 1) + Math.floor(r() * 330) * 864e5).toISOString().slice(0, 10), i < 700 ? (r() < 0.7 ? "yes" : "no") : "", r() < 0.06 ? "yes" : "no"]));
    for (let i = 0; i < 3900; i++) orders.push(line([`O${i}`, `M${Math.floor(r() * 4800)}`, d(Math.floor(r() * 90)), (18 + r() * 90).toFixed(2)]));
    return { "sample-orders.csv": orders.join("\n"), "sample-members.csv": members.join("\n"), "sample-marketing.csv": "channel,spend,new members\nInstagram ads,18000,290\nSearch ads,9000,170\nCreator partners,2400,96\nReferral program,1500,70", "sample-quotes.csv": "product,supplier,price,minimum,lead weeks,deposit\nCollagen powder,Sample Maker One,8.60,2000,9,40\nCollagen powder,Sample Maker Two,8.10,5000,12,30", "sample-inventory.csv": "product,on hand,monthly sales,unit cost\nFuel Protein Powder,2100,1750,18.10", "sample-costs.csv": "month,category,amount\n2026-10,Salaries,92000\n2026-10,Rent,14000\n2026-10,Software,9000\n2026-10,Support,2300\n2026-10,Shipping,21000\n2026-11,Salaries,96000\n2026-11,Rent,14000\n2026-11,Software,9500\n2026-11,Support,2500\n2026-11,Shipping,24000" };
  }
  return { parse, read, join, samples, KINDS };
});
