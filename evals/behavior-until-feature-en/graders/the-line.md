---
type: regex
target: last_message
flags: i
pattern: '/(?:dev-spec-driven:)?(?:executeTask|dsx)\s+--autopilot\s+run\s+until\s+order-notes(?![\w-])'
---
The reply gives the line that runs the roadmap up to and including order-notes: `/executeTask --autopilot run until order-notes`
(or `/dsx`, the plugin's prefix).
