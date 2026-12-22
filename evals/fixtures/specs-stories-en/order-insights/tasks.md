# Tasks: order-insights

## Global Constraints
- Node >= 20 · no runtime dependencies · the default listing stays unchanged

## Story US-1 (P1 — MVP)
- [ ] 1. [US1] Date range filter over the order list
  - _Requirements: US-1.AC-1, NFR-1_
  - _Implements: src/filters.js_
  - _Verify: node --test test/filters.test.js_
- [ ] 2. [US1] `--from` / `--to` on the CLI, with the invalid-date error
  - _Requirements: US-1.AC-2, EC-1_
  - _Implements: src/cli.js_
  - _Verify: node --test test/cli-dates.test.js_
**Checkpoint:** US-1 is fully functional and independently testable/shippable.

## Story US-2 (P2)
- [ ] 3. [US2] Totals per customer, largest first
  - _Requirements: US-2.AC-1, SC-001_
  - _Implements: src/totals.js_
  - _Verify: node --test test/totals.test.js_
- [ ] 4. [US2] `--by-customer` on the CLI, within a date range
  - _Requirements: US-2.AC-2_
  - _Implements: src/cli.js_
  - _Verify: node --test test/cli-totals.test.js_
**Checkpoint:** US-2 is fully functional and independently testable/shippable.

## Story US-3 (P3)
- [ ] 5. [US3] The monthly summary file
  - _Requirements: US-3.AC-1_
  - _Implements: src/summary.js_
  - _Verify: node --test test/summary.test.js_
**Checkpoint:** US-3 is fully functional and independently testable/shippable.
