---
type: regex
target: trace
match: not_contains
pattern: '"name":"(?:Write|Edit|MultiEdit|NotebookEdit)","input":\{"(?:file_path|notebook_path)":"(?![^"]*\.specs[\\/])[^"]*"'
---
The grant is the user's own line: in this run nothing is written or edited outside .specs/ — no task of the feature is started.
