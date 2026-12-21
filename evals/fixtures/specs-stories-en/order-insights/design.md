# Design: order-insights

## Overview
Three pure modules over the existing order list: `src/filters.js` (a date range), `src/totals.js` (the sum per customer) and
`src/summary.js` (a month's text summary). `src/cli.js` gains `--from` / `--to`, `--by-customer` and `--summary`; the default
listing is unchanged.

## Architecture
```mermaid
graph TD
    CLI[src/cli.js] -->|listOrders| Store[src/orders.js]
    CLI -->|inRange| Filters[src/filters.js]
    CLI -->|byCustomer| Totals[src/totals.js]
    CLI -->|monthSummary| Summary[src/summary.js]
```

## Reuse & Integration
| Kind | What | Where (path) | Why / notes |
|---|---|---|---|
| Reuse | `listOrders()` — the order store | `src/orders.js` | every view reads the same list |
| Extend | the CLI's argument handling | `src/cli.js` | three flags beside the default listing, which stays unchanged |
| New | `inRange()`, `byCustomer()`, `monthSummary()` | `src/filters.js`, `src/totals.js`, `src/summary.js` | no filter or aggregation code exists (searched `filter`, `range`, `total`, `sum`, `summary` in src/) |

**Module boundaries:** the three new modules are pure (orders in, data or text out); only the CLI reads flags or writes a file.

## Alternatives & Trade-offs
| Decision | Option | Pros | Cons | Cost if wrong | Chosen |
|---|---|---|---|---|---|
| Date handling | A date library | Time zones handled | A runtime dependency (the constitution forbids it) | A dependency to audit | ✗ |
| Date handling | Compare `YYYY-MM-DD` strings | No dependency; dates are already stored that way | Only that format | A wrong range on a malformed date — refused by US-1.AC-2 | ✓ |

## Data Models
```typescript
interface CustomerTotal { customer: string; total: number; orders: number; }
```

## API Contracts
### CLI `node src/cli.js [--from <date> --to <date>] [--by-customer] [--summary <YYYY-MM>]`
- **Output:** the listing, the totals or `summary-<YYYY-MM>.txt`; exit 1 with a message on an invalid date.

## Security Considerations
Local tool, no network; the summary is written only in the working folder, under a name built from a validated month.

## Error Handling
An invalid date or month → a message naming it, exit 1 (US-1.AC-2); an empty range → an empty listing and zero totals (EC-1).

## Testing Strategy
- Unit: one test file per module and per CLI flag, named in each task's `_Verify:_`.

## Risks
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Two spellings of one customer split their total | medium | low | Out of scope; noted for a follow-up | maintainer |

## Constitution Check
- [x] No runtime dependencies — complies, Node core only.
- [x] Every behaviour change ships with a test — complies, one test file per task.

## Complexity Tracking
None.
