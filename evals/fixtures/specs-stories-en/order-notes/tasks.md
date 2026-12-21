# Tasks: order-notes

## Global Constraints
- Node >= 20 · no runtime dependencies

## Story US-1 (P1 — MVP)
- [ ] 1. [US1] Save a note on an order, with the 200-character limit
  - _Requirements: US-1.AC-2, EC-1, NFR-1_
  - _Implements: src/notes.js_
  - _Verify: node --test test/notes.test.js_
- [ ] 2. [US1] The `note` command and the note in the listing
  - _Requirements: US-1.AC-1, SC-001_
  - _Implements: src/cli.js_
  - _Verify: node --test test/cli-notes.test.js_
**Checkpoint:** US-1 is fully functional and independently testable/shippable.
