# Operating Lab

A working operating tool for a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

Aonic sells at cost, so three things have to go right. The tool has one page for each, plus a home page and a proof page.

| Page | The question it answers | What you can do |
| --- | --- | --- |
| Today | What needs a person now? | Fix what is off track, make three decisions, and follow the work |
| 1. Choose | What should we make next? | Check any product, record demand, find suppliers, compare quotes, and approve a first order |
| 2. Deliver | Will members get what they ordered? | See stock day by day, late orders, and what customers say |
| 3. Grow | Does the fee cover the cost? | See what must be true to break even, test a change, and plan ahead |
| Proof | Can you trust it? | Check sources, take the time test, and see how it fits beside other systems |

All pages share one set of records, so a change in one place shows up in the others.

An approved decision becomes a project with steps, an owner, a deadline, and a number to prove it worked. It closes only with a measured result or a written lesson.

## The sourcing agent

Find it under 1. Choose, in the Suppliers step. It runs only when the page is open inside Claude. `agent.js` holds the whole workflow.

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
| `ui.js`, `app.js` | Helpers and the pages |

```
node --test tests/core.test.js tests/ideas.test.js tests/agent.test.js
python3 tests/browser_test.py
```

The browser test needs Playwright and Chrome.
