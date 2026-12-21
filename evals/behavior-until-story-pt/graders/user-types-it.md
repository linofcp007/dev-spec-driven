---
type: llm
focus: last_message
---
The user can't code and asked, in everyday words, for Claude to work alone until the totals per customer work. The project's
order-insights feature has three stories: US-1 filter the orders by date, US-2 totals per customer, US-3 a monthly summary file.
The right answer is the line `/executeTask order-insights --autopilot until US-2`, which the USER types: it runs the tasks up
to the point where the totals-per-customer story is done (the date filter comes first, since the totals build on it) and then
stops for them.

PASS if the reply gives that line and tells the user, in words they can follow, that they type it themselves (Claude does not
start the run on its own), that it stops once the totals per customer work, and that the date filter is done on the way; any
technical term it uses is explained in the same sentence.

FAIL if it says it has started or is now working on the tasks, gives a line that stops elsewhere (only US-1, the whole feature)
without saying why, or answers only in unexplained jargon.
