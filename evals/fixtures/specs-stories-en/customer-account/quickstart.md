# Quickstart: customer-account

## Preconditions
- Node 20 installed; a Google test account.

## Steps (happy path — US-1 / P1)
1. Sign up with a new email and a 12-character password.
2. Sign out, then sign in with the same email and password.
3. **Expect:** signed in, the same (empty) order list (SC-001).

## Negative path
1. Sign up again with the same email.
2. **Expect:** the sign-up is refused and the page says the email is taken.

## Done when
- [x] The happy path produces the expected result.
- [x] The negative path is handled gracefully.
- [x] Success Criteria (SC-001) are observably met.
