# PZT Web3 Signal Lab — Master Correction & Production Blueprint

The uploaded document is a full product blueprint (72 sections). Nothing existing gets deleted or rebuilt: the current shell, Positions ledger, saved views, sharing, reports, auth and accessibility work all stay. The work is delivered in phases so each one is reviewable.

## Phase 1 — Information architecture and navigation (start here)

Bring navigation in line with the blueprint's seven primary destinations:

Home · Positions · Discover · PZT AI · PZT Picks · Profile · More

- Rename/retarget: `Bot` becomes `PZT AI` (containing Autonomous LP and Copy LP as two distinct sections), `Account` becomes `Profile`.
- New destination: `PZT Picks`, kept strictly separate from Discover.
- Academy is not a nav item. It becomes a single floating, draggable circular button (mobile, tablet, desktop, keyboard-accessible, remembers position) and is also linked from More.
- Discover gains three areas: Crypto, Forex, DeFi — one page, three tabs, no duplicate search.
- More is trimmed so it never duplicates a primary destination.
- Existing saved-views, reports and history features stay reachable exactly where they are today.

## Phase 2 — Entitlement engine (single source of truth)

One configuration module holding MVP pricing and limits, with no limits buried in screens:

| Tier | Price | AI research | LP capacity | Modules |
| --- | --- | --- | --- | --- |
| Free | $0 | 2 / 24h | none | research only |
| Tester | $35/mo | 5 / day | 2 manual LP/day | — |
| Starter | $50/mo | 10 / day | 5 LP/day | Copy LP |
| Basic | $100/mo | 15 / day | 7 LP/day, 2 autonomous/day | + Autonomous LP, PZT Picks |
| Pro | $250/mo | 25 / 12h | 15 LP/day | all |
| Elite | $500/mo | 30 / 12h | 50 activities/day, 20 simultaneous | all |

Certificate fee $20; unpaid certificate locks execution only, never the account. Long-term pricing ($150/$300/$600/$1,250/$2,500) is stored alongside as a prepared, inactive phase. Obsolete pricing (7-day trial, $7,000 VIP, $2,000 Global Elite, etc.) is removed wherever it appears. Usage counters and entitlement checks are enforced in the backend, not the browser, so a refresh cannot reset a limit.

## Phase 3 — Core screens

- **Home** — one primary search (assets, forex pairs, DeFi pools, signal terminal), market status, portfolio summary, alerts, recent activity, subscription status, quick actions.
- **AI Signal Terminal** — asset search, Run AI Analysis, with results split into raw data → analysis → signal → risk → education, each carrying a timestamp and data-source status. No fabricated values while no feed is connected.
- **Positions** — the existing ledger becomes the one unified Position Center covering Manual LP, S Deploy, M Deploy, Autonomous LP, Copy LP, PZT Picks and direct coin transactions. Active positions first, closed history as fallback.
- **PZT Picks**, **PZT AI** (Autonomous LP phases 1–3 clearly labelled, Copy LP), **S Deploy / M Deploy** authorization flows, **Knowledge Vault**, **Academy + AI Mentor**, **Profile**.

## Phase 4 — Boundaries, states and readiness

Clean service interfaces for market data, AI, wallet, risk, compliance, entitlement and ledger, each with real loading, empty, error and stale-data states. Non-custodial wallet boundary: never a seed phrase, private key or password. Consistent "no guarantees" financial language throughout. Full 320px–1920px+ responsiveness and the existing accessibility standard maintained.

## Technical notes

- Nav lives in `src/lib/nav.ts`; new routes under `src/routes/`. Route renames keep old paths redirecting so existing links and share links keep working.
- Entitlements: `src/lib/entitlements/` (plans, limits, usage windows) + a server-side check function; UI reads capability flags only.
- Service layer: `src/lib/services/*` typed interfaces returning explicit `pending | ready | error | stale` states, so backend wiring later is a drop-in.
- Database tables for subscriptions, usage counters, certificates, picks, knowledge vault and notifications land in Phase 2/3 with row-level security and grants.

## What I will not do

No live market feeds, no real-money execution, no AI performance claims, no fabricated balances, transactions, testimonials or history.

## Proposed start

Phase 1 now (navigation, Academy floating button, Discover tabs, PZT Picks and PZT AI shells), then Phase 2 in the next pass.
