# Operating Lab

A working operating tool for a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

Aonic sells at cost, so three things have to go right: choose the next product, keep promises to members, and make each member pay off. The home page answers all three and links to the page behind each one. Each page ends with a link to the next question, and a short walkthrough visits every page.

One set of records feeds every page, so a change in one place shows up in the others.

| Page | What you can do |
| --- | --- |
| Home | See the three answers, what needs a decision, and what work is in progress |
| Sourcing | One widget. Check a product, test demand, find makers with the agent, compare quotes, and decide |
| Operations | See stock day by day, late orders, supplier timing, open work, and customer themes |
| Growth | One widget. Pick or add an idea, move the numbers, and see what it would take to prove it |
| Finance | Shape a product's life from launch to retirement, find what makes a member pay off, and test the whole club |
| Evidence | See what has been tested, where the numbers come from, and keep a copy of your records |

It covers supplements, protein, hydration, and general wellness products.

An approved decision becomes a project with steps, an owner, a deadline, and a number to prove it worked. It closes only with a measured result or a written lesson.

## The sourcing agent

Find it in Sourcing, under Suppliers. It runs only when the page is open inside Claude. "Turn on AI" in the left bar opens that copy, and each person uses their own Claude account. `agent.js` holds the whole workflow.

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
- **Launch package:** each product has one page with reasons to go ahead, reasons to wait, the most Aonic can pay, makers, a negotiation plan, and two cases.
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
| `recorded.js` | Saved real runs, unedited |
| `ideas.js` | The product library, categories, and matching |
| `store.js` | Shared records, saving, and values worked out from them |
| `ui.js`, `app.js` | Helpers and the pages |

```
node --test tests/core.test.js tests/ideas.test.js tests/agent.test.js
python3 tests/browser_test.py
```

The browser test needs Playwright and Chrome.
