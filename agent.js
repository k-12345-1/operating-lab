/*
 * The sourcing agent. Claude does the research and the drafting. Fixed rules check its work. A person decides.
 * Everything here is testable without Claude: pass in any function that answers a prompt with JSON.
 */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.Agent = factory(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const str = (v, n = 300) => String(v ?? "").replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/;/g, ",").replace(/\s+/g, " ").trim().slice(0, n);
  const amount = (v) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/,/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };
  const host = (u) => { try { const x = new URL(u); return x.protocol === "https:" ? x.hostname.replace(/^www\./, "") : null; } catch (e) { return null; } };
  /* Marketplaces and directories list suppliers, but they are not the supplier's own word. */
  const LISTS = /(^|\.)(alibaba|made-in-china|globalsources|indiamart|thomasnet|amazon|ebay|etsy|faire|kompass|yelp|linkedin|facebook|instagram|youtube|reddit|wikipedia|kokoquest|dnb|zoominfo|crunchbase|europages|ensun|goodfirms|clutch)\./i;
  const digits = (s) => String(s || "").replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?/g) || [];
  /** A number counts as supported only when the quoted words contain it. */
  const supports = (words, n) => digits(words).some((d) => Number(d) === n) || (/\b1k\b/i.test(words) && n === 1000);
  /** A number followed by a weight, volume, or money is not a number of packs. */
  const UNITS = /\d\s*(?:lit(?:er|re)s?|l\b|ml\b|gal(?:lon)?s?\b|kgs?\b|kilo\w*|lbs?\b|pounds?|tons?\b|tonnes?|grams?|dollars|usd\b|pallets?|containers?)|[$€£]\s*\d/i;
  const field = (f) => { const value = amount(f && f.value), words = str(f && f.words, 220); return value === null ? { value: null, words: "" } : { value, words }; };
  function clean(x) {
    return { name: str(x && x.name, 80), url: host(x && x.url) ? String(x.url).slice(0, 400) : "", place: str(x && x.place, 80), makes: str(x && x.makes, 160), moq: field(x && x.moq), lead: field(x && x.lead), certs: { value: str(x && x.certs && x.certs.value, 120), words: str(x && x.certs && x.certs.words, 220) } };
  }
  /** Rule check on one supplier. Unsupported numbers are removed, not trusted. */
  function check(x, known) {
    const c = clean(x), notes = [], h = host(c.url); let status = "ok";
    if (!c.name) return { ...c, status: "drop", notes: ["No name was given."] };
    if (!h) return { ...c, status: "drop", notes: ["No secure link was given."] };
    if (LISTS.test("." + h)) return { ...c, status: "drop", notes: ["The link goes to a directory or marketplace, not the supplier."] };
    if ((known || []).some((k) => k.name.toLowerCase() === c.name.toLowerCase() || (host(k.url) && host(k.url) === h))) return { ...c, status: "drop", notes: ["Already in your supplier list."] };
    for (const [k, label] of [["moq", "minimum order"], ["lead", "lead time"]]) if (c[k].value !== null && !supports(c[k].words, c[k].value)) { notes.push(`The ${label} was removed because the quoted words do not contain it.`); c[k] = { value: null, words: "" }; }
    if (c.moq.value !== null && UNITS.test(c.moq.words)) { notes.push(`The site says "${c.moq.words}" That is not a count of packs, so it was left out. Ask for the minimum in packs.`); c.moq = { value: null, words: "" }; }
    if (c.certs.value && !c.certs.words) { notes.push("The certificate claim has no supporting words."); c.certs = { value: "", words: "" }; }
    return { ...c, status, notes };
  }
  /** Compare the first read with an independent second look. */
  function compare(a, second) {
    const b = second ? clean(second) : null, notes = [...a.notes], out = { ...a, agree: {}, notes };
    if (!b) { notes.push("The second look did not find this supplier."); return { ...out, trust: "Unconfirmed" }; }
    const makes = second.makes_it === true ? true : second.makes_it === false ? false : null;
    if (makes === false) { notes.push("The second look says it may not make this product."); out.trust = "Doubtful"; }
    for (const k of ["moq", "lead"]) {
      const x = a[k].value, y = b[k].value !== null && supports(b[k].words, b[k].value) ? b[k].value : null;
      out.agree[k] = x === null && y === null ? "missing" : x === y ? "same" : x === null || y === null ? "one" : "differ";
      if (out.agree[k] === "differ") notes.push(`Two reads disagree on the ${k === "moq" ? "minimum order" : "lead time"}: ${x} and ${y}.`);
      if (out.agree[k] === "one") { if (x === null) out[k] = b[k]; notes.push(`Only one of two reads found the ${k === "moq" ? "minimum order" : "lead time"}.`); }
    }
    if (!out.trust) { const v = Object.values(out.agree); out.trust = makes === true ? (v.includes("differ") ? "Conflicting" : "AI cross-checked") : "Unconfirmed"; }
    return out;
  }
  const missing = (s) => [["price per finished pack", true], ["minimum order", s.moq.value === null || s.agree?.moq === "differ"], ["lead time", s.lead.value === null || s.agree?.lead === "differ"], ["certificates", !s.certs.value]].filter((x) => x[1]).map((x) => x[0]);
  /** A plain outreach email built from the record, used when Claude is not available or its draft fails a check. */
  function draft(p, s) {
    const ask = missing(s);
    return `Subject: ${p.name} for a membership club\n\nHello ${s.name} team,\n\nWe are a membership club that sells everyday products at cost, and we are looking for a partner to make ${p.spec || p.name.toLowerCase()}${p.pack ? `, packed as a ${p.pack}` : ""}. ${s.makes ? `Your site says you make ${s.makes.charAt(0).toLowerCase() + s.makes.slice(1).replace(/\.$/, "")}, so I would love to learn whether we are a fit.` : "I would love to learn whether we are a fit."}\n\nCould you share your ${ask.length > 1 ? ask.slice(0, -1).join(", ") + ", and " + ask[ask.length - 1] : ask[0]}?${s.moq.value !== null && s.agree?.moq !== "differ" ? ` I saw a minimum of ${s.moq.value.toLocaleString("en-US")} on your site. Is that still right for a first order?` : ""}\n\nIf it looks like a match, a short call this week would be a great next step.\n\nThank you,\n[Authorized Aonic buyer]`;
  }
  /** Nothing leaves the page with a price limit, a promise, or an invented role in it. */
  function draftProblems(text, secrets) {
    const t = String(text || ""), bad = [];
    if (t.length < 120) bad.push("too short"); if (/\u2014|;/.test(t)) bad.push("punctuation"); if (!/\[Authorized Aonic buyer\]/.test(t)) bad.push("no placeholder for the sender");
    if ((secrets || []).some((n) => Number.isFinite(n) && t.includes(n.toFixed(2)))) bad.push("shows a private price limit"); if (/\b(we will (?:buy|order|pay)|guarantee|commit to|our budget|maximum price|walk.?away)\b/i.test(t)) bad.push("makes a commitment");
    return bad;
  }
  const P1 = (p, skip) => `Find 6 contract or private label manufacturers that serve the U.S. and can make this product: ${p.spec || p.name}. Pack: ${p.pack}. ${skip.length ? `Skip ${skip.join(", ")}. ` : ""}Search the web. Use only each company's own website, never a directory or marketplace. For every number, copy the exact words from the page that state it. If the page does not state something, use null. Do not guess. JSON array of {"name","url": page on the company's own site,"place","makes": short phrase,"moq":{"value": minimum units as a number or null,"words": exact words},"lead":{"value": longest lead time in weeks as a number or null,"words": exact words},"certs":{"value": certificates or "","words": exact words}}.`;
  const P2 = (p, list) => `You are checking another researcher's work, and you have not seen their numbers. For each company below, search the web for its own site and read what it says. Does it make ${p.name.toLowerCase()} for other brands? What are its minimum order and lead time? Copy the exact words for every number. Use null when the site does not say. Do not guess.\nCompanies: ${list.map((s) => `${s.name} (${s.url})`).join(" | ")}\nJSON array of {"name": same name,"makes_it": true, false, or null,"moq":{"value","words"},"lead":{"value": weeks,"words"}}.`;
  const P3 = (p, list) => `Write a short, warm first email to each supplier from a buyer at a membership club that sells everyday products at cost. Product: ${p.spec || p.name}, packed as a ${p.pack}. Make each email specific to that supplier, using only the facts given. Ask only for what is missing. Never mention a target price, a budget, or a promise to order. Under 120 words each. Start with "Subject:". End with "Thank you," and then "[Authorized Aonic buyer]". Never use em dashes or semicolons.\nSuppliers: ${JSON.stringify(list.map((s) => ({ name: s.name, makes: s.makes, minimum_on_site: s.moq.value, missing: missing(s) })))}\nJSON array of {"name": same name,"email"}.`;
  const why = (e) => ({ not_granted: "Claude was not allowed to run. Open the page again and accept the request.", rate_limited: "Claude is busy or a usage limit was reached. Wait a few minutes and run it again." }[e && e.code] || `Claude did not finish${e && (e.code || e.message) ? ` (${str(e.code || e.message, 90)})` : ""}. If a permission box is open, choose Allow, then run it again.`);
  /** Run the whole workflow. ask(prompt, web) must resolve to parsed JSON. */
  async function run(p, known, ask, opt = {}) {
    const now = opt.now || (() => Date.now()), step = opt.onStep || (() => {}), r = { product: p.id, name: p.name, on: opt.on || "", stages: [], found: [], dropped: [], drafts: 0, fixed: 0, error: "" }, t0 = now();
    const stage = async (name, f) => { step(name); const t = now(); try { const note = await f(); r.stages.push({ name, ms: now() - t, ok: true, note }); return true; } catch (e) { r.stages.push({ name, ms: now() - t, ok: false, note: e.plain || why(e) }); return false; } };
    let raw = [];
    const ok = await stage("Research", async () => { raw = await ask(P1(p, (known || []).map((k) => k.name)), true); if (!Array.isArray(raw) || !raw.length) throw { plain: "The search returned no usable suppliers. Try a more specific product." }; return `${raw.length} suppliers found`; });
    if (!ok) { r.error = r.stages[0].note; r.ms = now() - t0; return r; }
    await stage("Rule check", async () => { const seen = [...(known || [])]; raw.slice(0, 8).forEach((x) => { const c = check(x, seen); if (c.status === "drop") r.dropped.push({ name: c.name || "Unnamed", why: c.notes[0] }); else { seen.push(c); r.found.push(c); } }); return `${r.found.length} kept, ${r.dropped.length} removed`; });
    if (!r.found.length) { r.error = "Every result failed a check, so nothing was kept."; r.ms = now() - t0; return r; }
    const second = await stage("Second look", async () => { const j = await ask(P2(p, r.found), true), L = Array.isArray(j) ? j : []; r.found = r.found.map((s) => compare(s, L.find((y) => str(y && y.name).toLowerCase() === s.name.toLowerCase()))); return `${r.found.filter((s) => s.trust === "AI cross-checked").length} cross-checked by AI, ${r.found.filter((s) => s.trust !== "AI cross-checked").length} have open questions. A person must verify all of them`; });
    if (!second) r.found = r.found.map((s) => compare(s, null));
    await stage("Outreach drafts", async () => { let L = []; try { const j = await ask(P3(p, r.found), false); L = Array.isArray(j) ? j : []; } catch (e) { L = []; } r.found.forEach((s) => { const d = L.find((y) => str(y && y.name).toLowerCase() === s.name.toLowerCase()), text = d && String(d.email || "").replace(/\r/g, "").replace(/\s*\u2014\s*/g, ", ").trim(), bad = text ? draftProblems(text, opt.secrets) : ["missing"]; if (bad.length) { s.email = draft(p, s); s.emailBy = "rules"; r.fixed++; } else { s.email = text; s.emailBy = "Claude"; } r.drafts++; }); return `${r.drafts} drafts, ${r.fixed} written by rules after a failed check`; });
    r.ms = now() - t0; return r;
  }
  return { run, check, compare, clean, draft, draftProblems, missing, host, why };
});
