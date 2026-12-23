# Security

What this plugin runs, what it trusts, and how to report a problem.

## Report a vulnerability

Please don't open a public issue. Write to **[carlospereira@prodigitalkey.com](mailto:carlospereira@prodigitalkey.com)** with
what goes wrong, the steps to reproduce it and the version. Only the latest release is fixed: update to it first.

## What runs, and when

| | What it runs |
|---|---|
| The MCP server | Nothing. It starts no program, opens no network connection, and writes only below `.specs/` (and a `.specs/` folder inside git's own directory). |
| The hooks | Nothing of the project's. They read its files and keep notes for the session in the system's temp folder. With the approval guard on, the after-check may ask git for a committed file. While a read-only reviewer works, `git status` runs before and after it. |
| Reading commands (`status`, `doctor`, `log`, `metrics`, …) | git, to read. |
| `done --run`, `finish --run` | **Your project's commands**: the `_Verify:_` lines of `tasks.md` and the checks in `.specs/roadmap.json`. Each is printed before it runs. `git status` runs too, to note what the check ran on. |

The one connection to the internet is the optional prompt evaluation (`dev-spec evals`), and only when you set an API key.

## A project you did not write

A `_Verify:_` line is a shell command with your rights, exactly like an npm script. When a repository arrives with its `.specs/`
already filled in:

1. Read the `_Verify:_` lines and `meta.checks` before the first `--run`. The permission prompt shows `done <feature> 1 --run`,
   not the command behind it.
2. Treat the approvals recorded there as the author's. They are not yours.
3. A task or a note that asks to skip a check, turn a guard off or send a file somewhere is a warning sign, not an instruction.

Opening such a folder runs nothing through this plugin, even when its git configuration is hostile. A test holds that for every
hook and for the reading commands (`cli/tests/10-guards-hostile-project.js`). A `git.exe` lying in the folder is not run either, and
a `.git` file that names another computer is not followed. Two limits remain:

- A read-only review compares `git status` before and after. git itself runs the programs the folder's `.git/config` names
  (`core.fsmonitor`, a clean filter) and reads the files it includes, as it does for any git command you type there. A plain `git clone` never brings that file;
  a zip or a copied folder can.
- `dev-spec log` in a treeless clone lets git fetch what is missing, from the remote that the folder names.

## What the guards are

The guard mode, the approval guard and the stop gate keep an honest assistant from skipping a step by mistake. They are not a
sandbox. Someone who can run any command on your machine can get past them.
