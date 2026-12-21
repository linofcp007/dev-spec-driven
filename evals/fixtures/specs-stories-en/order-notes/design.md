# Design: order-notes

## Overview
`src/notes.js` saves a note on an order record (at most 200 characters); the CLI gains a `note` command and the listing prints
the note under its order.

## Architecture
```mermaid
graph TD
    CLI[src/cli.js] -->|saveNote| Notes[src/notes.js]
    Notes -->|update| Store[src/orders.js]
```

## Reuse & Integration
| Kind | What | Where (path) | Why / notes |
|---|---|---|---|
| Reuse | the order store | `src/orders.js` | the note is a field of the order record |
| Extend | the CLI's commands | `src/cli.js` | a `note` command beside the listing |
| New | `saveNote()` | `src/notes.js` | no note code exists (searched `note`, `comment` in src/) |

**Module boundaries:** `src/notes.js` validates and saves; the CLI only parses arguments.

## Alternatives & Trade-offs
| Decision | Option | Pros | Cons | Cost if wrong | Chosen |
|---|---|---|---|---|---|
| Where the note lives | A separate notes file | Orders untouched | Two files to keep in step | A note pointing at a removed order | ✗ |
| Where the note lives | A field of the order | One record | The order shape grows | A migration of one optional field | ✓ |

## Data Models
```typescript
interface Order { id: string; date: string; customer: string; total: number; note?: string; }
```

## API Contracts
### CLI `node src/cli.js note <order id> <text>`
- **Output:** `saved`, exit 0; a refusal with exit 1.

## Security Considerations
Local tool; the note is printed as text, never run or parsed.

## Error Handling
A note over 200 characters or an unknown order id is refused with a message and exit 1 (US-1.AC-2, EC-1).

## Testing Strategy
- Unit: `test/notes.test.js`, `test/cli-notes.test.js`.

## Risks
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| A customer's personal data written in a note | low | medium | Notes stay in the staff tool, never exported | maintainer |

## Constitution Check
- [x] No runtime dependencies — complies, Node core only.
- [x] Every behaviour change ships with a test — complies.

## Complexity Tracking
None.
