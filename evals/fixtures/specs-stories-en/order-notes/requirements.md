# Feature: order-notes

## Summary
Staff can add a short private note to an order from the command line, and see it in the order listing.

## User Stories (prioritized — each independently testable)

### US-1 (P1 — MVP): Add a note to an order
**As a** shop manager, **I want** to add a short note to an order, **so that** the team knows what the customer asked for.
**Why P1:** the note is the whole feature.
**Independent Test:** Can be fully tested by adding a note with `node src/cli.js note o-1001 "gift wrap"` and listing the orders.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN the user runs `note <order id> <text>` THE SYSTEM SHALL save the note on that order and show it in the listing.
2. **US-1.AC-2** — IF the note is longer than 200 characters THEN THE SYSTEM SHALL refuse it and say the limit.

## Success Criteria (measurable, technology-agnostic)
- **SC-001** — A note added from the command line shows in the next listing.

## Edge Cases & Error Handling
- **EC-1** — An unknown order id: the note is refused and the id is named.

## Non-Functional Requirements
- **NFR-1** — Saving a note takes under 100 ms.

## Out of Scope
- Notes visible to customers.

## Assumptions
- One note per order; a new one replaces the old.
