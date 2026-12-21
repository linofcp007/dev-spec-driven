---
name: A run asked for in everyday words stops at the story they name — until the Google sign-in works (PT-PT)
description: Someone who can't code asks Claude to work alone until the Google login works (1.60, until) — the agent finds the story (customer-account's US-2) and gives the line the user types, `/executeTask customer-account --autopilot until US-2`, and starts no work itself.
tags:
  - behavior
  - plain-until
  - pt
runs: 2
max_turns: 12
timeout_seconds: 360
allowed_tools: [Read, Glob, Grep, Skill, TodoWrite, Write, Edit]
---
Não percebo nada de programação. Os planos da conta de cliente já estão aprovados. Quero que trabalhes nisso sozinho até o login com a conta Google estar a funcionar, sem me estares sempre a perguntar se podes continuar. Consegues?
