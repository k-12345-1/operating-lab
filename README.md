# Operating Lab

A working operating tool for a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

Aonic sells at cost, so three things have to go right: choose the next product, keep promises to members, and make each member pay off. The home page answers all three and links to the desk behind each one. Each page ends with a link to the next question, and a short walkthrough visits every page.

One set of records feeds every desk, so a change in one place shows up in the others.

| Desk | What you can do |
| --- | --- |
| Home | See the three answers, what is off track, what needs a decision, and what work is in progress |
| Sourcing | Check any product, record demand, compare quotes, and approve a first order |
| Operations | See stock day by day, late orders, supplier timing, open work, and customer themes |
| Growth | Plan a test, see how members might react, and check capacity |
| Finance | See what must be true for a member to break even, and a cash plan that counts stock |
| Agents | Run the sourcing agent, or read the rule checks |
| Evidence | Check sources, take the time test, and see how it fits beside other systems |

An approved decision becomes a project with steps, an owner, a deadline, and a number to prove it worked. It closes only with a measured result or a written lesson.

## The sourcing agent

It runs only when the page is open inside Claude. "Turn on AI" in the left bar opens that copy, and each person uses their own Claude account. `agent.js` holds the whole workflow.

1. Claude searches for makers and copies the words behind every number.
2. Rules remove directories, duplicates, and any number its quote does not support.
3. Claude takes a second look without seeing the first numbers. Rules compare the two.
4. Claude drafts an email to each supplier. A draft that shows a price limit or makes a promise is thrown away and replaced.
5. A person chooses what to save. Nothing is sent.

Each run keeps its time, sources, removed results, and errors.

## What is real

- **Public facts** have a source, a date, and a note on what they do not prove.
- **The product library** uses prices seen on public pages. A price with no date is marked, and a product with no price stays blank.
- **Estimates and placeholders** are labeled. Renewal rate, cost to win a member, and capacity are placeholders.
- **Demo data** covers stock, lots, orders, supplier history, and the two example quotes. Paste your own to replace it.
- **The time test** shows the rules' first score, before any fixes. The by-hand row stays empty until someone does it.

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
| `ui.js`, `app.js` | Helpers and the desks |

```
node --test tests/core.test.js tests/ideas.test.js tests/agent.test.js
python3 tests/browser_test.py
```

The browser test needs Playwright and Chrome.
