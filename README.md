# Operating Lab

A growth and operations dashboard for the leadership team of a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

Five pages, one widget on each. It does not manage orders, tickets, or approvals.

| Page | What you can do |
| --- | --- |
| Home | See what to act on now and what to look into first, by what Aonic keeps and what members save |
| Market | Check any product, then see if it fits Aonic: price rule, membership fee, box, first order, market, and proof so far |
| Operations | Move the club size and see whether customers, products, warehouse, and logistics can keep up |
| Growth | Pick a goal or add your own, set the months, and switch on the tactics that fit it |
| Finance | See if one member pays off, and how big the club must be to break even |

One set of records feeds every page. Change postage in Operations, and the ranking on Home and the forecast in Finance move too.

It covers supplements, protein, hydration, and general wellness products.

## How the ranking works

Money Aonic keeps and money members save are shown side by side and never added together. Aonic sells at cost, so a cheaper product helps members first. Overall weighs what Aonic keeps at 30%, member savings and evidence at 20% each, and cost and speed at 15% each. "Act now" means the evidence is at least fair and the first step is cheap. Evidence, cost, and time are my own ratings.

## How the models work

- **Operations** plans for the busiest day, not the average one. "Room for products" is how many products the club can sell through within four months of a first order.
- **Growth** lets members leave only at a renewal date, and ads cost more as the club grows. Each goal shows only the tactics that move it. A goal you add moves in a straight line from the numbers you set.
- **Finance** adds up one member over two years, then the whole club after fixed costs.

Every input is a placeholder. Each fact on the page has a Source link.

## The collagen case

`case.js` holds one sourcing case, run by Claude on December 29, 2026 from public pages. It read seven makers closely, kept five, and found two on NSF's own list of certified plants. It drafted three quote requests and recommends asking for quotes, not ordering. No maker publishes a price, nobody was contacted, and nobody timed it against a person.

## The sourcing agent

Find it in Market, under Makers. It runs only when the page is open inside Claude. "Turn on AI" in the left bar opens that copy, and each person uses their own Claude account. `agent.js` holds the whole workflow.

1. Claude searches for makers and copies the words behind every number.
2. Rules remove directories, duplicates, and any number its quote does not support.
3. Claude takes a second look without seeing the first numbers. Rules compare the two.
4. Claude drafts an email to each supplier. A draft that shows a price limit or makes a promise is thrown away and replaced.
5. A person chooses what to save. Nothing is sent.

Two AI reads agreeing is not proof, so results are marked "AI cross-checked, pending human check" until the maker confirms them. Each run keeps its time, sources, removed results, and errors.

**First full run:** olive oil on December 29, 2026, before the product list narrowed to wellness. It found 5 companies and drafted 5 emails in 46 seconds, without stopping. Three look like a fit. It found no prices and no lead times. It also read a 500 liter minimum as 500 packs, so a new rule now removes minimums that are not counted in packs. The run is saved unedited in `recorded.js`. Nobody has checked these makers by hand yet, so it does not show accuracy.

## What is real

- **Public facts** have a source, a date, and a note on what they do not prove.
- **The product library** uses prices seen on public pages. A price with no date is marked, and a product with no price stays blank.
- **Estimates and placeholders** are labeled. Renewal rate, cost to win a member, and capacity are placeholders.
- **Demo data** covers stock, lots, orders, supplier history, and the two example quotes.
- **The time test** has two sets of made-up emails and messages.

## What the test says so far

| Fixed rules | Clean set | Harder set, scored once |
| --- | --- | --- |
| Quote terms right | 51 of 60, after fixes (45 at first) | 27 of 60, with 7 wrong |
| Safety messages named | 5 of 5, after fixes (1 at first) | 0 of 8 |
| Safety messages that reached a person | 5 of 5 | 8 of 8 |
| Messages a person still reads | 8 of 20 | 19 of 20 |

`pilot.js` holds the test and its answers. The rules are not good enough on their own, and no time saving is claimed. Claude then answered the same harder set once: 57 of 60 quote terms right, 19 of 20 messages sorted right, and 8 of 8 safety messages named. Its answers are saved unedited in `claude_run.js`. Claude also helped write the test, so real supplier emails would be a fairer check. Nobody has timed a person yet. A unit test locks the rules at this score, so nobody can tune them to it by accident.

## How decisions are held back

- **Demand:** asking people is research, not demand. An order needs reservations worth a tenth of the first order, or a page test with enough sign-ups. A survey alone never passes.
- **Growth:** the goal is an example, and every tactic starts from a placeholder marked "Not tested".

## How the pages connect

- **Growth to Finance:** the tactics on the Growth page drive the cash chart in Finance. It counts the $49, $99, and $149 fees, refunds, tactic spending, shipping, support, stock, and fixed costs that rise with size.
- **Operations:** when an area runs out of room, the page finds the cheapest mix of fixes. All fix costs are placeholders.
- **New categories:** household spending is public data. The ratings for reorders, shipping, making, and Costco are my own judgment, and changing them can change the order.

## Limits

It is a prototype. Records stay in one browser. There is no sign-in, shared database, or live connection. It never sends a message, places an order, or signs anything. The public link has no AI connection, and no API key is stored in this code. A live public version would need a small server that holds the key, checks who is asking, and limits use.

## Code

| File | Role |
| --- | --- |
| `core.js` | Every calculation, with no page access |
| `data.js` | Starting records, sources, and assumptions |
| `agent.js` | The sourcing agent: prompts, checks, and drafts |
| `pilot.js` | The time test and its answer key |
| `claude_run.js` | Claude's answers to the harder set, scored once |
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
