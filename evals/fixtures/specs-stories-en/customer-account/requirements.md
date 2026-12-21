# Feature: customer-account

## Summary
Customers get an account on the shop: they sign up with an email, can sign in with their Google account instead, and can download
their own orders as a CSV file.

## User Stories (prioritized — each independently testable)

### US-1 (P1 — MVP): Sign up with an email and a password
**As a** customer, **I want** to create an account with my email and a password, **so that** the shop remembers my orders.
**Why P1:** every other story needs an account.
**Independent Test:** Can be fully tested by signing up with a new email and signing in with it.

#### Acceptance Criteria (EARS)
1. **US-1.AC-1** — WHEN a visitor submits a new email and a password of at least 12 characters THE SYSTEM SHALL create the account and sign the visitor in.
2. **US-1.AC-2** — IF the email already has an account THEN THE SYSTEM SHALL refuse the sign-up and say that the email is taken.

### US-2 (P2): Sign in with a Google account
**As a** customer, **I want** to sign in with my Google account, **so that** I don't need another password.
**Why P2:** most customers asked for it, but email sign-up works without it.
**Independent Test:** Can be fully tested by signing in with a Google test account and seeing the same orders on a second sign-in.

#### Acceptance Criteria (EARS)
1. **US-2.AC-1** — WHEN a customer completes Google's consent screen THE SYSTEM SHALL sign the customer in to the account of that Google email, creating it on the first sign-in.
2. **US-2.AC-2** — IF Google returns an error or the customer cancels THEN THE SYSTEM SHALL return to the sign-in page and say that the sign-in did not happen.

### US-3 (P3): Download my orders as CSV
**As a** customer, **I want** to download my own orders as a CSV file, **so that** I can keep them in a spreadsheet.
**Why P3:** useful, not needed to buy.
**Independent Test:** Can be fully tested by downloading the file of an account with two orders and opening it in a spreadsheet.

#### Acceptance Criteria (EARS)
1. **US-3.AC-1** — WHEN a signed-in customer asks for the download THE SYSTEM SHALL return a CSV file with the header `id,date,total` and one line per order of that customer only.

## Success Criteria (measurable, technology-agnostic)
- **SC-001** — A new customer signs up or signs in with Google in under one minute.

## Edge Cases & Error Handling
- **EC-1** — A customer with no orders downloads a file with only the header line.

## Non-Functional Requirements
- **NFR-1** — Passwords are stored only as salted hashes, never in plain text.

## Out of Scope
- Other sign-in providers, password reset by text message.

## Assumptions
- The shop already has a Google Cloud project for the consent screen.
