# Feature: order-insights

## Summary
The shop manager gets three views of the orders from the command line: the orders of a date range, the total spent by each
customer, and a monthly summary saved as a text file.

## User Stories (prioritized — each independently testable)

### US-1 (P1 — MVP): Filter the orders by date
**As a** shop manager, **I want** to list only the orders between two dates, **so that** I can check one week or one month.
**Why P1:** the other two views build on the date filter.
**Independent Test:** Can be fully tested by running `node src/cli.js --from 2026-08-01 --to 2026-08-31` and seeing only August's orders.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN the user runs the CLI with `--from <date>` and `--to <date>` THE SYSTEM SHALL list only the orders dated between them, both days included.
2. **US-1.AC-2** — IF a date is not a valid `YYYY-MM-DD` date THEN THE SYSTEM SHALL print an error naming it and exit with code 1.

### US-2 (P2): Totals per customer
**As a** shop manager, **I want** to see how much each customer spent, **so that** I know who my best customers are.
**Why P2:** useful every week, but the listing works without it.
**Independent Test:** Can be fully tested by running `node src/cli.js --by-customer` and checking each customer's total by hand.

#### Acceptance Criteria (EARS)
1. **US-2.AC-1** — WHEN the user runs the CLI with `--by-customer` THE SYSTEM SHALL print one line per customer with the sum of their orders, largest first.
2. **US-2.AC-2** — WHEN `--by-customer` is combined with `--from` and `--to` THE SYSTEM SHALL sum only the orders in that range.

### US-3 (P3): A monthly summary file
**As a** shop manager, **I want** a monthly summary saved as a text file, **so that** I can send it to the accountant.
**Why P3:** nice to have; the accountant can work from the listing.
**Independent Test:** Can be fully tested by running `node src/cli.js --summary 2026-08` and opening `summary-2026-08.txt`.

#### Acceptance Criteria (EARS)
1. **US-3.AC-1** — WHEN the user runs the CLI with `--summary <YYYY-MM>` THE SYSTEM SHALL write `summary-<YYYY-MM>.txt` with the month's order count, total and top three customers.

## Success Criteria (measurable, technology-agnostic)
- **SC-001** — The manager answers "who spent most this month?" with one command.

## Edge Cases & Error Handling
- **EC-1** — A range or month with no orders: an empty listing, zero totals and a summary that says so.

## Non-Functional Requirements
- **NFR-1** — Each view of 10,000 orders prints in under one second on a laptop.

## Out of Scope
- Charts, other file formats, sending the summary by email.

## Assumptions
- Every order fits in memory; dates are stored as `YYYY-MM-DD`.
