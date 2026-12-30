// Run with: node --test tests/core.test.js
const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../core.js");
const near = (a, b, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} is not close to ${b}`);
const A = { today: "2026-12-29", maxAge: 60, belowClub: 0.15, belowBrand: 0.4, handling: 0.1, fulfillPerPack: 3, intent: 0.3, deposit: 0.3, downside: 0.5, usableShelf: 0.7, postRates: [8.74, 13.48, 16.76], postDiscount: 0, freeShip: 50, shipFee: 7.49, shipFeeShake: 9.99, pickOrder: 1.5, pickItem: 0.5, payFixed: 0.3, payRate: 0.029, service: 6, refund: 0.08, cac: 50, renew: 0.7, renewFee: 149, foundingFee: 49, standardFee: 99, foundingLeft: 1500, joins: 1000, overhead: null, demandVar: 0.3, serviceZ: 1.65, maxCoverDays: 120, maxCoverMonths: 4, contactsPer100: 5, shipCapacity: 500, supportCapacity: 60 };
const P = () => ({ units: 30, yearly: 365, weight: 1.6, shelfMonths: 24, estCost: 8.82, costBasis: "estimate", judge: { demand: 0.6, simple: 0.7, rules: 0.5 }, launch: "2027-06-01", want: { asked: 100, yes: 60, held: 600 }, docs: Object.fromEntries(Object.keys(C.DOCS).map((k) => [k, { ref: "file-" + k, by: "Sam", on: "2026-12-20", pass: true }])), club: { price: 29.99, units: 34, date: "2026-12-20", matched: true }, promo: { price: 22.99, units: 34, date: "2026-12-20" }, brand: { price: 1.14, units: 1, date: "2026-12-20", matched: true } });
const Q = () => ({ id: "q1", price: 9, moq: 1500, packaging: "yes", terms: "delivered", deposit: 50, lead: 10, testing: 600, fx: 1, verified: true, example: false });
const ctx = { A, demand: 600 };

test("competitor prices are scaled to the planned pack", () => {
  near(C.scaled({ price: 29.99, units: 34 }, 30), 26.46); assert.equal(C.scaled({ price: 0, units: 34 }, 30), null); assert.equal(C.scaled({ price: 5, units: 0 }, 30), null); assert.equal(C.scaled(null, 30), null);
});
test("price ceiling uses the stricter of the two rules, and promotions lower it", () => {
  const c = C.priceCeiling(P(), A); near(c.regular, 1.14 * 30 * 0.6); near(c.duringPromo, (22.99 / 34) * 30 * 0.85);
  const p = P(); p.club = null; p.brand = null; assert.equal(C.priceCeiling(p, A).regular, null);
});
test("member price and supplier ceiling are inverses", () => { const l = C.landedCeiling(20.52, A); near(C.memberPrice(l, A), 20.52, 1e-9); });
test("published protein powder cost reproduces the published price", () => near(C.memberPrice(14.88 + 2 + 1 + 0.45, A), 23.46));
test("stale or unmatched prices are never validated", () => {
  const b = P().club; assert.equal(C.benchmarkStatus(b, A.today, 60).label, "Validated"); assert.equal(C.benchmarkStatus({ ...b, matched: false }, A.today, 60).label, "Provisional");
  assert.equal(C.benchmarkStatus({ ...b, date: "2026-07-19" }, A.today, 60).label, "Stale"); assert.equal(C.benchmarkStatus({ ...b, price: 0 }, A.today, 60).label, "Missing");
});
test("a missing quote field is flagged and is not zero", () => {
  assert.deepEqual(C.landedQuote(Q(), A).missing, []); assert.ok(C.landedQuote({ ...Q(), deposit: null }, A).missing.includes("deposit")); assert.ok(!C.landedQuote({ ...Q(), deposit: 0 }, A).missing.includes("deposit"));
  assert.equal(C.landedQuote({ ...Q(), price: null }, A).landed, null); assert.ok(C.landedQuote({ ...Q(), terms: "pickup" }, A).missing.includes("freight cost"));
});
test("quotes are brought to a landed cost", () => near(C.landedQuote({ ...Q(), terms: "pickup", freight: 0.5, duty: 10 }, A).landed, 9 + 0.5 + 0.9 + 0.4));
test("cash needs and downside", () => { const k = C.quoteCash(Q(), 600, 24, A); near(k.total, 9.4 * 1500); near(k.upfront, 9 * 1500 * 0.5 + 600); near(k.months, 2.5); assert.equal(k.unsoldLow, 0); assert.ok(C.quoteCash(Q(), 50, 12, A).unsoldLow > 0); assert.equal(C.quoteCash({ ...Q(), moq: null }, 600, 24, A), null); });
test("email reading keeps the supporting words and flags doubt", () => {
  const r = C.extractQuote("We can offer $9.25 per bag. Our minimum is 2,000 bags with a 40% deposit. Lead time is 8 to 10 weeks, FOB Los Angeles.");
  assert.equal(r.terms.price.value, 9.25); assert.equal(r.terms.moq.value, 2000); assert.equal(r.terms.deposit.value, 40); assert.equal(r.terms.lead.value, 10); assert.equal(r.terms.terms.value, "pickup"); assert.match(r.terms.price.text, /9\.25/); assert.ok(r.missing.includes("whether packaging is included")); assert.ok(r.flags.length);
  assert.ok(C.extractQuote("Price is $6.50 per kg").flags.some((f) => /weight/.test(f))); assert.deepEqual(C.extractQuote("hello").terms, {});
});
test("unknown inputs never raise a score", () => {
  const w = Object.fromEntries(C.CRITERIA.map(([k, , v]) => [k, v])), full = C.score(P(), w, A, { suppliers: 3, moq: 1500 }), p = P(); p.estCost = null; p.costBasis = "none";
  const thin = C.score(p, w, A, { suppliers: 3, moq: 1500 }); assert.ok(thin.total < full.total); assert.ok(thin.unknown > 0); assert.equal(thin.confidence, "Low"); assert.ok(C.score(P(), {}, A, {}).total === 0);
});
test("shipping rules match Aonic's published policy", () => { assert.equal(C.shippingCharge(49.99, false, A), 7.49); assert.equal(C.shippingCharge(49.99, true, A), 9.99); assert.equal(C.shippingCharge(50, true, A), 0); assert.equal(C.shippingCharge(0, false, A), 0); });
test("order costs and item costs are not divided the same way", () => {
  const one = C.fulfillCost(1, 23.46, A), four = C.fulfillCost(4, 93.84, A); near(one, 2.98); assert.ok(four < one * 4); near(four - A.payFixed - A.payRate * 93.84, 1.5 + 2);
});
test("a box can win on the shelf and lose after shipping", () => { const b = C.basket([{ price: 13.12, club: 14.39, weight: 2.3, qty: 1 }], A); assert.ok(b.shelfSaves > 0); assert.ok(b.saves < 0); });
test("the handling fee adds no profit", () => { const b = C.basket([{ price: 23.46, club: 28.52, weight: 2.5, qty: 1 }], A); near(b.net, 7.49 - C.postage(2.5, A) + 3 - C.fulfillCost(1, 30.95, A)); });
test("cohorts: refunds, renewals, and unknown overhead", () => {
  const box = C.basket([{ price: 23.46, club: 28.52, weight: 2.5, qty: 2 }], A), r = C.cohort(box, 12, A, 24);
  near(r.rows[0].gross, 1000 * 49); near(r.rows[1].gross, 500 * 49 + 500 * 99); near(r.rows[0].refunds, 49000 * 0.08); assert.equal(r.rows[11].renewal, 0); near(r.rows[12].renewal, 1000 * 0.92 * 0.7 * 149); assert.equal(r.profit, null); near(C.cohort(box, 12, { ...A, overhead: 100 }, 24).profit, r.contribution - 2400);
  near(r.net, r.gross - C.sum(r.rows.map((x) => x.refunds))); const zero = C.cohort(box, 12, { ...A, renew: 0 }, 24); assert.equal(zero.rows[20].renewal, 0);
});
test("sensitivity is ranked, and base sits inside each range", () => { const s = C.sensitivity([{ price: 23.46, club: 28.52, weight: 2.5, qty: 2 }], 12, 99, A); s.rows.forEach((r, i) => i && assert.ok(r.swing <= s.rows[i - 1].swing)); const renew = s.rows.find((r) => /renew/.test(r.name)); assert.ok(renew.low <= s.base && renew.high >= s.base); });
test("shipping minimum test finds the break-even loss", () => {
  const lines = [{ price: 28, club: 40, weight: 1.6, qty: 2 }], t = C.thresholdTest(lines, 6, 99, A, 75); assert.ok(t.gain > 0); near(t.then.total * (1 - t.joinDrop), t.now.total, 0.01); near(t.memberCost, 7.49 * 6);
  assert.equal(C.thresholdTest([{ price: 90, club: 99, weight: 2, qty: 1 }], 6, 99, A, 75).gain, 0);
});
test("inventory: reorder point, risk, and oversold stock", () => {
  const base = { onHand: 1000, committed: 100, leadDays: 30, shelfDays: 365, cost: 10 }, ok = C.inventory(base, 304, [], A); near(ok.daily, 10); near(ok.free, 900); assert.ok(ok.reorder > 300); assert.ok(ok.risk < 0.01); assert.equal(ok.status, "Healthy");
  assert.equal(C.inventory({ ...base, onHand: 50 }, 304, [], A).status, "Oversold"); assert.ok(C.inventory({ ...base, onHand: 250 }, 304, [], A).risk > 0.9); assert.ok(C.inventory({ ...base, onHand: 250 }, 304, [{ qty: 800, inDays: 10 }], A).risk < 0.05); assert.ok(C.inventory({ ...base, onHand: 250 }, 304, [{ qty: 800, inDays: 60 }], A).risk > 0.9); assert.equal(C.inventory(base, 0, [], A).risk, 0);
  assert.ok(C.inventory({ ...base, onHand: 9000 }, 304, [], A).spoil > 0);
});
test("growth past capacity is flagged", () => { const b = { n: 2, postage: 10 }; assert.equal(C.capacity(5000, 12, b, A).over, false); assert.equal(C.capacity(50000, 12, b, A).over, true); });
test("experiment math", () => {
  const r = C.abTest({ av: 5000, aj: 100, bv: 5000, bj: 135 }); near(r.diff, 0.007, 1e-6); near(r.relative, 0.35, 1e-6); near(r.pv, 0.0209, 0.001); assert.ok(r.lo > 0 && r.lo < r.diff && r.hi > r.diff);
  assert.equal(C.abTest({ av: 0, aj: 0, bv: 10, bj: 1 }).ok, false); assert.equal(C.abTest({ av: 10, aj: 11, bv: 10, bj: 1 }).ok, false); assert.equal(C.abTest({ av: 10, aj: null, bv: 10, bj: 1 }).ok, false);
  const z = C.abTest({ av: 100, aj: 0, bv: 100, bj: 0 }); assert.equal(z.ok, true); assert.equal(z.pv, 1); assert.equal(z.relative, null); assert.ok(z.small && Number.isFinite(z.lo));
  near(C.sampleSize(0.02, 0.2), 21108, 60); assert.equal(C.sampleSize(0, 0.2), null); assert.equal(C.sampleSize(0.02, 0), null);
});
test("order files: quotes, duplicates, bad dates, and wrong order", () => {
  const r = C.readOrders('Order,Item,Stock,Placed,Packed,Shipped,Delivered\n1,"Fuel, chocolate",5,2026-12-18,2026-12-19,2026-12-20,2026-12-23\n1,"Fuel, chocolate",5,2026-12-18,,,\n2,Race,0,12/18/2026,,,\n3,Flow,1,2026-12-20,2026-12-10,,\n4,Flow,1,soon,,,\n5,Flow,1,2026-02-30,,,\n,Flow,1,2026-12-20,,,');
  assert.equal(r.orders.length, 2); assert.equal(r.orders[0].item, "Fuel, chocolate"); assert.equal(r.problems.length, 5); assert.equal(C.readOrders("a,b\n1,2").orders.length, 0); assert.equal(C.readOrders("").orders.length, 0);
  assert.equal(C.readOrders("Name,Created at,Fulfilled at\n#1,2026-12-18 09:00:00,2026-12-19").orders.length, 1);
});
test("exceptions: open and past are separate, and causes are not guessed", () => {
  const { orders } = C.readOrders("Order,Item,Stock,Placed,Packed,Shipped,Delivered\n1,A,0,2026-12-14,,,\n2,A,9,2026-12-14,2026-12-21,2026-12-21,2026-12-23\n3,B,,2026-12-28,,,"), x = C.findExceptions(orders, { pack: 1, hand: 1, transit: 5 }, C.toDay("2026-12-29"));
  assert.equal(x.open.length, 1); assert.equal(x.past.length, 1); assert.ok(x.open[0].confirmed); assert.equal(x.past[0].confirmed, null); assert.equal(C.findExceptions(orders, { pack: 1, hand: 1, transit: 5 }, C.toDay("2026-12-14")).list.length, 0); assert.equal(C.businessDays(C.toDay("2026-12-18"), C.toDay("2026-12-21")), 1);
});
test("one message can hold several issues, and safety comes first", () => { const t = C.triage("I got a rash and want a refund. Also where is my other order?"); assert.equal(t.issues[0].k, "safety"); assert.deepEqual(t.issues.map((i) => i.k).sort(), ["billing", "delivery", "safety"]); assert.equal(t.urgency, "Now"); assert.equal(C.triage("Hello there").issues.length, 0); });
test("drafts with promises are caught", () => { assert.ok(C.promises("We will refund you today").length); assert.equal(C.promises("I am looking into your refund request").length, 0); });
test("approval needs every requirement and falls back when inputs change", () => {
  const p = P(), q = Q(); let s = C.approvalState(p, q, ctx); assert.equal(s.status, "Ready for a decision"); p.approval = { by: "Sam", on: "2026-12-29", print: C.fingerprint(p, q, ctx) }; assert.equal(C.approvalState(p, q, ctx).status, "Approved");
  assert.equal(C.approvalState(p, { ...q, price: 12 }, ctx).status, "Back in review"); assert.equal(C.approvalState({ ...p, club: { ...p.club, price: 25 } }, q, ctx).status, "Back in review"); assert.equal(C.approvalState(p, q, { A, demand: 100 }).status, "Back in review"); assert.equal(C.approvalState(p, q, { A: { ...A, today: "2027-06-01" }, demand: 600 }).status, "Back in review");
  assert.equal(C.approvalState(P(), { ...q, example: true }, ctx).ready, false); assert.equal(C.approvalState(P(), null, ctx).ready, false); assert.equal(C.approvalState(P(), { ...q, lead: 40 }, ctx).ready, false);
});
test("a delivery cannot hide an earlier stockout", () => {
  const s = C.simulate(300, 30, [{ qty: 600, inDays: 15 }], 20); assert.equal(s.firstOut, 11); near(s.worst, -120); assert.equal(s.short, 4); near(s.path[15], 450);
  const i = C.inventory({ onHand: 300, committed: 0, leadDays: 20, cost: 1 }, 30 * 30.4, [{ qty: 6000, inDays: 15 }], A); assert.equal(i.status, "Gap"); assert.ok(i.risk > 0.9); assert.equal(C.simulate(-5, 1, [], 3).firstOut, 0);
  assert.equal(C.simulate(100, 0, [], 30).firstOut, null);
});
test("forecast error comes from history when there is some", () => { assert.equal(C.forecastError([]), null); near(C.forecastError([{ f: 100, a: 110 }, { f: 100, a: 90 }, { f: 100, a: 110 }, { f: 100, a: 90 }]), 0.1); });
test("held stock is not for sale, and old lots are counted", () => { near(C.inventory({ onHand: 100, committed: 0, held: 40, leadDays: 5 }, 30.4, [], A).free, 60); const L = C.lotsAtRisk([{ qty: 100, expires: "2027-01-08" }, { qty: 50, expires: "2026-12-30", hold: true }], 2, "2026-12-29", 1); assert.equal(L[0].lost, null); assert.equal(L[1].lost, 80); });
test("supplier on-time record", () => { const [r] = C.onTime([{ supplier: "M", promised: "2026-10-01", arrived: "2026-10-01" }, { supplier: "M", promised: "2026-11-01", arrived: "2026-11-11" }, { supplier: "M", promised: "2026-12-01" }]); assert.equal(r.n, 2); near(r.rate, 0.5); near(r.avg, 5); });
test("break-even targets", () => { near(C.perOrderLimit(99, 12, { ...A, service: 20 }), 1.757, 0.001); const L = [{ price: 23.46, club: 28.52, weight: 2.5, qty: 3 }], n = C.needed(L, 12, 99, A); assert.ok(n.now < 0); const p = n.rows.find((r) => r.k === "postage"), cut = p.need / p.now; near(C.twoYear(C.basket(L, { ...A, postRates: A.postRates.map((r) => r * cut) }), 12, 99, A).total, 0, 0.05); const f = n.rows.find((r) => r.k === "fee").need; near(C.twoYear(C.basket(L, A), 12, f, A).total, 0, 0.05); });
test("reactions change several things at once", () => { const L = [{ price: 28, club: 40, weight: 1.6, qty: 2 }], same = C.reaction(L, 6, 99, A, 50, { basket: 1, orders: 1, renew: 1, join: 1 }); near(same.per100, 0); assert.ok(C.reaction(L, 6, 99, A, 75, C.REACTIONS.bad).renews < A.renew); });
test("cash plan counts stock payments", () => { const r = C.cashPlan([{ contribution: 100 }, { contribution: 100 }], [{ id: "a", free: 100, monthly: 10, cost: 2, leadDays: 30 }], [{ item: "a", status: "On order", qty: 50, eta: "2027-01-05" }], A, 2); near(r.rows[0].stock, 70); near(r.rows[0].sold, 20); near(r.rows[0].net, 50); });
test("a stale leading-brand price blocks approval too", () => { const p = P(); p.brand.date = "2026-06-01"; const s = C.approvalState(p, Q(), ctx); assert.equal(s.ready, false); assert.equal(s.gates.find((g) => g.k === "brand").ok, false); });
test("a note is not proof of quality", () => { const p = P(); p.docs.coa = { ref: "looks fine" }; assert.equal(C.approvalState(p, Q(), ctx).ready, false); p.docs.coa = { ref: "f", by: "S", on: "2026-12-01", pass: false }; assert.equal(C.docState(p, "quality").ok, false); });
test("asking is not the same as demand", () => {
  const d = (want, moq) => C.demandEvidence({ want }, A, moq);
  assert.equal(d({}).ok, false); assert.equal(d({ asked: 30, yes: 0 }).ok, false); assert.equal(d({ asked: 30, yes: 0 }).against, true); assert.equal(d({ asked: 30, yes: 0 }).level, 0);
  assert.equal(d({ seen: 200, signed: 0 }).ok, false); assert.equal(d({ seen: 200, signed: 0 }).against, true);
  assert.equal(d({ asked: 100, yes: 90 }).ok, false); assert.equal(d({ asked: 100, yes: 90 }).likes, true);
  assert.ok(d({ held: 30 }).ok); assert.equal(d({ held: 30 }, 1500).ok, false); assert.ok(d({ held: 150 }, 1500).ok);
  assert.equal(d({ seen: 200, signed: 8 }).ok, false); assert.ok(d({ seen: 400, signed: 30 }).ok); near(d({ asked: 40, yes: 20 }).share, 0.15);
});
test("one set of members drives fees and stock", () => {
  const box = C.basket([{ price: 23.46, club: 28.52, weight: 2, qty: 2 }], A), items = [{ id: "a", free: 9000, monthly: 1000, cost: 5, leadDays: 30 }], X = { ...A, joins: 0, foundingLeft: 0, renew: 1 }, r = C.jointPlan(box, items, [], 5000, X, 12);
  near(r.end, 5000); near(r.perMember, 0.2); near(r.orders, 1.2); near(r.rows[0].wanted, 1000); r.rows.forEach((x) => near(x.packs + x.missed, x.wanted));
  const g = C.jointPlan(box, items, [], 5000, { ...X, joins: 500 }, 12); assert.ok(g.end > 5000); near(g.rows[11].wanted / g.rows[11].members, 0.2);
  assert.ok(C.jointPlan(box, items, [], 5000, { ...X, renew: 0 }, 12).end < 1);
});
test("anything unclear goes to a person", () => { ["My toddler ate some", "asdf qwer", "I broke out in hives"].forEach((m) => assert.equal(C.triage(m).person, true)); assert.equal(C.triage("Where is my tracking number?").person, false); });
test("the harder set stays locked", () => {
  const P = require("../pilot.js"), r = P.fromRules(C, P.HARD_QUOTES, P.HARD_MESSAGES), q = P.scoreQuotes(r.quotes, null, P.HARD_QUOTES), m = P.scoreMessages(r.messages, P.HARD_MESSAGES, r.person), pick = (o, k) => Object.fromEntries(k.map((x) => [x, o[x]]));
  assert.deepEqual(pick(q, ["right", "blank", "wrong", "total"]), P.HARD_FIRST.quotes); assert.deepEqual(pick(m, ["right", "total", "safetyFound", "safety", "safetySeen", "toPerson"]), P.HARD_FIRST.messages);
});

test("a product life cycle adds up", () => {
  const o = { members: 5000, joins: 0, peak: 0.2, ramp: 6, hold: 12, fade: 0.1, packs: 1, cost: 10, saving: 5, first: 1500, batch: 1500, lead: 2, deposit: 0.3, launchCost: 4000 }, r = C.lifecycle(o, 36);
  assert.deepEqual(r.stages.map((s) => s.name), ["Launch", "Growth", "Mature", "Decline"]); assert.equal(r.stages[0].from, 1); r.stages.forEach((s, i) => i && assert.equal(s.from, r.stages[i - 1].to + 1)); assert.equal(r.stages[3].to, 36);
  near(r.bought, r.sold + r.left); near(r.end, -4000 - r.left * 10); near(r.rows[8].want, 1000); assert.ok(r.rows[35].want < r.rows[17].want); r.rows.forEach((x) => assert.ok(x.stock >= -1e-9)); near(r.saved, r.sold * 5); assert.ok(r.low <= -19000);
  assert.ok(C.lifecycle({ ...o, fade: 0, hold: 40 }, 36).retire === null); assert.ok(C.lifecycle({ ...o, first: 100 }, 36).missed > r.missed);
});
