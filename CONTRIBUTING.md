# Contributing to dev-spec-driven

Thanks for helping improve this plugin. A few hard constraints keep it lightweight and free to run —
please respect them in every change:

- **No GitHub Actions / no paid CI / no pull requests.** All automation is local (the bundled hooks +
  MCP server) and changes are merged locally. Never add a `.github/workflows/` directory.
- **Zero runtime dependencies.** The MCP server, CLI and all scripts use only Node core (`fs`, `path`, `os`,
  `string_decoder`, `child_process`, `crypto`, `module` — the compile cache —, `worker_threads` — files.js's
  readFileHeads —, `http` — cli/comment.js's page on 127.0.0.1 —, `https` / `net` / `tls` — cli/fence.js, the local proxy of `dev-spec buttons` —, `url` — probe.js's reading of a file: URL —, `util` / `dgram` / `timers` / `vm` — the test review's probe —, built-in `fetch`). No `npm install`. Keep it that way.
- **Specs always live in `.specs/`.**

## Architecture in one line

`mcp/lib/spec.js` is the single engine's facade — the logic lives in `mcp/lib/engine/`, one module per concern. It's
exposed three ways — the **MCP server** (`mcp/server.js`: tools, plus prompts and resources from
`mcp/lib/prompts-resources.js`), the universal **`dev-spec` CLI** (`cli/dev-spec.js`), and the Claude Code **skill +
commands + hooks**. When you add an operation, add it to the engine module of its concern and to the facade's object in
`spec.js` first, then wire it into all three and add a test. A new command in `commands/` is automatically an MCP prompt too.

The maintainer notes come in two parts. **[CLAUDE.md](./CLAUDE.md)** — loaded into every Claude Code session in this
repository, so it stays short — is the index: the hard constraints, the layout in brief and a **topic map** that says,
for each area, which file of **[docs/maintainers/](./docs/maintainers/)** to read before changing it (architecture,
tracks and the classifier, languages, the MCP server, gates and approvals, tasks and evidence, the feature lifecycle,
templates / imports / exports, markdown and trace, spec quality, Claude Code integration, conventions, testing,
extending). Read CLAUDE.md, then the topic file of the area you change — the index alone is not enough. A new topic
file goes into the topic map (`mcp/test.js` checks that the map and the folder agree).

## Developing

```bash
npm run build           # regenerate the placeholder corpus after changing templates / tracks / i18n (see below)
npm run check           # …or only check that the committed generated files are current (writes nothing; exit 1 if stale)
node mcp/test.js        # MCP server end-to-end (must end `0 failed`)
node cli/test-cli.js    # universal CLI (must end `0 failed`)
# or both:
npm test
npm run test:docker     # optional: both suites in Linux containers (Node 18 / 22 / 24 / 26) on your own Docker

# one part of a suite — a file, an area or its number (plus the files it needs):
node mcp/test.js --only gates           # mcp/tests/06-gates.js
node cli/test-cli.js --only 09          # every cli/tests/09-evidence-*.js
node mcp/test.js --list                 # the files, one per area, and what each needs (--times: each file's time)
```

Each suite is a folder of files, one per area: `mcp/tests/NN-<area>[-<topic>].js` and `cli/tests/NN-<area>-<topic>.js`
(NN numbers the area, the same in both — 06 gates, 09 evidence…), each exporting `run(ctx)` over its folder's
`harness.js`; `mcp/test.js` and `cli/test-cli.js` only start the runner both share (`scripts/test-runner.js`), which runs
independent files in parallel processes and prints one total. **A new test goes into the file of its area** — see
[docs/maintainers/testing.md](./docs/maintainers/testing.md) → The suites (the context a file receives, `deps` for a
file that reads what another built, when to start a new file).

**Run `npm run build` after changing templates, tracks or i18n strings** — precisely, a file the placeholder corpus is
rendered from: `mcp/lib/i18n.js`, `mcp/lib/i18n/*.js`, `mcp/lib/engine/core.js`, `markdown.js`, `packs.js`, `tasks.js`,
`tracks.js` (and `engine/guards.js` for the Stop hook's `hooks/stop-claims.generated.json`) — then commit the regenerated
files with your change (the built-in placeholder corpus, rendered once instead of in every hook and CLI process; never edit
them by hand). A version bump alone changes neither (they carry no version). `mcp/test.js` fails ("run npm run build") while
one differs from a fresh build; `npm run check` (`node scripts/build.js --check`) says whether both are current without
writing anything. On a merge conflict in one, take either side and rebuild.

**Optional: a local pre-commit hook** — so a stale generated file never reaches a commit. Nothing installs it for you
(no hosted automation, by design); add it to your own clone once:

```bash
hook="$(git rev-parse --git-path hooks)/pre-commit"   # .git/hooks/pre-commit — shared by every worktree of the clone
cat > "$hook" <<'HOOK'
#!/bin/sh
# dev-spec-driven maintainers: refuse a commit while the generated corpus / stop-claim filter are stale
if ! git diff --cached --quiet -- mcp/lib package.json; then
  node scripts/build.js --check || { echo "run npm run build and stage the regenerated files" >&2; exit 1; }
fi
HOOK
chmod +x "$hook"
```

It runs only when the commit touches `mcp/lib/` or package.json, and checks the working tree (stage what `npm run build`
rewrote); `git commit --no-verify` skips it for a work-in-progress commit. The one-file engine for slow
file systems (`npm run build:bundle` / `dev-spec bundle` → `mcp/lib/spec.bundle.js`) is git-ignored and built by the user
who wants it — never commit it. See [docs/maintainers/architecture.md](./docs/maintainers/architecture.md) → The build.

`npm run test:docker` (`scripts/test-docker.js`) mounts the clone read-only, runs without network (only the first run
pulls the images and builds a small cached image with git) and as an unprivileged user; `--image <name>`, `--suite
mcp|cli`, `--no-git`, `--rebuild` and `--root` adjust it. It exits 0 when every suite passed on every image, 1 on a
failure and 2 when Docker isn't available. Run it before a release — the plugin is developed on Windows, and Linux has
caught real bugs (pipe flushing, `/bin/sh` quoting, case-sensitive paths).

Plugin evals (`claude plugin eval`, optional, cost tokens, local only) come in two suites, selected by tag:

```bash
claude plugin eval . --ablation none --tag triggering negative --trust-plugin --no-publish --max-cost-usd 5   # does the skill fire (and stay silent)?
claude plugin eval . --ablation none --tag behavior --scaffold --allow-real-servers --trust-plugin --no-publish \
  --allow-tools Write Edit "mcp__plugin_dev-spec-driven_spec-driven__*" --max-cost-usd 8 -j 3                 # does the agent respect the workflow?
```

See [evals/README.md](./evals/README.md) for the cases, the fixtures and why each flag is needed.

Add an assertion whenever you add a tool or change behavior, in the file of its area. Keep the tests dependency-free.
The exact assertion counts live in two places only — the release's `### Tests` entry in CHANGELOG.md and the
Tests section of CLAUDE.md — so update both when the totals change (`mcp/test.js` checks that they agree and
that README / INSTALL / llms-install / this file state no count that could go stale).
For +ai changes, `node mcp/evals/run-evals.js <feature> --dry-run` validates the eval path offline.

**Debugging a hook or a refresh.** The hooks fail open — `runHook` (hooks/hook-utils.js) swallows an exception and the hook
prints nothing —, so call one in-process to see what it would swallow: every hook exports its `decide`
(`await require("./hooks/<name>-hook.js").decide(<the payload's JSON text>)`). The roadmap / catalog refreshes after a
mutation (`maybeRefreshRoadmap`, `maybeRefreshCatalog`) are best-effort too: call what they call — `spec.writeRoadmapMd(dir)`,
`spec.catalog(dir)` (`const spec = require("./mcp/lib/spec.js")`) — to see the error.

## Before merging

- Keep `SKILL.md` the source of truth for the workflow; commands stay thin wrappers.
- Update `CHANGELOG.md` and bump the version in `package.json`, `.claude-plugin/plugin.json` **and**
  `.claude-plugin/marketplace.json` together (`mcp/test.js` fails if they disagree). A version bump alone needs no
  `npm run build` (since 1.26 the generated files carry no version) — `npm run check` confirms it.
- Validate both manifests and make sure `npm test` is green:
  - `claude plugin validate .claude-plugin/plugin.json` — the plugin (manifest + its components); it passes with
    one expected warning, `CLAUDE.md at the plugin root is not loaded as project context` (CLAUDE.md is these
    maintainer notes, not context meant for users' projects);
  - `claude plugin validate .` — the marketplace (`.claude-plugin/marketplace.json`). Run on the repo
    root, `validate` only checks the marketplace file when one is present, not the plugin itself.
- No machine-specific absolute paths in committed files (use `${CLAUDE_PLUGIN_ROOT}`, `${workspaceFolder}`,
  or a relative path; for global tool configs ship a placeholder + point to `dev-spec mcp-config`).

By contributing you agree your contributions are licensed under the project's [MIT License](./LICENSE).
