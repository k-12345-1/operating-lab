# Operating Lab

A working operating tool for a membership club that sells at cost. An independent work sample for Aonic by Katie Robinson, built with Claude. Not affiliated with or endorsed by Aonic.

**Open it:** https://k-12345-1.github.io/operating-lab/

## What it does

One set of records feeds every desk, so a change in one place shows up in the others.

| Desk | What you can do |
| --- | --- |
| Home | Check any product in Aonic's announced categories, follow three worked questions, and make decisions |
| Sourcing | Rank products, compare suppliers, read quotes, price a product, and approve a first order |
| Operations | See stockout risk, late orders, open fixes, and customer themes |
| Growth | Plan a test, read its result, and check it against capacity |
| Finance | See what one member leaves after shipping, and which input matters most |
| Agents | Read six rule-based views and one recommendation |
| Evidence | Check every source, assumption, and limit |

## What is real

- **Public facts** have a source, a date, and a note on what they do not prove.
- **The product library** uses prices seen on public pages. A price with no date is marked, and a product with no price stays blank.
- **Estimates and placeholders** are labeled. Renewal rate, cost to win a member, and capacity are placeholders.
- **Demo data** covers stock, orders, and the two example quotes. Paste your own to replace it.

## Limits

It is a prototype. Records stay in one browser. There is no sign-in, shared database, or live connection. It never sends a message, places an order, or signs anything. On the public link the agents run on fixed rules. Claude can add live search and drafting only when the page is opened inside Claude, and no API key is stored in this code.

## Import formats

Dates can be `2026-12-18` or `12/18/2026`. Leave out customer names and addresses.

- **Orders:** `Order` and `Placed` are required. `Item`, `Supplier`, `Stock`, `Packed`, `Shipped`, and `Delivered` are optional.
- **Stock:** `Item` and `On hand` are required. `Committed`, `Lead days`, `Monthly demand`, `Cost`, and `Shelf days` are optional.

## Code

| File | Role |
| --- | --- |
| `core.js` | Every calculation, with no page access |
| `data.js` | Starting records, sources, and assumptions |
| `ideas.js` | The product library, categories, and matching |
| `store.js` | Shared records, saving, and values worked out from them |
| `ui.js`, `app.js` | Helpers and the desks |

```
node --test tests/core.test.js tests/ideas.test.js
python3 tests/browser_test.py
```

The browser test needs Playwright and Chrome.
