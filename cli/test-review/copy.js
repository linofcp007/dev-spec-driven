"use strict";

/**
 * The copy the test review works in: the user's project is only ever read. What git tracks or would add is copied; what it ignores
 * stays behind (a .env, a password) but for the packages and the files named with --with. JavaScript's packages are links — one per
 * package, so that a runner's cache and a workspace's own packages are the copy's —: the probe's fence reads where a path really is.
 * PHP's fence can't tell reading from writing, so what PHP runs is copied whole: its packages, and the WordPress a plugin stands in.
 *
 *   makeCopy({ src, work, extra, php })  → { dir, files, links } — dir: the project's copy inside work; php: its suite is PHPUnit's
 *   refresh(copy)                   → the files a run changed, put back
 *   removeTree(dir)                 → the folder removed, its links never followed
 */

const fs = require("fs");
const path = require("path");
const { gitRun } = require("../git.js");

const slash = (p) => p.split(path.sep).join("/");
const RE_TEST_DIR = /(^|\/)(?:__tests__|__mocks__|tests?|testes|e2e|fixtures?|specs?)\//i;
const RE_TEST_FILE = /\.(?:test|spec|stories|cy)\.[cm]?[jt]sx?$|(?:^|\/)(?:test_[^/]*|[^/]*_test)\.\w+$/;
const isTestFile = (f) => RE_TEST_DIR.test(f) || RE_TEST_FILE.test(f);

// The project's files, relative to its folder, `/` between: tracked, and new ones git would add. null: no git here.
function projectFiles(src) {
  const r = gitRun(["ls-files", "-z", "-co", "--exclude-standard"], { cwd: src });
  return r.ok ? [...new Set(r.stdout.split("\0"))].filter((f) => f && !f.startsWith(".specs/")) : null;
}

// Links go first, one by one: a recursive removal that followed one would empty the user's own packages.
function removeTree(dir) {
  let st;
  try { st = fs.lstatSync(dir); } catch { return; }
  if (!st.isDirectory()) return fs.unlinkSync(dir); // a link too: a junction is not a directory to lstat
  for (const e of fs.readdirSync(dir)) removeTree(path.join(dir, e));
  fs.rmdirSync(dir);
}

const linkDir = (to, at, links) => { fs.symlinkSync(to, at, "junction"); links.push(slash(to)); };
const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };

// node_modules → a real folder of links. A package that is a folder of the project itself (a workspace) points to its copy.
function linkPackages(from, to, src, dir, links) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from)) {
    if (/^\.(?:cache|vite|vitest)/.test(e)) continue;
    const a = path.join(from, e), b = path.join(to, e);
    if (fs.existsSync(b)) continue;
    if (e[0] === "@") { linkPackages(a, b, src, dir, links); continue; }
    const at = real(a);
    if (!at) continue;
    if (!fs.statSync(at).isDirectory()) { fs.copyFileSync(at, b); continue; }
    const rel = path.relative(real(src), at);
    const own = rel && !rel.startsWith("..") && !path.isAbsolute(rel) && !/(^|[\\/])node_modules([\\/]|$)/.test(rel);
    linkDir(own ? path.join(dir, rel) : at, b, links);
  }
}

// A folder copied whole, a link's target too (a package kept elsewhere) but never one that holds the folder it is in, and never what no
// test runs: a package's own node_modules, its history. A file that is there already stays.
function copyTree(from, to, inside) {
  const at = real(from), all = [...(inside || []), at];
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(at, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const a = path.join(at, e.name), b = path.join(to, e.name), is = e.isSymbolicLink() ? real(a) : a;
    if (!is || (is !== a && all.some((d) => (d + path.sep).startsWith(is + path.sep)))) continue;
    if (is === a ? e.isDirectory() : fs.statSync(is).isDirectory()) copyTree(is, b, all);
    else if (!fs.existsSync(b)) fs.copyFileSync(is, b);
  }
}

// A WordPress plugin or theme inside a site: its tests load that WordPress from the folders above, so the copy stands in the same
// place of a copy of the site. Its wp-config.php (its database, its keys) and its uploads are never there.
function wordpressOf(src) {
  const m = /^(.*)[\\/](wp-content[\\/](?:mu-)?(?:plugins|themes))[\\/]([^\\/]+)$/.exec(src);
  return m && fs.existsSync(path.join(m[1], "wp-load.php")) ? { root: m[1], kind: m[2], name: m[3] } : null;
}
function makeSite(wp, site, src) {
  const content = path.join(site, "wp-content");
  for (const k of ["plugins", "themes", "mu-plugins", "uploads"]) fs.mkdirSync(path.join(content, k), { recursive: true });
  for (const d of ["wp-admin", "wp-includes"]) copyTree(path.join(wp.root, d), path.join(site, d));
  for (const f of fs.readdirSync(wp.root)) if (/^(?:wp-(?!config\.php)[\w-]+|index|xmlrpc)\.php$/.test(f)) fs.copyFileSync(path.join(wp.root, f), path.join(site, f));
  for (const k of ["plugins", "themes"]) {
    const from = path.join(wp.root, "wp-content", k);
    for (const e of fs.existsSync(from) ? fs.readdirSync(from) : []) {
      const at = real(path.join(from, e));
      if (at && at !== real(src) && fs.statSync(at).isDirectory()) copyTree(at, path.join(content, k, e));
    }
  }
}

function makeCopy({ src, work, extra, php }) {
  const files = projectFiles(src), links = [], wp = php ? wordpressOf(src) : null;
  const dir = wp ? path.join(work, "site", wp.kind, wp.name) : path.join(work, "copy");
  if (wp) makeSite(wp, path.join(work, "site"), src);
  fs.mkdirSync(dir, { recursive: true });
  const made = new Set(), copied = [];
  for (const f of [...files, ...(extra || [])]) {
    const to = path.join(dir, f), parent = path.dirname(to);
    if (!made.has(parent)) { fs.mkdirSync(parent, { recursive: true }); made.add(parent); }
    try { fs.copyFileSync(path.join(src, f), to); copied.push(f); } catch { /* deleted in the working tree, a submodule */ }
  }
  const manifests = (name) => copied.filter((f) => path.posix.basename(f) === name && !isTestFile(f)).map((f) => path.dirname(f));
  if (!php) for (const d of manifests("package.json")) {
    const from = path.join(src, d, "node_modules");
    if (fs.existsSync(from)) linkPackages(from, path.join(dir, d, "node_modules"), src, dir, links);
  }
  if (php) for (const d of manifests("composer.json")) if (fs.existsSync(path.join(src, d, "vendor"))) copyTree(path.join(src, d, "vendor"), path.join(dir, d, "vendor"));
  return { dir, files: copied, links };
}

// What each file of the copy holds when the runs begin (its size and time) → restore() puts back what a run changed or removed.
function keeper(dir, files, spare) {
  const stamp = (f) => { try { const s = fs.statSync(path.join(dir, f)); return s.size + ":" + s.mtimeMs; } catch { return ""; } };
  const was = new Map();
  for (const f of files) {
    const s = stamp(f);
    if (!s) continue;
    was.set(f, s);
  }
  const keep = (f) => path.join(spare, f);
  for (const f of was.keys()) { fs.mkdirSync(path.dirname(keep(f)), { recursive: true }); fs.copyFileSync(path.join(dir, f), keep(f)); }
  return {
    restore() {
      const changed = [...was.keys()].filter((f) => stamp(f) !== was.get(f));
      for (const f of changed) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(keep(f), path.join(dir, f)); was.set(f, stamp(f)); }
      return changed;
    },
  };
}

module.exports = { makeCopy, keeper, removeTree, projectFiles, isTestFile, slash };
