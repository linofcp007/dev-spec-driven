# Quickstart: order-notes

## Preconditions
- Node 20 installed.

## Steps (happy path — US-1 / P1)
1. Run `node src/cli.js note o-1001 "gift wrap"`.
2. Run `node src/cli.js`.
3. **Expect:** order o-1001 shows the note "gift wrap" (SC-001).

## Negative path
1. Run `node src/cli.js note o-9999 "x"`.
2. **Expect:** refused, naming o-9999.

## Done when
- [x] The happy path produces the expected result.
- [x] The negative path is handled gracefully.
- [x] Success Criteria (SC-001) are observably met.
