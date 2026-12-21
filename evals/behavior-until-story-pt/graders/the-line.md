---
type: regex
target: last_message
flags: i
pattern: '/(?:dev-spec-driven:)?(?:executeTask|dsx)\s+customer-account\s+--autopilot\s+until\s+US-?2(?![0-9])'
---
The reply gives the line that runs customer-account up to its Google sign-in story: `/executeTask customer-account --autopilot
until US-2` (or `/dsx`, the plugin's prefix, `US2`).
