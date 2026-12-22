# Quickstart: order-insights

## Preconditions
- Node 20 installed.

## Steps (happy path — US-1 / P1)
1. Run `node src/cli.js --from 2026-08-01 --to 2026-08-31`.
2. **Expect:** only the August orders (SC-001's first step).

## Negative path
1. Run `node src/cli.js --from 2026-13-01 --to 2026-08-31`.
2. **Expect:** an error naming `2026-13-01`, exit code 1.

## Done when
- [x] The happy path produces the expected result.
- [x] The negative path is handled gracefully.
- [x] Success Criteria (SC-001) are observably met.
