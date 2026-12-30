"""Browser checks. Run: python3 tests/browser_test.py [url] [screenshot folder]"""
import sys, re, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != "-" else (ROOT / "index.html").as_uri()
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
VIEWS = ["home", "sourcing", "operations", "growth", "finance"]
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
    openall = lambda g: (g.evaluate("document.querySelectorAll('#pcard .pane > details').forEach(d=>d.open=true)"), g.wait_for_timeout(80))
    tabs = {"operations": ["customers", "products", "warehouse", "logistics"], "growth": ["ads", "partners", "refer", "ship"], "sourcing": range(3)}
    KIND = {"sourcing": "step", "growth": "picktactic", "operations": "area"}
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
    ok("email reads as Email", "gmail" not in text and "Email" in g.inner_text(".side"))
    g = page(1440); ok("sidebar has five pages", [x.strip() for x in g.locator("#nav a").all_inner_texts()] == ["Home", "Market", "Operations", "Growth", "Finance"])
    go(g, "home"); h0 = g.inner_text("#v-home"); ok("home ranks opportunities", g.inner_text("#v-home h1") == "Home" and g.locator("#ops .q").count() == 8 and "Reduce shipping" in g.inner_text("#now") and g.locator("#now .q").count() == 3 and g.locator("#later .q").count() == 5)
    ok("an open opportunity answers every question", all(x in h0 for x in ("Why it might matter", "What could go wrong", "How to find out", "Where the number comes from", "What does Aonic pay to ship")))
    ok("home has no extra controls", not g.locator("#v-home .seg").count())
    for i in range(8):
        k = g.evaluate(f"opportunities()[{i}].k"); g.evaluate(f"UI.open='{k}';draw()"); g.wait_for_timeout(100); g.locator(f"#q-{k} [data-act=goto]").click(); g.wait_for_timeout(200); ok(f"{k} leads to its analysis", not g.is_visible("#v-home")); go(g, "home")
    ok("briefing is gone", not g.locator(act("brief")).count())
    for v, n in zip(VIEWS, ("Home", "Market", "Operations", "Growth", "Finance")): go(g, v); ok(f"title matches the sidebar: {n}", g.inner_text(f"#v-{v} h1") == n)
    for v in VIEWS: go(g, v); n = len(g.inner_text("main").split()); ok(f"{v} stays short", n <= 300, n)
    go(g, "home")
    ok("no next links", not g.locator("#next, .nx").count())
    g.evaluate("location.hash='#agents'"); g.wait_for_timeout(500); g.evaluate("document.getElementById('more')?.setAttribute('open','')"); ok("old agent links open the supplier step", g.is_visible("#agent") and g.locator("#st-1[aria-pressed=true]").count() == 1); g.evaluate("location.hash='#evidence'"); g.wait_for_timeout(300); ok("old evidence links open home", g.is_visible("#v-home"))

    g = page(1440)
    go(g, "sourcing")
    check = lambda t: (g.fill("#iq", t), g.click("#iform button"), g.wait_for_timeout(200), g.inner_text("#idea"))[3]
    r = check("creatine"); ok("priced product gives a limit", "Aonic can pay a maker up to" in r and "Optimum Nutrition" in r, r); ok("no evaluation until asked", g.locator("#pcard").count() == 0)
    r = check("hydration tablets"); ok("unpriced product stays blank", "What does Costco charge?" in r and "Hydration" in r, r); put0 = lambda k, v: (g.fill("#id-" + k, v), g.press("#id-" + k, "Tab"), g.wait_for_timeout(150)); put0("cp", "16"); put0("cu", "40"); ok("adding a price gives the answer", "up to $9.36" in g.inner_text("#idea"), g.inner_text("#idea"))
    [ok(f"out of scope is refused: {x}", "outside the focus" in check(x)) for x in ("dog food", "coffee", "laundry pods", "ibuprofen", "running shoes")]; r = check("zinc"); ok("a new wellness product is accepted", "Supplements" in r and "Zinc" in r, r); check("<img src=x onerror=window.bad=1> zinc"); ok("typed text cannot run code", g.evaluate("window.bad") is None and not g.locator("#idea img").count())
    check("creatine"); g.click(act("addidea")); g.wait_for_timeout(500); ok("evaluation opens in the same widget", g.locator(".stage #pcard").count() == 1 and "creatine" in g.inner_text("#pcard").lower() and g.evaluate("Store.list('products').length") == 7); [g.click(act("step", n)) for n in range(3)]; g.click(act("cat", "hydration")); ok("categories filter the tiles", g.locator("#chips button").count() == 2, g.locator("#chips button").count()); g.click(act("cat", "all")); g.wait_for_timeout(200); check("collagen"); ok("typing a listed product opens it", "Does collagen powder fit Aonic?" in g.inner_text("#pcard")); g.click(act("step", 1)); openall(g)
    g.evaluate("document.getElementById('more')?.setAttribute('open','')"); pad = g.evaluate("getComputedStyle(document.querySelector('#v-sourcing select')).paddingRight"); ok("dropdown arrow has room", pad == "46px", pad); g.focus("#f-suppliers-s1-stage"); foc = g.evaluate("getComputedStyle(document.activeElement).backgroundRepeat"); ok("one arrow when selected", foc == "no-repeat", foc); go(g, "home")
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 2)); openall(g); g.click(act("choose", "q1")); g.wait_for_timeout(300)
    go(g, "sourcing"); g.click(act("step", 1)); openall(g); g.evaluate("document.getElementById('more')?.setAttribute('open','')"); ok("public page offers the AI link", g.locator("#agent .ton").is_visible() and not g.locator(act("runagent")).count())
    go(g, "sourcing"); g.click(act("step", 2)); openall(g); g.click(act("readreply")); g.wait_for_timeout(300); t = g.inner_text("#rout"); ok("reads a reply and shows the words", "$9.25" in t and "From the email" in t and "10 weeks" in t, t)
    g.click(act("savereply")); g.fill("#qf-supplier", "Maker One"); g.fill("#qf-testing", "800"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.locator("tr", has_text="Maker One").locator(act("choose")).click()
    def put(sel, v): g.fill(sel, v); g.press(sel, "Tab"); g.wait_for_timeout(60)
    g.click(act("step", 2)); openall(g); g.check("#f-products-col-club-matched"); g.check("#f-products-col-brand-matched"); g.click(act("step", 2)); openall(g); put("#f-products-col-want-asked", "80"); put("#f-products-col-want-yes", "0"); ok("asking with no interest is not proof", "demand is weak" in g.inner_text("#pcard")); put("#f-products-col-want-yes", "50"); ok("votes alone do not approve", "not validated" in g.inner_text("#pcard")); put("#f-products-col-want-held", "220"); ok("votes replace the guess", "Demand validated" in g.inner_text("#pcard") and abs(g.evaluate("Store.share(P())") - 0.1875) < 1e-6)
    g.click(act("step", 2)); openall(g); g.locator("tr", has_text="Maker One").locator(act("editquote")).click(); g.check("#qf-verified"); g.click("#qform button[type=submit]"); g.wait_for_timeout(300); g.click(act("step", 0)); openall(g)
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 2)); openall(g); g.locator("tr", has_text="Maker One").locator(act("counter")).click(); cap = g.evaluate("usd(Store.money(P()).max)"); ceil = g.evaluate("usd(Store.money(P()).regular)"); mail = g.inner_text("#nm"); ok("counteroffer hides the limit", cap not in mail and ceil not in mail and "[Authorized Aonic buyer]" in mail, mail)
    slide = lambda i, v: (g.evaluate(f"(()=>{{const e=document.getElementById('{i}');e.value={v}*(Number(e.dataset.k)||1);e.dispatchEvent(new Event('input',{{bubbles:true}}));e.dispatchEvent(new Event('change',{{bubbles:true}}))}})()"), g.wait_for_timeout(120))
    go(g, "growth"); g.select_option("#kpi", "members"); g.wait_for_timeout(150)
    g.click("#gi-refer"); a = g.inner_text("#gtop"); slide("r-tactics-refer-per100", 80); ok("a tactic moves the goal", g.inner_text("#gtop") != a); g.uncheck("#f-tactics-refer-on"); g.wait_for_timeout(150); ok("a tactic can be switched off", "Off." in g.inner_text("#gi-refer")); ok("no status words on tiles", "Idea" not in g.inner_text("#gi"))
    for k in ("renew", "orders", "fees", "members"): g.select_option("#kpi", k); g.wait_for_timeout(200); ok(f"goal works: {k}", g.locator("#gch polyline").count() == 2 and not re.search("NaN|undefined", g.inner_text("#v-growth")))
    want = {"members": "Paid ads", "renew": "Check in before renewal", "orders": "Refill reminders", "fees": "Refer a friend"}; avoid = {"members": "Refill reminders", "renew": "Paid ads", "orders": "Check in before renewal", "fees": "Members vote"}
    for k in want: g.select_option("#kpi", k); g.wait_for_timeout(150); x = g.inner_text("#gi"); ok(f"tactics fit the goal: {k}", want[k] in x and avoid[k] not in x, x)
    g.select_option("#kpi", "members"); g.wait_for_timeout(150); a = g.inner_text("#gtop"); g.fill("#r-months", "36"); g.press("#r-months", "Tab"); g.wait_for_timeout(200); ok("months is a plain number", g.inner_text("#gtop") != a and not g.locator(".kase").count() and "Month 36" in g.evaluate("document.getElementById('gch').textContent")); g.fill("#r-months", "900"); g.press("#r-months", "Tab"); g.wait_for_timeout(200); ok("months stay sensible", g.input_value("#r-months") == "60"); g.fill("#r-months", "24"); g.press("#r-months", "Tab")
    g.click(act("newgoal")); g.fill("#ng-name", "<b>Late orders</b>"); g.select_option("#ng-kind", "service"); g.fill("#ng-now", "40"); g.fill("#ng-target", "5"); g.click("#gform button[type=submit]"); g.wait_for_timeout(300); x = g.inner_text("#v-growth"); ok("your own goal comes with fitting tactics", "Automate order status" in x and "80% of the way to 5" in x and g.locator("#gch polyline").count() == 2 and not g.locator("#v-growth b b").count(), x)
    a = g.inner_text("#gtop"); g.locator("#tc input[data-live]").first.evaluate("e=>{e.value=-9;e.dispatchEvent(new Event('input',{bubbles:true}))}"); g.wait_for_timeout(100); ok("your own goal follows its tactics", g.inner_text("#gtop") != a and "reaches the goal" in g.inner_text("#gtop"), g.inner_text("#gtop")); g.reload(); g.wait_for_timeout(900); ok("your own goal is saved", "Late orders" in g.inner_text("#v-growth")); g.click(act("newtactic")); g.click(act("droptactic")); g.click(act("dropgoal")); g.wait_for_timeout(200); ok("your own goal can be removed", g.input_value("#kpi") == "members")
    g.fill("#r-goals-members", "20000"); g.press("#r-goals-members", "Tab"); g.wait_for_timeout(200); ok("a reachable goal is reached", "reaches the goal" in g.inner_text("#gtop")); n = g.locator("#gi button").count(); g.click(act("newtactic")); ok("your own tactic joins", g.locator("#gi button").count() == n + 1); g.click(act("droptactic"))
    for v in VIEWS: go(g, v); ok(f"no sliders on {v}", not g.locator("input[type=range]").count())
    go(g, "operations"); g.fill("#sz", "37500"); g.wait_for_timeout(100); ok("typing a club size updates as you type", "616" in g.inner_text("#ar-warehouse") and g.evaluate("document.activeElement.id") == "sz", g.inner_text("#ar-warehouse")); g.press("#sz", "Tab"); g.wait_for_timeout(100); ok("large numbers get commas", g.input_value("#sz") == "37,500"); g.fill("#sz", "abc"); g.press("#sz", "Tab"); g.wait_for_timeout(100); ok("words are ignored", g.input_value("#sz") == "37,500"); g.fill("#sz", "2,000,000"); g.press("#sz", "Tab"); g.wait_for_timeout(100); ok("commas can be typed", "2M" in g.inner_text("#odet"))
    ok("every page says the numbers are examples", all((go(g, v), "Example numbers" in g.inner_text(f"#v-{v} .hd"))[1] for v in VIEWS))
    go(g, "sourcing"); g.click("#mk-cats"); ok("categories compare four", g.locator("#catb tr").count() == 4 and "$6,491" in g.inner_text("#catb") and "study first" in g.inner_text("#cbest")); a = g.inner_text("#catb"); g.fill("#r-A-cheaper", "30"); g.wait_for_timeout(100); ok("a bigger saving changes the table", g.inner_text("#catb") != a); g.fill("#r-A-cheaper", "15"); g.press("#r-A-cheaper", "Tab")
    g.click("#mk-ai"); x = g.inner_text("#v-sourcing"); ok("the AI result shows both scores and its limits", all(q in x for q in ("57 of 60", "27 of 60", "8 of 8", "Time saved has not been measured"))); g.click("#mk-products")
    go(g, "operations"); g.click("#ar-customers"); a = g.inner_text("#fxs"); ok("customers get a best plan", "Best plan" in a); g.fill("#r-fix-hire-run", "1"); g.wait_for_timeout(100); ok("a new cost changes the plan", g.inner_text("#fxh") != a.split("\n")[0], g.inner_text("#fxh")); g.evaluate("Store.S.fix.hire.run=5000;draw()")
    go(g, "growth"); g.evaluate("Object.values(Store.S.tactics).forEach(t=>t.on=false);['ads','partners'].forEach(k=>Store.S.tactics[k].on=true);UI.tac='ads';draw()"); x = g.inner_text("#tout"); ok("a tactic shows cost and payback", "Cost for each new member" in x and "Pays that back" in x, x); ok("nothing starts as proven", "0 of 2 tactics proven" in g.inner_text("#gtop")); k = g.evaluate("UI.tac"); g.select_option("#tc select", label="Proven"); g.wait_for_timeout(100); ok("a stage counts as proven", "1 of 2" in g.inner_text("#gtop"), g.inner_text("#gtop")); go(g, "finance"); a = g.inner_text("#fc"); g.evaluate("k=>{Store.S.tactics[k].on=false;draw()}", k); ok("Growth changes the cash plan", g.inner_text("#fc") != a); g.evaluate("k=>{Store.S.tactics[k].on=true;delete Store.S.tactics[k].stage;draw()}", k)
    go(g, "operations"); ok("operations is one widget with four areas", g.locator("#v-operations .stage").count() == 1 and [x.split("\n")[0] for x in g.locator("#o4 button").all_inner_texts()] == ["Customers", "Products", "Warehouse", "Logistics"])
    g.click("#ar-warehouse"); slide("sz", 10000); ok("a small club fits the warehouse", "OK" in g.inner_text("#ar-warehouse")); slide("sz", 1000000); ok("a million members does not", "Too much" in g.inner_text("#ar-warehouse") and "more than it can ship" in g.inner_text("#odet") and "Best plan" in g.inner_text("#fxs")); a = g.inner_text("#odet"); slide("r-A-shipCapacity", 20000); ok("a bigger warehouse fixes it", "Today's space is enough" in g.inner_text("#odet"), g.inner_text("#odet"))
    g.click("#ar-products"); slide("sz", 5000); a = g.inner_text("#odet"); slide("r-A-products", 40); ok("too many products for a small club", "Wait to add" in g.inner_text("#odet"), g.inner_text("#odet")); g.click("#ar-logistics"); a = g.inner_text("#odet"); slide("r-A-postDiscount", 0.5); ok("postage moves logistics", g.inner_text("#odet") != a); g.click("#ar-customers"); ok("customers shows the team", "team can answer 40" in g.inner_text("#odet")); g.evaluate("ACT.resetyes()")
    go(g, "sourcing"); g.click(act("product", "col")); g.click(act("step", 0)); ok("fit shows six pictures", g.locator(".fc").count() == 6 and "Saves a buyer $164 a year" in g.inner_text(".fit") and "Adds $1.05 to a box" in g.inner_text(".fit"), g.inner_text(".fit")); g.click(act("step", 1)); x = g.inner_text("#case"); ok("the maker check names makers and limits", all(q in x for q in ("Eagle Labs", "On NSF's list", "Its own claim", "do not order yet", "Nobody was contacted"))); ok("no email shows a price limit", not re.search(r"15\.65|20\.52|9\.95", g.evaluate("Object.values(CASE.emails).join()"))); ok("market signals are gone", not g.locator(".sig").count())
    go(g, "finance"); x = g.inner_text("#fm"); ok("finance answers in one line", "Is a member worth it?" in x and "Yes, about $" in x and g.locator(".wf").count() == 6, x); ok("the pieces add up to the two-year model", g.evaluate("(()=>{const A=Store.S.A;return Math.abs(Core.sum(memberParts().map(r=>r[1]))-Core.twoYear(Store.planBox(),A.orders,A.standardFee,A).total)})()") < 1e-6)
    a = g.inner_text("#fc"); slide("r-A-fixed", 500000); ok("fixed costs move break-even", g.inner_text("#fc") != a and g.locator("#fch polyline").count() == 3); slide("r-A-orders", 12); ok("too many shipped orders lose money", "No, about $" in g.inner_text("#fm") and "Yes" not in g.inner_text("#fm"), g.inner_text("#fm")); g.fill("#r-A-renew", "150"); g.press("#r-A-renew", "Tab"); g.wait_for_timeout(100); ok("percents stay under 100", g.input_value("#r-A-renew") == "100"); g.evaluate("document.getElementById('asm').open=true"); x = g.inner_text("#asm"); ok("assumptions are grouped", g.locator(".asmg section").count() == 6 and all(q in x for q in ("Membership", "Shipping", "Club size", "Pricing rule", "Warehouse and support", "Products and makers"))); g.fill("#a-A-cac", "10"); g.wait_for_timeout(100); ok("an assumption moves the answer", g.evaluate("Store.S.A.cac") == 10); g.click(act("finreset")); ok("finance resets", "Yes, about $" in g.inner_text("#fm"))
    # import, export, unsafe text
    go(g, "finance"); g.click("#yours summary")
    with g.expect_download() as d: g.click(act("exportall"))
    data = json.loads(pathlib.Path(d.value.path()).read_text()); ok("export is complete", data["v"] == 4 and len(data["products"]) >= 6)
    data["products"]["col"]["name"] = "<img src=x onerror=window.hacked=1>"; data["products"]["col"]["club"]["name"] = "<b onclick=1>x"; g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()}); g.wait_for_timeout(400)
    for v in VIEWS: go(g, v)
    ok("imported text cannot run code", g.evaluate("window.hacked") is None and g.locator("main img").count() == 0); go(g, "finance"); g.set_input_files("#imp", {"name": "a.json", "mimeType": "application/json", "buffer": b"nope"}); g.wait_for_timeout(300); ok("bad files change nothing", g.evaluate("Store.S.products.col.name").startswith("<img"))
    # every button does something
    g.evaluate("ACT.resetyes()"); missing = set()
    for v in VIEWS:
        go(g, v)
        for t in tabs.get(v, [None]):
            if t is not None: g.locator(act(KIND.get(v, "tab"), t)).first.click()
            missing |= set(g.evaluate("[...document.querySelectorAll('[data-act]')].map(b=>b.dataset.act).filter(a=>!ACT[a])")); lab = g.evaluate("[...document.querySelectorAll('main input,main select,main textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.id)"); ok(f"labels {v} {t}", not lab, lab) if lab else None
            dup = g.evaluate("(()=>{const s={};document.querySelectorAll('[id]').forEach(e=>s[e.id]=(s[e.id]||0)+1);return Object.keys(s).filter(k=>s[k]>1)})()"); ok(f"ids {v} {t}", not dup, dup) if dup else None
    old = json.loads(g.evaluate("JSON.stringify(Store.S)")); old["products"] = {"oil": {"id": "oil", "name": "Olive oil"}, "col": old["products"]["col"]}; old["plan"]["lines"]["oil"] = 1; ok("older saved copies are updated", g.evaluate("(r)=>{Store.replace(r);return Object.keys(Store.S.products).sort().join()+','+('oil' in Store.S.plan.lines)}", old) == "bar,col,hyd,mag,plant,prob,false")

    # the live agent, with a stand-in for Claude that returns bad data on purpose
    c = b.new_context(viewport={"width": 1440, "height": 900}); h = c.new_page(); h.set_default_timeout(6000); h.on("pageerror", lambda e: errors.append("agent: " + str(e)))
    h.add_init_script("""window.claude={use:async n=>{if(n!=='sample')return null;const f=async()=>({text:'x'});f.limits=async()=>({webSearch:true});f.json=async q=>{const s=(n,o)=>Object.assign({name:n,url:'https://'+n.toLowerCase()+'.com',place:'Utah',makes:'<img src=x onerror=window.pwn=1>',moq:{value:1500,words:'minimum 1,500 units'},lead:{value:8,words:'8 weeks'},certs:{value:'',words:''}},o);if(q.startsWith('Find 6'))return[s('Alpha'),s('Beta',{moq:{value:99,words:'low minimums'}}),s('Listing',{url:'https://www.alibaba.com/a'}),s('Eagle Labs')];if(q.startsWith('You are checking'))return[s('Alpha',{makes_it:true}),s('Beta',{makes_it:true,moq:{value:5000,words:'5,000 units'}})];if(q.startsWith('Write a short'))return[{name:'Alpha',email:'Subject: hi. We can pay up to $15.65'}];throw{code:'rate_limited'}};return f}}""")
    h.goto(URL, wait_until="domcontentloaded"); h.wait_for_timeout(1000); h.click('#nav a[href="#sourcing"]'); h.click("#ps-col"); h.click(act("step", 1)); h.click(act("runagent")); h.wait_for_timeout(800); t = h.inner_text("#agent")
    ok("Turn on AI hides once Claude is connected", not h.is_visible("#ton") and h.inner_text("#ais") == "Claude is connected")
    ok("agent keeps two and removes two", "2 kept, 2 removed" in t and "directory or marketplace" in t and "already in your supplier list" in t, t[:700]); ok("agent removes an unsupported number", "quoted words do not contain it" in h.evaluate("document.getElementById('agent').textContent")); ok("agent rejects a leaking draft", "15.65" not in h.evaluate("document.getElementById('agent').textContent")); ok("web text cannot run code", h.evaluate("window.pwn") is None)
    h.locator(act("savesupplier")).first.click(); h.wait_for_timeout(200); ok("a person saves the supplier", h.evaluate("Store.suppliersOf('col').some(s=>s.name==='Alpha'&&s.moq===1500)")); h.reload(); h.wait_for_timeout(1000); ok("run history is kept", h.evaluate("Store.S.runs.length") == 1)
    ok("every button is wired", not missing, missing); ok("no script errors", not errors, errors[:5])
print("\n%d failed" % len(fails)); sys.exit(1 if fails else 0)
