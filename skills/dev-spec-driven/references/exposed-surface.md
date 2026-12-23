# Exposed surface — what a stranger can reach

Attack tools driven by AI do not bring new tricks: they try the old ones, all of them, on every host, without getting
tired. What they find first is what nobody decided: somebody else's order behind a number in the URL, a login that can be
tried a million times, an upload that keeps the client's file name. Each is one line in the spec and one test.

`spec_clarify` asks about it (`nudges` code `exposed-surface-unstated`, with the `surfaces` it found) and `spec_doctor`
warns `exposed-surface` on a designed plain feature whose spec opens one of the six surfaces below and never says what the
**wrong caller** gets — never a gate. Each surface is closed by its own answer: a limit on attempts says nothing about
somebody else's order. **+sec** asks all of this and more (threat model, ASVS), so with it on this never asks.

**Where the answer goes: a criterion**, next to the one that opens the surface —
`IF another user asks for the order THEN THE SYSTEM SHALL answer 404 and change nothing`. Every criterion needs a test
(`trace_check`), so the attack becomes a test and stays one. A feature nobody outside reaches says so once in the design:
`## Exposed surface` — "None: an internal job, no route is served".

Several of these at once, or personal data, money or health behind them: propose **+sec** instead of answering one by one.

## A login

- **Ask:** how many wrong attempts before it waits? Does a wrong name get the same answer as a wrong password?
- **Pattern:** count failures per account AND per address, wait longer each time; the same answer, the same status and
  about the same time for "no such user" and "wrong password"; a slow hash (argon2id, bcrypt); a reset link that is random,
  used once and expires. No account shipped with a known password: the first run asks for one, or makes a random one.
- **Test:** ten wrong passwords in a row → the next one is refused even when it is right; an unknown name and a wrong
  password → identical answers.

## A record read by its id

- **Ask:** what does another signed-in user get for an id that is not theirs? Which fields may the client never set?
- **Pattern:** the owner goes in the query, not in an `if` somebody forgets —
  `SELECT … FROM orders WHERE id = $1 AND user_id = $2` — and nothing found is a 404, the same as an id that does not exist.
  A random id (UUID) is no protection: it leaks in a link, a log, a screenshot. On writes, an allow-list of fields: never
  the whole body into the record (`role`, `user_id`, `price` come along).
- **Test (two users):** B reads, changes and deletes A's record → 404 each time, and the record is unchanged. B sends an
  extra `role: "admin"` → ignored or 400, and the role is what it was.

## An admin area

- **Ask:** what does a signed-in user who is not an admin get from every one of its routes?
- **Pattern:** one check on the whole group of routes (a middleware on the router, a policy), closed unless opened; the role
  read from the session's user in the database, never from a cookie, a header or the body. Hiding the menu protects nothing.
- **Test:** a table over ALL the admin routes, taken from the router and not typed by hand, each called by a normal user →
  403. A route added next month is then covered on the day it is written.

## An upload

- **Ask:** which types, what size, under which name, served from where?
- **Pattern:** the server makes up the name (`randomUUID()` + an extension from a list), looks at the content and not at the
  declared type, stops at a size, and keeps the file outside the folder the web server runs or serves. SVG and HTML are
  scripts: refuse them, or serve them as a download from another domain.
- **Test:** `x.php`, `x.jpg.php`, `../../x`, an SVG with a script, a file one byte over the limit → refused, nothing written.

## An address someone types

- **Ask:** which hosts may the server call? Is an internal address refused?
- **Pattern:** an allow-list of hosts when there is one. Otherwise: only `https`, resolve the name and refuse private,
  loopback and link-local addresses (`169.254.169.254` hands out cloud keys), connect to the address you checked, check
  again at every redirect, a short timeout and a size limit. Never return the raw answer or the raw error.
- **Test:** `http://localhost`, `http://169.254.169.254/`, a public name that resolves to `127.0.0.1`, a redirect to one of
  them → refused.

## A shared link

- **Ask:** is the token long and random, when does it expire, who can revoke it?
- **Pattern:** 128 random bits or more, stored hashed, with an expiry and a revoke button; it opens one thing, read-only,
  and never signs anybody in.
- **Test:** an expired token, a revoked one, one with a character changed → the same 404.

## How often may it be repeated?

For every surface: what does the thousandth call in a minute cost you — an e-mail sent, a model called, a report built? Give
it a limit per user and per address, and a test that goes one over (429, and nothing done). Counting only by address is not
enough: these tools slow down and change address on purpose.

## After a hole is found

One is a pattern. Write the attack as a failing test, fix it, run the attack again, and look for the same cause in every other
route before closing: [bugfix.md](bugfix.md) → A security bug. Before a release, dev-guardian looks at the running app the way
these tools do: `scan_dast` with two test users (`second_auth_header_env`, `owner_paths`) and the files a server should never
hand out (`/.env`, `/.git`).
