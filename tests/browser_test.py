"""Browser checks. Run: python3 tests/browser_test.py [url] [screenshot folder]"""
import sys, re, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "-" else (ROOT / "index.html").as_uri()
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
VIEWS = ["home", "sourcing", "operations", "growth", "finance", "agents", "evidence"]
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
    tabs = {"operations": ["stock", "orders", "projects", "voice"], "growth": ["tests", "result", "capacity"], "sourcing": range(6)}
    text = ""
    for w in (1440, 768, 390):
        g = page(w)
        for v in VIEWS:
            go(g, v)
            for t in tabs.get(v, [None]):
                if t is not None: g.locator(act("step" if v == "sourcing" else "tab", t)).first.click(); g.wait_for_timeout(450)
                s = g.evaluate("document.documentElement.scrollWidth"); text += "\n" + g.inner_text("main")
                if len(g.inner_text("#v-" + v)) < 200: ok(f"has content {w} {v} {t}", False)
                if s > w: ok(f"fits {w} {v} {t}", False, s)
                if SHOTS: g.screenshot(path=f"{SHOTS}/{w}-{v}{'' if t is None else '-' + str(t)}.png", full_page=True)
        small = g.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.childNodes.length&&[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&parseFloat(getComputedStyle(e).fontSize)<13).length"); ok(f"text size at {w}", small == 0, small)
    ok("no em dashes or semicolons", "\u2014" not in text and ";" not in text, re.findall(r".{30}[\u2014;].{20}", text)[:4])
    ok("no broken values", not re.search(r"undefined|NaN|\[object|Infinity|\bnull\b", text), re.findall(r".{30}(?:undefined|NaN|\[object|Infinity|null).{20}", text)[:4])
    ok("nothing claims to come from Katie working at Aonic", not re.search(r"I work (with|at) Aonic", text))

    g = page(1440)
    ok("box game is gone", "beat Costco?" not in g.inner_text("#v-home") and not g.locator("#crate").count())
    check = lambda t: (g.fill("#iq", t), g.click("#iform button"), g.wait_for_timeout(200), g.inner_text("#idea"))[3]
    r = check("dog treats"); ok("priced product gives a limit", "or less" in r and "$12.49" not in r and "Kirkland soft dog biscuits" in r, r)
    r = check("maple syrup"); ok("unpriced product stays blank", "What does Costco charge?" in r and "Groceries" in r, r); g.fill("#id-cp", "16"); g.press("#id-cp", "Tab"); g.fill("#id-cu", "1"); g.press("#id-cu", "Tab"); g.wait_for_timeout(200); ok("adding a price gives the answer", "deliver it for $9.36 or less" in g.inner_text("#idea"), g.inner_text("#idea"))
    r = check("running shoes"); ok("out of scope is refused", "outside Aonic" in r, r); r = check("zorbix"); g.select_option("#icat", "home"); g.click(act("ideacat")); ok("unknown product takes a category", "Household essentials" in g.inner_text("#idea")); r = check("<img src=x onerror=window.bad=1>"); ok("typed text cannot run code", g.evaluate("window.bad") is None and not g.locator("#idea img").count())
    check("shampoo"); g.click(act("addidea")); g.wait_for_timeout(400); ok("product goes to sourcing", "Shampoo" in g.inner_text("#pcard") and g.evaluate("Store.list('products').length") == 6); [g.click(act("step", n)) for n in range(6)]; go(g, "agents"); g.select_option("#agp", label="Shampoo"); ok("agents cover any product", "shampoo" in g.inner_text("#verdict").lower()); go(g, "home"); g.click(act("cat", "pet")); ok("categories filter", g.locator("#chips button").count() == 4, g.locator("#chips button").count())
    pad = g.evaluate("getComputedStyle(document.querySelector('#v-home select')).paddingRight"); ok("dropdown arrow has room", pad == "46px", pad); g.evaluate("UI.cat='all';ACT.resetyes()")
    first = g.inner_text("#q-col"); go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 2)); g.click(act("choose", "q1")); g.wait_for_timeout(300)
    go(g, "home"); ok("a chosen quote changes the home decision", g.inner_text("#q-col") != first and "example quote" in g.inner_text("#q-col"), g.inner_text("#q-col"))
    go(g, "agents"); g.select_option("#agp", "col"); ok("agents read the same quote", "Example supplier A" in g.inner_text("#v-agents"))
    # quote reading, checking, and saving
    go(g, "sourcing"); g.click(act("step", 2)); g.click(act("readreply")); g.wait_for_timeout(300); r = g.inner_text("#rout"); ok("reads a reply and shows the words", "$9.25" in r and "From the email" in r and "10 weeks" in r, r)
    g.click(act("savereply")); g.fill("#qf-supplier", "Maker One"); g.fill("#qf-testing", "800"); g.fill("#qf-price", "9.25"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); ok("quote is saved as not checked", "Not checked yet" in g.inner_text("#pcard"))
    g.locator("tr", has_text="Maker One").locator(act("choose")).click(); g.wait_for_timeout(200); g.click(act("step", 4)); ok("cannot approve early", "open" in g.inner_text("#pcard") and "In research" in g.inner_text("#pcard")); g.click(act("approve")); ok("approve is refused", g.evaluate("Store.S.products.col.approval") is None)
    # meet every requirement
    g.fill("#f-products-col-checks-quality", "COA lot 12 on file"); g.press("#f-products-col-checks-quality", "Tab"); g.fill("#f-products-col-checks-testing", "Passed, Jan 4"); g.press("#f-products-col-checks-testing", "Tab"); g.click(act("step", 0)); g.check("#f-products-col-club-matched"); g.click(act("step", 2)); g.locator("tr", has_text="Maker One").locator(act("editquote")).click(); g.check("#qf-verified"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.click(act("step", 4))
    ok("ready once all pass", "Ready for a decision" in g.inner_text("#pcard"), g.inner_text("#pcard")); g.click(act("approve")); ok("still needs a name", g.evaluate("Store.S.products.col.approval") is None); g.fill("#signer", "Sam"); g.click(act("approve")); g.wait_for_timeout(300); ok("approved by a named person", "Approved by Sam" in g.inner_text("#pcard"))
    go(g, "operations"); ok("approval adds a planned order", "2,000 units" in g.inner_text("#v-operations") and "Approved by Sam" in g.inner_text("#v-operations"))
    g.reload(); g.wait_for_timeout(1000); ok("work survives a refresh", g.evaluate("Store.S.products.col.approval.by") == "Sam")
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 2)); g.locator("tr", has_text="Maker One").locator(act("editquote")).click(); g.fill("#qf-price", "9.75"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.click(act("step", 4)); ok("a new price ends the approval", "Back in review" in g.inner_text("#pcard")); go(g, "operations"); ok("and holds the order", g.evaluate("Store.S.pos.ncol.status") == "On hold")
    # counteroffer keeps the limit private
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 2)); g.locator("tr", has_text="Maker One").locator(act("counter")).click(); cap = g.evaluate("usd(Store.money(P()).max)"); ceil = g.evaluate("usd(Store.money(P()).regular)"); mail = g.inner_text("#nm"); ok("counteroffer hides the limit", cap not in mail and ceil not in mail and "[Authorized Aonic buyer]" in mail, mail)
    # orders, fixes, growth, stock
    go(g, "operations"); g.click(act("tab", "orders")); o = g.inner_text("#v-operations"); ok("late orders split open and past", "4 orders are late right now" in o and "2 lines were skipped" in o, o[:400])
    g.fill("#ca-2105-pack", "Label printer was down"); g.press("#ca-2105-pack", "Tab"); g.fill("#find", "race"); g.wait_for_timeout(500); ok("search narrows the list", g.locator("#v-operations tbody tr").count() == 2, g.locator("#v-operations tbody tr").count()); g.fill("#find", ""); g.wait_for_timeout(500); ok("cause is kept", g.input_value("#ca-2105-pack") == "Label printer was down")
    g.click(act("fixfrom")); g.wait_for_timeout(300); ok("a pattern becomes a fix", g.evaluate("Store.list('projects').length") == 2); pid = g.evaluate("UI.project"); g.select_option(f"#f-projects-{pid}-status", "Closed"); g.wait_for_timeout(200); ok("a fix cannot close without a result", g.evaluate(f"Store.S.projects['{pid}'].status") != "Closed")
    g.click(act("tab", "voice")); g.click(act("triage")); g.wait_for_timeout(300); t = g.inner_text("#tro"); ok("one message, several issues", all(x in t for x in ("safety", "refund", "Cancellation", "Now")), t); g.click(act("count")); ok("message text is not stored", "upset my stomach" not in g.evaluate("localStorage.getItem('operating-lab-3')"))
    before = g.evaluate("Store.stockView().find(s=>s.s.id=='powder').monthly"); go(g, "growth"); g.click("#ex-e5 summary"); g.check("#f-experiments-e5-include"); after = g.evaluate("Store.stockView().find(s=>s.s.id=='powder').monthly"); ok("a growth plan raises stock demand", after > before, (before, after))
    g.click(act("tab", "result")); g.fill("#f-ab-av", "0"); g.press("#f-ab-av", "Tab"); ok("zero visitors is handled", "at least one visitor" in g.inner_text("#v-growth"))
    go(g, "finance"); v1 = g.inner_text("#v-finance"); g.click("#pl-col"); g.wait_for_timeout(200); ok("box change moves finance", g.inner_text("#v-finance") != v1); ok("no more than 3 of a product", g.evaluate("(()=>{for(let i=0;i<5;i++)ACT.qty({id:'powder',by:1});return Store.S.plan.lines.powder})()") == 3)
    go(g, "agents"); g.click(act("agentdecision")); go(g, "home"); ok("agents can add a decision", "From Agents" in g.inner_text("#qs")); g.click(act("brief")); br = g.inner_text("#bf"); ok("brief uses current records", "CEO brief" in br and "Late orders" in br, br[:200])
    g.click("#qb-wash") if "op" not in g.get_attribute("#q-wash", "class").split() else None; g.locator("#q-wash " + act("decide")).first.click(); g.wait_for_timeout(200); g.evaluate("Store.S.products.wash.club.price=8;Store.save();draw()"); ok("a decision reopens when numbers change", "Numbers changed" in g.inner_text("#q-wash"))
    # tours
    for i in range(3):
        g.evaluate("ACT.resetyes()"); go(g, "home"); g.click(act("tour", i)); n = 0
        while g.locator(".tour").count() and n < 8:
            tx = g.inner_text(".tour p"); ok(f"tour {i+1} step {n+1}", len(tx) > 40 and g.locator(".spot").count() == 1 and not re.search("undefined|NaN|Not known", tx), tx); print("       ", tx)
            if SHOTS and n == 1: g.wait_for_timeout(700); g.screenshot(path=f"{SHOTS}/tour{i+1}.png")
            g.click("#tn"); g.wait_for_timeout(350); n += 1
    # import, export, unsafe text
    go(g, "evidence");
    with g.expect_download() as d: g.click(act("exportall"))
    data = json.loads(pathlib.Path(d.value.path()).read_text()); ok("export is complete", data["v"] == 3 and len(data["products"]) == 5)
    data["products"]["col"]["name"] = "<img src=x onerror=window.hacked=1>"; data["products"]["col"]["club"]["name"] = "<b onclick=1>x"; g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()}); g.wait_for_timeout(400)
    for v in VIEWS: go(g, v)
    ok("imported text cannot run code", g.evaluate("window.hacked") is None and g.locator("main img").count() == 0); go(g, "evidence"); g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": b"nope"}); g.wait_for_timeout(300); ok("bad files change nothing", g.evaluate("Store.S.products.col.name").startswith("<img"))
    # every button does something
    g.evaluate("ACT.resetyes()"); missing = set()
    for v in VIEWS:
        go(g, v)
        for t in tabs.get(v, [None]):
            if t is not None: g.locator(act("step" if v == "sourcing" else "tab", t)).first.click()
            missing |= set(g.evaluate("[...document.querySelectorAll('[data-act]')].map(b=>b.dataset.act).filter(a=>!ACT[a])")); lab = g.evaluate("[...document.querySelectorAll('main input,main select,main textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.id)"); ok(f"labels {v} {t}", not lab, lab) if lab else None
            dup = g.evaluate("(()=>{const s={};document.querySelectorAll('[id]').forEach(e=>s[e.id]=(s[e.id]||0)+1);return Object.keys(s).filter(k=>s[k]>1)})()"); ok(f"ids {v} {t}", not dup, dup) if dup else None
    ok("every button is wired", not missing, missing); ok("no script errors", not errors, errors[:5])
print("\n%d failed" % len(fails)); sys.exit(1 if fails else 0)
