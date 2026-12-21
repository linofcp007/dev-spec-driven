# Tasks: customer-account

## Global Constraints
- Node >= 20 · no runtime dependencies beyond the ones the design names · passwords hashed with scrypt from Node core

## Story US-1 (P1 — MVP)
- [ ] 1. [US1] Account store with scrypt password hashes
  - _Requirements: US-1.AC-2, NFR-1_
  - _Implements: src/accounts.js_
  - _Verify: node --test test/accounts.test.js_
- [ ] 2. [US1] Sign-up and sign-in routes
  - _Requirements: US-1.AC-1, SC-001_
  - _Implements: src/auth.js_
  - _Verify: node --test test/auth.test.js_
**Checkpoint:** US-1 is fully functional and independently testable/shippable.

## Story US-2 (P2)
- [ ] 3. [US2] Google OAuth callback and the account it signs in to
  - _Requirements: US-2.AC-1_
  - _Implements: src/google.js_
  - _Verify: node --test test/google.test.js_
- [ ] 4. [US2] The cancelled or failed Google sign-in
  - _Requirements: US-2.AC-2_
  - _Implements: src/google.js_
  - _Verify: node --test test/google-errors.test.js_
**Checkpoint:** US-2 is fully functional and independently testable/shippable.

## Story US-3 (P3)
- [ ] 5. [US3] The customer's own orders as a CSV download
  - _Requirements: US-3.AC-1, EC-1_
  - _Implements: src/my-orders-csv.js_
  - _Verify: node --test test/my-orders-csv.test.js_
**Checkpoint:** US-3 is fully functional and independently testable/shippable.
