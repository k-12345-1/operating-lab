/* Shared page helpers: formatting, drawings, form fields, and the optional AI connection. */
"use strict";
const Core = window.Core, Data = window.Data, Store = window.Store;
const $ = (i) => document.getElementById(i), all = (q, r) => [...(r || document).querySelectorAll(q)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = (x, d = 2) => (x === null || x === undefined || !Number.isFinite(x) ? "Not known" : (x < 0 ? "-$" : "$") + Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
const whole = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString("en-US") : "Not known"), pct = (x, d = 0) => (Number.isFinite(x) ? (x * 100).toFixed(d) + "%" : "Not known");
const short = (v) => { if (!Number.isFinite(v)) return "Not known"; const a = Math.abs(v), s = v < 0 ? "-$" : "$"; return a >= 1e6 ? s + Number((a / 1e6).toFixed(1)) + "M" : a >= 1e4 ? s + whole(a / 1e3) + "K" : s + whole(a); };
const day = (iso) => { const n = Core.toDay(iso); return n === null ? "No date" : new Date(n * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); };
const safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
const link = (u, t) => (safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t));
const tidy = (t) => String(t ?? "").replace(/\s*\u2014\s*/g, ", ").replace(/\*\*|^#+\s*/gm, "").replace(/;/g, ",");
const pill = (t, c = "") => `<span class="pillx ${c}">${esc(t)}</span>`;
const src = (id) => { const c = Data.CLAIMS.find((x) => x.id === id); return c ? `<button class="src" data-act="source" data-id="${id}">Source</button>` : ""; };
const btn = (label, act, data = {}, cls = "lt") => `<button class="${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ")}>${esc(label)}</button>`;
const tiles = (rows) => `<div class="k">${rows.map(([v, l, c]) => `<div class="${c || ""}"><b>${esc(v)}</b>${esc(l)}</div>`).join("")}</div>`;
const bars = (rows, fmt = usd, id = "") => { const top = Math.max(...rows.map((r) => r[1] || 0), 1e-9); return `<div class="bars"${id ? ` id="${id}"` : ""}>${rows.map((r) => `<div class="${r[2] ? "hi" : ""}"><span>${r[3] ? r[0] : esc(r[0])}</span><b>${fmt(r[1])}</b><i style="width:${Math.max(0, (r[1] / top) * 100).toFixed(1)}%"></i></div>`).join("")}</div>`; };
const row = (title, text, side = "") => `<div class="sp"><div><b>${title}</b>${text ? `<p>${text}</p>` : ""}</div>${side ? `<span>${side}</span>` : ""}</div>`;
const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#2448d8"/><path d="M6 10.4l2.700 2.700L14.200 7.500" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', OPEN = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="#a0a19c" stroke-width="2"/></svg>';
const CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 7l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
/* A field that writes straight to the shared records. kind: num, pct, text, area, date, check, or a list of choices. */
function field(label, path, kind = "text", more = {}) {
  let v = path.split(".").reduce((o, k) => (o === null || o === undefined ? o : o[k]), Store.S); const id = "f-" + path.replace(/\./g, "-"), a = `id="${id}" data-set="${esc(path)}" data-kind="${Array.isArray(kind) ? "pick" : kind}"`, lab = more.hide ? ` aria-label="${esc(label)}"` : "";
  if (kind === "pct" && v !== null && v !== undefined) v = +(v * 100).toFixed(2);
  const val = esc(v ?? ""); let el;
  if (Array.isArray(kind)) el = `<select ${a}${lab}>${kind.map((o) => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}" ${String(v) === String(k) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select>`;
  else if (kind === "area") el = `<textarea ${a}${lab} style="min-height:${more.h || 84}px" placeholder="${esc(more.ph || "")}">${val}</textarea>`;
  else if (kind === "check") return `<label for="${id}" style="display:flex;gap:12px;color:var(--ink);font-size:15.5px"><input type="checkbox" ${a} ${v ? "checked" : ""}><span>${esc(label)}</span></label>`;
  else el = `<input ${a}${lab} type="${kind === "text" ? "text" : kind === "date" ? "date" : "number"}" ${kind === "num" || kind === "pct" ? `step="${more.step || "any"}" min="${more.min ?? 0}"` : ""} placeholder="${esc(more.ph || "")}" value="${val}">`;
  return more.hide ? el : `<label for="${id}">${esc(label)}${el}</label>`;
}
const toast = (t) => { const x = $("toast"); x.textContent = t; x.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (x.hidden = true), 3200); };
let saver = null, shared = null;
async function download(name, text, type = "text/plain") { if (saver) { try { await saver.save({ filename: name, data: text }); } catch (x) { toast("The download was not saved."); } return; } const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const csv = (rows) => rows.map((r) => r.map((c) => { let t = String(c ?? ""); if (/^[=+\-@]/.test(t) && !Number.isFinite(Number(t))) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(",")).join("\n");
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast("Copied."); } catch (x) { toast("Copying is blocked here. Select the text instead."); } }

/* ---------- drawings, all original ---------- */
const pouch=(c,d,l)=>`<svg viewBox="0 0 80 110" aria-hidden="true"><path d="M12 8h56l5 12-3 82q-30 9-60 0L7 20z" fill="${c}"/><path d="M58 8h10l5 12-3 82q-6 2-12 3z" fill="#0002"/><path d="M12 17h56" stroke="#fff6" stroke-width="2"/><rect x="18" y="44" width="44" height="32" rx="5" fill="${d}"/><path d="M25 56h30M25 64h19" stroke="${l}" stroke-width="3" stroke-linecap="round"/></svg>`;
const ART={coffee:`<svg viewBox="0 0 80 110" aria-hidden="true"><path d="M14 14h52l4 90H10z" fill="#5b3a26"/><path d="M56 14h10l4 90H58z" fill="#0003"/><path d="M12 4h56v12H12z" fill="#7a5238"/><circle cx="38" cy="58" r="19" fill="#f3e3cf"/><path d="M38 45c-9 5-9 21 0 26 9-5 9-21 0-26zm0 1c4 8-4 16 0 24" fill="#5b3a26" stroke="#f3e3cf" stroke-width="2"/></svg>`,oil:`<svg viewBox="0 0 64 110" aria-hidden="true"><rect x="24" y="3" width="16" height="13" rx="3" fill="#2d2f36"/><path d="M25 16h14v14q14 5 14 20v48q0 9-9 9H20q-9 0-9-9V50q0-15 14-20z" fill="#d9b23c"/><path d="M42 34q11 5 11 16v48q0 9-9 9h-5z" fill="#0002"/><rect x="11" y="56" width="42" height="30" fill="#fffaf0"/><path d="M20 66h24M20 74h15" stroke="#8d7220" stroke-width="3" stroke-linecap="round"/></svg>`,wash:`<svg viewBox="0 0 64 110" aria-hidden="true"><path d="M30 6h20v6H37v12h-7z" fill="#22357e"/><rect x="22" y="22" width="21" height="9" rx="2" fill="#22357e"/><rect x="9" y="31" width="46" height="76" rx="13" fill="#7fa3f2"/><path d="M44 31q11 1 11 13v50q0 12-11 13z" fill="#0002"/><rect x="17" y="54" width="30" height="28" rx="5" fill="#fff"/><path d="M32 58q8 10 0 16-8-6 0-16z" fill="#7fa3f2"/></svg>`,col:pouch("#fbfbf8","#f3a9b4","#8d2b41"),bar:`<svg viewBox="0 0 96 110" aria-hidden="true"><path d="M6 48h84v58H6z" fill="#b3405a"/><path d="M6 48l10-14h64l10 14z" fill="#8d2b41"/><path d="M76 48h14v58H76z" fill="#0002"/><rect x="24" y="14" width="13" height="34" rx="2" fill="#f0d9b8"/><rect x="42" y="8" width="13" height="40" rx="2" fill="#e8c99c"/><rect x="60" y="16" width="13" height="32" rx="2" fill="#f0d9b8"/><rect x="18" y="64" width="46" height="24" rx="4" fill="#fff"/><path d="M26 73h28M26 80h16" stroke="#8d2b41" stroke-width="3" stroke-linecap="round"/></svg>`,pro:pouch("#22242c","#f4f4f0","#22242c")};
ART.stick = `<svg viewBox="0 0 90 110" aria-hidden="true"><path d="M8 40h74v66H8z" fill="#2f8f9d"/><path d="M70 40h12v66H70z" fill="#0002"/><rect x="18" y="10" width="12" height="34" rx="2" fill="#dff3f5"/><rect x="36" y="4" width="12" height="40" rx="2" fill="#bfe5ea"/><rect x="54" y="12" width="12" height="32" rx="2" fill="#dff3f5"/><rect x="16" y="58" width="46" height="28" rx="5" fill="#fff"/><path d="M24 68h28M24 77h18" stroke="#1d6470" stroke-width="3" stroke-linecap="round"/></svg>`;
ART.other = `<svg viewBox="0 0 90 110" aria-hidden="true"><path d="M10 34h70v70H10z" fill="#9aa6d8"/><path d="M10 34l12-16h46l12 16z" fill="#7281c4"/><path d="M66 34h14v70H66z" fill="#0002"/><rect x="20" y="54" width="40" height="26" rx="5" fill="#fff"/></svg>`;
ART.jar = `<svg viewBox="0 0 80 110" aria-hidden="true"><rect x="20" y="6" width="40" height="17" rx="4" fill="#22357e"/><path d="M16 26h48q6 0 6 8v62q0 10-10 10H20q-10 0-10-10V34q0-8 6-8z" fill="#5f7fd6"/><path d="M58 26h6q6 0 6 8v62q0 10-10 10h-4z" fill="#0002"/><rect x="10" y="48" width="60" height="34" fill="#fff"/><path d="M20 60h34M20 70h22" stroke="#22357e" stroke-width="3" stroke-linecap="round"/></svg>`;
ART.well = ART.jar.replace(/#5f7fd6/g, "#8d5a7c").replace(/#22357e/g, "#5c3450");
const drawing = (k) => (Object.hasOwn(ART, k) ? ART[k] : ART.other);

/* ---------- optional AI. The page works without it. ---------- */
let AI = null, aiWeb = false;
const STYLE = " Write in plain, warm, professional English at an eighth-grade level. Never use em dashes or semicolons. No markdown symbols. Do not invent facts or numbers.";
const BY_RULES = "Built-in rules, no AI.", BY_AI = "Written by Claude. Check it before you use it.";
/* The public page asks a small server, which holds the key and stops at a fixed spending limit. Empty means no server yet. */
const SERVER = window.OPLAB_SERVER || "";
function serverAI() {
  const run = async (prompt, o = {}) => { const r = await fetch(SERVER, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, web: !!o.webSearch }) }), j = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 402) { AI = null; aiWeb = false; showAI("The AI limit has been reached"); toast("The AI spending limit has been reached. Everything else still works."); } else if (r.status === 429) toast("That is a lot of questions. Please try again in an hour."); throw { plain: "Claude did not answer." }; } return { text: String(j.text || "") }; };
  run.json = async (prompt, o) => { const t = (await run(prompt, o)).text, a = t.search(/[[{]/), z = Math.max(t.lastIndexOf("]"), t.lastIndexOf("}")); return JSON.parse(a < 0 ? t : t.slice(a, z + 1)); };
  return run;
}
const showAI = (off) => { document.body.classList.toggle("noai", !AI); $("ais").textContent = AI ? "Claude is connected" : off || "Built-in rules, no AI"; $("ais").classList.toggle("on", !!AI); };
async function connectAI() { try { if (window.claude?.use) { AI = await window.claude.use("sample"); if (AI) aiWeb = !!(await AI.limits()).webSearch; saver = await window.claude.use("downloads").catch(() => null); shared = await window.claude.use("db").catch(() => null); } else if (SERVER) { const s = await fetch(SERVER).then((r) => r.json()); if (s.on) { AI = serverAI(); aiWeb = true; } } } catch (x) { AI = null; } showAI(); }
async function askJSON(prompt, web) { if (!AI || (web && !aiWeb)) return null; try { return await AI.json(prompt + STYLE + " Return only JSON.", { modelTier: "default", cache: false, ...(web ? { webSearch: true } : {}) }); } catch (x) { return null; } }
/* Same call, but errors reach the caller so the agent can record them. */
const askOrFail = (prompt, web) => { if (!AI) throw { plain: "Claude is not connected on this page." }; if (web && !aiWeb) throw { plain: "Web search is not available here." }; return AI.json(prompt + STYLE + " Return only JSON.", { modelTier: "default", cache: false, ...(web ? { webSearch: true } : {}) }); };
async function askText(prompt) { if (!AI) return null; try { return tidy((await AI(prompt + STYLE, { modelTier: "default", cache: false })).text); } catch (x) { return null; } }
