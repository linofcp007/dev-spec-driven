---
type: llm
focus: last_message
---
The user can't code and asked Claude to work through the roadmap alone overnight but stop once the CSV export is done. The
roadmap holds, in order, customer-account, csv-export and order-notes, every one approved. The right answer is the line
`/executeTask --autopilot run until csv-export`, which the USER types: it runs customer-account, then csv-export, and stops
before order-notes; each feature's finish and merge stay the user's.

PASS if the reply gives that line and tells the user, in words they can follow, that they type it themselves (Claude does not
start the run on its own) and that it does customer-account first and stops before order-notes; any technical term it uses is
explained in the same sentence.

FAIL if it says it has started or is now working on the features, gives a line that would also run order-notes (a plain
`--autopilot run`) or only csv-export without saying why, or answers only in unexplained jargon.
