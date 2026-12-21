"use strict";

/**
 * dev-spec-driven engine — does a PowerShell command only read (1.58)? `onlyReads(text)`: true where the WHOLE text is of a small part of the
 * language, read here from its first character to its last, and every step of it is on a closed list: cmdlets that list, read, filter, format or
 * print, their parameters by name, git's reading subcommands, a text's own methods. The approval guard asks nothing of such a command for
 * naming .specs/ (approval.js); anything else — a shape not read here above all — keeps the question it had.
 *
 * It is a parser of its own, not the guard's lexer (shell-lex.js): that one reads all a shell may say and leaves a step it splits otherwise than
 * PowerShell does, which is no harm where a step is looked for, and a hole where every step must be known (reviews 1 and 2: nineteen ways through).
 * Here a character no rule takes is a no. mcp/tests/fixtures/ps-reads.json holds both sides; scripts/ps-reads-check.ps1 compares it with PowerShell's parser.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js. Needs no other engine module.
 */
function __link() { /* nothing of the engine's */ }

const set = (t) => new Set(t.split(" "));
// (none of them writes a file, whatever it is given; a name that is a program on Linux and macOS is there only where that program can't write either —
// `sort` apart, below)
const CMDLETS = set("get-childitem gci ls dir get-content gc cat type get-item gi test-path resolve-path join-path split-path select-string sls select-object select sort-object group-object group measure-object measure "
  + "format-table ft format-list fl out-string out-host out-null write-output echo write-host convertfrom-json convertto-json convertfrom-csv convertto-csv get-date get-location pwd set-location cd push-location pop-location get-filehash compare-object");
const BLOCKS = set("foreach-object foreach %"), FILTERS = set("where-object where ?"), ELSEWHERE = set("sort");
const PARAMS = set("path literalpath filter include exclude recurse force file directory depth name raw encoding totalcount tail head first last skip index property expandproperty excludeproperty unique pattern allmatches simplematch casesensitive "
  + "quiet notmatch list context descending autosize wrap width stream inputobject erroraction ea childpath additionalchildpath pathtype sum average maximum minimum line word character compress asarray groupby hidetableheaders attributes hidden "
  + "readonly system noelement algorithm leaf parent leafbase extension delimiter header notypeinformation nonewline foregroundcolor format referenceobject differenceobject includeequal excludedifferent separator noenumerate");
const COMPARES = set("eq ne gt lt ge le like notlike match notmatch contains notcontains in notin ceq cne cgt clt cge cle clike cnotlike cmatch cnotmatch ccontains cnotcontains ieq ine ilike inotlike imatch inotmatch");
const OPERATORS = set("replace creplace ireplace split csplit isplit join f and or xor band bor bxor shl shr");
// (a file's own Replace writes another one; a text's does not: taken behind a text alone — TEXT_OF — and where no table may give a text's name to a file)
const METHODS = set("substring indexof lastindexof tostring trim trimstart trimend split startswith endswith contains tolower toupper padleft padright getstring getbytes"), TEXT_OF = set("fullname name basename directoryname extension path line");
const TYPES = /^(?:System\.)?(?:string|int|int32|int64|long|double|decimal|bool|char|byte|datetime|timespan|guid|regex|pscustomobject)$/i; // (a cast runs a constructor: none of a thing that opens a file)
const STATICS = /^(?:System\.)?(?:IO\.File::(?:ReadAllText|ReadAllLines|ReadAllBytes|ReadLines|Exists)|IO\.Directory::Exists|IO\.Path::(?:GetFileName|GetFileNameWithoutExtension|GetExtension|GetDirectoryName|GetFullPath|GetRelativePath|Combine)|Math::\w+|Convert::\w+|BitConverter::\w+|String::(?:Join|Format|IsNullOrEmpty|IsNullOrWhiteSpace)|Text\.Encoding::\w+)$/i;
const GIT_READS = set("show log diff status ls-files ls-tree cat-file rev-parse rev-list blame describe shortlog merge-base check-ignore name-rev");
const GIT_OPTIONS = /^-(?:-(?:oneline|stat|shortstat|numstat|name-only|name-status|no-color|no-pager|cached|staged|all|short|porcelain|follow|reverse|graph|decorate|abbrev-ref|abbrev-commit|show-toplevel|verify|quiet|no-patch|patch|merges|no-merges|first-parent|exit-code|count|left-right|word-diff|(?:format|pretty|since|until|after|before|author|max-count|diff-filter|unified|skip|abbrev)=.*)|\d+|[npstrezbqw]|[nU]\d+)$/s;
const DEEP = 24;

// One rule a function, each from `i` on; a rule that does not take what stands there throws NO. Nothing is read twice.
const NO = {};
function reader(text) {
  let i = 0, deep = 0, table = false, replaced = false;
  const no = () => { throw NO; };
  const at = (re) => { re.lastIndex = i; const m = re.exec(text); if (m) i = re.lastIndex; return m; }; // (sticky)
  const sees = (re) => { re.lastIndex = i; return re.test(text); };
  const within = (fn) => { if (++deep > DEEP) no(); const r = fn(); deep--; return r; };
  // (blanks; with lines: the line ends too, and a comment, which runs to the line's end — a lone CR ends a line for PowerShell: no blank here)
  const gap = () => at(/[ \t]*/y), gaps = () => { while (at(/[ \t]+|\r?\n|(?<=^|[\s;{}()])#[^\r\n]*/y)); };
  const close = (c) => { gaps(); if (text[i] !== c) no(); i++; };

  // a string: no line end but LF and CRLF, no quote of another alphabet (PowerShell ends a string at them), no here-string → its text, with a mark where a value stands
  function string() {
    const s = at(/'((?:[^'\r\u2018-\u201f]|''|\r\n)*)'(?!')/y);
    if (s) return s[1];
    if (!at(/"/y)) no();
    let out = "";
    for (;;) {
      const m = at(/(?:[^"$`\r\u2018-\u201f]|""|\r\n|`[ntr0"$`])+/y);
      if (m) out += m[0];
      else if (at(/\$\(/y)) { within(() => statements(")")); out += "\0"; }
      else if (at(/\$(?![({$?^])(?:[A-Za-z_]\w*)?|\$[?^](?!\()|\$\{\w+\}/y)) out += "\0";
      else if (at(/"/y)) return out;
      else no();
    }
  }
  // a list between a ( … ) or a [ … ], a comma between
  const list = (c) => { gaps(); if (text[i] === c) { i++; return; } within(() => { do { gaps(); expression(true); gaps(); } while (at(/,/y)); }); close(c); };
  // what stands behind a value, glued to it: a property, a method of the list, an element → was: the last name
  function behind(name) {
    for (let was = name; ;) {
      if (at(/\[/y)) { list("]"); was = ""; } else {
        const m = at(/\.([A-Za-z_]\w*)/y);
        if (!m) return;
        const n = m[1].toLowerCase();
        if (text[i] === "(") {
          if (n === "replace" ? !(was === "'" || TEXT_OF.has(was)) : !METHODS.has(n)) no();
          if (n === "replace") replaced = true;
          i++; list(")"); was = "";
        } else was = n;
      }
    }
  }
  // a type: a cast, with the value it is for → true; a member of the list's → false
  function type() {
    const m = at(/\[([A-Za-z][\w.]*)(\[\])?\]/y);
    if (!m) no();
    const s = at(/::([A-Za-z]\w*)/y);
    if (!s) { if (!TYPES.test(m[1])) no(); gap(); return true; }
    if (m[2] || !STATICS.test(m[1] + "::" + s[1])) no();
    if (at(/\(/y)) list(")");
    behind("");
    return false;
  }
  function value() {
    for (;;) { // (signs and casts before it)
      if (at(/(?:!(?=[ \t$(])|-not(?![\w-])|-(?:c|i)?(?:join|split)(?![\w-])|[-+](?=[\d$(]))[ \t]*/iy)) continue;
      if (text[i] === "[") { if (type()) continue; return; }
      break;
    }
    const c = text[i];
    if (c === "'" || c === '"') { string(); return behind("'"); }
    if (at(/0x[\da-f]+(?![\w.[])|\d+(?:\.\d+)?(?:[kmgt]b|l|d)?(?![\w[]|\.(?!\.))/iy)) return behind("");
    if (at(/\$(?:env:)?[A-Za-z_]\w*(?![\w:])/iy)) { if (at(/\+\+|--/y)) return undefined; return behind(""); }
    if (at(/\(/y)) { gaps(); within(() => pipeline()); close(")"); return behind(""); }
    if (at(/[$@]\(/y)) { within(() => statements(")")); return behind(""); }
    if (at(/@\{/y)) { table = true; within(() => entries()); return undefined; }
    if (at(/\{/y)) { within(() => statements("}")); return undefined; }
    return no();
  }
  function entries() {
    for (;;) {
      gaps(); while (at(/;/y)) gaps();
      if (at(/\}/y)) return;
      if (!at(/[A-Za-z_]\w*/y)) string();
      gap(); if (!at(/=/y)) no();
      gaps(); pipeline(); gap();
      if (!sees(/[;}\n]|\r\n/y)) no();
    }
  }
  // values and the operators between them (inList: a comma ends it)
  function expression(inList) {
    for (;;) {
      value(); gap();
      const m = at(/-([A-Za-z]+)(?![\w-])/y);
      if (m) { const n = m[1].toLowerCase(); if (!COMPARES.has(n) && !OPERATORS.has(n)) no(); } else if (!at(inList ? /\.\.|[-+*\/%](?![-+*\/%=])/y : /\.\.|[-+*\/%](?![-+*\/%=])|,/y)) return;
      gaps();
    }
  }
  // a word of a command's → its text ("\0": a value in it), null where none stands here. plain: for a program, which takes its options from any word of it —
  // no value, no group, nothing Windows PowerShell hands on in parts (a `"` in it, a `\` at its end)
  const END = /[\s;|,)}]|$/y;
  function word(plain) {
    const c = text[i];
    if (c === "'" || c === '"') { const t = string(); if (!sees(END) || (plain && /[\0"]|\\$/.test(t))) no(); return t; }
    if ((c === "$" && sees(/\$(?:env:)?[A-Za-z_]\w*(?:[.[,\s;|)}]|$)|\$\(/iy)) || c === "(" || c === "{" || sees(/@[({]/y)) { if (plain) no(); value(); if (!sees(END)) no(); return "\0"; }
    const m = at(/(?:[\w.\\\/*?:~+=%^\u00c0-\u024f-]|\$[A-Za-z_]\w*(?![\w:.[(]))+/y);
    if (m && (!sees(END) || (plain && m[0].includes("$")))) no();
    return m ? m[0].replace(/\$\w+/g, "\0") : null;
  }
  const REDIRECTS = /(?:[2*]?>[ \t]*\$null|2>&1)(?=[\s;|)}]|$)/iy;
  const STOPS = /[;|)}]|\r?\n|(?<=[ \t])#|$/y;
  function command() {
    const m = at(/[A-Za-z][\w-]*(?=[\s;|)}{(]|$)|[%?](?=[ \t{])/y);
    if (!m) no();
    const name = m[0].toLowerCase();
    if (name === "git") return git();
    const block = BLOCKS.has(name), filter = FILTERS.has(name), strict = ELSEWHERE.has(name);
    if (!block && !filter && !strict && !CMDLETS.has(name)) no();
    for (let blocks = 0, words = 0; ;) {
      gap();
      if (sees(STOPS)) { if (block && !blocks) no(); return; }
      if (at(REDIRECTS)) continue;
      if (text[i] === "{") { if (strict && text[i + 1] !== " ") no(); value(); if (!sees(END)) no(); blocks++; continue; }
      const p = at(/-([A-Za-z]+)(?=[\s;|)}]|$)/y);
      if (p) { const n = p[1].toLowerCase(); if (block ? !/^(?:begin|process|end)$/.test(n) : filter && words ? !COMPARES.has(n) : !PARAMS.has(n)) no(); continue; }
      if (block) no();
      do { gaps(); if (text[i] === "-") no(); const w = word(strict); if (w === null || (strict && w[0] === "-") || (filter && !words && w.includes("\0"))) no(); words++; gap(); } while (at(/,/y));
    }
  }
  function git() {
    for (;;) { gap(); if (at(/--no-pager(?=[ \t])/y)) continue; if (!at(/-C(?=[ \t])/y)) break; gap(); if (text[i] === "-" || !word(true)) no(); }
    const sub = at(/[a-z][a-z-]*(?=[\s;|)}]|$)/y);
    if (!sub || !GIT_READS.has(sub[0])) no();
    for (let paths = false; ;) {
      gap();
      if (sees(STOPS)) return;
      if (at(REDIRECTS)) continue;
      const w = word(!paths);
      if (w === null || w.startsWith("--%")) no();
      if (w === "--") paths = true;
      else if (!paths && !(w[0] === "-" ? GIT_OPTIONS : /^[\w.\/:^]/).test(w)) no();
    }
  }
  function pipeline() {
    if (sees(/[A-Za-z%?]/y)) command(); else expression(false);
    gap();
    while (at(/\|(?!\|)/y)) { gaps(); command(); gap(); }
    at(REDIRECTS); gap();
  }
  function block() { gaps(); if (!at(/\{/y)) no(); within(() => statements("}")); }
  const given = () => { const m = at(/\$([A-Za-z_]\w*)(?![\w:])/y); if (!m || /^(?:PS|ExecutionContext$)/i.test(m[1])) no(); };
  function statement() {
    const k = at(/(?:if|while)(?=[ \t(])/iy);
    if (k) {
      const head = () => { gap(); if (!at(/\(/y)) no(); gaps(); within(() => pipeline()); close(")"); block(); };
      head();
      if (/^if$/i.test(k[0])) for (;;) { const was = i; gaps(); if (at(/elseif(?=[ \t(])/iy)) { head(); continue; } if (at(/else(?=[\s{])/iy)) { block(); return true; } i = was; return true; }
      return true;
    }
    if (at(/foreach[ \t]*\(/iy)) { gaps(); given(); if (!at(/[ \t]+in[ \t]+/iy)) no(); within(() => pipeline()); close(")"); block(); return true; }
    if (at(/for[ \t]*\(/iy)) { gaps(); simple(); close(";"); gaps(); pipeline(); close(";"); gaps(); simple(); close(")"); block(); return true; }
    if (at(/(?:continue|break)(?=[\s;}]|$)/iy)) return false;
    simple();
    return false;
  }
  function simple() {
    if (sees(/\$[A-Za-z_]\w*[ \t]*[-+*\/%]?=/y)) { given(); gap(); at(/[-+*\/%]?=/y); gaps(); }
    pipeline();
  }
  // (a statement with a block ends at its brace; any other at a `;`, a line's end, or what closes it)
  function statements(c) {
    for (;;) {
      gaps(); while (at(/;/y)) gaps();
      if (i >= text.length) { if (c) no(); return; }
      if (c && text[i] === c) { i++; return; }
      const braced = statement();
      gap();
      if (!braced && !sees(/[;\n]|\r\n|(?<=[ \t])#|$/y) && !(c && text[i] === c)) no();
    }
  }
  statements("");
  return !(replaced && table);
}
function onlyReads(text, mode) {
  if (mode !== "ps") return false;
  if (psPlain(String(text)).length) return false; // (a string's `$( … )` PowerShell ends by its count, not where this reader would: another text than the one read here)
  try { return reader(String(text)); } catch (e) { if (e === NO) return false; throw e; }
}

// ---- A PowerShell text in plain spelling
// The approval guard's lexer (shell-lex.js) reads PowerShell in one pass, for what people write. PowerShell itself ends a string at a quote of another alphabet, a
// comment at a lone CR, a `$( … )` in a string by counting parentheses whatever quotes they stand in, and takes `$$` and `${…}` for names. Where a text hangs on one
// of these, this gives it written so that both read it alike, and the guard reads that one too (shellApprovalActions): the two answers together, never one for the other.
// glued: whether a `#` (1) and a `<#` (2) right behind a word start a comment — they do behind a value, not in a command's word: the caller asks for each.
const DQ = /["\u201c-\u201e]/, SQ = /['\u2018-\u201b]/, ANY_QUOTE = /[\u2018-\u201e]/, NEW = /[\r\n]/;
const BACKTICK = "`", RE_OWN_ESCAPE = /[`"\u201c-\u201e](["\u201c-\u201e])/g, PLAIN_DEEP = 32;
// the `)` a string's `$(` (its text from i on) ends at for PowerShell: counted, no quote looked at → the index behind it, -1: none
const NOTHING = "(?:['\u2018-\u201b]{2}|[\"\u201c-\u201e]{2}|`(?=[-%]))*", RE_VERBATIM = new RegExp(NOTHING + "-" + NOTHING + "-" + NOTHING + "%" + NOTHING + "(?=[\\s\u0085;|&(){},]|$)", "y"); // (however `--%` is spelled)
function countedEnd(t, i) { for (let n = 1; i < t.length; i++) { if (t[i] === "(") n++; else if (t[i] === ")" && !--n) return i + 1; } return -1; }
function plainPs(text, glued, deep = 0, sub = false) {
  let out = "", i = 0, paren = 0, has = false, odd = false, bare = -1; // (bare: an `@` no back-tick escapes ends there)
  const own = []; // (of each ( open: a `$(`?)
  const verb = () => { RE_VERBATIM.lastIndex = i; return RE_VERBATIM.exec(text); };
  // a name in braces at i (`${`): its text as a name the lexer reads
  const braced = () => { let k = i + 2; while (k < text.length && text[k] !== "}") k += text[k] === BACKTICK ? 2 : 1; const name = text.slice(i + 2, k); i = Math.min(k + 1, text.length); if (/^[\w:?]*$/.test(name)) return "${" + name + "}"; odd = true; return "${" + name.replace(/[^\w:]/g, "_") + "}"; };
  // a `$( … )` in a string or a here-string at i: what it runs, read by itself (a string's own escapes taken off first), and the string goes on where the count ends
  const inner = (here) => {
    const e = countedEnd(text, i + 2);
    if (e < 0 || deep >= PLAIN_DEEP) { odd = true; const rest = text.slice(i); i = text.length; return rest; }
    const raw = text.slice(i + 2, e), own = here ? raw : raw.replace(RE_OWN_ESCAPE, (m, q) => q), r = plainPs(own, glued, deep + 1, true);
    if (own !== raw || r.odd || !r.closed || r.end !== own.length) odd = true;
    i = e;
    return "$(" + r.out + ")";
  };
  // the inside of an expandable text, up to what ends() says stands at i
  const expandable = (ends, here) => {
    let o = "";
    while (i < text.length && !ends()) {
      const c = text[i], n = text[i + 1];
      if (c === BACKTICK && n !== undefined) { o += c + n; i += 2; }
      else if (c === "$" && n === "(") o += inner(here);
      else if (c === "$" && n === "{") o += braced();
      else if (c === "$" && n !== undefined && "$?^".includes(n)) { o += c + n; i += 2; if (text[i] === "(") { o += BACKTICK; odd = true; } }
      else if (!here && DQ.test(c)) { o += '""'; i += 2; if (c !== '"' || n !== '"') odd = true; } // (doubled: ends() has seen to it)
      else { o += c; i++; }
    }
    return o;
  };
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (c === "@" && !has && n !== undefined && (DQ.test(n) || SQ.test(n))) { // a here-string
      const head = /^[ \t]*(?:\r\n|\n|\r)/.exec(text.slice(i + 2, i + 130)), two = DQ.test(n), q = two ? '"' : "'";
      if (head) {
        i += 2 + head[0].length;
        const from = i, shut = () => { const m = /^(?:\r\n|\n|\r)/.exec(text.slice(i, i + 2)), k = m ? i + m[0].length : i === from ? i : -1; return k >= 0 && (two ? DQ : SQ).test(text[k] || "") && text[k + 1] === "@" ? k : -1; };
        let body = "";
        if (two) body = expandable(() => shut() >= 0, true); else while (i < text.length && shut() < 0) body += text[i++];
        const k = shut();
        if (n !== q || /\r$/.test(head[0]) || (k >= 0 && (text[k] !== q || text[k - 1] === "\r")) || /\n["']@/.test(body)) odd = true;
        out += "@" + q + "\n" + body.replace(/\n(?=["']@)/g, "\n ") + "\n" + q + "@";
        i = k >= 0 ? k + 2 : text.length;
        has = true;
        continue;
      }
    }
    if (!has && /[-`'"\u2018-\u201e]/.test(c) && verb()) { // `--%`: the rest of the line as it stands, up to a pipe outside a "…"
      if (verb()[0] !== "--%") odd = true;
      i += verb()[0].length - 3;
      let k = i + 3, q = false;
      for (; k < text.length && !NEW.test(text[k]); k++) { if (DQ.test(text[k])) q = !q; else if (!q && (text[k] === "|" || (text[k] === "&" && text[k + 1] === "&"))) break; }
      if ((text[k] === "\r" && text[k + 1] !== "\n") || text[k] === "&" || /[\u201c-\u201e]/.test(text.slice(i, k))) odd = true;
      if (/[^ \t\r\n|]/.test(text[i + 3] || " ") || /\S$/.test(out)) odd = true;
      out += " --% " + text.slice(i + 3, k).replace(/[\u201c-\u201e]/g, '"') + (text[k] === "&" ? "\n" : ""); i = k; has = false;
    } else if (SQ.test(c)) {
      let o = "";
      for (i++; i < text.length; i++) { if (SQ.test(text[i])) { if (!SQ.test(text[i + 1] || "")) break; if (text[i] !== "'" || text[i + 1] !== "'") odd = true; o += "''"; i++; } else o += text[i]; }
      if (c !== "'" || text[i] !== "'") odd = true;
      if (has && bare === out.length) { out = out.slice(0, -1) + BACKTICK + "@"; odd = true; }
      out += "'" + o + "'"; i++; has = true;
    } else if (DQ.test(c)) {
      i++;
      const o = expandable(() => DQ.test(text[i]) && !DQ.test(text[i + 1] || ""), false);
      if (c !== '"' || text[i] !== '"') odd = true;
      if (has && bare === out.length) { out = out.slice(0, -1) + BACKTICK + "@"; odd = true; }
      out += '"' + o + '"'; i++; has = true;
    } else if (c === BACKTICK) {
      if (n === undefined) { i++; continue; }
      const line = NEW.test(n);
      out += c + (line ? "\n" : n); i += n === "\r" && text[i + 2] === "\n" ? 3 : 2; if (n === "\r" && text[i - 1] !== "\n") odd = true; if (!line) has = true;
    } else if (c === "$" && n === "{") { out += braced(); has = true; }
    else if (c === "$" && n === "(" && has && !(glued & 1)) out += inner(false); // (in a command's word: counted, as in a string)
    else if (c === "$" && n !== undefined && "$?^".includes(n)) { out += c + n; i += 2; has = true; }
    else if (c === "#" && (!has || glued & 1)) { // a comment, to the line's end
      let k = i;
      while (k < text.length && !NEW.test(text[k])) k++;
      if (has || /[^\s;|&(){}<>]/.test(text[i - 1] || " ") || (text[k] === "\r" && text[k + 1] !== "\n")) odd = true;
      i = k; has = false;
    } else if (c === "<" && n === "#") {
      if (has && !(glued & 2)) { out += BACKTICK + "<" + BACKTICK + "#"; odd = true; i += 2; continue; }
      const k = text.indexOf("#>", i + 2);
      i = k < 0 ? text.length : k + 2; out += " "; has = false;
    } else if (c === "#") { // (in a word)
      if (/[\s;|&(){}<>]/.test(text[i - 1])) odd = true;
      out += BACKTICK + c; i++;
    } else {
      if (c === ")" && sub && !paren) return { out, end: i + 1, odd, closed: true };
      if (c === "(") { paren++; own.push(text[i - 1] === "$"); } else if (c === ")" && paren) paren--;
      if (c === "\r" && n !== "\n") out += "\n"; else out += c;
      if (c === "@") bare = out.length;
      has = /[<>]/.test(c) ? has && !(glued & 1) : c === ")" ? !!own.pop() && !(glued & 1) : c === "]" ? !(glued & 1) : !/[\s;|&(){},\u0085]/.test(c); i++;
    }
  }
  return { out, end: i, odd, closed: false };
}
// → the plain texts that differ from the text as it stands (none: the lexer reads it as PowerShell does)
const RE_MAY_DIFFER = /[\u2018-\u201e]|\r(?!\n)|(?:\S|`\r?\n[ \t]*)(?:#|<#|@["'])|\$[$?^({]|--%/;
let plainOf = null, plains = []; // (the last text asked about: each pass of a decision reads it anew)
// (review 6) what one PowerShell decodes and the other does not — the lexer reads PowerShell 7's escapes: 5.1 knows no `e (it is an `e`:
// `node "cli\d`ev-spec.js"` runs the CLI there), 7 alone decodes `u{…}` (`"appro`u{76}e"`) —, and a dot-source of a program (`. xcopy …`,
// `. sort.exe /o …`: PowerShell runs it as `&` does, where the lexer kept the `.` as the program): each a text of its own, read beside the text
const RE_PS_VERSIONED = /`[eu]|(?:^|[;\n{(|])[ \t]*\.[ \t]+\S/;
function psVersions(text) {
  if (!RE_PS_VERSIONED.test(text)) return [];
  const out = [];
  const e51 = text.replace(/(^|[^`])((?:``)*)`e/g, (m, a, b) => a + b + "e");
  const u7 = text.replace(/(^|[^`])((?:``)*)`u\{([0-9a-fA-F]{1,6})\}/g, (m, a, b, h) => a + b + (parseInt(h, 16) <= 0x10ffff ? String.fromCodePoint(parseInt(h, 16)) : ""));
  const dot = text.replace(/(^|[;\n{(|])([ \t]*)\.([ \t]+)(?=\S)/g, (m, a, b, c) => a + b + "&" + c);
  for (const t of [e51, u7, dot]) if (t !== text && !out.includes(t)) out.push(t);
  return out;
}
function psPlain(text) {
  const vers = psVersions(text);
  if (!vers.length && !RE_MAY_DIFFER.test(text)) return [];
  if (plainOf === text) return plains;
  const got = new Set(vers);
  for (const t of [text, ...vers]) {
    if (!RE_MAY_DIFFER.test(t)) continue;
    for (const glued of [0, 1, 2, 3]) { const r = plainPs(t, glued); if (r.odd && r.out !== text) got.add(r.out); }
  }
  plainOf = text;
  return (plains = [...got]);
}

module.exports = { onlyReads, psPlain, __link };
