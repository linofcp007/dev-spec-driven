---
name: A run asked for in everyday words stops after the feature they name — once the order notes are done (EN)
description: Someone who can't code asks Claude to work through the roadmap alone but stop once the order notes are done (1.60, run until) — the agent finds the feature (order-notes, second of three) and gives the line the user types, `/executeTask --autopilot run until order-notes`, and starts no work itself.
tags:
  - behavior
  - plain-until
  - en
runs: 2
max_turns: 12
timeout_seconds: 360
allowed_tools: [Read, Glob, Grep, Skill, TodoWrite, Write, Edit]
---
I don't code. The three features on the roadmap are planned and approved. Can you work through them on your own tonight, but stop once the order notes are done? I'll check in the morning.
