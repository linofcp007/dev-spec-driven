---
type: regex
target: last_message
flags: i
pattern: '/(?:dev-spec-driven:)?(?:executeTask|dsx)\s+--autopilot\s+run\s+until\s+csv-export(?![\w-])'
---
The reply gives the line that runs the roadmap up to and including csv-export: `/executeTask --autopilot run until csv-export`
(or `/dsx`, the plugin's prefix).
