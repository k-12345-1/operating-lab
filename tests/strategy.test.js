const test = require("node:test"), assert = require("node:assert"), S = require("../strategy.js");
const x = { orders: 3, packs: 0.75, stockCost: 15, postage: 14, net: -10, service: 6, renewFee: 149, shipFee: 7.49, contactsPer100: 5, shipCapacity: 300, supportCapacity: 40, makerPacks: 50000, coverMonths: 2, members: 5000, joins: 500, renew: 0.75, cac: 50, peak: 2, fixed: 150000, cacRise: 0.1, renewLater: 0.85, products: 4, minRun: 1500, packCost: 20, maxCover: 4 };
test("each limit is exactly full at the size it names", () => { for (const l of S.limits(x)) { const s = S.scale(l.at, x); assert.ok(Math.abs({ ship: s.use.warehouse, support: s.use.customers, maker: s.use.maker }[l.k] - 1) < 1e-9); } });
test("limits come back smallest first", () => { const L = S.limits(x); assert.ok(L[0].at <= L[1].at && L[1].at <= L[2].at); assert.equal(L[0].k, "ship"); });
test("room for products is what sells within the cover limit", () => { const s = S.scale(10000, x); assert.equal(s.room, 20); assert.equal(s.use.products, 0.2); assert.equal(S.scale(100, x).use.products, Infinity); });
test("one month by hand", () => { const r = S.project(x, {}, 1); assert.ok(Math.abs(r.end - (5000 + 500 - 5000 * 0.25 / 12)) < 1e-9); assert.equal(r.spend, 0); });
test("the gap answer closes the gap", () => { const g = S.plan(x, S.TACTICS, "members", 100000, 24); assert.ok(g.gap > 0 && g.need > 0); assert.ok(Math.abs(S.project(x, S.TACTICS, 24, g.need).end - 100000) < 1); });
test("no gap means nothing more is needed", () => { assert.equal(S.plan(x, S.TACTICS, "members", 6000, 24).need, null); });
test("a tactic that is off reports what it would add", () => { const on = S.plan(x, S.TACTICS, "members", 1e5, 24), off = S.plan(x, { ...S.TACTICS, ads: { ...S.TACTICS.ads, on: false } }, "members", 1e5, 24); assert.ok(Math.abs(on.adds.ads - off.adds.ads) < 1e-6 && on.end > off.end); });
test("renewal never passes its cap", () => { assert.equal(S.project(x, { a: { on: true, points: 9 } }, 12).renew, 0.98); });
test("free shipping costs the fees it gives up", () => { const r = S.project(x, { ship: { on: true, lift: 0, small: 0.5 } }, 1); assert.ok(Math.abs(r.spend - 5000 * 3 / 12 * 0.5 * 7.49) < 1e-6); });
test("ranking follows the chosen rating", () => { const L = [{ k: "a", keep: 5, save: 1, cost: 1, sure: 1, speed: 1 }, { k: "b", keep: 2, save: 3, cost: 5, sure: 5, speed: 5 }]; assert.equal(S.order(L, "all")[0].k, "b"); assert.equal(S.order(L, "keep")[0].k, "a"); });
test("unknown impact ranks as the smallest", () => { assert.equal(S.rateImpact(NaN), 1); assert.equal(S.rateImpact(-5), 1); assert.equal(S.rateImpact(3e6), 5); });
test("ranking weights add up to one", () => { assert.ok(Math.abs(Object.values(S.WEIGHT).reduce((a, b) => a + b, 0) - 1) < 1e-9); });
test("fees cover fixed costs exactly at break-even", () => { const s = S.scale(S.breakEven(x), x); assert.ok(Math.abs(s.left - x.fixed * 12) < 1e-6); assert.equal(S.breakEven({ ...x, net: -60 }), null); });
test("a bigger peak fills the warehouse sooner", () => { const at = (p) => S.limits({ ...x, peak: p }).find((l) => l.k === "ship").at; assert.ok(Math.abs(at(1) / at(2) - 2) < 1e-9); });
test("a new member stays a full year, then renews once", () => { const b = { ...x, members: 0, joins: 100 }, r = S.project(b, {}, 13); assert.equal(Math.round(r.path[12]), 1200); assert.ok(Math.abs(r.end - (1300 - 25)) < 1e-9); });
test("ads bring fewer members as the club grows", () => { const T = { ads: S.TACTICS.ads }, flat = S.project({ ...x, cacRise: 0 }, T, 24), up = S.project(x, T, 24); assert.ok(up.end < flat.end); assert.equal(up.spend, flat.spend); });
test("each fix starts before its limit is reached", () => { S.timeline(x, S.TACTICS).forEach((t) => { if (t.month !== null) assert.equal(t.start, t.month - S.LEAD[t.k]); }); });
test("every goal has tactics that move it", () => { for (const k of Object.keys(S.KPIS)) { const g = S.plan(x, S.fitting(k, S.TACTICS), k, 1e9, 24); assert.ok(Object.keys(g.adds).length >= 3); for (const [t, v] of Object.entries(g.adds)) assert.ok(v > 0, `${t} does not move ${k}`); } });
test("a tactic added for one goal stays with it", () => { const T = { ...S.TACTICS, mine: { title: "x", on: true, goal: "renew", points: 0.01 } }; assert.ok(S.fitting("renew", T).mine); assert.ok(!S.fitting("members", T).mine); });
test("your own goal works in both directions", () => { const up = S.newGoal({ name: "a", kind: "people", now: 0, target: 100 }, 10), dn = S.newGoal({ name: "b", kind: "service", now: 40, target: 5 }, 24); assert.ok(S.ownPlan(up, 10).value > 0 && S.ownPlan(up, 10).gap > 0); const d = S.ownPlan(dn, 24); assert.ok(d.value < 40 && d.gap > 0); assert.ok(Math.abs(d.value + d.need * 24 - 5) < 1e-9); });

/* the cash plan, the fixes, and the scored run */
{
  const t = require("node:test"), a = require("node:assert/strict"), S = require("../strategy.js"), P = require("../pilot.js"), C = require("../claude_run.js");
  const b = { members: 1200, joins: 100, renew: 0.5, renewLater: 0.5, refund: 0, foundingLeft: 0, foundingFee: 49, standardFee: 99, renewFee: 149, orders: 0, net: 0, service: 0, fixed: 0, fixedStep: 0, stockCost: 0, coverMonths: 0, cac: 50, cacRise: 0 };
  t("cash is fees when there are no costs", () => { const c = S.cash(b, {}, 1); a.ok(Math.abs(c.end - (100 * 99 + 50 * 149)) < 1e-6); });
  t("founding places are sold at the founding fee first", () => { a.ok(Math.abs(S.cash({ ...b, foundingLeft: 40 }, {}, 1).end - (40 * 49 + 60 * 99 + 50 * 149)) < 1e-6); });
  t("refunds lower fees and members", () => { const c = S.cash({ ...b, refund: 0.1 }, {}, 1); a.ok(Math.abs(c.end - (90 * 99 + 50 * 149)) < 1e-6); a.ok(Math.abs(c.members - (1200 + 90 - 50)) < 1e-6); });
  t("payback counts renewals and refunds", () => { a.equal(S.payback(b, 5000, 100).when, "In year 1"); a.equal(S.payback(b, 15000, 100).when, "In year 2"); a.equal(S.payback(b, 50000, 100).when, "Not in 2 years"); a.equal(S.payback(b, 10, 0).each, null); });
  const x = { shipCapacity: 300, supportCapacity: 40, makerPacks: 50000 }, s = { peak: 1644, perDay: 822, contacts: 82, packs: 75000, postage: 4e6 };
  t("the best mix is never dearer than the best single fix", () => { for (const k of ["warehouse", "customers", "products"]) { const one = Math.min(...S.fixes(k, s, x, {}).filter((f) => f.enough).map((f) => f.year)); a.ok(S.bestMix(k, s, x, {}).year <= one + 1e-6, k); } });
  t("no fix is offered when there is room", () => { const q = { ...s, peak: 10, contacts: 1, packs: 1 }; for (const k of ["warehouse", "customers", "products"]) { a.equal(S.bestMix(k, q, x, {}), null); a.equal(S.fixes(k, q, x, {}).length, 0); } });
  t("Claude's scored run is locked", () => { a.equal(P.scoreQuotes(C.quotes, null, P.HARD_QUOTES).right, 57); const m = P.scoreMessages(C.messages, P.HARD_MESSAGES); a.equal(m.right, 19); a.equal(m.safetyFound, 8); });
}
