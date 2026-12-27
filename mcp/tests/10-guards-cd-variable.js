"use strict";
// Guards and hooks — a cd target written through a variable the same command sets (1.65.1): `SP="…"; cd "$SP/x"` answers as the path
// written out does — silent with the guard off, asked at ask, refused at deny —; whatever is not certain still asks; Git Bash's
// `/c/…` is the drive's folder; and an ask made only because a folder could not be read never says the project's guard is at ask

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, S, tmp, hookIn, __dirname, require }) => {
  const js = JSON.stringify;
  const WIN = process.platform === "win32";
  const HOOK = path.join(__dirname, "..", "hooks", "approval-hook.js");
  const AH = require("../hooks/approval-hook.js");
  const HU = require("../hooks/hook-utils.js");
  const fwd = (p) => p.split(path.sep).join("/");
  // one folder (a blank in its name) holding a project at each level: the cd target decides
  const root = path.join(tmp, "cdvar root");
  const LEVELS = ["off", "ask", "deny"];
  for (const l of LEVELS) {
    fs.mkdirSync(path.join(root, l), { recursive: true });
    S.initProject(path.join(root, l), ["core"], "en", { approvalGuard: l });
    S.createFeature(path.join(root, l), "alpha", ["core"]);
  }
  const R = fwd(root), OFF = path.join(root, "off");
  const plain = path.join(tmp, "cdvar-plain"); // (the same with no blank in it: what a bare word may hold)
  for (const l of LEVELS) {
    fs.cpSync(path.join(root, l), path.join(plain, l), { recursive: true });
    fs.cpSync(path.join(root, l), path.join(root, "[id]", l), { recursive: true });
  }
  const B = fwd(plain);
  const drive = (p) => p.replace(/^([A-Za-z]):/, (m, d) => "/" + d.toLowerCase()); // Git Bash's spelling
  const APPROVE = "node cli/dev-spec.js approve alpha tasks --by X";
  const out = (command, tool) => AH.decide(js({ hook_event_name: "PreToolUse", cwd: OFF, tool_name: tool || "Bash", tool_input: { command } }));
  const decision = (command, tool) => { const r = out(command, tool); return r ? r.hookSpecificOutput.permissionDecision : "silent"; };
  const answers = (row, tool) => LEVELS.map((l) => decision(row(l), tool)).join(" ");

  // --- read: the three answers are the literal path's -------------------------------------------------------------------------------
  const READ = {
    literal: (l) => `cd "${R}/${l}" && ${APPROVE}`,
    joined: (l) => `SP="${R}"; cd "$SP/${l}" && ${APPROVE}`,
    whole: (l) => `SP="${R}/${l}"; cd "$SP" && ${APPROVE}`,
    lines: (l) => `# the scratch copy\nSP="${R}"\ncd "$SP/${l}"\n${APPROVE}`,
    andList: (l) => `SP="${R}" && cd "$SP/${l}" && ${APPROVE}`,
    single: (l) => `SP='${R}'; cd "\${SP}/${l}" && ${APPROVE}`,
    exported: (l) => `export SP="${R}"; cd "$SP/${l}" && ${APPROVE}`,
    exportLater: (l) => `SP="${R}"; export SP; cd "$SP/${l}" && ${APPROVE}`,
    several: (l) => `A=1 SP="${R}"; B=2; cd "$SP/${l}" && ${APPROVE}`,
    throughTwo: (l) => `SP="${R}"; S="$SP/${l}"; cd "$S" && ${APPROVE}`,
    quotedPart: (l) => `SP="${R}"; cd "$SP"/${l} && ${APPROVE}`,
    bare: (l) => `SP=${B}; cd $SP/${l} && ${APPROVE}`,
    orExit: (l) => `SP="${R}"; cd "$SP/${l}" || exit 1\n${APPROVE}`,
    chain: (l) => `SP="${R}"; cd "$SP" && cd ${l} && ${APPROVE}`,
    lastOfTwo: (l) => `SP="${R}/none"; SP="${R}"; cd "$SP/${l}" && ${APPROVE}`,
    sameList: (l) => `cd "${R}" && SP="${R}/${l}" && cd "$SP" && ${APPROVE}`,
    // past the first statements: the name is written nowhere else but as $SP
    later: (l) => `SP="${R}"; mkdir -p "$SP/${l}/x"; cd "$SP/${l}" && ${APPROVE}`,
    afterOutput: (l) => `SP="${R}"; N=$(ls "$SP" | wc -l); cd "$SP/${l}" && ${APPROVE}`,
    sameStatement: (l) => `SP="${R}/none"; SP="${R}" S="$SP/${l}"; cd "$S" && ${APPROVE}`, // (set left to right)
    afterApostrophe: (l) => `SP="${R}"; echo "it's here" # don't\ncd "$SP/${l}" && ${APPROVE}`,
    listThenMore: (l) => `SP="${R}" && mkdir -p "$SP/x" 2>&1 && cd "$SP/${l}" && ${APPROVE}`,
    brackets: (l) => `SP="${R}/[id]"; cd "$SP/${l}" && ${APPROVE}`, // (no wildcard between quotes, in Bash)
    afterHereText: (l) => `SP="${R}"; cat > "$SP/n.txt" <<'E' && true\nit's a note about "$SP"\nE\ncat <<-F >/dev/null\n\tone\n\tF\ncd "$SP/${l}" && ${APPROVE}`, // (a text that has ended)
    commandV: (l) => `SP="${R}"; command -v node; cd "$SP/${l}" && ${APPROVE}`,
    group: (l) => `SP="${R}"; (cd "$SP/${l}" && ${APPROVE})`,
    ...(WIN ? { gitBash: (l) => `SP="${drive(R)}"; cd "$SP/${l}" && ${APPROVE}`, gitBashLiteral: (l) => `cd "${drive(R)}/${l}" && ${APPROVE}` } : {}),
  };
  const PS = {
    psJoined: (l) => `$sp = "${R}"; Set-Location "$sp/${l}"; ${APPROVE}`,
    psSingle: (l) => `$sp = '${R}'\ncd "$SP/${l}"\n${APPROVE}`,
    psOption: (l) => `$sp = "${R}/${l}"; Set-Location -LiteralPath $sp; ${APPROVE}`,
  };
  const got = {};
  for (const [k, row] of Object.entries(READ)) got[k] = answers(row);
  for (const [k, row] of Object.entries(PS)) got[k] = answers(row, "PowerShell");
  const wrong = Object.entries(got).filter(([, v]) => v !== "silent ask deny");
  ok(!wrong.length, "1.65.1: a cd target through a variable the command itself sets answers as the path written out — silent with the guard off, asked at ask, refused at deny (" + Object.keys(got).length + " forms, Bash and PowerShell; wrong: " + js(wrong) + ")");

  // --- not certain: the folder read would be the one with the guard off, the shell may go elsewhere ----------------------------------
  const O = `${R}/off`, D = `${R}/deny`;
  const UNSURE = {
    unset: `cd "$D" && ${APPROVE}`,
    output: `D=$(cat where); cd "$D" && ${APPROVE}`,
    outputAfter: `D="${O}"; D=$(cat where); cd "$D" && ${APPROVE}`,
    condition: `D="${D}"; if true; then D="${O}"; fi; cd "$D" && ${APPROVE}`,
    or: `D="${D}"; true || D="${O}"; cd "$D" && ${APPROVE}`,
    afterAnd: `D="${D}"; false && D="${O}"; cd "$D" && ${APPROVE}`,
    afterFailedCd: `D="${D}"; cd /none && D="${O}"; cd "$D" && ${APPROVE}`,
    background: `D="${D}"; D="${O}" & cd "$D" && ${APPROVE}`,
    listInBackground: `D="${D}"; D="${O}" && true & cd "$D" && ${APPROVE}`, // (the & takes the whole list to another shell)
    pipe: `D="${D}"; D="${O}" | cat; cd "$D" && ${APPROVE}`,
    subshell: `D="${D}"; (D="${O}"); cd "$D" && ${APPROVE}`,
    prefix: `D="${D}"; D="${O}" cd "$D" && ${APPROVE}`,
    loop: `D="${O}"; for D in "${D}"; do cd "$D" && ${APPROVE}; done`,
    readBuiltin: `D="${O}"; read D < where; cd "$D" && ${APPROVE}`,
    printfV: `D="${O}"; printf -v D %s "${D}"; cd "$D" && ${APPROVE}`,
    unsetLater: `D="${O}"; unset D; cd "$D" && ${APPROVE}`,
    nameref: `D="${O}"; declare -n r=D; r="${D}"; cd "$D" && ${APPROVE}`,
    evalText: `D="${O}"; eval "$(cat env)"; cd "$D" && ${APPROVE}`,
    source: `D="${O}"; source ./env; cd "$D" && ${APPROVE}`,
    dot: `D="${O}"; . ./env; cd "$D" && ${APPROVE}`,
    dotThen: `D="${O}"; if test -f env; then . ./env; fi; cd "$D" && ${APPROVE}`,
    dotInLoop: `D="${O}"; for f in a b; do cd "$D" && ${APPROVE}; . ./env; done`,
    append: `D="${R}/"; D+=deny; cd "$D" && ${APPROVE}`,
    byDefault: `D="${O}"; cd "\${D:-x}" && ${APPROVE}`,
    cut: `D="${O}"; cd "\${D%off}deny" && ${APPROVE}`,
    subscript: `D="${O}"; cd "$D[1]" && ${APPROVE}`,
    modifier: `D="${O}/x"; cd "$D:h" && ${APPROVE}`,
    sameStatement: `D="${O}"; D="${D}" S="$D"; cd "$S" && ${APPROVE}`,
    sameExport: `D="${D}"; export D="${O}" S="$D"; cd "$S" && ${APPROVE}`, // (export's words are read before it sets any)
    failedPrefix: `D="${O}" E=1 true; cd "$D" && ${APPROVE}`,
    commandDot: `D="${O}"; command . ./env; cd "$D" && ${APPROVE}`,
    quotedAfterApostrophe: `D="${O}"; echo "it's"; bash -c 'cd "$D" && ${APPROVE}'`,
    lineEnd: `D="${O}"\r\ncd "$D"\r\n${APPROVE}`,
    literalDollar: `D="${O}"; cd '$D' && ${APPROVE}`,
    escaped: `D="${O}"; cd "\\$D" && ${APPROVE}`,
    split: `D="${O} x"; cd $D && ${APPROVE}`,
    bracketsBare: `D="${B}/[d]eny"; cd $D && ${APPROVE}`,
    glob: `D="${R}/d*"; cd $D && ${APPROVE}`,
    twoWords: `D="${O}"; cd "$D" "${D}" && ${APPROVE}`,
    home: `D=~/x; cd "$D" && ${APPROVE}`,
    quotedHome: `D="~/x"; cd "$D" && ${APPROVE}`, // (a folder named ~, not the home)
    shellsOwn: `PWD="${O}"; cd "$PWD" && ${APPROVE}`,
    cdpath: `CDPATH="${R}"; D=deny; cd "$D" && ${APPROVE}`,
    otherShell: `D="${O}"; bash -c 'cd "$D" && ${APPROVE}'`,
    hereText: `D="${O}"; bash <<'E'\ncd "$D" && ${APPROVE}\nE`,
    hereTextOpen: `D="${O}"; bash <<'E'\n E\ncd "$D" && ${APPROVE}\nE`,
    hereTextSets: `D="${O}"; cat > env.sh <<'E'\nD=x\nE\ncd "$D" && ${APPROVE}`,
    hereSameLine: `D="${O}"; bash <<'E' && cd "$D" && ${APPROVE}\nx\nE`,
    empty: `D=; cd "$D" && ${APPROVE}`,
    big: "A=" + "x".repeat(64) + "; " + Array.from({ length: 40 }, () => 'A="$A$A"').join("; ") + `; cd "$A" && ${APPROVE}`,
    ...(WIN ? { posixRoot: `D=/opt/x; cd "$D" && ${APPROVE}` } : {}),
  };
  const PS_UNSURE = {
    psUnset: `cd $d; ${APPROVE}`,
    psOutput: `$d = "${O}"; $d = Get-Content where; cd $d; ${APPROVE}`,
    psBlock: `$d = "${D}"; if ($false) { $d = "${O}" }; cd $d; ${APPROVE}`,
    psLater: `$d = "${O}"; Get-Content where -OutVariable d; cd $d; ${APPROVE}`,
    psChain: `$d = "${O}" && cd $d; ${APPROVE}`,
    psEnv: `$d = "${O}"; cd "$env:d"; ${APPROVE}`,
    psTwoWords: `$d = "${D}"; cd "$d"/../off; ${APPROVE}`, // (a string ends the argument there: /../off is another)
    psWildcard: `$d = "${R}/[d]eny"; cd "$d"; ${APPROVE}`,
    psProperty: `$d = "${O}"; cd $d.Parent; ${APPROVE}`,
    psTick: "$d = \"" + O + "`n\"; cd $d; " + APPROVE,
  };
  const loose = Object.entries(UNSURE).map(([k, c]) => [k, decision(c)]).concat(Object.entries(PS_UNSURE).map(([k, c]) => [k, decision(c, "PowerShell")])).filter(([, d]) => d !== "ask" && d !== "deny");
  ok(!loose.length, "1.65.1: a cd target whose value is not certain is never let through with the guard off in the folder read (" + (Object.keys(UNSURE).length + Object.keys(PS_UNSURE).length) + " forms; let through: " + js(loose) + ")");

  // --- the reader's own answer -------------------------------------------------------------------------------------------------------
  const cands = (command, ps) => HU.approvalProjects({ cwd: OFF, env: {}, command, ps });
  const known = cands(`SP="${R}"; cd "$SP/deny" && ls`), unknown = cands(`cd "$SP/deny" && ls`);
  all("1.65.1: approvalProjects reads the folder behind the variable as a candidate and is not `unplaced` for it; an unknown one still is (got " + js([known.map(fwd), known.unplaced, unknown.unplaced]) + ")", {
    candidate: known.some((d) => path.resolve(d) === path.join(root, "deny")),
    placed: known.unplaced === false, unplaced: unknown.unplaced === true,
    // `-C` keeps its reading: a variable there is a folder the hook can't place
    dashC: cands(`D="${R}/deny"; git -C "$D" status`).unplaced === true,
  });
  if (WIN) {
    const seen = (command, ps) => cands(command, ps).some((d) => path.resolve(d) === path.join(root, "deny"));
    all("1.65.1: Git Bash's /c/… in a Bash command is the drive's folder — a cd, git -C, --project, a .specs/ word —, and in PowerShell it is not", {
      cd: seen(`cd "${drive(R)}/deny" && ls`), dashC: seen(`git -C "${drive(R)}/deny" status`), project: seen(`dev-spec status --project "${drive(R)}/deny"`),
      word: seen(`cat "${drive(R)}/deny/.specs/roadmap.json"`), powershell: !seen(`cd "${drive(R)}/deny"`, true),
      root: cands("cd /c && ls").some((d) => /^c:\\$/i.test(d)),
    });
  }

  // --- its cost: each shape at the 64 KB the hook reads, doubled — never quadratic ----------------------------------------------------
  const cost = (make) => { const run = (n) => { const c = make(n); let best = Infinity; for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); cands(c); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; }; return Math.round(run(60 * 1024)); };
  const COST = {
    blankLines: cost((n) => 'A=1; x; cd "$A"' + "\n".repeat(n)), blanks: cost((n) => 'A=1; x; cd "$A"; ' + " ".repeat(n)), names: cost((n) => Array.from({ length: 900 }, (_, i) => "a" + i + "=1").join(" ") + "; x; cd " + Array.from({ length: 900 }, (_, i) => "$a" + i).join("") + "; echo " + "x ".repeat((n - 16000) / 2)),
    statements: cost((n) => "A=1;".repeat(n / 4) + 'cd "$A"'), quotes: cost((n) => 'A=1; x; echo "' + "\\\"'".repeat(n / 3) + '; cd "$A"'), values: cost((n) => 'A="' + "x".repeat(4000) + '";' + 'A="$A$A";'.repeat(n / 11) + 'cd "$A"'),
    hereTexts: cost((n) => 'A=1; x; ' + "<<E\n".repeat(n / 4) + '; cd "$A"'), hereClosed: cost((n) => 'A=1; x; ' + "<<E\nE\n".repeat(n / 6) + '; cd "$A"'),
    thens: cost((n) => 'A=1; x; ' + "then ".repeat(n / 5) + '; cd "$A"'), hashes: cost((n) => "# ".repeat(n / 2) + '\ncd "$A"'),
  };
  ok(Object.values(COST).every((t) => t < 250), "1.65.1: reading a cd's variable costs no more than its text at the 64 KB bound (ms: " + js(COST) + ")");

  // --- the question says what it is about ---------------------------------------------------------------------------------------------
  const reason = (r) => (r && r.hookSpecificOutput ? r.hookSpecificOutput.permissionDecisionReason : "");
  const texts = {};
  for (const lang of ["en", "pt", "es"]) {
    const p = path.join(tmp, "cdvar-" + lang);
    S.initProject(p, ["core"], lang, { approvalGuard: "off" });
    S.createFeature(p, "alpha", ["core"]);
    const r = hookIn(HOOK, { input: js({ session_id: "cdv", hook_event_name: "PreToolUse", cwd: p, tool_name: "Bash", tool_input: { command: `cd "$D" && ${APPROVE}` } }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: p, SPEC_PROJECT_DIR: "" }, cwd: p });
    try { texts[lang] = reason(JSON.parse(r.stdout)); } catch { texts[lang] = "unparsed " + r.stdout; }
  }
  const atAsk = reason(out(`cd "${R}/ask" && ${APPROVE}`));
  all("1.65.1: an ask made only because a folder could not be read says the guard is off and that the full path avoids it — never `meta.approvalGuard: ask`, which stays the text of a project at ask (got " + js(texts) + ")", {
    en: /guard is off/.test(texts.en) && /full path/.test(texts.en), pt: /guarda está desligado/.test(texts.pt) && /caminho completo/.test(texts.pt),
    es: /guardia está desactivad/.test(texts.es) && /ruta completa/.test(texts.es),
    never: Object.values(texts).every((t) => !/meta\.approvalGuard/.test(t)), atAsk: /meta\.approvalGuard: ask/.test(atAsk) && !/guard is off/.test(atAsk),
  });
};
