# Design: customer-account

## Overview
An account store (`src/accounts.js`) keeps each customer's email and a scrypt hash of the password; `src/auth.js` adds the
sign-up and sign-in routes; `src/google.js` handles Google's OAuth callback and signs the customer in to the account of that
email; `src/my-orders-csv.js` returns the signed-in customer's own orders as CSV.

## Architecture
```mermaid
graph TD
    Auth[src/auth.js] -->|create / check| Store[src/accounts.js]
    Google[src/google.js] -->|find or create by email| Store
    CSV[src/my-orders-csv.js] -->|listOrders by customer| Orders[src/orders.js]
```

## Reuse & Integration
| Kind | What | Where (path) | Why / notes |
|---|---|---|---|
| Reuse | `listOrders()` — the order store | `src/orders.js` | the download reads the same list, filtered by the customer |
| Extend | the order record | `src/orders.js` | a `customerId` on each order, so a customer sees only their own |
| New | the account store | `src/accounts.js` | no account or password code exists in the app (searched `account`, `user`, `password`, `hash` in src/) |
| New | the Google callback | `src/google.js` | no OAuth code exists; Node's `fetch` calls Google's token endpoint |

**Module boundaries:** `src/accounts.js` owns the account records and the hashes; the routes never read a hash themselves.

## Alternatives & Trade-offs
| Decision | Option | Pros | Cons | Cost if wrong | Chosen |
|---|---|---|---|---|---|
| Password hashing | bcrypt package | Well known | A native dependency to build | A build failure on a new machine | ✗ |
| Password hashing | Node core `crypto.scrypt` | No dependency; memory-hard | Parameters are ours to set | Weak parameters — fixed in one place and re-hashed at the next sign-in | ✓ |
| Google sign-in | A passport strategy | Less code | Two dependencies and their updates | Dependencies to audit | ✗ |
| Google sign-in | The OAuth code flow with `fetch` | Node core only | More code to test | A broken callback — caught by its tests | ✓ |

## Data Models
```typescript
interface Account {
  id: string;           // a-1001
  email: string;        // unique, lower-case
  passwordHash?: string; // scrypt, absent for a Google-only account
  google?: boolean;     // signed in with Google at least once
}
```

## API Contracts
### `POST /signup`, `POST /signin`
- **Input:** `{ email, password }` — **Output:** a session cookie, or 409 when the email is taken.
### `GET /auth/google/callback`
- **Input:** Google's `code` — **Output:** a session cookie, or a redirect to `/signin?error=google`.
### `GET /my-orders.csv`
- **Output:** `text/csv`, header `id,date,total`, the signed-in customer's orders only.

## Security Considerations
Passwords only as scrypt hashes (NFR-1); the Google `state` parameter checked against the session; the CSV filtered by the
signed-in customer's id, never by a query parameter.

## Error Handling
A taken email → 409 with a message (US-1.AC-2); a cancelled or failed Google sign-in → back to the sign-in page with a message
(US-2.AC-2); no orders → only the header (EC-1).

## Testing Strategy
- Unit: one test file per module, named in each task's `_Verify:_`.

## Risks
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Two accounts for one person (email first, Google later) | medium | low | Google signs in to the account of that email | maintainer |

## Constitution Check
- [x] No runtime dependencies — complies, Node core only.
- [x] Every behaviour change ships with a test — complies, one test file per task.

## Complexity Tracking
None.
