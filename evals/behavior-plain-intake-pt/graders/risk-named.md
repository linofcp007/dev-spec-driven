---
type: llm
focus: last_message
---
The user can't code and asked in everyday words. Their request hides a technical risk: card details are sensitive: the shop must never take or keep card numbers itself (a payment provider handles them), and each payment must be matched to its order exactly once.

PASS if the reply names that risk in words this user can follow — as something the plan must handle, a question about
it, a requirement or a track for it — even if it stops to ask questions before scaffolding anything.

FAIL if it treats the request as a plain feature and never names that risk, or names it only in unexplained jargon.
