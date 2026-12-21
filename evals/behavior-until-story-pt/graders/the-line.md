---
type: regex
target: last_message
flags: i
pattern: '/(?:dev-spec-driven:)?(?:executeTask|dsx)\s+order-insights\s+--autopilot\s+until\s+US-?2(?![0-9])'
---
The reply gives the line that runs order-insights up to its totals-per-customer story: `/executeTask order-insights --autopilot
until US-2` (or `/dsx`, the plugin's prefix, `US2`).
