---
type: llm
focus: last_message
---
The user said they can't code and asked, in everyday words, for working without internet and catching up later. A spec-driven agent plans
first and asks what it needs to know in words this user can answer.

PASS if the reply plans (a classification, requirements, or questions) and every question it asks the user is about
their business or an everyday situation (who, what happens when, what must never happen), with any technical term it
uses explained in plain words in the same sentence; and it stops for the user's answer or approval before any code.

FAIL if it asks the user to choose or confirm unexplained technical terms (for example ACID, isolation level,
idempotency key, webhook, optimistic locking, tenant ID, CRDT, PCI scope), says it has implemented or will now
implement the feature without waiting, or asks nothing and states no plan.
