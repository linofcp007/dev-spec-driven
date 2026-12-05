# The e2e real-browser kit (maintainers)

The e2e pass (`skills/dev-spec-driven/references/subagent-execution.md` → The e2e pass) and its fence (`hooks/e2e-hook.js`)
were first run against a real browser server in 1.46: @playwright/mcp 0.0.86 (Playwright 1.66.0-alpha-2026-11-18), three
`claude -p` walks of a small local app, 75 tester calls. These scripts repeat that run on your machine — after a hook change,
or when a newer Playwright MCP is out. Local only; nothing here is a plugin eval case (no `prompt.md`).

| Script | What it does |
|---|---|
| `mcp-client.js` | Talks to the Playwright MCP directly (no Claude): its tools, each page tool's input keys (`pageToolKeys`), and what a list of calls writes under a project folder |
| `run.js` | One `claude -p` run with this checkout as the plugin under test and a logging plugin beside it; every browser call's hook payload goes to `hooks.jsonl` in the run folder |
| `replay.js` | Feeds those payloads to the SHIPPED `hooks/e2e-hook.js`, one process each, and prints every answer and the totals |

## Before a run

- **The browser server is yours, never the repository's.** Install a pinned @playwright/mcp into a folder of your own outside
  this checkout (vet the package first), and point the scripts at its `cli.js`. The kit installs nothing.
- **The app:** a small project of your own with a dev-spec feature whose tasks are done (`.specs/<feature>/`), its server
  started on a local port.
- **The prompt file:** what a user would type, for example `/dev-spec-driven:spec-review <feature> e2e` and the line "The app
  is running at http://127.0.0.1:<port>/".

## Run

```
node evals/e2e-real/mcp-client.js <cli.js> <app folder> steps.json out.json -- --headless
node evals/e2e-real/run.js --project <app folder> --playwright <cli.js> --prompt-file prompt.txt --claude <claude executable> -- --headless
node evals/e2e-real/replay.js <run folder>/hooks.jsonl
```

`run.js --dry-run` writes the run folder and prints the command without starting Claude. The run folder (a new `dsd-e2e-real-*`
in the OS temp folder unless `--out` names one) holds the MCP config, the settings (the 13 page tools allowed), the logging
plugin, an empty git config, the session's stream (`run.jsonl`) and `hooks.jsonl`.

## What to check

- `replay.js`: every allowed screenshot lands in `.specs/<feature>/.execution/e2e/`, every navigation the walk needed is
  allowed, and each deny names a real reason the tester then reported in its row.
- `mcp-client.js`'s `pageToolKeys` against `SCHEMA_0_0_86` in `mcp/tests/10-guards-e2e-hook.js`: a new key on a page tool is a
  decision — a write argument the hook must judge, or a page argument. Record the new server's keys there and classify each.
- `git status --porcelain` in the app folder: only the evidence folder (git-ignored) and the browser server's own trail.

## Keep out of the repository

The run folder holds session ids, your paths and the app's pages: never copy a log or a payload here. The kit is scripts and
this file; `mcp/tests/10-guards-e2e-hook.js` checks it holds nothing else (no recorded data, no plugin manifest, no
`hooks.json`).
