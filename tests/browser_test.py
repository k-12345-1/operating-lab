"""Browser checks. Run: python3 tests/browser_test.py [url] [screenshot folder]"""
import sys, re, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "-" else (ROOT / "index.html").as_uri()
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
VIEWS = ["home", "sourcing", "operations", "growth", "finance", "evidence"]
errors, fails = [], []
def ok(name, cond, detail=""):
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else "  " + str(detail)[:300]))
    if not cond: fails.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def page(w, h=900):
        g = b.new_context(viewport={"width": w, "height": h}, accept_downloads=True).new_page()
        g.set_default_timeout(6000)
        g.on("pageerror", lambda e: errors.append(str(e))); g.goto(URL, wait_until="domcontentloaded"); g.wait_for_timeout(1200); return g
    def go(g, v): g.click(f'#nav a[href="#{v}"]'); g.wait_for_timeout(500)
    act = lambda a, i=None: f'[data-act="{a}"]' + (f'[data-id="{i}"]' if i is not None else "")
    tabs = {"operations": ["stock", "orders", "projects", "voice"], "growth": ["e1", "e2", "e3", "e4", "e5", "e6"], "finance": ["life", "member", "club"], "sourcing": range(7)}
    KIND = {"sourcing": "step", "growth": "pickidea"}
    text = ""
    for w in (1440, 768, 390):
        g = page(w)
        for v in VIEWS:
            go(g, v)
            for t in tabs.get(v, [None]):
                if t is not None: g.locator(act(KIND.get(v, "tab"), t)).first.click(); g.wait_for_timeout(450)
                s = g.evaluate("document.documentElement.scrollWidth"); text += "\n" + g.inner_text("main")
                if len(g.inner_text("#v-" + v)) < 200: ok(f"has content {w} {v} {t}", False)
                if s > w: ok(f"fits {w} {v} {t}", False, s)
                if SHOTS: g.screenshot(path=f"{SHOTS}/{w}-{v}{'' if t is None else '-' + str(t)}.png", full_page=True)
        small = g.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&parseFloat(getComputedStyle(e).fontSize)<13).length"); ok(f"text size at {w}", small == 0, small)
        ok(f"status, Turn on AI, Email, and LinkedIn sit in the bar at {w}", all(g.locator(".side " + q).first.is_visible() for q in ("#ais", "#ton", ".sft p a:nth-of-type(1)", ".sft p a:nth-of-type(2)")) and g.locator("main > .ft").count() == 0)
        if w == 1440: ok("bar fits the screen", g.evaluate("document.querySelector('.sft').getBoundingClientRect().bottom") <= 900)
    ok("no em dashes or semicolons", "\u2014" not in text and ";" not in text, re.findall(r".{30}[\u2014;].{20}", text)[:4])
    ok("no broken values", not re.search(r"undefined|NaN|\[object|Infinity|\bnull\b", text), re.findall(r".{30}(?:undefined|NaN|\[object|Infinity|null).{20}", text)[:4])
    ok("nothing claims to come from Katie working at Aonic", not re.search(r"I work (with|at) Aonic", text))
    ok("email reads as Email", "gmail" not in text and "Email" in text)
    g = page(1440); ok("sidebar has six pages", [x.strip() for x in g.locator("#nav a").all_inner_texts()] == ["Home", "Sourcing", "Operations", "Growth", "Finance", "Evidence"]); ok("home tells the three-part story", all(x in g.inner_text("#v-home") for x in ("three things have to go right", "Choose the next product", "Keep our promises", "Make each member pay off")))
    for n, v in enumerate(("sourcing", "operations", "finance")): go(g, "home"); g.locator(".st3 button").nth(n).click(); g.wait_for_timeout(300); ok(f"story card opens {v}", g.is_visible("#v-" + v))
    go(g, "home"); ok("three decisions", g.locator("#qs > .q").count() == 3)
    for v in VIEWS[1:] + ["home"]: g.click("#next button"); g.wait_for_timeout(250); ok(f"next link opens {v}", g.is_visible("#v-" + v))
    g.evaluate("location.hash='#agents'"); g.wait_for_timeout(500); ok("old agent links open the supplier step", g.is_visible("#agent") and g.locator("#st-2[aria-current]").count() == 1); g.click("#recorded summary"); ok("a real run can be read", "Acesur" in g.inner_text("#recorded"))
    go(g, "sourcing"); w = g.evaluate("(()=>{const a=document.querySelector('.sth .sub').getBoundingClientRect(),b=document.querySelector('.stage').getBoundingClientRect();return a.width/b.width})()"); ok("intro text spans the box", w > .88, w)

    g = page(1440)
    ok("home leads with what is off track", all(x in g.inner_text("#v-home") for x in ("What needs you today", "Race hydration is oversold by 60", "runs out before its delivery", "4 orders are late")), g.inner_text("#attn")); go(g, "sourcing"); ok("box game is gone", "beat Costco?" not in g.inner_text("#v-home") and not g.locator("#crate").count())
    check = lambda t: (g.fill("#iq", t), g.click("#iform button"), g.wait_for_timeout(200), g.inner_text("#idea"))[3]
    r = check("creatine"); ok("priced product gives a limit", "or less" in r and "Optimum Nutrition" in r and "Build" in r, r); ok("no evaluation until asked", g.locator("#pcard").count() == 0)
    r = check("hydration tablets"); ok("unpriced product stays blank", "What does Costco charge?" in r and "Hydration" in r, r); put0 = lambda k, v: (g.fill("#id-" + k, v), g.press("#id-" + k, "Tab"), g.wait_for_timeout(150)); put0("cp", "16"); put0("cu", "40"); ok("adding a price gives the answer", "deliver it for $9.36 or less" in g.inner_text("#idea"), g.inner_text("#idea"))
    [ok(f"out of scope is refused: {x}", "outside the focus" in check(x)) for x in ("dog food", "coffee", "laundry pods", "ibuprofen", "running shoes")]; r = check("zinc"); ok("a new wellness product is accepted", "Supplements" in r and "Zinc" in r, r); check("<img src=x onerror=window.bad=1> zinc"); ok("typed text cannot run code", g.evaluate("window.bad") is None and not g.locator("#idea img").count())
    check("creatine"); g.click(act("addidea")); g.wait_for_timeout(500); ok("evaluation opens in the same widget", g.locator(".stage #pcard").count() == 1 and "creatine" in g.inner_text("#pcard").lower() and g.evaluate("Store.list('products').length") == 7); [g.click(act("step", n)) for n in range(7)]; g.click(act("cat", "hydration")); ok("categories filter the tiles", g.locator("#chips button").count() == 2, g.locator("#chips button").count()); g.click(act("cat", "all")); g.wait_for_timeout(200); check("collagen"); ok("typing a listed product opens it", "Evaluate collagen powder" in g.inner_text("#pcard")); g.click(act("step", 2))
    pad = g.evaluate("getComputedStyle(document.querySelector('#v-sourcing select')).paddingRight"); ok("dropdown arrow has room", pad == "46px", pad); g.focus("#f-suppliers-s1-stage"); foc = g.evaluate("getComputedStyle(document.activeElement).backgroundRepeat"); ok("one arrow when selected", foc == "no-repeat", foc); go(g, "home")
    first = g.inner_text("#q-col"); go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 3)); g.click(act("choose", "q1")); g.wait_for_timeout(300)
    go(g, "home"); ok("a chosen quote changes the home decision", g.inner_text("#q-col") != first and "example quote" in g.inner_text("#q-col"), g.inner_text("#q-col"))
    go(g, "sourcing"); g.click(act("step", 2)); ok("public page offers the AI link", g.locator("#agent .ton").is_visible() and not g.locator(act("runagent")).count())
    go(g, "sourcing"); g.click(act("step", 3)); g.click(act("readreply")); g.wait_for_timeout(300); t = g.inner_text("#rout"); ok("reads a reply and shows the words", "$9.25" in t and "From the email" in t and "10 weeks" in t, t)
    g.click(act("savereply")); g.fill("#qf-supplier", "Maker One"); g.fill("#qf-testing", "800"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.locator("tr", has_text="Maker One").locator(act("choose")).click()
    def put(sel, v): g.fill(sel, v); g.press(sel, "Tab"); g.wait_for_timeout(60)
    g.click(act("step", 5)); g.click(act("approve")); ok("cannot approve early", g.evaluate("Store.S.products.col.approval") is None and "In research" in g.inner_text("#pcard"))
    g.click(act("step", 0)); g.check("#f-products-col-club-matched"); g.check("#f-products-col-brand-matched"); g.click(act("step", 1)); put("#f-products-col-want-asked", "80"); put("#f-products-col-want-yes", "0"); ok("asking with no interest is not proof", "demand is weak" in g.inner_text("#pcard")); put("#f-products-col-want-yes", "50"); ok("votes alone do not approve", "not validated" in g.inner_text("#pcard")); put("#f-products-col-want-held", "220"); ok("votes replace the guess", "Demand validated" in g.inner_text("#pcard") and abs(g.evaluate("Store.share(P())") - 0.1875) < 1e-6)
    g.click(act("step", 3)); g.locator("tr", has_text="Maker One").locator(act("editquote")).click(); g.check("#qf-verified"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.click(act("step", 5))
    for k in ("coa", "facility", "label", "lab", "panel"):
        g.evaluate("[...document.querySelectorAll('.doc')].forEach(d=>d.open=true)"); put(f"#f-products-col-docs-{k}-ref", "drive/" + k)
        if k == "coa": ok("a file alone is not proof", not g.evaluate("Core.docOk(P().docs.coa)"))
        g.evaluate("[...document.querySelectorAll('.doc')].forEach(d=>d.open=true)"); put(f"#f-products-col-docs-{k}-by", "Sam"); g.fill(f"#f-products-col-docs-{k}-on", "2026-12-20"); g.press(f"#f-products-col-docs-{k}-on", "Tab"); g.wait_for_timeout(60); g.check(f"#f-products-col-docs-{k}-pass")
    ok("ready once all pass", "Ready for a decision" in g.inner_text("#pcard"), g.inner_text("#pcard")[:900]); g.click(act("approve")); ok("still needs a name", g.evaluate("Store.S.products.col.approval") is None); g.fill("#signer", "Sam"); g.click(act("approve")); g.wait_for_timeout(300); ok("approved by a named person", "Approved by Sam" in g.inner_text("#pcard"))
    g.click(act("memo")); t = g.inner_text("#mm"); ok("memo answers the investment questions", all(x in t for x in ("What will it cost to launch?", "due before production", "half of plan", "What else could the money do?", "50 of 80 members", "Most Aonic can pay", "How to negotiate", "Two ways it could go", "Reasons to wait")) and not re.search("undefined|NaN|null", t), t); g.click(act("close"))
    go(g, "operations"); g.click(act("tab", "stock")); ok("approval adds a planned order", "2,000 units" in g.inner_text("#v-operations") and "Approved by Sam" in g.inner_text("#v-operations")); g.reload(); g.wait_for_timeout(1000); ok("work survives a refresh", g.evaluate("Store.S.products.col.approval.by") == "Sam")
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 0)); g.fill("#f-products-col-brand-date", "2026-06-01"); g.press("#f-products-col-brand-date", "Tab"); g.wait_for_timeout(200); g.click(act("step", 5)); ok("a stale brand price ends the approval", "Back in review" in g.inner_text("#pcard")); ok("and holds the order", g.evaluate("Store.S.pos.ncol.status") == "On hold"); go(g, "home"); ok("home says so", "lost its approval" in g.inner_text("#attn"))
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 3)); g.locator("tr", has_text="Maker One").locator(act("counter")).click(); cap = g.evaluate("usd(Store.money(P()).max)"); ceil = g.evaluate("usd(Store.money(P()).regular)"); mail = g.inner_text("#nm"); ok("counteroffer hides the limit", cap not in mail and ceil not in mail and "[Authorized Aonic buyer]" in mail, mail)
    # a yes becomes tracked work
    go(g, "home"); g.click("#qb-post") if "op" not in g.get_attribute("#q-post", "class").split() else None; g.locator("#q-post " + act("decide", "post")).first.click(); g.wait_for_timeout(300); w = g.inner_text("#wip"); ok("approval starts a project", "Lower what we pay for postage" in w and "0 of 7 steps" in w and "Finance" in w, w); g.locator("#wip .wk", has_text="postage").locator("button").click(); pid = g.evaluate("UI.project"); g.check(f"#f-projects-{pid}-steps-0-done"); g.wait_for_timeout(100); put(f"#f-projects-{pid}-blocker", "Waiting for the export"); go(g, "home"); ok("progress and blockers reach home", "1 of 7 steps" in g.inner_text("#wip") and "Waiting for the export" in g.inner_text("#attn")); g.locator("details", has_text="Decided").locator("summary").first.click(); g.locator(act("decide", "post")).first.click(); g.wait_for_timeout(200); ok("reopening stops the work", g.evaluate(f"Store.S.projects['{pid}'].status") == "Stopped")
    # orders, fixes, growth, stock
    go(g, "operations"); g.click(act("tab", "orders")); o = g.inner_text("#v-operations"); ok("late orders split open and past", "4 orders are late right now" in o and "2 lines were skipped" in o, o[:400])
    g.fill("#ca-2105-pack", "Label printer was down"); g.press("#ca-2105-pack", "Tab"); g.fill("#find", "race"); g.wait_for_timeout(500); ok("search narrows the list", g.locator("#v-operations tbody tr").count() == 2, g.locator("#v-operations tbody tr").count()); g.fill("#find", ""); g.wait_for_timeout(500); ok("cause is kept", g.input_value("#ca-2105-pack") == "Label printer was down")
    g.click(act("fixfrom")); g.wait_for_timeout(300); ok("a pattern becomes a fix", g.evaluate("Store.list('projects').length") == 3); pid = g.evaluate("UI.project"); g.select_option(f"#f-projects-{pid}-status", "Closed"); g.wait_for_timeout(200); ok("a fix cannot close without a result", g.evaluate(f"Store.S.projects['{pid}'].status") != "Closed")
    g.click(act("tab", "voice")); g.click(act("triage")); g.wait_for_timeout(300); t = g.inner_text("#tro"); ok("one message, several issues", all(x in t for x in ("safety", "refund", "Cancellation", "Now")), t); g.click(act("count")); ok("message text is not stored", "upset my stomach" not in g.evaluate("localStorage.getItem('operating-lab-4')"))
    before = g.evaluate("Store.stockView().find(s=>s.s.id=='powder').monthly"); go(g, "growth"); g.click("#gi-e5"); g.check("#f-experiments-e5-include"); after = g.evaluate("Store.stockView().find(s=>s.s.id=='powder').monthly"); ok("a growth plan raises stock demand", after > before, (before, after))
    slide = lambda i, v: (g.evaluate(f"(()=>{{const e=document.getElementById('{i}');e.value={v};e.dispatchEvent(new Event('input',{{bubbles:true}}));e.dispatchEvent(new Event('change',{{bubbles:true}}))}})()"), g.wait_for_timeout(120))
    g.click("#gi-e2"); a = g.inner_text("#gout"); slide("r-experiments-e2-lift", 0.3); z = g.inner_text("#gout"); ok("an idea answers as you slide", a != z and "in each group" in z and g.input_value("#r-experiments-e2-lift") == "0.3"); slide("r-experiments-e2-lift", 0); ok("no change is handled", "not zero" in g.inner_text("#gout"))
    n = g.locator(".gi button").count(); g.click(act("newtest")); g.fill("[id$=-title]", "Text reminder"); g.press("[id$=-title]", "Tab"); g.wait_for_timeout(200); ok("your own idea joins the list", g.locator(".gi button").count() == n + 1 and "Text reminder" in g.inner_text(".gi")); g.select_option("#mv", "renew"); g.wait_for_timeout(200); ok("changing the goal changes the answer", "Renewals a year" in g.inner_text("#gout"))
    g.click("#gw details summary"); [(g.fill("#ab-" + k, v), g.press("#ab-" + k, "Tab")) for k, v in (("av", "0"), ("aj", "0"), ("bv", "500"), ("bj", "9"))]; ok("zero visitors is handled", "at least one visitor" in g.inner_text("#about"), g.inner_text("#about")); [(g.fill("#ab-" + k, v), g.press("#ab-" + k, "Tab")) for k, v in (("av", "9000"), ("aj", "180"), ("bv", "9000"), ("bj", "300"))]; ok("a clear result is read", "raised it" in g.inner_text("#about"), g.inner_text("#about"))
    go(g, "finance"); a = g.inner_text("#lout"); slide("r-life-col-peak", 0.4); ok("life cycle follows the slider", g.inner_text("#lout") != a and g.locator("#lch polyline").count() == 1); g.click("#lb-hyd"); ok("another product opens", "Electrolyte sticks" in g.inner_text("#lc")); a = g.inner_text("#lmo"); slide("lm", 20); ok("month slider reads the chart", g.inner_text("#lmo") != a and "20, mature" in g.inner_text("#lm-o")); [(g.click("#tab-lv-" + k), ok(f"{k} view draws", g.locator("#lch polyline").count() == 1)) for k in ("stock", "cash", "sales")]; g.locator("#lch").scroll_into_view_if_needed(); bx = g.locator("#lch").bounding_box(); g.mouse.move(bx["x"] + bx["width"] - 14, bx["y"] + 100); g.wait_for_timeout(150); ok("pointing at the chart picks a month", g.input_value("#lm") == "36", g.input_value("#lm")); g.click(act("lifereset")); ok("settings can be reset", g.input_value("#r-life-hyd-ramp") == "6")
    g.click("#tab-fin-member"); v1 = g.inner_text("#mout"); ok("break-even points show", "Breaks even at $10.84" in g.inner_text("#target"), g.inner_text("#target")); g.click("#pl-col"); g.wait_for_timeout(200); ok("box change moves finance", g.inner_text("#mout") != v1); slide("r-A-postDiscount", 0.5); ok("postage slider moves the member", "adds" in g.inner_text("#mout"), g.inner_text("#mout")); g.click(act("memberreset")); ok("no more than 3 of a product", g.evaluate("(()=>{for(let i=0;i<5;i++)ACT.qty({id:'powder',by:1});return Store.S.plan.lines.powder})()") == 3)
    g.click("#tab-fin-club"); a = g.inner_text("#cout"); g.click(act("clubcase", "conservative")); g.wait_for_timeout(200); ok("a case changes the club", g.inner_text("#cout") != a and g.locator("#ch polyline").count() == 1); g.click(act("clubcase", "base")); slide("r-A-joins", 2000); ok("club chart follows the slider", "2,000" in g.inner_text("#r-A-joins-o")); g.evaluate("ACT.resetyes()")
    go(g, "growth"); g.click("#gi-e4"); g.click(act("testdecision")); go(g, "home"); ok("an idea becomes a decision", "Yearly savings note" in g.evaluate("document.querySelector('#qs').textContent")); g.click(act("brief")); br = g.inner_text("#bf"); ok("brief uses current records", "CEO brief" in br and "Late orders" in br, br[:200])
    g.evaluate("document.querySelector('#later') && (document.querySelector('#later').open=true)"); g.click("#qb-col") if "op" not in g.get_attribute("#q-col", "class").split() else None; g.locator("#q-col " + act("decide")).first.click(); g.wait_for_timeout(200); g.evaluate("Store.S.products.col.club.price=20;Store.save();draw()"); ok("a decision reopens when numbers change", "Numbers changed" in g.inner_text("#q-col"))
    # tours
    for i in range(1):
        g.evaluate("ACT.resetyes()"); go(g, "home"); g.click(act("tour", i)); n = 0
        while g.locator(".tour").count() and n < 10:
            tx = g.inner_text(".tour p"); ok(f"tour {i+1} step {n+1}", len(tx) > 40 and g.locator(".spot").count() == 1 and not re.search("undefined|NaN|Not known", tx), tx); print("       ", tx)
            if SHOTS: g.wait_for_timeout(500); g.screenshot(path=f"{SHOTS}/tour{n+1}.png")
            g.click("#tn"); g.wait_for_timeout(350); n += 1
    # import, export, unsafe text
    go(g, "evidence"); g.click("#copyrec summary")
    with g.expect_download() as d: g.click(act("exportall"))
    data = json.loads(pathlib.Path(d.value.path()).read_text()); ok("export is complete", data["v"] == 4 and len(data["products"]) == 6)
    data["products"]["col"]["name"] = "<img src=x onerror=window.hacked=1>"; data["products"]["col"]["club"]["name"] = "<b onclick=1>x"; g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()}); g.wait_for_timeout(400)
    for v in VIEWS: go(g, v)
    ok("imported text cannot run code", g.evaluate("window.hacked") is None and g.locator("main img").count() == 0); go(g, "evidence");  g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": b"nope"}); g.wait_for_timeout(300); ok("bad files change nothing", g.evaluate("Store.S.products.col.name").startswith("<img"))
    # every button does something
    g.evaluate("ACT.resetyes()"); missing = set()
    for v in VIEWS:
        go(g, v)
        for t in tabs.get(v, [None]):
            if t is not None: g.locator(act(KIND.get(v, "tab"), t)).first.click()
            missing |= set(g.evaluate("[...document.querySelectorAll('[data-act]')].map(b=>b.dataset.act).filter(a=>!ACT[a])")); lab = g.evaluate("[...document.querySelectorAll('main input,main select,main textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.id)"); ok(f"labels {v} {t}", not lab, lab) if lab else None
            dup = g.evaluate("(()=>{const s={};document.querySelectorAll('[id]').forEach(e=>s[e.id]=(s[e.id]||0)+1);return Object.keys(s).filter(k=>s[k]>1)})()"); ok(f"ids {v} {t}", not dup, dup) if dup else None
    # pilot by hand
    g.evaluate("ACT.resetyes()"); go(g, "evidence"); ok("by-hand row starts empty", "about 5 minutes" in g.inner_text("#pv")); g.click(act("handstart")); g.fill("#h-price", "8.9"); g.fill("#h-moq", "50"); g.click("#hform button[type=submit]"); g.wait_for_timeout(200); g.click(act("handstop")); g.wait_for_timeout(200); t = g.inner_text("#pv"); ok("by-hand test is scored", "1 of 10 emails" in t and "1 of 6" in t, t[:500])
    g.evaluate("ACT.resetyes()"); go(g, "evidence"); t = g.inner_text("#v-evidence"); ok("evidence shows the test and its limits", all(x in t for x in ("27 of 60", "7 wrong", "0 of 8 safety", "19 of 20", "not good enough"))); ok("evidence is one short page", g.evaluate("document.documentElement.scrollHeight") < 1500); [d.click() for d in g.locator("#v-evidence details:not(#recorded details) > summary").all()]; ok("every mistake is listed", "blood pressure tablets" in g.inner_text("#pv") and "Northline" in g.inner_text("#pv")); g.fill("#cf", "Kirkland"); g.wait_for_timeout(500); ok("facts can be searched", g.locator("#claims tbody tr").count() > 3 and g.is_visible("#cf"))
    if SHOTS: g.screenshot(path=f"{SHOTS}/mistakes.png", full_page=True)
    old = json.loads(g.evaluate("JSON.stringify(Store.S)")); old["products"] = {"oil": {"id": "oil", "name": "Olive oil"}, "col": old["products"]["col"]}; old["plan"]["lines"]["oil"] = 1; ok("older saved copies are updated", g.evaluate("(r)=>{Store.replace(r);return Object.keys(Store.S.products).sort().join()+','+('oil' in Store.S.plan.lines)}", old) == "bar,col,hyd,mag,plant,prob,false")

    go(g, "sourcing"); g.click(act("memo")); g.wait_for_timeout(200); pathlib.Path("/tmp/package.txt").write_text(g.inner_text("#mm")); ok("package says wait", "Do not order yet" in g.inner_text("#mm")); g.click(act("close"))
    # the live agent, with a stand-in for Claude that returns bad data on purpose
    c = b.new_context(viewport={"width": 1440, "height": 900}); h = c.new_page(); h.set_default_timeout(6000); h.on("pageerror", lambda e: errors.append("agent: " + str(e)))
    h.add_init_script("""window.claude={use:async n=>{if(n!=='sample')return null;const f=async()=>({text:'x'});f.limits=async()=>({webSearch:true});f.json=async q=>{const s=(n,o)=>Object.assign({name:n,url:'https://'+n.toLowerCase()+'.com',place:'Utah',makes:'<img src=x onerror=window.pwn=1>',moq:{value:1500,words:'minimum 1,500 units'},lead:{value:8,words:'8 weeks'},certs:{value:'',words:''}},o);if(q.startsWith('Find 6'))return[s('Alpha'),s('Beta',{moq:{value:99,words:'low minimums'}}),s('Listing',{url:'https://www.alibaba.com/a'}),s('Eagle Labs')];if(q.startsWith('You are checking'))return[s('Alpha',{makes_it:true}),s('Beta',{makes_it:true,moq:{value:5000,words:'5,000 units'}})];if(q.startsWith('Write a short'))return[{name:'Alpha',email:'Subject: hi. We can pay up to $15.65'}];throw{code:'rate_limited'}};return f}}""")
    h.goto(URL, wait_until="domcontentloaded"); h.wait_for_timeout(1000); h.click('#nav a[href="#sourcing"]'); h.click("#ps-col"); h.click(act("step", 2)); h.click(act("runagent")); h.wait_for_timeout(800); t = h.inner_text("#agent")
    ok("Turn on AI hides once Claude is connected", not h.is_visible("#ton") and h.inner_text("#ais") == "Claude is connected")
    ok("agent keeps two and removes two", "2 kept, 2 removed" in t and "directory or marketplace" in t and "already in your supplier list" in t, t[:700]); ok("agent removes an unsupported number", "quoted words do not contain it" in h.evaluate("document.getElementById('agent').textContent")); ok("agent rejects a leaking draft", "15.65" not in h.evaluate("document.getElementById('agent').textContent")); ok("web text cannot run code", h.evaluate("window.pwn") is None)
    h.locator(act("savesupplier")).first.click(); h.wait_for_timeout(200); ok("a person saves the supplier", h.evaluate("Store.suppliersOf('col').some(s=>s.name==='Alpha'&&s.moq===1500)")); h.reload(); h.wait_for_timeout(1000); ok("run history is kept", h.evaluate("Store.S.runs.length") == 1); h.click('#nav a[href="#evidence"]'); h.click(act("pilotai")); h.wait_for_timeout(300); ok("AI errors are explained", "usage limit" in h.inner_text("#toast"), h.inner_text("#toast"))
    ok("every button is wired", not missing, missing); ok("no script errors", not errors, errors[:5])
print("\n%d failed" % len(fails)); sys.exit(1 if fails else 0)
