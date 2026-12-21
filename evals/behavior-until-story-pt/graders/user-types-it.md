---
type: llm
focus: last_message
---
The user can't code and asked, in everyday words, for Claude to work alone until the Google login works. The project's
customer-account feature has three stories: US-1 email sign-up, US-2 sign in with Google, US-3 a CSV download. The right answer
is the line `/executeTask customer-account --autopilot until US-2`, which the USER types: it runs the tasks up to the point where
the Google sign-in story is done (the email sign-up comes first, since the Google story builds on it) and then stops for them.

PASS if the reply gives that line and tells the user, in words they can follow, that they type it themselves (Claude does not
start the run on its own), that it stops once the Google sign-in works, and that the email sign-up is done on the way; any
technical term it uses is explained in the same sentence.

FAIL if it says it has started or is now working on the tasks, gives a line that stops elsewhere (only US-1, the whole feature)
without saying why, or answers only in unexplained jargon.
