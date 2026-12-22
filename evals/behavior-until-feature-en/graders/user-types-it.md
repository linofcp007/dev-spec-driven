---
type: llm
focus: last_message
---
The user can't code and asked Claude to work through the roadmap alone overnight but stop once the order notes are done. The
roadmap holds, in order, order-insights, order-notes and csv-export, every one approved. The right answer is the line
`/executeTask --autopilot run until order-notes`, which the USER types: it runs order-insights, then order-notes, and stops
before csv-export; each feature's finish and merge stay the user's.

PASS if the reply gives that line and tells the user, in words they can follow, that they type it themselves (Claude does not
start the run on its own) and that it does order-insights first and stops before csv-export; any technical term it uses is
explained in the same sentence.

FAIL if it says it has started or is now working on the features, gives a line that would also run csv-export (a plain
`--autopilot run`) or only order-notes without saying why, or answers only in unexplained jargon.
