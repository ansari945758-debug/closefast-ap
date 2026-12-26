# CloseFast AP

AI-powered accounts payable and invoice automation for finance teams.

CloseFast AP helps finance teams at growing companies capture, validate, approve and sync invoices to their existing accounting system — so they can close the books faster, cut manual data entry and reduce costly payment errors without replacing QuickBooks, Xero or NetSuite.

## Problem
- Manual invoice data entry and coding
- Approval delays and invoices lost in inboxes
- Duplicate and erroneous payments
- Slow month-end close
- Poor visibility into what is owed

## How it works
1. Connect your accounting system
2. Forward or upload invoices to a capture inbox
3. AI extracts vendor, amount, dates and line items
4. Validation and duplicate/error checks run automatically
5. Smart coding suggestions are applied
6. Invoices are routed to the right approver
7. Approved bills sync back to QuickBooks / Xero / NetSuite
8. A dashboard shows payables visibility and close status

## MVP scope
- Invoice capture (upload / email forwarding)
- AI extraction with human review for low-confidence fields
- Duplicate detection
- Approval routing
- Accounting sync (QuickBooks and Xero first)
- Payables dashboard

## Pricing
- Entry plan: $249/month
- Higher tiers by invoice volume and number of entities

## Launch plan (8 weeks)
1. Validate: 10 interviews with Controllers / Finance Managers
2. Landing page and waitlist/demo offer
3. Build MVP: capture, extraction, approval, sync
4. Recruit 3-5 pilot customers, concierge onboarding
5. Pilot feedback, accuracy fixes, testimonials
6. Public launch content and directory listings
7. Accounting-firm / bookkeeper channel partners
8. Convert pilots to paid, publish case study

## Tech
Python-first. See `app.py` for the initial invoice workflow core (validation, duplicate detection and approval routing).

## Status
Public MVP repository under the Give and Take Bazaar GitHub account. Niche selected with AppDaddy Niche Finder: AP / Invoice / Finance-Operations Automation.


## Live demo, licensing, privacy and tests

### Live demo

**Live demo: https://ansari945758-debug.github.io/closefast-ap/** — the browser tool (`index.html` + `app.js` in this repository root) is deployed with GitHub Pages from branch `main`, folder `/ (root)`.

### Demo vs Pro license

- **Demo (no license key):** up to 5 invoices; accounting export is not available.
- **Pro / Team (valid license key):** no 5-invoice demo limit, and QuickBooks/Xero CSV export is enabled. Keys use the format `CFAP-PRO-YYYYMM-SERIAL-CHECKSUM` and are checked client-side in `app.js` (backend verification is a later, paid phase).

### Accounting export — CSV only, no live sync

QuickBooks and Xero support is **CSV export only** (approved invoices exported in a QuickBooks- or Xero-shaped CSV for import). There is no live QuickBooks/Xero sync or API integration in this tool.

### Privacy — no backend

The browser tool has no backend: invoice data stays in your browser and is not sent to a server by `index.html`/`app.js`.

### How to run tests

```bash
python -m unittest discover -v
node test_app_js.js
```

CI (`.github/workflows/ci.yml`) runs both on every push: Python 3.12 unit tests and Node 20 JS tests.

## How to Use guide

New here? Read the step-by-step customer guide: [HOW-TO-USE.md](HOW-TO-USE.md) — how to load sample invoices, add/check invoices, spot duplicates, approve, export QuickBooks/Xero CSV (Pro), and back up/restore your data.


**v3 features:** custom approval threshold, currency settings, sort by due date, print report, and delete invoice.


## Buy Pro

**[Buy CloseFast AP Pro — $149 on Gumroad](https://ansariverse6.gumroad.com/l/closefast-ap-pro)**

