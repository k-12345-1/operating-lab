# Operating Lab

A growth and operations dashboard for the leadership team of a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

It answers five questions a CEO would ask. It does not manage orders, tickets, or approvals.

| Page | Question | What you can do |
| --- | --- | --- |
| Home | What should Aonic prioritize this week? | See what to act on now and what to look into first. Rank by what Aonic keeps, what members save, cost, or speed. Read a one-page CEO briefing |
| Market | What should Aonic sell next? | See what is changing, then get six answers for any product: demand, price, cost, repeat orders, effect on membership, and what to prove first |
| Operations | Where is Aonic losing money or time? | See what breaks first in careful, base, and fast growth, when to start the fix, and what it costs. See what an order costs and what slows members down |
| Growth | How does Aonic reach one million members? | Set a goal, such as 100,000 active members, and switch tactics on and off to see how close they get |
| Finance | Can Aonic afford to scale? | Test the whole club, find what makes a member pay off, and shape a product's life cycle |
| Evidence | Can you trust these numbers? | See what has been tested and where the numbers come from |

One set of records feeds every page. Change postage in Operations, and the ranking on Home and the forecast in Finance move too.

It covers supplements, protein, hydration, and general wellness products.

## How the ranking works

Money Aonic keeps and money members save are shown side by side and never added together. Aonic sells at cost, so a cheaper product helps members first. Overall weighs what Aonic keeps at 30%, member savings and evidence at 20% each, and cost and speed at 15% each. "Act now" means the evidence is at least fair and the first step is cheap. Evidence, cost, and time are my own ratings.

## How the scaling model works

It plans for the busiest day, not the average one. Members can only leave at a renewal date, by the month they joined. Ads cost more as the club grows. Fixed costs, stock, and maker capacity are included. Every one of these inputs is a placeholder.

## The collagen case

`case.js` holds one sourcing case in seven steps, run by Claude on December 29, 2026 from public pages. It read seven makers closely, kept five, and found two on NSF's own list of certified plants. It drafted three quote requests and recommends asking for quotes, not ordering. No maker publishes a price, nobody was contacted, and nobody timed it against a person.

## The sourcing agent

Find it in Market, under Suppliers. It runs only when the page is open inside Claude. "Turn on AI" in the left bar opens that copy, and each person uses their own Claude account. `agent.js` holds the whole workflow.

1. Claude searches for makers and copies the words behind every number.
2. Rules remove directories, duplicates, and any number its quote does not support.
3. Claude takes a second look without seeing the first numbers. Rules compare the two.
4. Claude drafts an email to each supplier. A draft that shows a price limit or makes a promise is thrown away and replaced.
5. A person chooses what to save. Nothing is sent.

Two AI reads agreeing is not proof, so results are marked "AI cross-checked, pending human check" until the maker confirms them. Each run keeps its time, sources, removed results, and errors.

**First full run:** olive oil on December 29, 2026, before the product list narrowed to wellness. It found 5 companies and drafted 5 emails in 46 seconds, without stopping. Three look like a fit. It found no prices and no lead times. It also read a 500 liter minimum as 500 packs, so a new rule now removes minimums that are not counted in packs. The run is saved unedited in `recorded.js` and shown on the Evidence page. Nobody has checked these makers by hand yet, so it does not show accuracy.

## What is real

- **Public facts** have a source, a date, and a note on what they do not prove.
- **The product library** uses prices seen on public pages. A price with no date is marked, and a product with no price stays blank.
- **Estimates and placeholders** are labeled. Renewal rate, cost to win a member, and capacity are placeholders.
- **Demo data** covers stock, lots, orders, supplier history, and the two example quotes. Paste your own to replace it.
- **The time test** has two sets of made-up emails and messages. The by-hand row stays empty until someone does it.

## What the test says so far

| Fixed rules | Clean set | Harder set, scored once |
| --- | --- | --- |
| Quote terms right | 51 of 60, after fixes (45 at first) | 27 of 60, with 7 wrong |
| Safety messages named | 5 of 5, after fixes (1 at first) | 0 of 8 |
| Safety messages that reached a person | 5 of 5 | 8 of 8 |
| Messages a person still reads | 8 of 20 | 19 of 20 |

So the rules are not good enough on their own, and no time saving is claimed. The next step is to run Claude on the same harder set and time a person. A unit test locks the rules at this score, so nobody can tune them to it by accident.

## How decisions are held back

- **Demand:** asking people is research, not demand. An order needs reservations worth a tenth of the first order, or a page test with enough sign-ups. A survey alone never passes.
- **Product case:** each product has one page with reasons to go ahead, reasons to wait, the most Aonic can pay, makers, a negotiation plan, and two cases.
- **Growth:** the goal is an example, and every tactic starts from a placeholder.
- **Finance:** each slider shows the point where a member breaks even. One group of members drives both fees and stock. Life cycle curves are placeholders until real sales replace them.

## Limits

It is a prototype. Records stay in one browser. There is no sign-in, shared database, or live connection. It never sends a message, places an order, or signs anything. The public link has no AI connection, and no API key is stored in this code. A live public version would need a small server that holds the key, checks who is asking, and limits use.

## Import formats

Dates can be `2026-12-18` or `12/18/2026`. Leave out customer names and addresses.

- **Orders:** `Order` and `Placed` are required. `Item`, `Supplier`, `Stock`, `Packed`, `Shipped`, and `Delivered` are optional.
- **Stock:** `Item` and `On hand` are required. `Committed`, `Lead days`, `Monthly demand`, `Cost`, and `Shelf days` are optional.

## Code

| File | Role |
| --- | --- |
| `core.js` | Every calculation, with no page access |
| `data.js` | Starting records, sources, and assumptions |
| `agent.js` | The sourcing agent: prompts, checks, and drafts |
| `pilot.js` | The time test and its answer key |
| `case.js` | The collagen sourcing case |
| `recorded.js` | Saved real runs, unedited |
| `ideas.js` | The product library, categories, and matching |
| `strategy.js` | What breaks at each size, the path to a goal, and the ranking |
| `store.js` | Shared records, saving, and values worked out from them |
| `ui.js`, `pages.js`, `app.js` | Helpers and the pages |

```
node --test tests/core.test.js tests/ideas.test.js tests/agent.test.js tests/strategy.test.js
python3 tests/browser_test.py
```

The browser test needs Playwright and Chrome.
