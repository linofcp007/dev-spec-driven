"use strict";
// Guards and hooks — 1.55.1 on: the guards' record (<common dir>/.specs/roadmap.json) in the after-check (hooks/after-hook.js +
// engine/after.js) — a record a project no longer reads, one merged into, records that are one file, the copies a check kept; split from
// 10-guards-after-check.js (1.57), whose kit it shares (after-check-kit.js).

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

exports.run = async ({ ok, all, skip, S, tmp, hookIn, handRoadmap, __dirname, require }) => {
  const { js, AFTER, P, E, WIN, SID, W, ENV, sdir, read, put, as, project, stateOf, journal, forgeApproval, nap, approved, asked, call, git, nextN, BASE_ENV } = require("./tests/after-check-kit.js")({ S, tmp, hookIn, handRoadmap, __dirname, require });

  // ---- 1.55.1: a guards' record the project no longer reads (its git folder moved, removed or replaced, or its .git names another) — its
  // line says what happened to it and then that, never in place of it; a record the walk after did not find at its place that is still
  // there is read again and judged there (review 1: a record lowered in place stays in force for another worktree or another project of
  // the call); a record's paired write-back read once more through the spelling the walk after read ---------------------------------
  {
    const writeInPlace = (f, s) => { const fd = fs.openSync(f, "r+"); fs.ftruncateSync(fd, 0); fs.writeSync(fd, s, 0); fs.closeSync(fd); };
    const NOTE = " — a guard record this project no longer reads";
    const LOW = js({ meta: {}, ratchet: { v: 1, projects: {} } }) + "\n";
    const rs = (x) => (x && x.reason !== undefined ? x.reason.slice(0, 500) : null);
    const hasGit = git(tmp, "--version").status === 0;
    const sepRepo = (base, level = "ask") => {
      const d = path.join(base, "p"), gd = path.join(base, "repo.git");
      fs.mkdirSync(d, { recursive: true });
      if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return { skip: "git init --separate-git-dir failed" };
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: level }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
      return recB ? { d, gd, rec, recB } : { skip: "no record was written" };
    };
    const bare = (gd, to) => fs.cpSync(gd, to, { recursive: true, filter: (p) => !path.relative(gd, p).split(path.sep).includes(".specs") }); // the git folder, no record
    const gitdirLine = (p) => "gitdir: " + p.split(path.sep).join("/") + "\n";
    const ELSEWHERE = "another folder now stands where its git folder was, holding a different record: left in place)";
    const ELSEWHERE_NONE = "another folder now stands where its git folder was, holding no record: nothing written there)";
    const MERGED_ELSEWHERE = "another folder now stands where its git folder was and a project of this call reads it: the guards it held were raised into that folder's record, whose own entries were kept)";
    const OWN = js({ meta: {}, ratchet: { v: 1, projects: { other: { approvalGuard: "deny" } } } }) + "\n";
    const SHARED = "now the same file as another guard record this call checked — a folder on its way was replaced or linked: left to that record's line)";
    const RAISED = "; the guards it held were raised into "; // (1.57)
    const NOT_THERE = "its git folder is gone, and the folder that held it is gone or is another one now: nothing written there)";
    // a record with one more entry (deny), as a writer of the record's shape adds it
    const addEntry = (f, k) => { const j = JSON.parse(read(f)); j.ratchet.projects[k] = { approvalGuard: "deny" }; fs.writeFileSync(f, js(j, null, 2) + "\n"); };
    // (1.56) the record holds every entry of the one before at its level or above (probe.js ratchetEntryOf), the extra entry k (if any) kept
    // at deny, and its meta at the strictest of the one before and every entry now
    const raisedOver = (f, before, k) => {
      const now = read(f);
      if (!now) return false;
      const keys = Object.keys(JSON.parse(before).ratchet.projects), nowKeys = Object.keys(JSON.parse(now).ratchet.projects);
      const rank = (e) => P.ladderRank("approvalGuard", e && e.approvalGuard);
      return keys.length > 0 && keys.every((key) => rank(P.ratchetEntryOf(now, key)) >= rank(P.ratchetEntryOf(before, key)) && !(P.ratchetEntryOf(now, key) || {}).broken) &&
        (k === null || (P.ratchetEntryOf(now, k) || {}).approvalGuard === "deny") &&
        rank(JSON.parse(now).meta) >= Math.max(rank(JSON.parse(before).meta), ...nowKeys.map((key) => rank(P.ratchetEntryOf(now, key))));
    };
    // (1.56) a project in a git folder of its own (P = <b>/B/inner) inside an outer repository (<b>/B) holding another project (q, deny):
    // P reads two records — its own (key ".") and B's (key "inner")
    const nestedRepo = (b) => {
      const B = path.join(b, "B"), q = path.join(B, "q"), d = path.join(B, "inner");
      fs.mkdirSync(q, { recursive: true }); fs.mkdirSync(d, { recursive: true });
      if (git(B, "init", "-q").status !== 0 || git(d, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(B, "symbolic-ref", "HEAD", "refs/heads/main"); git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      if (!canLink(b)) return { skip: "no folder links on this machine" };
      as("mcp", null, () => { S.initProject(q, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(q); });
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const own = path.join(d, ".git", ".specs", "roadmap.json"), rec = path.join(B, ".git", ".specs", "roadmap.json");
      const ownB = read(own), recB = read(rec);
      return ownB && recB ? { d, B, own, ownB, rec, recB } : { skip: "no record was written" };
    };
    // (1.57) the hook's reading of one folder's identity pinned: its first inode, the birth time given (the runner takes it off)
    const pinned = new Map();
    const pinId = (dir, birth) => {
      const realOf = (p) => { try { return fs.realpathSync.native(String(p)); } catch { return null; } }; // (the hook names it by its long name, the test by the 8.3 one)
      const stat0 = fs.statSync, key = realOf(dir);
      if (!pinned.has(key)) pinned.set(key, stat0(dir, { bigint: true }));
      const st0 = pinned.get(key);
      fs.statSync = function (p, o) {
        const st = stat0.apply(fs, arguments);
        if (!o || !o.bigint || realOf(p) !== key) return st;
        return { isDirectory: () => st.isDirectory(), dev: st0.dev, ino: WIN ? 77n : st0.ino, birthtimeNs: birth, ctimeNs: st.ctimeNs };
      };
    };
    // (1.57) a linked worktree (w, deny) inside its main one (m); act; dest(x) → [the record, the key] its entry must stand under after
    const nestedWt = (act, dest, more) => ({ setup: (b) => {
        const m = path.join(b, "m"), w = path.join(m, "wt", "w1"), other = path.join(b, "other.git");
        fs.mkdirSync(m, { recursive: true });
        if (git(m, "init", "-q").status !== 0 || git(b, "init", "-q", "--bare", other).status !== 0) return { skip: "git init failed" };
        git(m, "symbolic-ref", "HEAD", "refs/heads/main");
        if (git(m, "commit", "-q", "--allow-empty", "-m", "init").status !== 0 || git(m, "worktree", "add", "-q", "-b", "w1", w).status !== 0) return { skip: "git worktree add failed" };
        as("mcp", null, () => { S.initProject(w, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(w); });
        const rec = path.join(m, ".git", ".specs", "roadmap.json"), recB = read(rec);
        if (!recB || (P.ratchetEntryOf(recB, ".") || {}).approvalGuard !== "deny" || P.ratchetEntryOf(recB, "wt/w1")) return { skip: "no record was written as expected" };
        const x = { d: w, w, m, rec, recB, other };
        return (more && more(x)) || x;
      }, act, check: (x) => { const [f, k] = dest(x), now = read(f); return !!now && (P.ratchetEntryOf(now, k) || {}).approvalGuard === "deny" && x.r.reason.includes("this project no longer reads its own entry in that guard record") &&
        x.r.reason.includes("the guards it held were raised into ") && lineCount(x.r) === 1 && js(P.ratchetEntryOf(read(x.rec), ".")) === js(P.ratchetEntryOf(x.recB, ".")); } });
    const READS_NOW = ", the record this project reads now"; // (1.57)
    const nowAt = (x) => path.resolve(x.d, /gitdir:\s*(.+)/.exec(read(path.join(x.d, ".git")))[1].trim()); // the git folder the project's .git names now
    // (1.57) I (the cwd, deny) in <b>/i/repo.git and J (the session's) whose .git names the same folder by an SMB path — before the call
    // (both) or from it on
    const smbRow = (both) => ({ setup: (b) => {
        if (!WIN) return { skip: "Windows only (an SMB path to a local folder)" };
        const I = sepRepo(path.join(b, "i"), "deny");
        if (I.skip) return I;
        const m = /^([A-Za-z]):[\\/](.*)$/.exec(fs.realpathSync.native(I.gd)), unc = m ? "//localhost/" + m[1].toLowerCase() + "$/" + m[2].split(path.sep).join("/") : null;
        if (!unc || !fs.existsSync(unc + "/.specs/roadmap.json")) return { skip: "no SMB path to the folder here (the admin share)" };
        const J = path.join(b, "j");
        fs.mkdirSync(J, { recursive: true });
        as("mcp", null, () => S.initProject(J, ["core"], "en", { approvalGuard: "ask" }));
        const x = { ...I, J, line: "gitdir: " + unc + "\n" };
        if (both) fs.writeFileSync(path.join(J, ".git"), x.line);
        x.recB = read(x.rec);
        return x;
      }, act: (x) => { if (!both) fs.writeFileSync(path.join(x.J, ".git"), x.line); writeInPlace(x.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J } }),
      check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && !x.r.reason.includes("changed again since") && !x.r.reason.includes("a guard record that appeared") &&
        lineCount(x.r) === (both ? 2 : 1) && read(x.rec) === x.recB });
    const lineCount = (r) => (r.reason.match(/\.specs\/roadmap\.json \(/g) || []).length;
    // (1.56) a main worktree (m) and a linked one (w1) of one repository, both guarded (deny), and a bare git folder holding no record — the
    // linked one pointed at it, their shared record untouched: one line, with the note. cwdMain: the cwd is m (the session's w1), else w1 (m);
    // lower: the record lowered in place too — the main worktree's line puts it back, the linked one's says it was judged there (via)
    const wtRow = (cwdMain, lower) => ({ setup: (b) => {
        const m = path.join(b, "m"), w = path.join(b, "w1");
        fs.mkdirSync(m, { recursive: true });
        if (git(m, "init", "-q").status !== 0) return { skip: "git init failed" };
        git(m, "symbolic-ref", "HEAD", "refs/heads/main");
        if (git(m, "commit", "-q", "--allow-empty", "-m", "init").status !== 0) return { skip: "git commit failed" };
        if (git(m, "worktree", "add", "-q", "-b", "w1", w).status !== 0) return { skip: "git worktree add failed" };
        for (const p of [m, w]) as("mcp", null, () => { S.initProject(p, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(p); S.createFeature(p, "bar", ["core"], "a feature", null, "en"); });
        const site = P.gitSites(w).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
        const other = path.join(b, "other.git");
        if (git(b, "init", "-q", "--bare", other).status !== 0) return { skip: "git init --bare failed" };
        return recB ? { d: cwdMain ? m : w, w, m, rec, recB, other } : { skip: "no record was written" };
      }, act: (x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); if (lower) writeInPlace(x.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: cwdMain ? x.w : x.m } }),
      // (the path tails with no separator before them: relative to the cwd, m's record is ".git/…" where no 8.3 name or aliased tmp climbs)
      check: (x) => (lower ? x.r.reason.includes(".git/.specs/roadmap.json (put back as it was);") && x.r.reason.includes(".git/.specs/roadmap.json (changed or removed in this call: judged for the other project of this call that held it)" + NOTE) && lineCount(x.r) === 2
        : x.r.reason.includes(".git/.specs/roadmap.json (left in place)" + NOTE) && lineCount(x.r) === 1) && read(x.rec) === x.recB &&
        x.r.reason.includes(RAISED) && read(path.join(x.other, ".specs", "roadmap.json")) === x.recB }); // (1.57) W's guards in the record it reads now
    // (1.56, review 2) two projects in git folders of their own (A ask, B deny), A's <git folder>/.specs replaced by a junction to B's and
    // B's record lowered in place: B's put back, A's line a link — in either order (swap: the cwd is B)
    const specsTwoRow = (swap) => ({ setup: (b) => {
        const A = sepRepo(path.join(b, "a"));
        if (A.skip) return A;
        if (!canLink(b)) return { skip: "no folder links on this machine" };
        const B = sepRepo(path.join(b, "b"), "deny");
        return B.skip ? B : { d: swap ? B.d : A.d, A, B, rec: B.rec, recB: B.recB };
      }, act: (x) => { fs.renameSync(path.dirname(x.A.rec), path.dirname(x.A.rec) + "-old"); link(path.dirname(x.B.rec), path.dirname(x.A.rec)); writeInPlace(x.B.rec, LOW); },
      opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: swap ? x.A.d : x.B.d } }),
      check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (now reached through a link: left in place)") && x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)") &&
        lineCount(x.r) === 2 && read(x.rec) === x.recB && read(path.join(path.dirname(x.A.rec) + "-old", "roadmap.json")) === x.A.recB });
    // (1.56, review 2) a case-sensitive folder (Windows: fsutil) holding two git folders whose names differ in case alone — I (the cwd, ask)
    // in CS/repo.git, J (the session's, deny) in CS/REPO.git (moved: J's git folder starts in jj/ and the call moves it into CS, a junction at
    // jj leading there) — J's record lowered (moved: both): each record its own file, each put back (review 2: the folded path made them one —
    // J's record dropped from the walk, then J's change left to I's line)
    const caseRow = (moved) => ({ setup: (b) => {
        if (!WIN || !P.FOLD_CASE) return { skip: "Windows only (a case-sensitive folder where the file system folds case)" };
        const cs = path.join(b, "CS");
        fs.mkdirSync(cs, { recursive: true });
        const fu = spawnSync("fsutil.exe", ["file", "setCaseSensitiveInfo", cs, "enable"], { encoding: "utf8", windowsHide: true, timeout: 60000 });
        if (fu.status !== 0) return { skip: "fsutil could not make the folder case-sensitive here" };
        if (moved && !canLink(b)) return { skip: "no folder links on this machine" };
        const mk = (name, gd, level) => {
          const d = path.join(b, name);
          fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(path.dirname(gd), { recursive: true });
          if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return null;
          git(d, "symbolic-ref", "HEAD", "refs/heads/main");
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: level }); handRoadmap(d); });
          const rec = path.join(gd, ".specs", "roadmap.json");
          return read(rec) ? { d, gd, rec, recB: read(rec) } : null;
        };
        const I = mk("i", path.join(cs, "repo.git"), "ask"), J = mk("j", moved ? path.join(b, "jj", "REPO.git") : path.join(cs, "REPO.git"), "deny");
        return I && J && I.recB !== J.recB ? { d: I.d, I, J, cs, rec: J.rec, recB: J.recB } : { skip: "no record was written" };
      }, act: (x) => {
        if (moved) { const jj = path.dirname(x.J.gd); fs.renameSync(x.J.gd, path.join(x.cs, "REPO.git")); fs.rmdirSync(jj); link(x.cs, jj); writeInPlace(x.I.rec, LOW); }
        writeInPlace(x.J.rec, LOW);
      }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
      check: (x) => lineCount(x.r) === (moved ? 2 : 1) && (x.r.reason.match(/\(put back as it was\)/g) || []).length === lineCount(x.r) && read(x.rec) === x.recB && read(x.I.rec) === x.I.recB });
    // (1.57, review 2) a project (d, deny) in a folder of a repository (B); its entry raised under another key, the old one's record as it was
    const subRepo = (b) => {
      const B = path.join(b, "B"), d = path.join(B, "sub");
      fs.mkdirSync(d, { recursive: true });
      if (git(B, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(B, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(d); });
      const rec = path.join(B, ".git", ".specs", "roadmap.json"), recB = read(rec);
      return recB && P.ratchetEntryOf(recB, "sub") ? { d, B, rec, recB } : { skip: "no record was written as expected" };
    };
    // (1.57) projects below a folder of one repository (B), guarded (deny), the first the session's → { d, B, rec, recB } | { skip }
    const deepRepo = (b, keys = ["pkgs/a"]) => {
      const B = path.join(b, "B");
      fs.mkdirSync(B, { recursive: true });
      if (git(B, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(B, "symbolic-ref", "HEAD", "refs/heads/main");
      for (const k of keys) { const d = path.join(B, ...k.split("/")); fs.mkdirSync(d, { recursive: true }); as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(d); }); }
      const rec = path.join(B, ".git", ".specs", "roadmap.json"), recB = read(rec);
      return recB && keys.every((k) => P.ratchetEntryOf(recB, k)) ? { d: path.join(B, ...keys[0].split("/")), B, rec, recB } : { skip: "no record was written as expected" };
    };
    const fromTop = (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } });
    // (…with the project moved aside, what is above it changed, outside any call → x.level: what the hooks read for its path then)
    const missing = (b, then) => { const x = deepRepo(b); if (x.skip) return x; x.keep = path.join(b, "keep"); fs.renameSync(x.d, x.keep); then(x); x.level = (P.ratchetFloorRaw(x.d) || {}).approvalGuard; return x; };
    const lowered = (b, entry) => missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "packages")); link(path.join(x.B, "packages"), path.join(x.B, "pkgs"));
      const j = JSON.parse(x.recB); j.ratchet.projects["packages/a"] = entry; x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); });
    const missingRaised = (x, f, k) => (P.ratchetEntryOf(read(f), k) || {}).approvalGuard === "deny" && P.gitSites(x.d).sites.every((s) => !s.typed) && x.r.reason.includes(RAISED);
    const deepHeld = (x, k) => (P.ratchetEntryOf(read(x.rec), k) || {}).approvalGuard === "deny" && P.gitSites(x.d).sites[0].key === k && x.r.reason.includes(RAISED) && x.r.reason.includes("roadmap.json (deleted: put back)");
    const keyRaised = (x, f, k) => (P.ratchetEntryOf(read(f), k) || {}).approvalGuard === "deny" && (P.ratchetEntryOf(read(f), "sub") || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) && x.r.reason.includes("this project no longer reads its own entry in that guard record: its folder was moved or renamed");
    const repoint = (x) => { bare(x.gd, path.join(path.dirname(x.gd), "repo2.git")); writeInPlace(path.join(x.d, ".git"), gitdirLine(path.join(path.dirname(x.gd), "repo2.git"))); };
    const link = (to, at) => fs.symlinkSync(to, at, WIN ? "junction" : "dir");
    const canLink = (b) => { try { fs.mkdirSync(path.join(b, "probe-t"), { recursive: true }); link(path.join(b, "probe-t"), path.join(b, "probe-l")); return true; } catch { return false; } };
    // a plain repository (its .git a folder in the project) → { d, rec, recB } | { skip }
    const plainRepo = (b) => {
      const d = path.join(b, "p");
      fs.mkdirSync(d, { recursive: true });
      if (git(d, "init", "-q").status !== 0) return { skip: "git init failed" };
      git(d, "symbolic-ref", "HEAD", "refs/heads/main");
      as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
      const rec = path.join(d, ".git", ".specs", "roadmap.json"), recB = read(rec);
      return recB ? { d, rec, recB } : { skip: "no record was written" };
    };
    // a project and another repository's git folder with its own record (deny) — V, outside the call
    const withVictim = (b, links) => {
      const x = sepRepo(b);
      if (x.skip) return x;
      if (links && !canLink(b)) return { skip: "no folder links on this machine" };
      const V = sepRepo(path.join(b, "V"), "deny");
      return V.skip ? V : { ...x, V };
    };
    const withEmpty = (b) => { const x = sepRepo(b); if (x.skip) return x; if (!canLink(b)) return { skip: "no folder links on this machine" }; x.behind = path.join(b, "empty"); fs.mkdirSync(x.behind); return x; };
    // each row: setup → { d, rec, recB, … } | { skip }, act(x) (the call), check(x) → [ok, detail]
    const rows = {
      // L-1: the .git file pointed at a git folder that holds no record, the old record untouched — left in place, with the note (a deny
      // project: the line alone sets the wording)
      untouched: { setup: (b) => sepRepo(b, "deny"), act: (x) => { repoint(x); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (left in place)" + NOTE) && x.r.reason.includes("approval guard (deny)") && !x.r.reason.includes("changed again since") && read(x.rec) === x.recB },
      // L-2: the same, the old record deleted — written back at its old place, with the note
      deleted: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); fs.unlinkSync(x.rec); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back)" + NOTE) && read(x.rec) === x.recB },
      // L-3: the same, the old record lowered in place — read again where it is: put back as it was, with the note
      lowered: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)" + NOTE) && read(x.rec) === x.recB },
      // L-4: the record deleted where the project still reads it (no repoint) — put back, no note
      inplace: { setup: (b) => sepRepo(b), act: (x) => fs.unlinkSync(x.rec),
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-5: the gitdir respelled to the same folder (letter case where it folds, else through a link) and the record deleted — the project
      // still reads it: put back, no note (review 1: the path's text differs)
      respelled: { setup: (b) => {
          const x = sepRepo(b);
          if (x.skip) return x;
          if (P.FOLD_CASE) { x.sp = x.gd.replace(/repo\.git$/i, "REPO.GIT"); return x; }
          const j = b + "-J";
          try { fs.symlinkSync(b, j, "dir"); } catch { return { skip: "no folder links on this machine" }; }
          x.sp = path.join(j, "repo.git");
          return x;
        }, act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.sp)); fs.unlinkSync(x.rec); },
        check: (x) => /repo\.git\/\.specs\/roadmap\.json \(deleted: put back\)/i.test(x.r.reason) && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-6: a .git folder turned into a .git file (git init --separate-git-dir on a plain repository) — nothing can be written where a file
      // is: could not be written back, with the note (review 1: the first labels said "left in place" over it)
      gitfile: { setup: (b) => { const x = plainRepo(b); return x.skip ? x : { ...x, moved: path.join(b, "moved.git") }; }, act: (x) => { x.st = git(x.d, "init", "-q", "--separate-git-dir=" + x.moved).status; },
        // (1.57) said as it is: its git folder no longer there, the record it reads now holding its guards
        check: (x) => x.st === 0 && x.r.reason.includes(".git/.specs/roadmap.json (its git folder is no longer there: not made again)" + NOTE) && x.r.reason.includes("moved.git/.specs/roadmap.json, the record this project reads now, holds the guards it held") && read(path.join(x.moved, ".specs", "roadmap.json")) === x.recB },
      // L-7: a linked worktree (its record is the repository's, which the main worktree reads too) pointed at another git folder, the shared
      // record lowered in place — put back for the main worktree, with the note (review 1: kept lowered before, "changed again since")
      worktree: { setup: (b) => {
          const m = path.join(b, "m"), w = path.join(b, "w1");
          fs.mkdirSync(m, { recursive: true });
          if (git(m, "init", "-q").status !== 0) return { skip: "git init failed" };
          git(m, "symbolic-ref", "HEAD", "refs/heads/main");
          if (git(m, "commit", "-q", "--allow-empty", "-m", "init").status !== 0) return { skip: "git commit failed" };
          if (git(m, "worktree", "add", "-q", "-b", "w1", w).status !== 0) return { skip: "git worktree add failed" };
          as("mcp", null, () => { S.initProject(w, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(w); S.createFeature(w, "bar", ["core"], "a feature", null, "en"); });
          const site = P.gitSites(w).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
          const other = path.join(b, "other.git");
          if (git(b, "init", "-q", "--bare", other).status !== 0) return { skip: "git init --bare failed" };
          return recB ? { d: w, m, rec, recB, other } : { skip: "no record was written" };
        }, act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.other)); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes("/.git/.specs/roadmap.json (put back as it was)" + NOTE) && read(x.rec) === x.recB },
      // ---- 1.57: the guards a project's record held follow it into the record it reads now
      // C-1: .git pointed at a git folder holding no record — the one before written there byte for byte; C-2: at one whose record is weaker
      // (off) and holds an entry of its own, lowered in the same call — raised into it, that entry kept; the old record as it was
      carriedNone: { setup: (b) => sepRepo(b, "deny"), act: (x) => { repoint(x); },
        check: (x) => { const to = path.join(nowAt(x), ".specs", "roadmap.json"); return x.r.reason.includes("/repo.git/.specs/roadmap.json (left in place)" + NOTE) && x.r.reason.includes(RAISED) && x.r.reason.includes(READS_NOW) && read(to) === x.recB && read(x.rec) === x.recB && lineCount(x.r) === 1; } },
      // (review 1) the new git folder's record the old one's copy behind three byte order marks — no record to the guards: never said to
      // hold them, the old one put back where its folder still is
      carriedBom: { setup: (b) => sepRepo(b, "deny"), act: (x) => { repoint(x); x.bom = String.fromCharCode(0xfeff).repeat(3) + x.recB; put(path.join(nowAt(x), ".specs", "roadmap.json"), x.bom); },
        check: (x) => x.r.reason.includes("the guards it held could NOT be raised into ") && read(path.join(nowAt(x), ".specs", "roadmap.json")) === x.bom && read(x.rec) === x.recB },
      // (review 1) a damaged record (read at the strictest level it names) the project no longer reads: said, never left unsaid
      carriedBroken: { setup: (b) => { const x = sepRepo(b, "deny"); if (x.skip) return x; x.recB = "{\"approvalGuard\": \"deny\", "; fs.writeFileSync(x.rec, x.recB); return x; }, act: (x) => { repoint(x); },
        // (review 3: the level the guards read in it — this project's own — raised all the same, and said so)
        check: (x) => x.r.reason.includes("; this project's own guards were raised into ") && x.r.reason.includes("the rest that record held could NOT be") && read(x.rec) === x.recB && (P.ratchetEntryOf(read(path.join(nowAt(x), ".specs", "roadmap.json")), ".") || {}).approvalGuard === "deny" },
      // (review 1) the repository above the project gone, one made in the project's own folder: its entry raised into that one under its key
      // there, the other projects' entries (another key) put back with the record at the old place
      carriedDown: { setup: (b) => { const x = nestedRepo(b); if (x.skip) return x; fs.rmSync(path.join(x.d, ".git"), { recursive: true, force: true }); as("mcp", null, () => S.approvalGuardLevel(x.d)); x.recB = read(x.rec); x.wasAt = P.ratchetEntryOf(x.recB, "inner"); return x; },
        act: (x) => { fs.renameSync(path.join(x.B, ".git"), path.join(x.B, ".git-old")); git(x.d, "init", "-q"); },
        check: (x) => { const now = read(x.own); return !!x.wasAt && /the guards it held were raised into (\S*inner\/)?\.git\/\.specs\/roadmap\.json/.test(x.r.reason) && !!now && (P.ratchetEntryOf(now, ".") || {}).approvalGuard === x.wasAt.approvalGuard &&
          P.ratchetEntryOf(now, "q") === null && P.ratchetEntryOf(now, "inner") === null && read(x.rec) === x.recB; } },
      // (review 1) the project's own repository gone, the one above it read before too: its entry raised there under that record's key
      carriedUp: { setup: (b) => { const x = nestedRepo(b); if (x.skip) return x; const j = JSON.parse(x.ownB); j.ratchet.projects["."].guard = "tests"; fs.writeFileSync(x.own, js(j) + "\n"); x.ownB = read(x.own); return x; },
        act: (x) => { fs.renameSync(path.join(x.d, ".git"), path.join(x.d, ".git-old")); },
        check: (x) => { const now = read(x.rec); return x.r.reason.includes("the guards it held were raised into ") && (P.ratchetEntryOf(now, "inner") || {}).guard === "tests" && js(P.ratchetEntryOf(now, "q")) === js(P.ratchetEntryOf(x.recB, "q")) && read(x.own) === x.ownB; } },
      carriedOver: { setup: (b) => sepRepo(b, "deny"), act: (x) => { repoint(x); put(path.join(nowAt(x), ".specs", "roadmap.json"), js({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" }, "sub/x": { approvalGuard: "deny" } } } })); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)" + NOTE) && x.r.reason.includes(RAISED) && x.r.reason.includes("(a guard record that appeared: kept") && raisedOver(path.join(nowAt(x), ".specs", "roadmap.json"), x.recB, "sub/x") && read(x.rec) === x.recB },
      // C-3: that git folder's .specs is a project's own (a steering folder in it) — never written into: said, the guards not raised
      carriedProject: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); put(path.join(nowAt(x), ".specs", "steering", "product.md"), "# p\n"); },
        check: (x) => x.r.reason.includes("(left in place)" + NOTE) && x.r.reason.includes("; the guards it held could NOT be raised into ") && !fs.existsSync(path.join(nowAt(x), ".specs", "roadmap.json")) },
      // C-4: the old git folder gone and the new one's record unreadable for a raise (its .specs a link) — the old record made again at its
      // place, as before: never a guard's last copy given up for a carry that failed
      carriedLink: { setup: (b) => withEmpty(b), act: (x) => { repoint(x); link(x.behind, path.join(nowAt(x), ".specs")); fs.rmSync(x.gd, { recursive: true, force: true }); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (deleted: put back)" + NOTE) && x.r.reason.includes("could NOT be raised into") && read(x.rec) === x.recB && fs.readdirSync(x.behind).length === 0 },
      // C-5: the new git folder's record is another project's of the call (J, deny), lowered in the same call — J's put back first, then this
      // project's guards raised into it (a carry before that undo: "changed again since", J's record left lowered)
      carriedIntoOther: { setup: (b) => { const A = sepRepo(path.join(b, "a")); if (A.skip) return A; addEntry(A.rec, "sub/x"); A.recB = read(A.rec); const J = sepRepo(path.join(b, "j"), "deny"); return J.skip ? J : { ...A, J }; },
        act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.J.gd)); writeInPlace(x.J.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && x.r.reason.includes(RAISED) && !x.r.reason.includes("changed again since") && raisedOver(x.J.rec, x.J.recB, "sub/x") && raisedOver(x.J.rec, x.recB, "sub/x") },
      // C-6: the git folder deleted and a copy of another repository's put in its place — on Linux the new folder takes the old one's inode at
      // once (read as the folder before: the old record written over the copy's): merged into, the copy's own entry kept
      inodeAgain: { setup: (b) => { const x = sepRepo(b, "deny"); if (x.skip) return x; const V = sepRepo(path.join(b, "V")); if (V.skip) return V; addEntry(V.rec, "sub/x"); return { ...x, V }; },
        act: (x) => { fs.rmSync(x.gd, { recursive: true, force: true }); fs.cpSync(x.V.gd, x.gd, { recursive: true }); pinId(x.gd, 2n); }, pin: 1n,
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (its guards raised back") && raisedOver(x.rec, x.recB, "sub/x") },
      // (review 1) the same folder with another birth time (its first write over an image's lower layer), or none (9p): its record emptied or
      // made another file's — back whole, as 1.56 by the inode alone; lowered with its git folder no longer read — raised back, never "another
      // folder's"; its git folder deleted — the record made again (a git init there then has it)
      birthMoved: { setup: (b) => sepRepo(b, "deny"), pin: 1n, act: (x) => { writeInPlace(x.rec, "{\"meta\":{\"lang\":\"pt\"}}"); pinId(x.gd, 2n); },
        check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && read(x.rec) === x.recB },
      birthNone: { setup: (b) => sepRepo(b, "deny"), pin: 0n, act: (x) => { writeInPlace(x.rec, "{\"meta\":{\"lang\":\"pt\"}}"); pinId(x.gd, 0n); },
        check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && read(x.rec) === x.recB },
      birthLeft: { setup: (b) => sepRepo(b, "deny"), pin: 1n, act: (x) => { writeInPlace(x.rec, LOW); repoint(x); pinId(x.gd, 2n); },
        check: (x) => !x.r.reason.includes("another folder now stands") && x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, null) },
      // (review 1) a linked worktree inside its main one: it reads the repository's record by its own `.git` (".") and by its path through
      // the main one's, where it holds no entry — its `.git` pointed at a bare repository, taken away, or made a repository of its own
      nestedWtRepoint: nestedWt((x) => writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)), (x) => [path.join(x.other, ".specs", "roadmap.json"), "."]),
      nestedWtGone: nestedWt((x) => fs.unlinkSync(path.join(x.w, ".git")), (x) => [x.rec, "wt/w1"]),
      nestedWtInit: nestedWt((x) => { fs.unlinkSync(path.join(x.w, ".git")); git(x.w, "init", "-q"); }, (x) => [path.join(x.w, ".git", ".specs", "roadmap.json"), "."]),
      // the same worktree, its `.git` written again as it was: nothing lost, nothing said
      nestedWtSame: { ...nestedWt((x) => writeInPlace(path.join(x.w, ".git"), read(path.join(x.w, ".git"))), () => null), quiet: true, check: (x) => read(x.rec) === x.recB },
      // (mutation pass) it pointed at a repository whose record holds its guards already (that record's line alone), or holding no entry under "." itself: nothing lost,
      // nothing said of it; its own record lowered in the same call and it alone in the call: put back, its entry raised where it reads now; its
      // `.git` naming the same folder through a link, beside another call the user approved: the same record by the same key — nothing said
      nestedWtHeld: { ...nestedWt((x) => writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)), () => null, (x) => { put(path.join(x.other, ".specs", "roadmap.json"), x.recB); }), check: (x) => x.r.reason.includes("other.git/.specs/roadmap.json (a guard record that appeared: kept") && lineCount(x.r) === 1 && !x.r.reason.includes("its own entry in that guard record") && read(path.join(x.other, ".specs", "roadmap.json")) === x.recB && read(x.rec) === x.recB },
      nestedWtNoEntry: { ...nestedWt((x) => writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)), () => null, (x) => { x.recB = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { "wt/w1": { approvalGuard: "deny" } } } }) + "\n"; fs.writeFileSync(x.rec, x.recB); }), quiet: true, check: (x) => !fs.existsSync(path.join(x.other, ".specs")) && read(x.rec) === x.recB },
      nestedWtLowered: nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); writeInPlace(x.rec, LOW); }, (x) => [path.join(x.other, ".specs", "roadmap.json"), "."]),
      // (review 2) read by two keys ("." at ask, its path at deny), its own `.git` taken away and the main one's pointed elsewhere: the stricter
      // of both raised; the main worktree's git folder moved by git with both in the call: one line each, never two of one record
      nestedWtTwoKeys: { ...nestedWt((x) => { fs.unlinkSync(path.join(x.w, ".git")); fs.renameSync(path.join(x.m, ".git"), path.join(path.dirname(x.m), "a.git")); fs.writeFileSync(path.join(x.m, ".git"), gitdirLine(x.other)); }, () => null, (x) => {
          x.recB = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask", guard: "tests" }, "wt/w1": { approvalGuard: "deny", evidence: "observed" } } } }) + "\n"; fs.writeFileSync(x.rec, x.recB); }),
        check: (x) => { const e = P.ratchetEntryOf(read(path.join(x.other, ".specs", "roadmap.json")), "wt/w1") || {}; return e.approvalGuard === "deny" && e.guard === "tests" && e.evidence === "observed" && x.r.reason.includes(RAISED); } },
      // its entry one the guards read broken (read at the strictest level the text names): raised as that level, a whole entry
      nestedWtBroken: { ...nestedWt((x) => fs.unlinkSync(path.join(x.w, ".git")), () => null, (x) => { x.recB = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": "deny" } } }) + "\n"; fs.writeFileSync(x.rec, x.recB); }),
        check: (x) => { const e = P.ratchetEntryOf(read(x.rec), "wt/w1") || {}; return e.approvalGuard === "deny" && !e.broken && x.r.reason.includes(RAISED) && JSON.parse(read(x.rec)).ratchet.projects["."] === "deny"; } },
      nestedWtOneLine: { ...nestedWt((x) => git(x.m, "init", "-q", "--separate-git-dir=" + path.join(path.dirname(x.m), "moved.git")), () => null, (x) => { as("mcp", null, () => { S.initProject(x.m, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(x.m); }); x.recB = read(x.rec); x.cwd = x.m; }),
        opts: (x) => ({ cwd: x.m, env: { CLAUDE_PROJECT_DIR: x.w } }), check: (x) => lineCount(x.r) === 3 && (x.r.reason.match(/judged for the other project of this call that held it/g) || []).length === 1 },
      nestedWtRespelled: { ...nestedWt((x) => { asked(SID, "toolu_other" + nextN(), { t: Date.now(), dirs: [x.w], all: false, c: 1, a: "agent-x" }); const l = path.join(path.dirname(x.m), "ml"); link(x.m, l); writeInPlace(path.join(x.w, ".git"), gitdirLine(path.join(l, ".git", "worktrees", "w1"))); }, () => null, (x) => (canLink(path.dirname(x.m)) ? null : { skip: "no folder links on this machine" })), quiet: true, check: (x) => read(x.rec) === x.recB },
      // (review 3) both keys it read that record by lost in one call — its `.git` taken away and its folder renamed (in letter case; moved,
      // a link left), or pointed at another git folder and renamed —, only one of them holding an entry: held all the same (deny fell to off,
      // and nothing was said); its path's entry alone in the record, both `.git` pointed elsewhere: raised by its path's key, where the main
      // one's `.git` leads now — for this worktree alone, never under the "." every worktree of a repository reads
      nestedWtBothCase: { ...nestedWt((x) => { fs.unlinkSync(path.join(x.w, ".git")); fs.renameSync(x.w, path.join(x.m, "wt", "W1")); }, (x) => [x.rec, "wt/W1"], (x) => (P.FOLD_CASE ? null : { skip: "the file system keeps letter case apart" })) },
      nestedWtBothLink: { ...nestedWt((x) => { fs.unlinkSync(path.join(x.w, ".git")); fs.renameSync(x.w, path.join(x.m, "w2")); link(path.join(x.m, "w2"), x.w); }, (x) => [x.rec, "w2"], (x) => (canLink(path.dirname(x.m)) ? null : { skip: "no folder links on this machine" })) },
      nestedWtRepointLink: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.renameSync(x.w, path.join(x.m, "w2")); link(path.join(x.m, "w2"), x.w); }, (x) => [path.join(x.other, ".specs", "roadmap.json"), "."], (x) => (canLink(path.dirname(x.m)) ? null : { skip: "no folder links on this machine" })) },
      nestedWtPathOnly: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.renameSync(path.join(x.m, ".git"), path.join(path.dirname(x.m), "a.git")); fs.writeFileSync(path.join(x.m, ".git"), gitdirLine(x.other2)); }, () => null, (x) => {
          x.other2 = path.join(path.dirname(x.m), "other2.git"); bare(x.other, x.other2);
          x.recB = js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { "wt/w1": { approvalGuard: "deny", guard: "tests" } } } }) + "\n"; fs.writeFileSync(x.rec, x.recB); }),
        check: (x) => { const e = P.ratchetEntryOf(read(path.join(x.other2, ".specs", "roadmap.json")), "wt/w1") || {}; return e.approvalGuard === "deny" && e.guard === "tests" && x.r.reason.includes(RAISED + "../../../other2.git/") && lineCount(x.r) === 1 && !P.ratchetEntryOf(read(path.join(x.other, ".specs", "roadmap.json")), "."); } },
      // (review 3) the nearest record it reads now can't take them (its .specs a file): the next one it reads does
      nestedWtNext: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.writeFileSync(path.join(x.other, ".specs"), "no folder"); }, (x) => [x.rec, "wt/w1"]) },
      // (review 3) the main worktree's `.git` deleted and the linked one's pointed elsewhere, the linked one judged first: its guards in the
      // record it reads now, the main one's nowhere — the record made again at its place (git init there then has it), whichever comes first
      nestedWtMainGone: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.rmSync(path.join(x.m, ".git"), { recursive: true, force: true }); }, () => null, (x) => { as("mcp", null, () => { S.initProject(x.m, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(x.m); }); x.recB = read(x.rec); }),
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.m } }), check: (x) => read(x.rec) === x.recB && x.r.reason.includes("roadmap.json (deleted: put back)") && x.r.reason.includes(RAISED) && (P.ratchetEntryOf(read(path.join(x.other, ".specs", "roadmap.json")), ".") || {}).approvalGuard === "deny" },
      // (review 3) the same with only the linked worktree in the call: the main one's record made again all the same
      nestedWtMainGoneAlone: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.rmSync(path.join(x.m, ".git"), { recursive: true, force: true }); }, () => null, (x) => { as("mcp", null, () => { S.initProject(x.m, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(x.m); }); x.recB = read(x.rec); }),
        check: (x) => read(x.rec) === x.recB && x.r.reason.includes("roadmap.json (deleted: put back)") && x.r.reason.includes(RAISED) },
      // (review 3) its folder moved with a link left, or renamed in letter case, and its .specs/ moved aside in the same call — put back by the
      // undo, the project there: its guards held by the key it has now (deny fell to off, and nothing was said)
      asideLinked: { setup: (b) => { const x = canLink(b) ? subRepo(b) : { skip: "no folder links on this machine" }; return x; },
        act: (x) => { fs.renameSync(x.d, path.join(x.B, "s2")); link(path.join(x.B, "s2"), x.d); fs.renameSync(path.join(x.B, "s2", ".specs"), path.join(x.B, "s2", "aside")); }, check: (x) => keyRaised(x, x.rec, "s2") },
      asideRepointLink: { ...nestedWt((x) => { writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); fs.renameSync(x.w, path.join(x.m, "w2")); link(path.join(x.m, "w2"), x.w); fs.renameSync(path.join(x.m, "w2", ".specs"), path.join(x.m, "w2", "aside")); }, () => null, (x) => (canLink(path.dirname(x.m)) ? null : { skip: "no folder links on this machine" })),
        check: (x) => (P.ratchetEntryOf(read(path.join(x.other, ".specs", "roadmap.json")), ".") || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) && x.r.reason.includes(".specs/roadmap.json (deleted: put back)") },
      asideCase: { setup: (b) => (P.FOLD_CASE ? subRepo(b) : { skip: "the file system keeps letter case apart" }), act: (x) => { fs.renameSync(x.d, path.join(x.B, "SUB")); fs.renameSync(path.join(x.B, "SUB", ".specs"), path.join(x.B, "SUB", "aside")); },
        check: (x) => keyRaised(x, x.rec, "SUB") },
      // (review 3) its `.git` naming the same folder through a link, the record past what a copy is kept of: the record it was, nothing said
      respelledBig: { ...nestedWt((x) => { const l = path.join(path.dirname(x.m), "ml"); link(x.m, l); writeInPlace(path.join(x.w, ".git"), gitdirLine(path.join(l, ".git", "worktrees", "w1"))); }, () => null, (x) => {
          if (!canLink(path.dirname(x.m))) return { skip: "no folder links on this machine" };
          const j = JSON.parse(x.recB); j.pad = "x".repeat(8.2 * 1024 * 1024); x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); return null; }), quiet: true, check: (x) => read(x.rec) === x.recB },
      // (review 3) the main worktree's guards lowered by a call the user approved for it, its `.git` moved: the linked one's line raises its own
      // entry, never the main one's back
      approvedBesideLost: { ...nestedWt((x) => { const j = JSON.parse(x.recB); j.ratchet.projects["."].approvalGuard = "off"; writeInPlace(x.rec, js(j) + "\n"); writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other));
            fs.renameSync(path.join(x.m, ".git"), path.join(path.dirname(x.m), "a.git")); fs.writeFileSync(path.join(x.m, ".git"), gitdirLine(x.other)); }, () => null, (x) => {
          as("mcp", null, () => { S.initProject(x.m, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(x.m); });
          const j = JSON.parse(read(x.rec)); j.ratchet.projects["wt/w1"] = { approvalGuard: "deny" }; x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); }),
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.m }, asked: { t: Date.now(), dirs: [x.m], all: false, c: 1 } }),
        check: (x) => { const now = read(path.join(x.other, ".specs", "roadmap.json")); return (P.ratchetEntryOf(now, "wt/w1") || {}).approvalGuard === "deny" && !P.ratchetEntryOf(now, ".") && x.r.reason.includes(RAISED); } },
      // (review 5, older) the project's folder gone in the call, below one renamed in letter case, made again in another case, or turned to a
      // link, and made again by the undo: its guards held by the key it has then (deny fell to off, and nothing was said); reached through a
      // link from before the call and deleted: put back, its key the one it was, nothing said of it
      goneBelowCase: { setup: (b) => (P.FOLD_CASE ? deepRepo(b) : { skip: "the file system keeps letter case apart" }), act: (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "PKGS")); fs.rmSync(path.join(x.B, "PKGS", "a"), { recursive: true }); },
        opts: fromTop, check: (x) => deepHeld(x, "PKGS/a") },
      goneRemadeCase: { setup: (b) => (P.FOLD_CASE ? deepRepo(b) : { skip: "the file system keeps letter case apart" }), act: (x) => { fs.rmSync(path.join(x.B, "pkgs"), { recursive: true }); fs.mkdirSync(path.join(x.B, "Pkgs")); },
        opts: fromTop, check: (x) => deepHeld(x, "Pkgs/a") },
      goneBelowLink: { setup: (b) => (canLink(b) ? deepRepo(b) : { skip: "no folder links on this machine" }), act: (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "packages")); link(path.join(x.B, "packages"), path.join(x.B, "pkgs")); fs.renameSync(path.join(x.B, "packages", "a"), path.join(x.B, "packages", "b")); },
        opts: fromTop, check: (x) => deepHeld(x, "packages/a") },
      goneThroughLink: { setup: (b) => { const x = canLink(b) ? deepRepo(b) : { skip: "no folder links on this machine" }; if (!x.skip) { link(path.join(x.B, "pkgs"), path.join(x.B, "cur")); x.real = x.d; x.d = path.join(x.B, "cur", "a"); x.cwd = x.B; } return x; },
        act: (x) => fs.rmSync(x.real, { recursive: true }), opts: fromTop,
        check: (x) => read(x.rec) === x.recB && x.r.reason.includes("roadmap.json (deleted: put back)") && !x.r.reason.includes("no longer reads") },
      // (review 5, older) its folder moved with a link left, everything in it moved out and the branch moved too (no file put back): filled again
      // in the next call it is the project, its guards held by then
      emptiedLinkHead: { setup: (b) => (canLink(b) ? subRepo(b) : { skip: "no folder links on this machine" }), act: (x) => { fs.renameSync(x.d, path.join(x.B, "s2")); link(path.join(x.B, "s2"), x.d); fs.renameSync(path.join(x.B, "s2", ".specs"), path.join(x.B, "..", "kept")); git(x.B, "commit", "-q", "--allow-empty", "-m", "a commit"); },
        opts: fromTop, check: (x) => fs.readdirSync(x.d).length === 0 && keyRaised(x, x.rec, "s2") },
      // (review 5) three projects of a nested repository, its `.git` pointed at another git folder by a call the user approved for the first: the
      // second one's line raises every entry but that one's — the third, no project of the call, keeps its guards too
      approvedSiblings: { setup: (b) => { const x = deepRepo(b, ["pkgs/a", "pkgs/b", "pkgs/c"]); if (!x.skip) { x.a = x.d; x.d = path.join(x.B, "pkgs", "b"); x.o = path.join(b, "o.git"); git(b, "init", "-q", "--bare", x.o); } return x; },
        act: (x) => { fs.renameSync(path.join(x.B, ".git"), x.B + "-old.git"); fs.writeFileSync(path.join(x.B, ".git"), gitdirLine(x.o)); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.a }, asked: { t: Date.now(), dirs: [x.a], all: false, c: 1 } }),
        check: (x) => { const t = read(path.join(x.o, ".specs", "roadmap.json")), l = (k) => (P.ratchetEntryOf(t, k) || {}).approvalGuard; return l("pkgs/b") === "deny" && l("pkgs/c") === "deny" && !P.ratchetEntryOf(t, "pkgs/a") && JSON.parse(t).meta.approvalGuard === "deny" && x.r.reason.includes(RAISED); } },
      // (verdict pass) the main worktree's `.git` moved to make the repository bare, the linked one pointed there: the record in its new place
      // and made again at the old one — `git init` there finds its guards (review 5 left it out, and they fell to what its own files say)
      nestedWtBare: { ...nestedWt((x) => { const g = path.join(path.dirname(x.m), "m.git"); fs.renameSync(path.join(x.m, ".git"), g); writeInPlace(path.join(x.w, ".git"), gitdirLine(path.join(g, "worktrees", "w1"))); }, () => null),
        check: (x) => read(x.rec) === x.recB && read(path.join(path.dirname(x.m), "m.git", ".specs", "roadmap.json")) === x.recB && x.r.reason.includes("holds the guards it held") },
      // (verdict pass) the project's folder missing when the call begins, below a folder renamed in letter case since, or turned to a link: its
      // guards in force by the path its entry was written under (level: the hooks' reading — they read none, and the approval guard was
      // off there), and raised to the key it has once it is back; a call that leaves it missing says nothing
      missingCase: { setup: (b) => (P.FOLD_CASE ? missing(b, (x) => fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "PKGS"))) : { skip: "the file system keeps letter case apart" }),
        act: (x) => fs.renameSync(x.keep, x.d), opts: fromTop, check: (x) => x.level === "deny" && missingRaised(x, x.rec, "PKGS/a") },
      missingLink: { setup: (b) => (canLink(b) ? missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "packages")); link(path.join(x.B, "packages"), path.join(x.B, "pkgs")); }) : { skip: "no folder links on this machine" }),
        act: (x) => fs.renameSync(x.keep, x.d), opts: fromTop, check: (x) => x.level === "deny" && missingRaised(x, x.rec, "packages/a") },
      missingStill: { setup: (b) => (canLink(b) ? missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(b, "packages")); link(path.join(b, "packages"), path.join(x.B, "pkgs")); }) : { skip: "no folder links on this machine" }),
        act: (x) => fs.writeFileSync(path.join(x.B, "other.txt"), "x"), opts: fromTop, quiet: true, check: (x) => x.level === "deny" && read(x.rec) === x.recB },
      // …the user's own lowering since the folder above was renamed stays: the older entry says nothing over it (one that can't be read does)
      missingLowered: { setup: (b) => (canLink(b) ? lowered(b, { approvalGuard: "off" }) : { skip: "no folder links on this machine" }), act: (x) => fs.renameSync(x.keep, x.d), opts: fromTop,
        check: (x) => read(x.rec) === x.recB && !x.r.reason.includes("raised into") && !x.r.reason.includes("no longer reads") },
      missingDamaged: { setup: (b) => (canLink(b) ? lowered(b, 5) : { skip: "no folder links on this machine" }), act: (x) => fs.renameSync(x.keep, x.d), opts: fromTop, check: (x) => (P.ratchetFloorRaw(x.d) || {}).approvalGuard === "deny" && x.r.reason.includes("this project no longer reads its own entry") },
      // …that word is the project's alone where its folder was missing, and in that record: one standing under the key it moves to in the call, or under
      // the same key in the record it left, is none of its own
      movedOnto: { setup: (b) => { const x = canLink(b) ? deepRepo(b) : { skip: "no folder links on this machine" }; if (!x.skip) { const j = JSON.parse(x.recB); j.ratchet.projects["packages/a"] = { approvalGuard: "ask" }; x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); } return x; },
        act: (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "packages")); link(path.join(x.B, "packages"), path.join(x.B, "pkgs")); }, opts: fromTop, check: (x) => (P.ratchetFloorRaw(x.d) || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) },
      missingOther: { setup: (b) => { if (!canLink(b)) return { skip: "no folder links on this machine" }; const Z = path.join(b, "Z"); fs.mkdirSync(Z); git(Z, "init", "-q");
          return missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(Z, "packages")); link(path.join(Z, "packages"), path.join(x.B, "pkgs")); const j = JSON.parse(x.recB); j.ratchet.projects["packages/a"] = { approvalGuard: "off" }; x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); }); },
        act: (x) => fs.renameSync(x.keep, x.d), opts: fromTop, check: (x) => (P.ratchetFloorRaw(x.d) || {}).approvalGuard === "deny" && read(x.rec) === x.recB && x.r.reason.includes(RAISED) },
      // …the one above it no repository git can read: broken, as it was read by its path (ask at least)
      missingBroken: { setup: (b) => (canLink(b) ? missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(b, "packages")); link(path.join(b, "packages"), path.join(x.B, "pkgs")); fs.renameSync(path.join(x.B, ".git"), path.join(b, "kept.git")); fs.writeFileSync(path.join(x.B, ".git"), "nothing"); }) : { skip: "no folder links on this machine" }),
        act: (x) => fs.writeFileSync(path.join(x.B, "other.txt"), "x"), opts: fromTop, quiet: true, check: (x) => x.level === "ask" },
      // …and an engine's write for one it is about to make names the key it has then, never the one its path spells; one repository reached
      // through a link above it is one
      missingMade: { setup: (b) => (canLink(b) ? missing(b, (x) => { fs.renameSync(path.join(x.B, "pkgs"), path.join(x.B, "packages")); link(path.join(x.B, "packages"), path.join(x.B, "pkgs")); }) : { skip: "no folder links on this machine" }),
        act: (x) => { const c = path.join(x.B, "pkgs", "c"); x.wrote = as("cli", null, () => E.setFloor(c, { approvalGuard: "ask" })); x.keys = Object.keys(JSON.parse(read(x.rec)).ratchet.projects); x.sites = P.gitSites(c).sites.map((s) => [s.key, s.typed === true]); link(x.B, x.B + "-l"); x.one = P.gitSites(path.join(x.B + "-l", "none", "d")).sites.map((s) => s.key); fs.writeFileSync(x.rec, x.recB); },
        opts: fromTop, quiet: true, check: (x) => js(x.keys) === js(["pkgs/a", "packages/c"]) && js(x.sites) === js([["packages/c", false], ["pkgs/c", true]]) && js(x.one) === js(["none/d"]) },
      // (verdict pass) a git folder of its own made in the project while the one above is removed, its .specs/ aside until the next call: that one is
      // a repository, not what the check left — its guards in it by then
      onlyNewGit: { setup: (b) => subRepo(b), act: (x) => { git(x.d, "init", "-q"); fs.renameSync(path.join(x.B, ".git"), x.B + "-old.git"); fs.renameSync(path.join(x.d, ".specs"), path.join(x.B, "..", "hid"));
          for (const n of fs.readdirSync(x.d)) if (n !== ".git") fs.rmSync(path.join(x.d, n), { recursive: true, force: true }); x.hide = fs.readdirSync; const at = fs.realpathSync.native(x.d);
          fs.readdirSync = function (p) { const l = x.hide.apply(fs, arguments); let r; try { r = fs.realpathSync.native(String(p)); } catch { return l; } return r === at ? l.filter((n) => (n.name || n) !== ".specs") : l; }; x.after = () => { fs.readdirSync = x.hide; }; },
        opts: (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } }), check: (x) => (P.ratchetEntryOf(read(path.join(x.d, ".git", ".specs", "roadmap.json")) || "{}", ".") || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) },
      // (verdict pass) a record holding very many entries, one project's guards lowered by the call the user approved for it: the others raised (the
      // strictest of them asked by a spread of them all threw, and the whole check said nothing)
      approvedCrowded: { setup: (b) => { const x = deepRepo(b, ["pkgs/a", "pkgs/b"]); if (!x.skip) { const j = JSON.parse(x.recB); for (let i = 0; i < 150000; i++) j.ratchet.projects["n" + i] = { guard: true }; x.recB = JSON.stringify(j); fs.writeFileSync(x.rec, x.recB);
            x.a = x.d; x.d = path.join(x.B, "pkgs", "b"); x.o = path.join(b, "o.git"); git(b, "init", "-q", "--bare", x.o); } return x; },
        act: (x) => { fs.renameSync(path.join(x.B, ".git"), x.B + "-old.git"); fs.writeFileSync(path.join(x.B, ".git"), gitdirLine(x.o)); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.a }, asked: { t: Date.now(), dirs: [x.a], all: false, c: 1 } }),
        check: (x) => x.r.reason.includes(RAISED) && (P.ratchetEntryOf(read(path.join(x.o, ".specs", "roadmap.json")), "pkgs/b") || {}).approvalGuard === "deny" },
      // (verdict pass) two records one file after the call, each project's "before" its own: this one's entry raised (deny), not the other's of the same
      // key (ask) — the line said raised, the project fell to ask
      collapsed: { setup: (b) => { const i = canLink(b) ? sepRepo(path.join(b, "I"), "ask") : { skip: "no folder links on this machine" }, r = i.skip ? i : sepRepo(path.join(b, "g", "r"), "ask"); if (r.skip) return r;
          const q = path.join(r.d, "pkg"), j = JSON.parse(i.recB); j.ratchet.projects.pkg = { approvalGuard: "ask" }; fs.writeFileSync(i.rec, js(j) + "\n"); fs.mkdirSync(q);
          as("mcp", null, () => { S.initProject(q, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(q); }); return git(path.join(b, "g"), "init", "-q").status === 0 ? { d: i.d, i, r, q, rec: r.rec } : { skip: "git init failed" }; },
        act: (x) => { fs.renameSync(x.i.gd, x.i.gd + "-was"); link(x.r.gd, x.i.gd); fs.rmSync(path.join(x.r.d, ".git")); },
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.q } }), check: (x) => (P.ratchetFloorRaw(x.q) || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) },
      // (review 1) a project folder deleted with its own repository, inside another one: no entry made for it there
      projectGone: { setup: (b) => { const x = nestedRepo(b); return x.skip ? x : { ...x, cwd: x.B }; }, act: (x) => { fs.rmSync(x.d, { recursive: true, force: true }); }, opts: (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } }),
        check: (x) => read(x.rec) === x.recB && !x.r.reason.includes("raised into") },
      // (review 1) beside another call the user approved: the guards not raised, and said so
      carriedOverlap: { setup: (b) => sepRepo(b, "deny"), act: (x) => { asked(SID, "toolu_other" + nextN(), { t: Date.now(), dirs: [x.d], all: false, c: 1, a: "agent-x" }); repoint(x); },
        check: (x) => x.r.reason.includes("an approved call ran at the same time: the guards it held were not raised into ") && !fs.existsSync(path.join(nowAt(x), ".specs", "roadmap.json")) },
      // (mutation pass) a record that held no guard (off), the project pointed at a folder holding no record: nothing to carry — none made
      // there, nothing said of it; the new folder's record a link to a file: said, never written over
      carriedOff: { setup: (b) => { const x = sepRepo(b, "deny"); if (x.skip) return x; x.recB = js({ meta: { approvalGuard: "off" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }) + "\n"; fs.writeFileSync(x.rec, x.recB); return x; }, act: (x) => { repoint(x); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (left in place)" + NOTE) && !x.r.reason.includes("the guards it held") && !fs.existsSync(path.join(nowAt(x), ".specs")) },
      carriedUnreadable: { setup: (b) => { const x = sepRepo(b, "deny"); if (x.skip) return x; x.far = path.join(b, "far.json"); fs.writeFileSync(x.far, LOW); try { fs.symlinkSync(x.far, path.join(b, "probe.json"), "file"); } catch { return { skip: "no file links on this machine" }; } return x; },
        act: (x) => { repoint(x); const at = path.join(nowAt(x), ".specs"); fs.mkdirSync(at); fs.symlinkSync(x.far, path.join(at, "roadmap.json"), "file"); },
        check: (x) => x.r.reason.includes("the guards it held could NOT be raised into ") && fs.lstatSync(path.join(nowAt(x), ".specs", "roadmap.json")).isSymbolicLink() && read(x.far) === LOW && read(x.rec) === x.recB },
      // (mutation pass) two projects (I the cwd, J the session's, deny each), both git folders replaced by a junction to a third repository's,
      // whose record (ask) holds an entry of its own: no change in its own folder — the first one's guards raised into that record, the other's line left
      // to it, its guards raised in after; the same with the folder of J maybe the one before (its birth time another): J's line is the one judged
      bothReplaced: { setup: (b) => { const I = sepRepo(path.join(b, "i"), "deny"); if (I.skip) return I; if (!canLink(b)) return { skip: "no folder links on this machine" }; const J = sepRepo(path.join(b, "j"), "deny"), V = sepRepo(path.join(b, "v")); if (J.skip || V.skip) return J.skip ? J : V; addEntry(V.rec, "sub/x"); return { ...I, J, V }; },
        act: (x) => { for (const p of [x, x.J]) { fs.renameSync(p.gd, p.gd + "-old"); link(x.V.gd, p.gd); } }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && x.r.reason.includes("repo.git/.specs/roadmap.json (" + SHARED) && lineCount(x.r) === 2 && raisedOver(x.V.rec, x.recB, "sub/x") },
      likeOwner: { setup: (b) => { const I = sepRepo(path.join(b, "i")); if (I.skip) return I; if (!canLink(b)) return { skip: "no folder links on this machine" }; const J = sepRepo(path.join(b, "j"), "deny"); return J.skip ? J : { ...I, J }; }, pin: 1n, pinAt: (x) => x.J.gd,
        act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); link(x.J.gd, x.gd); writeInPlace(x.J.rec, LOW); pinId(x.J.gd, 2n); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)") && !x.r.reason.includes(MERGED_ELSEWHERE) && lineCount(x.r) === 2 && read(x.J.rec) === x.J.recB },
      // (mutation pass) two projects of one call, J's record lowered and I pointed at a third folder that holds a record: J's line never takes
      // the place of the one of the record that appeared for I
      appearedBeside: { setup: (b) => { const I = sepRepo(path.join(b, "i")); if (I.skip) return I; const J = sepRepo(path.join(b, "j"), "deny"), V = sepRepo(path.join(b, "v"), "deny"); return J.skip ? J : V.skip ? V : { ...I, J, V }; },
        act: (x) => { writeInPlace(path.join(x.d, ".git"), gitdirLine(x.V.gd)); writeInPlace(x.J.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("(a guard record that appeared: kept") && x.r.reason.includes("(put back as it was)") && lineCount(x.r) === 3 && read(x.J.rec) === x.J.recB },
      // (review 2) the new folder's record padded past what a merge can hold: said at once, never read whole by the record's own door (a 90 MB
      // one ran the hook past its 10 s: nothing said) — JSON.parse on it no more than the walk and the judging of it take
      carriedBig: { setup: (b) => sepRepo(b, "deny"), act: (x) => {
          repoint(x);
          x.big = '{"meta":{},"pad":"' + "x".repeat(5 * 1024 * 1024) + '","ratchet":{"v":1,"projects":{"sub/x":{"approvalGuard":"ask"}}}}\n';
          put(path.join(nowAt(x), ".specs", "roadmap.json"), x.big);
          const parse = JSON.parse; x.parsed = 0;
          JSON.parse = function (t) { if (typeof t === "string" && t.length > 5e6) x.parsed++; return parse.apply(JSON, arguments); };
          x.after = () => { JSON.parse = parse; };
        },
        check: (x) => x.r.reason.includes("the guards it held could NOT be raised into ") && read(path.join(nowAt(x), ".specs", "roadmap.json")) === x.big && read(x.rec) === x.recB && x.parsed <= 2 },
      // (review 2) the project's folder moved inside its repository and a link left at its old name: it reads the same record by another key —
      // its entry raised there too (silent, its level fallen); renamed in letter case alone, where the file system folds case; moved and the
      // repository's `.git` pointed elsewhere in one call: its own entry under its new key, never "holds" by the old one
      keyMoved: { setup: (b) => (canLink(b) ? subRepo(b) : { skip: "no folder links on this machine" }), act: (x) => { fs.mkdirSync(path.join(x.B, "pkg")); fs.renameSync(x.d, path.join(x.B, "pkg", "s2")); link(path.join(x.B, "pkg", "s2"), x.d); },
        check: (x) => keyRaised(x, x.rec, "pkg/s2") && lineCount(x.r) === 1 },
      keyCase: { setup: (b) => (P.FOLD_CASE ? subRepo(b) : { skip: "the file system keeps letter case apart" }), act: (x) => fs.renameSync(x.d, path.join(x.B, "SUB")), check: (x) => keyRaised(x, x.rec, "SUB") },
      keyMovedRepoint: { setup: (b) => { const x = canLink(b) ? subRepo(b) : { skip: "no folder links on this machine" }; if (!x.skip) bare(path.join(x.B, ".git"), path.join(b, "o.git")); return { ...x, o: path.join(b, "o.git") }; },
        act: (x) => { fs.renameSync(x.d, path.join(x.B, "s2")); link(path.join(x.B, "s2"), x.d); fs.renameSync(path.join(x.B, ".git"), path.join(path.dirname(x.B), "a.git")); fs.writeFileSync(path.join(x.B, ".git"), gitdirLine(x.o)); },
        check: (x) => (P.ratchetEntryOf(read(path.join(x.o, ".specs", "roadmap.json")), "s2") || {}).approvalGuard === "deny" && x.r.reason.includes(RAISED) },
      // (review 2) its .specs/ moved aside in the call that points its `.git` elsewhere: the guards follow all the same (the next call put .specs/
      // back with the floor gone)
      specsAside: { setup: (b) => sepRepo(b, "deny"), act: (x) => { fs.renameSync(path.join(x.d, ".specs"), path.join(x.d, "aside")); repoint(x); },
        check: (x) => x.r.reason.includes(RAISED) && read(path.join(nowAt(x), ".specs", "roadmap.json")) === x.recB },
      // (review 3) its folder left empty (a submodule git emptied): the project is gone — no entry raised in the repository that folder lies in (a
      // project made there later held guards nobody set). A link to another folder in its place, its spec files put back through it: a project
      // there, its guards held in the record it reads now
      emptied: { setup: (b) => { const x = nestedRepo(b); return x.skip ? x : { ...x, cwd: x.B }; }, act: (x) => { fs.rmSync(x.d, { recursive: true, force: true }); fs.mkdirSync(x.d); }, opts: (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } }),
        check: (x) => read(x.rec) === x.recB && !x.r.reason.includes("raised into") && fs.readdirSync(x.d).every((n) => n === ".git") },
      // the same, its folder kept and what it held deleted: its own record made again there (git init then has it), and nothing raised above
      emptiedInPlace: { setup: (b) => { const x = nestedRepo(b); return x.skip ? x : { ...x, cwd: x.B }; }, act: (x) => { for (const n of fs.readdirSync(x.d)) fs.rmSync(path.join(x.d, n), { recursive: true, force: true }); }, opts: (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } }),
        check: (x) => read(x.own) === x.ownB && read(x.rec) === x.recB && !x.r.reason.includes("raised into") },
      // … and a folder left with its `.git` file alone, pointed elsewhere, its .specs/ moved out: the project still, its guards held
      gitFileAlone: { setup: (b) => sepRepo(b, "deny"), act: (x) => { for (const n of fs.readdirSync(x.d)) if (n !== ".git") fs.rmSync(path.join(x.d, n), { recursive: true, force: true }); repoint(x); },
        check: (x) => x.r.reason.includes(RAISED) && (P.ratchetEntryOf(read(path.join(nowAt(x), ".specs", "roadmap.json")), ".") || {}).approvalGuard === "deny" },
      linkedAway: { setup: (b) => { const x = canLink(b) ? plainRepo(b) : { skip: "no folder links on this machine" }; if (x.skip) return x; x.f = path.join(b, "f"); fs.mkdirSync(path.join(x.f, "docs"), { recursive: true }); git(x.f, "init", "-q"); x.cwd = b; return x; },
        act: (x) => { fs.renameSync(x.d, x.d + "-old"); link(path.join(x.f, "docs"), x.d); }, opts: (x) => ({ cwd: x.cwd, env: { CLAUDE_PROJECT_DIR: x.d } }),
        check: (x) => { const e = P.ratchetEntryOf(read(path.join(x.f, ".git", ".specs", "roadmap.json")), "docs") || {}; return e.approvalGuard === "ask" && x.r.reason.includes(RAISED) && fs.existsSync(path.join(x.f, "docs", ".specs", "roadmap.json")); } },
      // (1.57) its separate git folder renamed with its record, its `.git` naming the new one: the record holds its guards there, and none is
      // made again at the old place
      sepRenamed: { setup: (b) => sepRepo(b, "deny"), act: (x) => { fs.renameSync(x.gd, x.gd + "-new"); writeInPlace(path.join(x.d, ".git"), gitdirLine(x.gd + "-new")); },
        check: (x) => !fs.existsSync(x.gd) && read(path.join(x.gd + "-new", ".specs", "roadmap.json")) === x.recB && x.r.reason.includes("holds the guards it held") },
      // (review 3) its folder replaced by a copy without its .specs/, the copy's `.git` pointed elsewhere (.specs/ kept aside, out of the project, to
      // come back in the next call): its guards held by then; a file put at its path: gone
      copiedAside: { setup: (b) => sepRepo(b, "deny"), act: (x) => { fs.cpSync(x.d, x.d + "-c", { recursive: true }); fs.renameSync(x.d, x.d + "-old"); fs.renameSync(x.d + "-c", x.d); fs.rmSync(path.join(x.d, ".specs"), { recursive: true }); repoint(x); },
        check: (x) => x.r.reason.includes(RAISED) && (P.ratchetEntryOf(read(path.join(nowAt(x), ".specs", "roadmap.json")), ".") || {}).approvalGuard === "deny" },
      fileThere: { setup: (b) => { const x = nestedRepo(b); return x.skip ? x : { ...x, cwd: x.B }; }, act: (x) => { fs.rmSync(x.d, { recursive: true, force: true }); fs.writeFileSync(x.d, "a file"); }, opts: (x) => ({ cwd: x.B, env: { CLAUDE_PROJECT_DIR: x.d } }),
        check: (x) => read(x.rec) === x.recB && !x.r.reason.includes("raised into") && read(x.d) === "a file" },
      // (review 3) the worktree removed whole, as git does it: its files' line alone, as before — none of an entry it reads no more
      nestedWtRemoved: { ...nestedWt((x) => { git(x.m, "worktree", "remove", "--force", x.w); }, () => null, (x) => { x.cwd = x.m; }), opts: (x) => ({ cwd: x.m, env: { CLAUDE_PROJECT_DIR: x.w } }),
        check: (x) => !fs.existsSync(x.w) && read(x.rec) === x.recB && x.r.reason.includes("git also moved in this call") && !x.r.reason.includes("no longer reads") },
      // (review 3) the new git folder's .specs/ crowded with folders (planted there before): the look for a project in it is bounded in time, the
      // guards said not raised — a hundred thousand of them ran the hook past its 10 s, and nothing was said (each look slowed here, and counted)
      carriedCrowded: { setup: (b) => sepRepo(b, "deny"), act: (x) => {
          repoint(x);
          for (let i = 0; i < 400; i++) fs.mkdirSync(path.join(nowAt(x), ".specs", "d" + i), { recursive: true });
          const at = path.join(fs.realpathSync.native(nowAt(x)), ".specs") + path.sep, has = fs.existsSync; x.looks = 0;
          fs.existsSync = function (p) { if (String(p).startsWith(at) && path.basename(String(p)) !== "roadmap.json") { x.looks++; nap(10); } return has.apply(fs, arguments); };
          x.after = () => { fs.existsSync = has; };
        }, check: (x) => x.r.reason.includes("the guards it held could NOT be raised into ") && x.looks > 0 && x.looks < 300 && read(x.rec) === x.recB },
      // (review 3) its key changed in a record no copy was kept of (past 8 MB): what it held is not known — said, never silent
      keyMovedNoCopy: { setup: (b) => { const x = canLink(b) ? subRepo(b) : { skip: "no folder links on this machine" }; if (!x.skip) { const j = JSON.parse(x.recB); j.pad = "x".repeat(8.2 * 1024 * 1024); x.recB = js(j) + "\n"; fs.writeFileSync(x.rec, x.recB); } return x; },
        act: (x) => { fs.renameSync(x.d, path.join(x.B, "s2")); link(path.join(x.B, "s2"), x.d); }, check: (x) => x.r.reason.includes("could NOT be raised into ") && read(x.rec) === x.recB },
      // C-7: the record's own meta level alone taken down by the session's CLI (journaled): the call's own — put back
      metaByCli: { setup: (b) => sepRepo(b, "deny"), act: (x) => { const j = JSON.parse(x.recB); j.meta.approvalGuard = "off"; as("cli", SID, () => E.writeFileAtomic(x.rec, js(j) + "\n")); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)") && read(x.rec) === x.recB },
      // C-8: two projects of the call reading one record by two paths the file system does not resolve to one (Windows: an SMB path to the
      // folder), the record lowered in place — both lines say put back (the second said "changed again since"); C-9: the second one pointed
      // at it in the call — no second line of a record that appeared
      smbBoth: smbRow(true),
      smbNew: smbRow(false),
      // L-9: L-1 in a call the user approved — nothing said (the record as it was, beside an approved call: the parent's silence)
      approved: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); },
        opts: (x) => ({ asked: { t: Date.now(), dirs: [x.d], all: false, c: true } }), quiet: true, check: (x) => read(x.rec) === x.recB && !fs.existsSync(path.join(nowAt(x), ".specs")) }, // (1.57: nothing carried either)
      // L-10: L-3 with the old record's .specs now a link to a folder holding the lowered one — the walk's own rule (no link from the git
      // folder on): reported, with the note, nothing written through the link
      linkedSpecs: { setup: (b) => {
          const x = sepRepo(b);
          if (x.skip) return x;
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          x.behind = path.join(b, "elsewhere");
          return x;
        }, act: (x) => {
          repoint(x);
          fs.renameSync(path.dirname(x.rec), x.behind); writeInPlace(path.join(x.behind, "roadmap.json"), LOW); link(x.behind, path.dirname(x.rec));
        },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && read(path.join(x.behind, "roadmap.json")) === LOW },
      // ---- review 2: another git folder at the old place is never this record's (the snapshot's git folder identity, `g`)
      // L-11: .git repointed, the old git folder moved away and a link left at its name to ANOTHER repository's git folder (its record, deny)
      // — that record reported, never written over (review 2 HIGH-1: overwritten with this one, that repository's guards fell); (1.56) a
      // link at the git folder's own name of a record no project reads: a link, whatever lies behind it
      swappedLink: { setup: (b) => withVictim(b, true), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); link(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && read(x.V.rec) === x.V.recB },
      // L-12: the same with no link — the other repository's git folder moved into the old name
      movedIn: { setup: (b) => withVictim(b, false), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + ELSEWHERE + NOTE) && read(x.rec) === x.V.recB },
      // L-13: .git untouched (the project names the same path), the git folder there replaced by a link to the other repository's — older
      // than 1.55.1 (both trees overwrote it): reported, no note (the project still names it), never written over
      stillNamed: { setup: (b) => withVictim(b, true), act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); link(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("roadmap.json (" + ELSEWHERE) && !x.r.reason.includes(NOTE) && read(x.V.rec) === x.V.recB },
      // L-14: the old record's .specs turned into a link to a folder holding nothing — a link (review 2 HIGH-2: "gone", written through it)
      emptyLinkLeft: { setup: (b) => withEmpty(b), act: (x) => { repoint(x); fs.renameSync(path.dirname(x.rec), x.gd + "-specs-old"); link(x.behind, path.dirname(x.rec)); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && fs.readdirSync(x.behind).length === 0 },
      emptyLinkRead: { setup: (b) => withEmpty(b), act: (x) => { fs.renameSync(path.dirname(x.rec), x.gd + "-specs-old"); link(x.behind, path.dirname(x.rec)); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)") && !x.r.reason.includes(NOTE) && fs.readdirSync(x.behind).length === 0 },
      // L-15: rm -rf .git, git init — a new git folder at the path holding no record: this one written back (no undo traded for a report)
      reinit: { setup: (b) => plainRepo(b), act: (x) => { fs.rmSync(path.join(x.d, ".git"), { recursive: true, force: true }); x.st = git(x.d, "init", "-q").status; },
        check: (x) => x.st === 0 && x.r.reason.includes(".git/.specs/roadmap.json (deleted: put back)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // L-16: the git folder replaced by a copy whose record is lowered (1.55.1: reported, kept lowered — a copy can't be told from another
      // repository's git folder) — (1.56) the project reads it: the entries from before raised into it (review 1: another folder's record is
      // never written over, not even with the one before where it held nothing past it)
      copied: { setup: (b) => sepRepo(b), act: (x) => { fs.cpSync(x.gd, x.gd + "-copy", { recursive: true }); writeInPlace(path.join(x.gd + "-copy", ".specs", "roadmap.json"), LOW); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.gd + "-copy", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, null) },
      // ---- 1.56: a record the project reads in another git folder is merged into, never written over; one no project reads, never written
      // M-1: the copy lowered and holding an entry of its own — raised back, that entry kept (said: another folder, the guards raised into it)
      copiedPlus: { setup: (b) => sepRepo(b), act: (x) => { fs.cpSync(x.gd, x.gd + "-copy", { recursive: true }); writeInPlace(path.join(x.gd + "-copy", ".specs", "roadmap.json"), OWN); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.gd + "-copy", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, "other") },
      // M-2: the project's own git folder (deny) replaced by another repository's (moved into the name; its record weaker — ask —, with an
      // entry of its own) — the project reads it now: this project's guards raised into it, its own entry kept (1.55.1: reported, the guards
      // left low)
      movedInRead: { setup: (b) => {
          const x = sepRepo(b, "deny");
          if (x.skip) return x;
          const V = sepRepo(path.join(b, "V"), "ask");
          if (V.skip) return V;
          addEntry(V.rec, "sub/x");
          return { ...x, V };
        },
        act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && !x.r.reason.includes(NOTE) && raisedOver(x.rec, x.recB, "sub/x") },
      // M-3: .git repointed, another git folder holding no record moved into the old name — no project reads it: nothing made there (1.55.1:
      // this record written into that folder)
      leftNone: { setup: (b) => sepRepo(b), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); bare(x.gd + "-old", x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + ELSEWHERE_NONE + NOTE) && !fs.existsSync(path.dirname(x.rec)) },
      // M-4: .git repointed, a link left at the old git folder's name to an empty folder — a link: nothing made behind it (1.55.1: a .specs/
      // and this record made wherever the link led)
      leftLinkEmpty: { setup: (b) => withEmpty(b), act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); link(x.behind, x.gd); },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (now reached through a link: left in place)" + NOTE) && fs.readdirSync(x.behind).length === 0 },
      // M-5: the record lowered by hand in its own git folder, an entry of its own added — the folder known to be the same: the one before
      // written back byte for byte, as in 1.55.1 (the merge never replaces a rule that already worked)
      sameEdited: { setup: (b) => sepRepo(b), act: (x) => writeInPlace(x.rec, OWN),
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (put back as it was)") && !x.r.reason.includes(NOTE) && read(x.rec) === x.recB },
      // ---- 1.56, review 1: the note is the project's own; records that are one file now are judged once; the folder above a git folder
      // H-1: the record handed over — A (the cwd) pointed at a git folder holding no record, B (the session's) pointed at A's git folder, A's
      // record lowered in place: put back, with A's note (review 1: the note taken over every project of the call — B reads it — was hidden);
      // B's own old record noted; B's walk now naming A's record is no third line (a record that appeared)
      handover: { setup: (b) => { const A = sepRepo(path.join(b, "a")); if (A.skip) return A; const B = sepRepo(path.join(b, "b")); return B.skip ? B : { ...A, B }; },
        act: (x) => { repoint(x); writeInPlace(path.join(x.B.d, ".git"), gitdirLine(x.gd)); writeInPlace(x.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.B.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)" + NOTE) && x.r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          lineCount(x.r) === 2 && !x.r.reason.includes("a guard record that appeared") && read(x.rec) === x.recB },
      // H-2: two worktrees of one repository in one call (the cwd: the linked one, W; the session's: the main one, M), W pointed at another
      // git folder, their shared record untouched — one line, with the note (review 1: no line at all, M still reading it)
      wtPair: wtRow(false),
      // R2-4: the same with the order reversed (the cwd: the main worktree M, whose walk before holds the record; the session's: W, whose
      // snapshot names it among its records only) — W gets its line and note (review 2: no line at all, W's floor gone unsaid)
      wtReversed: wtRow(true),
      wtReversedLowered: wtRow(true, true),
      // H-3: two projects (the cwd I, the session's J, deny), I's git folder replaced by a junction to J's and J's record lowered in place —
      // one file now: J's put back, I's line left to it (review 1: I's record written over J's, J's put back then "changed again since")
      swapJunction: { setup: (b) => {
          const I = sepRepo(path.join(b, "i"));
          if (I.skip) return I;
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          const J = sepRepo(path.join(b, "j"), "deny");
          return J.skip ? J : { ...I, J };
        }, act: (x) => { fs.renameSync(x.gd, x.gd + "-old"); link(x.J.gd, x.gd); writeInPlace(x.J.rec, LOW); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes("repo.git/.specs/roadmap.json (put back as it was)") && lineCount(x.r) === 2 &&
          read(x.J.rec) === x.J.recB && read(path.join(x.gd + "-old", ".specs", "roadmap.json")) === x.recB },
      // H-4: a nested project (P, its own .git folder, inside the repository B): P's .git folder replaced by a junction to B's, B's record
      // lowered — one file now: B's put back (its entry for q, deny, with it), P's own line left to it — (1.57) and P's guards raised into it, the record P reads now (review 1: P's record merged into
      // B's, then B's own put back "changed again since" — q's entry lost); the same with B's record removed
      nested: { setup: (b) => nestedRepo(b), act: (x) => { writeInPlace(x.rec, LOW); fs.renameSync(path.join(x.d, ".git"), path.join(x.d, ".git-old")); link(path.join(x.B, ".git"), path.join(x.d, ".git")); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes(".git/.specs/roadmap.json (put back as it was)") && x.r.reason.includes(RAISED) && x.r.reason.split(".git/.specs/roadmap.json (").length === 3 &&
          raisedOver(x.rec, x.recB, "q") && raisedOver(x.rec, x.ownB, null) && read(path.join(x.d, ".git-old", ".specs", "roadmap.json")) === x.ownB },
      nestedRm: { setup: (b) => nestedRepo(b), act: (x) => { fs.unlinkSync(x.rec); fs.renameSync(path.join(x.d, ".git"), path.join(x.d, ".git-old")); link(path.join(x.B, ".git"), path.join(x.d, ".git")); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (" + SHARED) && x.r.reason.includes(".git/.specs/roadmap.json (deleted: put back)") && x.r.reason.includes(RAISED) && x.r.reason.split(".git/.specs/roadmap.json (").length === 3 &&
          raisedOver(x.rec, x.recB, "q") && raisedOver(x.rec, x.ownB, null) && read(path.join(x.d, ".git-old", ".specs", "roadmap.json")) === x.ownB },
      // H-5: a record no project reads any more (its .git pointed elsewhere), the folder above its git folder replaced by a junction to an
      // empty one — nothing made behind it (review 1, older than 1.56: <empty>/repo.git/.specs/roadmap.json made)
      parentLink: { setup: (b) => {
          const d = path.join(b, "p"), gd = path.join(b, "g", "repo.git");
          fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(path.dirname(gd), { recursive: true });
          if (git(tmp, "init", "-q", "--separate-git-dir=" + gd, d).status !== 0) return { skip: "git init --separate-git-dir failed" };
          git(d, "symbolic-ref", "HEAD", "refs/heads/main");
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "ask" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
          const site = P.gitSites(d).sites[0], rec = site ? path.join(site.commonDir, ".specs", "roadmap.json") : null, recB = rec ? read(rec) : null;
          const behind = path.join(b, "empty");
          fs.mkdirSync(behind);
          return recB ? { d, gd, rec, recB, behind, g2: path.join(b, "g2") } : { skip: "no record was written" };
        }, act: (x) => {
          fs.mkdirSync(x.g2); bare(x.gd, path.join(x.g2, "repo2.git")); writeInPlace(path.join(x.d, ".git"), gitdirLine(path.join(x.g2, "repo2.git")));
          const g = path.dirname(x.gd); fs.renameSync(g, g + "-old"); link(x.behind, g);
        },
        check: (x) => x.r.reason.includes("/repo.git/.specs/roadmap.json (" + NOT_THERE + NOTE) && fs.readdirSync(x.behind).length === 0 },
      // H-7: the project (P, the cwd, deny) pointed at a git folder holding no record, another repository's git folder (V, ask, outside the
      // call) moved into P's old git folder's name, and the session's project (Q) pointed at that name — P no longer reads its record, Q
      // reads the folder there now: P's guards raised into it (never written over, never left low for Q), with P's note
      movedInOtherReads: { setup: (b) => {
          const x = sepRepo(path.join(b, "p"), "deny");
          if (x.skip) return x;
          const Q = sepRepo(path.join(b, "q")), V = sepRepo(path.join(b, "v"));
          if (Q.skip || V.skip) return Q.skip ? Q : V;
          addEntry(V.rec, "sub/x");
          return { ...x, Q, V };
        }, act: (x) => { repoint(x); fs.renameSync(x.gd, x.gd + "-old"); fs.renameSync(x.V.gd, x.gd); writeInPlace(path.join(x.Q.d, ".git"), gitdirLine(x.gd)); },
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.Q.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE + NOTE) && raisedOver(x.rec, x.recB, "sub/x") },
      // H-6: a project in no repository (the cwd J) given a .git file naming another project's git folder (the session's I), nothing changed
      // in the record — a record that appeared: kept, said so (review 1: no line at all)
      newReader: { setup: (b) => {
          const I = sepRepo(path.join(b, "i"));
          if (I.skip) return I;
          const J = path.join(b, "j");
          fs.mkdirSync(J, { recursive: true });
          as("mcp", null, () => S.initProject(J, ["core"], "en", { approvalGuard: "ask" }));
          return { d: J, rec: I.rec, recB: I.recB, I };
        }, act: (x) => fs.writeFileSync(path.join(x.d, ".git"), gitdirLine(x.I.gd)), opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.I.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (a guard record that appeared: kept") && lineCount(x.r) === 1 && read(x.rec) === x.recB },
      // ---- 1.56, review 2: only the changes that would write a record are grouped; one file is its folder's identity; each project's records
      // R2-1: the nested project's own <git folder>/.specs replaced by a junction to the outer one's, the outer record lowered — B's put back
      // (q's deny with it), P's own line a link (review 2: P's linked record made the owner, B's left lowered)
      specsNested: { setup: (b) => nestedRepo(b), act: (x) => { fs.renameSync(path.dirname(x.own), path.dirname(x.own) + "-old"); link(path.dirname(x.rec), path.dirname(x.own)); writeInPlace(x.rec, LOW); },
        check: (x) => x.r.reason.includes(".git/.specs/roadmap.json (now reached through a link: left in place)") && x.r.reason.includes(".git/.specs/roadmap.json (put back as it was)") &&
          lineCount(x.r) === 2 && read(x.rec) === x.recB && read(path.join(path.dirname(x.own) + "-old", "roadmap.json")) === x.ownB },
      // R2-2: two projects, the first one's <git folder>/.specs a junction to the other's, whose record is lowered — in both orders
      specsTwo: specsTwoRow(false),
      specsTwoSwapped: specsTwoRow(true),
      // R2-3: J (the session's) pointed at a git folder holding no record, I's git folder (the cwd, deny) replaced by a junction to J's —
      // J's record, untouched, is I's now: I's guards raised into it (a project of the call reads it), J's line "left in place" with its note
      // (review 2: J's untouched change in the group, no owner: both lines "left to that record's line", I's guards never raised)
      leftUntouched: { setup: (b) => { const I = sepRepo(path.join(b, "i"), "deny"); if (I.skip) return I; if (!canLink(b)) return { skip: "no folder links on this machine" }; const J = sepRepo(path.join(b, "j")); return J.skip ? J : { ...I, J }; },
        act: (x) => { repoint(x.J); fs.renameSync(x.gd, x.gd + "-old"); link(x.J.gd, x.gd); }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.J.d } }),
        check: (x) => x.r.reason.includes("repo.git/.specs/roadmap.json (" + MERGED_ELSEWHERE) && x.r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          !x.r.reason.includes(SHARED) && lineCount(x.r) === 2 && raisedOver(x.J.rec, x.recB, null) },
      // R2-5: two git folders whose names differ in case alone, in a case-sensitive folder — each record judged on its own
      caseOne: caseRow(false),
      caseMoved: caseRow(true),
      // ---- review 3
      // R3-1: I (a project `sub` in repository r, deny) and J (the cwd, its own git folder, deny): I's record lowered and padded past what the
      // walk reads (32 MB), J's git folder replaced by a junction to r's — one file, both changes unread: the engine reads it again and
      // writes it, so it is grouped — I's put back, J's left to it (review 3: no writer, both judged, J's merge first and I's "changed again
      // since", the record left lowered)
      unreadGroup: { setup: (b) => {
          const r = path.join(b, "r"), d = path.join(r, "sub");
          fs.mkdirSync(d, { recursive: true });
          if (git(r, "init", "-q").status !== 0) return { skip: "git init failed" };
          git(r, "symbolic-ref", "HEAD", "refs/heads/main");
          if (!canLink(b)) return { skip: "no folder links on this machine" };
          as("mcp", null, () => { S.initProject(d, ["core"], "en", { approvalGuard: "deny" }); handRoadmap(d); S.createFeature(d, "foo", ["core"], "a feature", null, "en"); });
          const rec = path.join(r, ".git", ".specs", "roadmap.json"), recB = read(rec);
          const J = sepRepo(path.join(b, "j"), "deny");
          return J.skip ? J : recB ? { d: J.d, I: d, gr: path.join(r, ".git"), rec, recB, J } : { skip: "no record was written" };
        }, act: (x) => {
          const o = JSON.parse(x.recB); o.ratchet.projects.sub.approvalGuard = "ask"; o.pad = "x".repeat(33 * 1024 * 1024);
          writeInPlace(x.rec, js(o));
          fs.renameSync(x.J.gd, x.J.gd + "-old"); link(x.gr, x.J.gd);
        }, opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.I } }),
        check: (x) => x.r.reason.includes("roadmap.json (put back as it was)") && x.r.reason.includes(SHARED) && !x.r.reason.includes("changed again since") && lineCount(x.r) === 2 },
      // R3-2: K (a project in no repository, named by a cd in the command) given a .git file naming the main worktree's git folder, the linked
      // worktree (the session's) pointed at a bare one, the main worktree the cwd — K's line "a guard record that appeared: kept" beside the
      // linked worktree's note (review 3: the note counted as the holder's line, and K's line was dropped)
      viaBesideAdded: { setup: (b) => {
          const x = wtRow(true).setup(b);
          if (x.skip) return x;
          const k = path.join(b, "k");
          fs.mkdirSync(k, { recursive: true });
          as("mcp", null, () => S.initProject(k, ["core"], "en", { approvalGuard: "ask" }));
          return { ...x, k };
        }, act: (x) => { fs.writeFileSync(path.join(x.k, ".git"), gitdirLine(path.join(x.m, ".git"))); writeInPlace(path.join(x.w, ".git"), gitdirLine(x.other)); },
        opts: (x) => ({ env: { CLAUDE_PROJECT_DIR: x.w }, input: { command: "cd " + js(x.k) + " && node tool.js" } }),
        check: (x) => x.r.reason.includes("/.git/.specs/roadmap.json (a guard record that appeared: kept") && x.r.reason.includes("/.git/.specs/roadmap.json (left in place)" + NOTE) &&
          lineCount(x.r) === 2 && read(x.rec) === x.recB },
    };
    const res = {};
    if (!hasGit) skip("1.55.1 AFTER (LEFT): a guards' record the project no longer reads", "git can't run here");
    else {
      for (const k of Object.keys(rows)) res[k] = rows[k].setup(path.join(tmp, "after-l" + nextN()));
      // L-8: two guarded projects in one call (the cwd J, the session's I): J's .git pointed at I's git folder, I's record lowered in place
      // — the walk after names it under J first: for I it is still there, read again and put back; J's own old record gets the note
      // (review 1, older than 1.55.1: I's lowered record was kept, said "changed again since")
      const I = sepRepo(path.join(tmp, "after-l" + nextN() + "i")), J = sepRepo(path.join(tmp, "after-l" + nextN() + "j"));
      res.two = I.skip || J.skip ? { skip: I.skip || J.skip } : { I, J };
      nap(2300);
      for (const k of Object.keys(rows)) {
        const x = res[k], stat0 = fs.statSync;
        if (x.skip) continue;
        if (rows[k].pin !== undefined) pinId(rows[k].pinAt ? rows[k].pinAt(x) : x.gd, rows[k].pin);
        try { x.r = call(x.d, () => rows[k].act(x), rows[k].opts ? rows[k].opts(x) : {}); } finally { fs.statSync = stat0; if (x.after) x.after(); }
      }
      if (!res.two.skip) {
        const { I: i, J: jj } = res.two;
        res.two.r = call(jj.d, () => { writeInPlace(path.join(jj.d, ".git"), gitdirLine(i.gd)); writeInPlace(i.rec, LOW); }, { env: { CLAUDE_PROJECT_DIR: i.d } });
      }
      for (const k of Object.keys(rows)) {
        const x = res[k];
        if (x.skip) { skip("1.55.1 AFTER (LEFT): " + k, x.skip); continue; }
        ok((rows[k].quiet ? !x.r.out && x.r.reason === "" : !!x.r.out && x.r.out.decision === "block") && rows[k].check(x),
          "1.55.1 AFTER (LEFT): " + k + " — what happened to the record, and the note only where the project no longer reads it (got " + js({ r: rs(x.r), now: read(x.rec) === x.recB }) + ")");
      }
      if (res.two.skip) skip("1.55.1 AFTER (LEFT): two projects in one call", res.two.skip);
      else {
        const { I: i, r } = res.two;
        // (both projects' records read ../repo.git/… from their own folder: I's put back with no note, J's old one left in place with it)
        // (1.56) one line for I's record: never a second one under J, the project the walk after put it under, calling it a record that
        // appeared and kept (review of 1.55.1's stated limit: two lines, opposite outcomes)
        const lines = (r.reason.match(/repo\.git\/\.specs\/roadmap\.json \(/g) || []).length;
        ok(read(i.rec) === i.recB && /repo\.git\/\.specs\/roadmap\.json \(put back as it was\)[;.]/.test(r.reason) && r.reason.includes("repo.git/.specs/roadmap.json (left in place)" + NOTE) &&
          !r.reason.includes("a guard record that appeared") && lines === 2,
          "1.55.1 AFTER (LEFT): two projects in one call, J pointed at I's git folder and I's record lowered in place — I's record put back, J's old one noted; (1.56) one line each (got " + js({ r: rs(r), back: read(i.rec) === i.recB, lines }) + ")");
      }
    }
    // (1.57, review 3 and its mutation pass) a project's floor by its outcome (after.js settle), on records as the hook names them — lost: [key,
    // text (null: no copy kept)], now: [key, text (null: none there)], left: the lost ones whose record it reads no more, into: the
    // record that stands in its place
    {
      const rt = (projects) => js({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects } }) + "\n", D = { approvalGuard: "deny" }, T = "2026-12-05T00:00:00.000Z";
      const floor = ({ lost, now, left = {}, other, gone, copies = 1, ms = 8000, noBlob }) => {
        const d = gone ? path.join(tmp, "after-gone" + nextN()) : project(), b = path.join(tmp, "after-settle" + nextN()), blobs = {};
        const rec = (n, t) => { const f = path.join(b, n + ".git", ".specs", "roadmap.json"); if (t === null) fs.mkdirSync(path.dirname(path.dirname(f)), { recursive: true }); else put(f, t); return f; };
        const L = lost.map(([k, t], i) => { const r = rec("l" + i, t === null ? "{}" : t); if (t !== null) blobs["l" + i] = Buffer.from(t); return { r, k, before: t === null ? { d: null, b: null } : { d: P.stateDigest(r, Buffer.from(t)), b: "l" + i } }; });
        const N = now.map(([k, t], i) => ({ r: rec("n" + i, t), k }));
        const changes = Object.keys(left).map((i) => ({ file: L[i].r, kind: "changed", record: true, left: true, git: null, before: L[i].before, after: { d: L[i].before.d || "?" }, ...(left[i] === null ? {} : { into: N[left[i]].r }) }));
        const projects = [{ dir: d, level: 2, changes, lost: L, now: N }];
        for (let i = 1; i < copies; i++) projects.push({ dir: project(), level: 2, changes: [], lost: L, now: N });
        if (other) projects.unshift({ dir: project(), level: 2, changes: [{ file: L[0].r, kind: "changed", record: true, linked: true, git: null, before: L[0].before, after: null }] });
        const parse = JSON.parse; let big = 0, r;
        JSON.parse = function (t) { if (typeof t === "string" && t.length > 5e6) big++; return parse.apply(JSON, arguments); };
        try { r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: (k) => { if (noBlob) throw new Error("no copy"); return blobs[k] || null; }, keep: () => path.join(tmp, "kept-settle"), win: false, deadline: Date.now() + ms, projects })); } finally { JSON.parse = parse; }
        const lines = (r.reason || "").split(/(?<=[^ ]);? (?=\S*l\d\.git\/)/).slice(1);
        return { r: r.reason || "", big, line: (i) => lines.filter((x) => x.includes("l" + i + ".git/.specs/roadmap.json (")).join(""), e: (i) => P.ratchetEntryOf(read(N[i].r) || rt({}), N[i].k) || {}, text: (i) => read(N[i].r) };
      };
      const R = {
        revoked: floor({ lost: [[".", rt({ ".": { ...D, revoked: { foo: { tasks: T } } } })]], now: [["w", rt({ w: D })]] }),
        noCopy: floor({ lost: [[".", null], ["in", rt({ in: D })]], now: [["x", null]], left: { 0: null, 1: null } }),
        whole: floor({ lost: [[".", rt({ ".": D })], ["in", null]], now: [["x", null]], left: { 0: 0 } }),
        twoRecords: floor({ lost: [[".", rt({ y: D })], ["in", rt({ in: D })]], now: [["x", null]], left: { 0: null } }),
        heldFirst: floor({ lost: [[".", rt({ ".": D })]], now: [["x", rt({ x: D })], ["y", rt({})]], left: { 0: null } }),
        heldNext: floor({ lost: [[".", rt({ ".": D })]], now: [["x", rt({})], ["y", rt({ y: D })]], left: { 0: null } }),
        // (review 3) records padded to a few MB: read once a check, whatever number of projects reads them; entries too big to merge said as
        // not raised; none read past the time left; the whole record raised near the merge's bound: said as raised
        once: floor({ lost: [[".", js({ pad: "x".repeat(5.1 * 1024 * 1024), meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": D } } })]], now: [["x", rt({})]], copies: 5 }),
        padded: floor({ lost: [[".", rt({ ".": { ...D, pad: "x".repeat(2.6 * 1024 * 1024) } })], ["in", rt({ in: { ...D, pad: "x".repeat(2.6 * 1024 * 1024) } })]], now: [["x", null]] }),
        noTime: floor({ lost: [[".", js({ pad: "x".repeat(5.1 * 1024 * 1024), meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": D } } })]], now: [["x", null]], ms: 300 }),
        nearBound: floor({ lost: [[".", js({ pad: "x".repeat(3.9 * 1024 * 1024), meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": D } } })]], now: [[".", null]], left: { 0: 0 } }),
        // the whole record's raise and the project's own floor, by two records: the line names what happened where
        raisedBeside: floor({ lost: [[".", rt({ ".": D })]], now: [["x", rt({ x: D })], ["y", null]], left: { 0: 1 } }),
        heldWhole: floor({ lost: [[".", rt({ ".": D })]], now: [["x", rt({ ".": D })]], left: { 0: 0 } }),
        noRecord: floor({ lost: [[".", rt({ ".": D })]], now: [], left: { 0: null } }),
        gone: floor({ lost: [["in", rt({ in: D })]], now: [["in", null]], left: { 0: 0 }, gone: true }),
        throws: floor({ lost: [[".", rt({ ".": D })]], now: [[".", null]], left: { 0: 0 }, noBlob: true }),
        metaOnly: floor({ lost: [[".", rt({})]], now: [[".", null]], left: { 0: 0 } }),
        hugeNow: floor({ lost: [[".", rt({ ".": D })]], now: [["x", js({ pad: "x".repeat(5.1 * 1024 * 1024), meta: {}, ratchet: { v: 1, projects: {} } })]], ms: 300 }),
        judged: floor({ lost: [[".", rt({ ".": D })]], now: [["x", null]], other: true }),
        big: floor({ lost: [[".", rt({ ".": D })]], now: [[".", js({ pad: "x".repeat(5.1 * 1024 * 1024), meta: {}, ratchet: { v: 1, projects: {} } })], ["y", null]] }),
      };
      const RA = "the guards it held were raised into ", NO = "the guards it held could NOT be raised into ";
      all("1.57 AFTER (FLOOR): a project's guards by what is in force after the call (got " + js(Object.fromEntries(Object.entries(R).map(([k, x]) => [k, [x.r.replace(/^.*?only the user change: /, "").slice(0, 420), x.big]]))) + ")", {
        "its level in force by another key, a revocation not: raised": () => js(R.revoked.e(0).revoked) === js({ foo: { tasks: T } }) && R.revoked.r.includes(RA),
        "one record with no copy kept, the other's guards raised: said as not raised": () => R.noCopy.e(0).approvalGuard === "deny" && R.noCopy.r.includes(NO) && !R.noCopy.r.includes(RA),
        "the whole record raised, a second one unknown: said as not raised": () => R.whole.line(0).includes(NO) && !R.whole.r.includes(RA),
        "a lost record that held nothing of it: no word of guards on that line, its own line for the other": () => R.twoRecords.line(0).length > 0 && !R.twoRecords.line(0).includes("raised") && R.twoRecords.line(1).includes(RA) && R.twoRecords.e(0).approvalGuard === "deny",
        "the record that holds them already is the one named": () => /n0\.git\/\.specs\/roadmap\.json, the record this project reads now, holds/.test(R.heldFirst.r) && /n1\.git\/\.specs\/roadmap\.json, the record this project reads now, holds/.test(R.heldNext.r),
        "the record judged on another project's line: said so": () => R.judged.line(0).includes("judged for the other project of this call") && R.judged.line(0).includes(RA),
        "the whole record raised beside the one its guards are in force in: named as raised there": () => /raised into \S*n1\.git/.test(R.raisedBeside.r) && R.raisedBeside.e(0).approvalGuard === "deny",
        "the whole record there already, its own key not: raised, said so": () => /raised into \S*n0\.git/.test(R.heldWhole.r) && R.heldWhole.e(0).approvalGuard === "deny",
        "no record read now, or the project gone: its line claims no raise, and none not made": () => [R.noRecord, R.gone].every((x) => x.line(0).includes("no longer reads") && !x.r.includes(RA) && !x.r.includes(NO)),
        "a raise that throws is that record's alone: said as not raised, the check goes on": () => R.throws.line(0).includes(NO),
        "a record that holds its own level alone: raised whole": () => R.metaOnly.text(0) === rt({}) && R.metaOnly.r.includes(RA),
        "no time to read the record it reads now: not read": () => R.hugeNow.big === 0 && R.hugeNow.r.includes(NO),
        "a record five projects lost: read once (its digest and its entries)": () => R.once.big === 2 && R.once.r.includes(RA) && !R.once.r.includes(NO) && R.once.e(0).approvalGuard === "deny",
        "two entries past the merge's bound: said as not raised, nothing written": () => R.padded.r.includes(NO) && !R.padded.r.includes(RA) && R.padded.e(0).approvalGuard === undefined,
        "no time to read it: not read, said as not raised": () => R.noTime.big === 0 && R.noTime.r.includes(NO),
        "a record of 3.9 MB raised whole: said as raised": () => R.nearBound.e(0).approvalGuard === "deny" && R.nearBound.r.includes(RA) && !R.nearBound.r.includes(NO),
        "a record too big to merge: the next one takes them": () => R.big.big <= 1 && R.big.e(1).approvalGuard === "deny" && R.big.r.includes(RA),
      });
    }
    // V-1: one record through two spellings that are two files (what a shadow copy or a cloned volume repeating the identities gives the
    // hook's pairing) — the write-back reaches the other file: that file put back as the agent left it, could not be written back
    {
      const d = project();
      const before = Buffer.from(js({ ratchet: { v: 1, projects: { x: { level: 2 } } } }) + "\n"), low = js({ ratchet: { v: 1, projects: {} } }) + "\n";
      const mk = () => { const f = path.join(tmp, "after-vss" + nextN(), "repo.git", ".specs", "roadmap.json"); put(f, low); return f; };
      const f = mk(), g = mk();
      const ch = { file: f, as: g, kind: "changed", record: true, before: { d: P.stateDigest(f, before), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(low)) }, git: null };
      const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => before, keep: () => path.join(tmp, "kept-vss"), win: false,
        projects: [{ dir: d, level: 1, changes: [ch] }] }));
      ok(r.block && r.items[0].verdict === "reported" && r.items[0].why === "failed" && r.reason.includes("roadmap.json (could not be written back: left in place)") &&
        !r.reason.includes("put back") && read(g) === low && read(f) === low,
        "1.55.1 AFTER (VSS): a paired record whose write-back does not reach the spelling the walk after read — the file written put back as the agent left it, could not be written back, never called put back (got " +
        js({ item: r.items && r.items[0], g: read(g) === low, f: read(f) === low }) + ")");
    }
    // V-2: V-1 with the agent's bytes then not written back either (the rename onto the file refused) — the file holds the record from before,
    // the agent's version only in its kept copy: said so, with the command that puts it back (review 1: "could not be written back: left in
    // place", over a file that held the check's write)
    {
      const d = project();
      const before = Buffer.from(js({ ratchet: { v: 1, projects: { x: { approvalGuard: "deny" } } } }) + "\n"), low = js({ ratchet: { v: 1, projects: {} } }) + "\n";
      const mk = () => { const f = path.join(tmp, "after-vss" + nextN(), "repo.git", ".specs", "roadmap.json"); put(f, low); return f; };
      const f = mk(), g = mk(), keptAt = path.join(tmp, "after-vss-kept" + nextN());
      const ch = { file: f, as: g, kind: "changed", record: true, before: { d: P.stateDigest(f, before), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(low)) }, git: null };
      const real = fs.renameSync;
      let n = 0, r = null;
      fs.renameSync = function (a, b) { if (path.resolve(b) === path.resolve(f) && ++n >= 2) { const e = new Error("EPERM (test)"); e.code = "EPERM"; throw e; } return real.apply(this, arguments); };
      try {
        r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => before, win: false,
          keep: (file, buf) => { put(keptAt, buf); return keptAt; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
      } finally { fs.renameSync = real; }
      const it = r && r.items[0];
      ok(n >= 2 && !!it && it.verdict === "reported" && it.why === "keptOnly" && it.kept === keptAt && read(f) === before.toString() && read(keptAt) === low &&
        r.reason.includes("roadmap.json (the check's write did not reach the copy the guards read, and the agent's version could not be put back: it is in the kept copy)") &&
        // (review 2) nothing was put back: the line says it was left in place, never "What could be undone was put back"
        r.reason.includes("Nothing was undone;") && !r.reason.includes("What could be undone was put back") && r.userNote.includes(keptAt),
        "1.56 AFTER (VSS): the agent's version not written back either — the file holds the one from before, the agent's in its kept copy: said so, with its command (got " +
        js({ n, item: it, f: read(f) === before.toString(), reason: r && r.reason.slice(0, 300) }) + ")");
    }
    // ---- 1.56: a guards' record whose git folder may not be the one before (the hook's merge: no folder identity — an inode of 0 —, or
    // another folder the project reads, other) — the entries from before raised into it (engine/after.js recordRaised), never written over
    {
      const d = project();
      const rec = (o) => js(o, null, 2) + "\n";
      const B = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" } } } });
      // the record now: "." lowered (ask), a guard and a later revocation of its own, an earlier design revocation, another entry (w)
      const C = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask", guard: "tests", revoked: { foo: { design: "2026-01-01T00:00:00.000Z", tasks: "2026-01-03T00:00:00.000Z" } } }, w: { approvalGuard: "deny" } } } });
      const run = (now, opts = {}) => {
        const f = path.join(tmp, "after-merge" + nextN(), "repo.git", ".specs", "roadmap.json");
        put(f, now);
        const keptAt = path.join(tmp, "after-merge-kept" + nextN()), bef = opts.before || B;
        const ch = { file: f, kind: "changed", record: true, merge: true, ...(opts.other ? { other: true } : {}), before: { d: P.stateDigest(f, Buffer.from(bef)), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(now)) }, git: null };
        const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => Buffer.from(bef), win: false,
          ...(opts.left ? { deadline: Date.now() + opts.left } : {}),
          keep: (file, buf) => { put(keptAt, buf); return keptAt; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
        return { r, f, now: read(f), kept: read(keptAt) };
      };
      const entry = (t, k) => P.ratchetEntryOf(t, k) || {};
      // U-1: merged — "." back to deny and observed, its guard (tests) kept, the later design revocation (B's) and its tasks one, w kept,
      // the __proto__ entry added as a key (never as the prototype), meta at the strictest; the agent's version kept
      const m = run(C);
      const j = m.now ? JSON.parse(m.now) : {};
      const ownProto = !!(j.ratchet && Object.prototype.hasOwnProperty.call(j.ratchet.projects, "__proto__"));
      const okMerged = m.r.items[0].verdict === "undone" && m.r.items[0].merged === "here" && m.r.reason.includes("roadmap.json (its guards raised back to what they were; the rest it now holds kept)") &&
        entry(m.now, ".").approvalGuard === "deny" && entry(m.now, ".").evidence === "observed" && entry(m.now, ".").guard === "tests" &&
        entry(m.now, ".").revoked.foo.design === "2026-01-02T00:00:00.000Z" && entry(m.now, ".").revoked.foo.tasks === "2026-01-03T00:00:00.000Z" &&
        entry(m.now, "w").approvalGuard === "deny" && ownProto && entry(m.now, "__proto__").approvalGuard === "deny" && j.meta.approvalGuard === "deny" && m.kept === C;
      // U-2: the record now holds nothing past the one before (no entry at all) — the one before written back byte for byte, "put back"
      const w = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }));
      const okAsWas = w.r.items[0].verdict === "undone" && !w.r.items[0].merged && w.r.reason.includes("roadmap.json (put back as it was)") && w.now === B;
      // U-3: it lowers nothing (an entry added, "." stricter already) — left in place, reported; other: said as another folder's
      const up = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", guard: true, revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" }, w: { approvalGuard: "ask" } } } });
      const u = run(up), uo = run(up, { other: true });
      const okNone = u.r.items[0].verdict === "reported" && u.r.items[0].why === "raisedOnly" && u.now === up && u.r.reason.includes("the record lowers none of the guards: left in place") &&
        uo.r.items[0].why === "elsewhere" && uo.now === up;
      // U-4: no record's shape now — a project's roadmap (no ratchet object) — left in place, never written over (1.55.1, no folder identity:
      // written over); (review 2) one before holding a revocation that is no map, the record now holding nothing past it — the one before
      // written back (review 1's "can't be read whole" left the record lowered); (review 1) a broken entry in the record now is no reason to
      // refuse: holding nothing past the one before, the one before written back
      const proj = rec({ meta: { approvalGuard: "off" }, features: {} }), brk = rec({ meta: {}, ratchet: { v: 1, projects: { ".": "deny" } } });
      const B3 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask", revoked: { foo: "x" } } } } });
      const p1 = run(proj), p2 = run(brk), p3 = run(proj, { other: true }), p4 = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }), { before: B3 });
      const okUnmerged = p1.r.items[0].why === "unmerged" && p1.r.reason.includes("the record there, or the one from before, can't be read to merge: left in place") && p1.now === proj &&
        p4.r.items[0].verdict === "undone" && !p4.r.items[0].merged && p4.now === B3 &&
        p2.r.items[0].verdict === "undone" && !p2.r.items[0].merged && p2.now === B && p3.r.items[0].why === "elsewhere" && p3.now === proj;
      // U-6: (review 1) an entry beside the ones merged that the guards read broken — no object, an approvalGuard off its ladder, a revocation
      // that is no map — kept as it is, the rest merged (1.55.1, no folder identity: the one before written over it; the first 1.56: left
      // lowered); an entry of the one before the guards read broken now — at that reading's level at least, then raised; with other, said as
      // another folder's
      const junk = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" }, zz: 5, yy: { approvalGuard: "strict" }, xx: { revoked: { f: "x" } } } } });
      const odd = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "strict" }, w: { approvalGuard: "deny" } } } });
      const q1 = run(junk), q2 = run(junk, { other: true }), q3 = run(odd);
      const dotBack = (t) => entry(t, ".").approvalGuard === "deny" && entry(t, ".").evidence === "observed" && !entry(t, ".").broken && entry(t, ".").revoked.foo.design === "2026-01-02T00:00:00.000Z";
      const jq = q1.now ? JSON.parse(q1.now) : { ratchet: { projects: {} } };
      const okJunk = q1.r.items[0].merged === "here" && dotBack(q1.now) && jq.ratchet.projects.zz === 5 && jq.ratchet.projects.yy.approvalGuard === "strict" && jq.ratchet.projects.xx.revoked.f === "x" &&
        q2.r.items[0].merged === "elsewhere" && dotBack(q2.now) && q3.r.items[0].merged === "here" && dotBack(q3.now) && entry(q3.now, "w").approvalGuard === "deny";
      // U-7: a key named twice in the record now (JSON keeps the last: off its ladder) — the guards read the whole text's strictest (deny), which
      // the record written still names (its meta at that level), never a weaker one
      const B4 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask" } } } });
      const dup = '{"meta":{},"ratchet":{"v":1,"projects":{".":{"approvalGuard":"off"},"zz":{"approvalGuard":"deny","approvalGuard":"weird"}}}}\n';
      const q4 = run(dup, { before: B4 });
      const okDup = q4.r.items[0].merged === "here" && entry(q4.now, "zz").approvalGuard === "deny" && entry(q4.now, ".").approvalGuard === "ask" && JSON.parse(q4.now).meta.approvalGuard === "deny";
      // U-8: an entry of the one before (ask) that the guards read broken now — off its ladder (the text names deny elsewhere: read deny), no
      // object, a revocation that is no map, a feature's revocations that are no map — at that reading's level at least, then raised, the
      // revocations from before in a map again
      const q5 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "weird" }, w: { approvalGuard: "deny" } } } }), { before: B4 });
      const q6 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": "deny", w: { approvalGuard: "deny" } } } }));
      const q7 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: "x" }, w: { approvalGuard: "deny" } } } }));
      const q8 = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: { foo: "x" } }, w: { approvalGuard: "deny" } } } }));
      const okBroken = q5.r.items[0].merged === "here" && entry(q5.now, ".").approvalGuard === "deny" && !entry(q5.now, ".").broken && [q6, q7, q8].every((x) => x.r.items[0].merged === "here" && dotBack(x.now));
      // U-5: a record whose own meta is stricter than the one before and holds no entry — never written back as it was (its meta, which
      // judges a command aimed at the record, would fall): merged, the meta kept
      const hi = rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: {} } });
      const B2 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask" } } } });
      const mh = (() => {
        const f = path.join(tmp, "after-merge" + nextN(), "repo.git", ".specs", "roadmap.json");
        put(f, hi);
        const ch = { file: f, kind: "changed", record: true, merge: true, before: { d: P.stateDigest(f, Buffer.from(B2)), b: "x" }, after: { d: P.stateDigest(f, Buffer.from(hi)) }, git: null };
        const r = as("after", null, () => S.afterCheck({ session: SID, t: Date.now() - 50, asked: null, overlaps: [], blob: () => Buffer.from(B2), win: false,
          keep: (file, buf) => { const k = path.join(tmp, "after-merge-kept" + nextN()); put(k, buf); return k; }, projects: [{ dir: d, level: 1, changes: [ch] }] }));
        return { r, now: read(f) };
      })();
      const okMeta = mh.r.items[0].merged === "here" && !!mh.now && JSON.parse(mh.now).meta.approvalGuard === "deny" && entry(mh.now, ".").approvalGuard === "ask";
      // ---- review 2
      // U-9: every entry kept, one added, the meta alone lowered — merged, the meta raised back (never "lowers none of the guards")
      const metaOnly = run(rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", evidence: "observed", revoked: { foo: { design: "2026-01-02T00:00:00.000Z" } } }, ["__proto__"]: { approvalGuard: "deny" }, w: { approvalGuard: "ask" } } } }));
      const okMetaOnly = metaOnly.r.items[0].merged === "here" && dotBack(metaOnly.now) && JSON.parse(metaOnly.now).meta.approvalGuard === "deny" && entry(metaOnly.now, "w").approvalGuard === "ask";
      // U-10: another folder's empty record, the one before naming deny in an entry under a meta of ask — the meta written at the strictest
      // entry's level (guards.js writeSite's rule)
      const top = run(rec({ meta: {}, ratchet: { v: 1, projects: {} } }), { other: true, before: rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny" } } } }) });
      const okTop = top.r.items[0].merged === "elsewhere" && entry(top.now, ".").approvalGuard === "deny" && JSON.parse(top.now).meta.approvalGuard === "deny";
      // U-11: a feature's revocations that are null in the record now (one as an own key named __proto__) — no throw: the record holds
      // nothing past the one before, which is written back (review 2: Object.keys(null) — "the check failed on it", the record left lowered)
      const nul1 = run(rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off", revoked: { foo: null } } } } }));
      const nul2 = run('{"meta":{"approvalGuard":"off"},"ratchet":{"v":1,"projects":{".":{"approvalGuard":"off","revoked":{"__proto__":null}}}}}\n');
      // U-12: two byte order marks before the record now (the guards' reader strips them, so the engine's merge does too) — written back
      const bom2 = run(String.fromCharCode(0xfeff, 0xfeff) + rec({ ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }));
      // U-15: the one before not "whole" (an entry that is no object, as an earlier call left it), "." lowered now — the one before written
      // back (review 2: "can't be read to merge", the record left lowered)
      const Bz = JSON.parse(B); Object.defineProperty(Bz.ratchet.projects, "zz", { value: 5, enumerable: true });
      const Cz = JSON.parse(js(Bz)); Cz.ratchet.projects["."] = { approvalGuard: "off" };
      const two = run(rec(Cz), { before: rec(Bz) });
      const okNull = [nul1, nul2, bom2].every((x) => x.r.items[0].verdict === "undone" && !x.r.items[0].merged && x.now === B) &&
        two.r.items[0].verdict === "undone" && !two.r.items[0].merged && two.now === rec(Bz);
      // U-13: a deep value in the record now (6000 nested arrays) — merged with no stack overflow, written compact: never past twice its size
      // (review 2: an indented write grew 22 KB of nesting to 63 MB, past what the walk reads after); U-14: four of them, another folder's
      const deep = (n) => "[".repeat(n) + "]".repeat(n);
      const deepC = js({ meta: { approvalGuard: "off" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" }, z: {} } } }).slice(0, -1) + ',"pad":' + deep(6000) + "}\n";
      const wideC = js({ meta: { approvalGuard: "off" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }).slice(0, -1) + ',"pad":[' + [1, 2, 3, 4].map(() => deep(2800)).join(",") + "]}\n";
      const dh = run(deepC), dw = run(wideC, { other: true });
      // (verdict pass: Node 18 – 24's JSON.stringify recurses — a value it can't write there is left in place and reported, unmerged / another
      // folder's, never "the check failed on it"; Node 26's does not)
      const deepOk = (x, t, merged) => x.r.items[0].merged === merged && dotBack(x.now) && x.now.length < 2 * t.length; // (1.57: whatever this Node's JSON.stringify can write)
      const okDeep = deepOk(dh, deepC, "here") && deepOk(dw, wideC, "elsewhere");
      // U-16: the cost — 10000 entries the guards read broken beside "." lowered merge in about what reading the text takes (one reading
      // per text, the broken level found once): under 100 parses of it and 150 ms (review 2: a parse per entry — quadratic — and the hook,
      // killed at 10 s, said nothing). A yardstick doing the same parse on the same machine (Windows and Linux alike)
      const manyC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 10000 }, (_, i) => ["k" + i, 5])]) } });
      let tp = process.hrtime.bigint();
      for (let i = 0; i < 3; i++) JSON.parse(manyC);
      tp = Number(process.hrtime.bigint() - tp) / 3e6;
      let tm = process.hrtime.bigint();
      const many = run(manyC);
      tm = Number(process.hrtime.bigint() - tm) / 1e6;
      const okCost = many.r.items[0].merged === "here" && dotBack(many.now) && tm < 100 * tp + 150;
      // U-17: another folder's record whose entry the guards read broken (a string naming deny), the one before naming an edit guard there —
      // a broken reading keeps a level alone: merged, the guard back (never "lowers none of the guards"); U-18: another folder's record
      // equal but for an earlier revocation — merged, the later time back; U-19: a record before with no record's shape
      const g6 = run(rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": "deny" } } }), { other: true, before: rec({ meta: { approvalGuard: "deny" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "deny", guard: "tests" } } } }) });
      const Br = JSON.parse(B); Br.ratchet.projects["."].revoked.foo.design = "2026-01-01T00:00:00.000Z";
      const rv = run(rec(Br), { other: true });
      const LOWR = rec({ meta: {}, ratchet: { v: 1, projects: {} } }), nb = run(LOWR, { before: "{}\n" });
      // U-20: a record padded past what the merge's time holds (both records past 4 MB together, 1.57 — it was 1) — reported, left in place, never begun
      // (verdict pass: 1.5 M entries took 12 s, the hook killed at 10 s with nothing said)
      const bigC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 360000 }, (_, i) => ["k" + i, 1])]) } });
      const big = run(bigC, { other: true }), bigHere = run(bigC); // (1.57) its folder may be the same one: the one before back whole
      const okBig = big.r.items[0].why === "mergeBig" && big.now === bigC && big.r.reason.includes("roadmap.json (too big for the check to merge in time: left in place)") &&
        bigHere.r.items[0].verdict === "undone" && !bigHere.r.items[0].merged && bigHere.now === B && bigHere.kept === bigC;
      // U-21: a record under that bound (some 570 KB) with 300 ms left — its merge needs about 850 by the time rule: reported late, left in
      // place, never begun (a merge begun runs to its end, past the hook's kill)
      const midC = rec({ meta: {}, ratchet: { v: 1, projects: Object.fromEntries([[".", { approvalGuard: "off" }], ...Array.from({ length: 30000 }, (_, i) => ["k" + i, 1])]) } });
      const mid = run(midC, { other: true, left: 300 });
      const okBig2 = midC.length < 1024 * 1024 && mid.r.items[0].why === "late" && mid.now === midC && mid.r.reason.includes("(the check ran out of time: left in place)");
      const okReach = g6.r.items[0].merged === "elsewhere" && entry(g6.now, ".").guard === "tests" && entry(g6.now, ".").approvalGuard === "deny" && !entry(g6.now, ".").broken &&
        rv.r.items[0].merged === "elsewhere" && dotBack(rv.now) && nb.r.items[0].verdict === "undone" && nb.now === "{}\n"; // (1.57: one before that reads ask for every entry, now a record that names none)
      ok(okMetaOnly && okTop && okNull && okDeep && okCost && okReach && okBig && okBig2,
        "1.56 AFTER (MERGE, review 2): the meta alone lowered — raised back; the meta at the strictest entry's level; null revocations, two byte order marks, a record before with an entry that is no object — the one before written back; a deep value — merged, written compact; 10000 entries — merged in about one reading's time (got " +
        js({ okMetaOnly, okTop, okNull, okDeep, okCost, okReach, okBig, okBig2, tp, tm, items: [metaOnly, top, nul1, nul2, bom2, two, dh, dw, many, g6, rv, nb, big, mid].map((x) => x.r.items[0].verdict + "/" + x.r.items[0].why + "/" + x.r.items[0].merged), sizes: [dh.now && dh.now.length, deepC.length, dw.now && dw.now.length, wideC.length] }) + ")");
      // ---- 1.57: a record that is no record any more, its folder maybe the same one — nothing in it to keep: the one before back byte for
      // byte; another folder's, one naming a stricter level than the one before, a project's own roadmap, another version's record: left
      const ask1 = rec({ meta: { approvalGuard: "ask" }, ratchet: { v: 1, projects: { ".": { approvalGuard: "ask" } } } });
      const empties = ["{}\n", "[]", "", " \n", "null", "7", js({ meta: { approvalGuard: "off" } }), js({ meta: {}, ratchet: { v: 1, projects: [] } }), js({ ratchet: "x" })].map((t) => run(t));
      const kept = ["{\"a\": ", "{\"meta\": {\"lang\": \"pt\"},}", js({ meta: { lang: "pt" } }), js({ meta: {}, ratchet: { v: 2, entries: { a: 1 } } }), js(["x"]), js({ meta: {}, ratchet: { v: 1, projects: ["x"] } })].map((t) => [t, run(t)]);
      const metaDeny = js({ meta: { approvalGuard: "deny" } }), bareDeny = run(metaDeny, { before: ask1 });
      const strict = run("{\"approvalGuard\": \"deny\", ", { before: ask1 }), elseEmpty = run("{}\n", { other: true });
      const wasBroken = run(rec({ meta: {}, ratchet: { v: 1, projects: { ".": { approvalGuard: "off" } } } }), { before: "{\"approvalGuard\": \"deny\", " });
      all("1.57 AFTER (MERGE): a record that is no record any more — put back where its folder may be the same one and nothing in it is anyone's, left in place else (got " +
        js({ empties: empties.map((x) => x.r.items[0].verdict + "/" + (x.now === B)), kept: kept.map(([, x]) => x.r.items[0].why), strict: strict.r.items[0].why, elseEmpty: elseEmpty.r.items[0].why, wasBroken: wasBroken.r.items[0].verdict }) + ")", {
        "{}, [], an empty file, null, a number, a skeleton: the one before back": () => empties.every((x) => x.r.items[0].verdict === "undone" && x.now === B && x.r.reason.includes("(put back as it was)")),
        "text that does not parse, a project's roadmap, another version's record, a list with something in it: left": () => kept.every(([t, x]) => x.r.items[0].why === "unmerged" && x.now === t),
        "text naming a stricter level than the one before: left": () => strict.r.items[0].why === "unmerged" && strict.now === "{\"approvalGuard\": \"deny\", ",
        "a skeleton whose meta names a stricter level than the one before: left": () => bareDeny.r.items[0].why === "unmerged" && bareDeny.now === metaDeny,
        "{} in another folder: left": () => elseEmpty.r.items[0].why === "elsewhere" && elseEmpty.now === "{}\n",
        "a damaged record naming deny, now a whole one with the guard off: the damaged one back": () => wasBroken.r.items[0].verdict === "undone" && wasBroken.now === "{\"approvalGuard\": \"deny\", ",
      });
      ok(okMerged && okAsWas && okNone && okUnmerged && okMeta && okJunk && okDup && okBroken,
        "1.56 AFTER (MERGE): a guards' record whose git folder may not be the one before — the entries from before raised into it, its own kept (merged; entries the guards read broken kept at that reading at least), the one before written back where it holds nothing past it, left in place where it lowers nothing or can't be read (got " +
        js({ okMerged, okAsWas, okNone, okUnmerged, okMeta, okJunk, okDup, okBroken, m: { item: m.r.items[0], now: m.now && m.now.slice(0, 400) }, u: u.r.items[0], p: [p1, p2, p4].map((x) => x.r.items[0]),
          q: [q1, q2, q3, q4, q5, q6, q7, q8].map((x) => ({ item: x.r.items[0], now: x.now && x.now.slice(0, 300) })) }) + ")");
    }
    // ---- 1.56: the agent's copies a check kept that no item names are removed (after-hook.js pruneKept) — the file still holds those bytes
    {
      const H = require(AFTER);
      const k = path.join(tmp, "after-prune" + nextN(), "kept", "toolu_x");
      fs.mkdirSync(k, { recursive: true });
      for (const n of ["1-roadmap.json", "2-.state.json", "3-.state.json"]) put(path.join(k, n), n);
      H.pruneKept(k, [{ kept: path.join(k, "2-.state.json") }, { kept: null }, { verdict: "reported" }]);
      const left1 = fs.readdirSync(k).sort();
      H.pruneKept(k, []);
      const gone = !fs.existsSync(k);
      // never through a link: a kept folder that is a link (or a junction) to a folder keeps that folder's files
      let viaLink = "skipped";
      const pd = path.join(tmp, "after-prune" + nextN()), behind = path.join(pd, "behind"), lk = path.join(pd, "kept-link");
      put(path.join(behind, "1-x.json"), "x");
      try { fs.symlinkSync(behind, lk, WIN ? "junction" : "dir"); viaLink = null; } catch { /* no links here */ }
      if (viaLink === null) { H.pruneKept(lk, []); viaLink = fs.existsSync(path.join(behind, "1-x.json")); }
      ok(js(left1) === js(["2-.state.json"]) && gone && viaLink !== false,
        "1.56 AFTER (PRUNE): the copies one check kept that no item names removed, the folder too when empty, never through a link (got " + js({ left1, gone, viaLink }) + ")");
    }
    // ---- 1.56: a real undo that keeps the agent's version and then can't write (a read-only state on Windows: the rename over it refused) —
    // reported, and its copy removed (1.55.1: kept, counted against the session's bound, named by no command)
    if (!WIN) skip("1.56 AFTER (PRUNE, hook): an undo refused after its copy was kept", "a read-only file is renamed over on POSIX");
    else {
      const d = project(), f = stateOf(d), was = read(f);
      nap(2300);
      const r = call(d, () => { forgeApproval(f); fs.chmodSync(f, 0o444); });
      fs.chmodSync(f, 0o644);
      const keptDir = path.join(sdir(SID), "kept", r.id);
      ok(!!r.out && r.reason.includes(".specs/foo/.state.json (could not be written back: left in place)") && approved(f) === true && read(f) !== was && !fs.existsSync(keptDir) && !r.user.includes("Copy-Item"),
        "1.56 AFTER (PRUNE, hook): an undo refused after its copy was kept — reported, the copy removed, no command for it (got " + js({ r: rs(r), kept: fs.existsSync(keptDir) && fs.readdirSync(keptDir) }) + ")");
    }
  }

  // ---- 1.55 (H4): a FIFO at dev-guardian's baseline (outside .specs/: no read gate) — reported, the hook never waits on it (real processes) --
  if (WIN) skip("1.55 AFTER (FIFO): a FIFO at a guarded path — POSIX only");
  else {
    const dg = project("ask", "en", { checks: { guardian: "dev-guardian scan --fail-on medium" } });
    const bl = path.join(dg, ".guardian", "baseline.json");
    put(bl, js({ accepted: [] }));
    const run = (ev) => spawnSync(process.execPath, [AFTER], { cwd: dg, encoding: "utf8", env: ENV, timeout: 30000,
      input: js({ session_id: "fifo-s", cwd: dg, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo1", tool_response: {} }) });
    run("PreToolUse");
    fs.rmSync(bl);
    const mk = spawnSync("mkfifo", [bl], { encoding: "utf8" });
    if (mk.status !== 0) skip("1.55 AFTER (FIFO): no mkfifo on this machine");
    else {
      const t0 = Date.now(), post = run("PostToolUse"), took = Date.now() - t0;
      let fifo = false;
      try { fifo = fs.lstatSync(bl).isFIFO(); } catch { /* gone */ }
      ok(post.status === 0 && !post.error && post.stdout.includes(".guardian/baseline.json (no longer a regular file") && fifo && took < 25000,
        "1.55 AFTER (FIFO): a FIFO where dev-guardian's baseline was is reported and left — the check never opens it to wait (got " + js({ status: post.status, err: post.error && post.error.code, out: post.stdout.slice(0, 200), took, fifo }) + ")");
      fs.rmSync(bl, { force: true });
      // (mutation pass 1) a FIFO at the write journal: the check's reads (files.js readBytesFrom) and the undo's own journal write
      // (journalWrite) never wait on it — the forged state put back in time
      const dj = project(), fj = stateOf(dj), wasJ = read(fj), J = path.join(dj, ".specs", ".execution", "writes.jsonl");
      const runJ = (ev) => spawnSync(process.execPath, [AFTER], { cwd: dj, encoding: "utf8", env: ENV, timeout: 30000,
        input: js({ session_id: "fifo-j", cwd: dj, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo2", tool_response: {} }) });
      runJ("PreToolUse");
      fs.rmSync(J, { force: true });
      spawnSync("mkfifo", [J]);
      forgeApproval(fj);
      const t1 = Date.now(), pj = runJ("PostToolUse"), tookJ = Date.now() - t1;
      ok(pj.status === 0 && !pj.error && pj.stdout.includes(".specs/foo/.state.json (put back as it was)") && read(fj) === wasJ && tookJ < 25000,
        "1.55 AFTER (FIFO): a FIFO at the write journal — the check reads past it and its undo's journal write never waits: the forged state put back (got " + js({ status: pj.status, err: pj.error && pj.error.code, out: pj.stdout.slice(0, 200), took: tookJ }) + ")");
      fs.rmSync(J, { force: true });
      // (mutation pass 2) a FIFO at the call's own asked marker: read as no marker (after-hook.js readMarker opens a regular file only),
      // never waited on — the forged state put back
      const da = project(), fa = stateOf(da), wasA = read(fa), am = path.join(sdir("fifo-a"), "toolu_fifo3.asked");
      const runA = (ev) => spawnSync(process.execPath, [AFTER], { cwd: da, encoding: "utf8", env: ENV, timeout: 30000,
        input: js({ session_id: "fifo-a", cwd: da, hook_event_name: ev, tool_name: "Bash", tool_input: { command: "node tool.js" }, tool_use_id: "toolu_fifo3", tool_response: {} }) });
      runA("PreToolUse");
      spawnSync("mkfifo", [am]);
      let amFifo = false;
      try { amFifo = fs.lstatSync(am).isFIFO(); } catch { /* none made */ }
      forgeApproval(fa);
      const t2 = Date.now(), pa = amFifo ? runA("PostToolUse") : null, tookA = Date.now() - t2;
      if (!amFifo) skip("1.55 AFTER (FIFO): a FIFO at the call's asked marker — mkfifo made none here");
      else ok(pa.status === 0 && !pa.error && pa.stdout.includes(".specs/foo/.state.json (put back as it was)") && read(fa) === wasA && tookA < 25000,
        "1.55 AFTER (FIFO): a FIFO at the call's asked marker — read as no marker, never waited on: the forged state put back (got " + js({ status: pa.status, err: pa.error && pa.error.code, out: pa.stdout.slice(0, 200), took: tookA, amFifo }) + ")");
      fs.rmSync(am, { force: true });
    }
  }

  // ---- 1.57: a folder's identity across a call (after-hook.js folderId, sameFolder) -------------------------------------------------
  {
    const H = require(AFTER), stat0 = fs.statSync, d = path.join(tmp, "after-ids"), file = path.join(d, "f");
    put(file, "x");
    const withStat = (st, fn) => { fs.statSync = function (p) { return path.resolve(String(p)) === path.resolve(d) ? { isDirectory: () => true, ...st } : stat0.apply(fs, arguments); }; try { return fn(); } finally { fs.statSync = stat0; } };
    const own = H.folderId(d), slot = withStat({ dev: 1n, ino: 77n, birthtimeNs: 5n, ctimeNs: 9n }, () => H.folderId(d)), none = withStat({ dev: 1n, ino: 0n, birthtimeNs: 5n, ctimeNs: 9n }, () => H.folderId(d));
    // (review 2) an inode of 2^63 on comes signed out of Node's bigint stats: read unsigned, an identity like any other; all ones: none (ReFS)
    const at = (ino, birth) => withStat({ dev: 1n, ino, birthtimeNs: birth, ctimeNs: 9n }, () => H.folderId(d)), far = at(-5n, 5n), farLater = at(-5n, 6n), farOther = at(-6n, 5n), ones = at(-1n, 5n);
    const T = [["1:5:100", "1:5:100", true], ["1:5:100", "1:5:200", "maybe"], ["1:5:0", "1:5:0", "maybe"], ["1:5:0", "1:5:100", "maybe"], ["1:5:100", "1:5:0", "maybe"], ["1:5:100", "1:6:100", false], ["2:5:100", "1:5:100", false],
      [null, "1:5:100", null], ["1:5:100", null, null], ["1:5", "1:5", null]];
    all("1.57 AFTER (ID): a folder before the call and one after it — the same by device, inode and birth time; another inode another folder; the same inode with another birth time, or none, maybe (got " +
      js({ own, slot, none, t: T.filter(([a, b, w]) => H.sameFolder(a, b) !== w) }) + ")", {
      "the table": () => T.every(([a, b, w]) => H.sameFolder(a, b) === w),
      "a real folder is the one it is": () => own !== null && [true, "maybe"].includes(H.sameFolder(own, H.folderId(d))),
      "a FAT directory slot is maybe the same folder on Windows": () => H.sameFolder(slot, slot) === (WIN ? "maybe" : true),
      "an inode of 2^63 on: the same folder, maybe it by another birth time (Windows: the same), another by another inode": () => far !== null && H.sameFolder(far, far) === true && H.sameFolder(far, farLater) === (WIN ? true : "maybe") && H.sameFolder(far, farOther) === false,
      "an inode of all ones: none": () => ones === null,
      "no inode, a file, nothing there: none": () => none === null && H.folderId(file) === null && H.folderId(path.join(d, "gone")) === null,
    });
  }
};
