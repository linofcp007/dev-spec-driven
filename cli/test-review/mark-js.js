"use strict";

/**
 * Marks a JS / TS file (or a .svelte / .vue one) of the test review's copy, so that one place of it can be broken while one test runs:
 *   fn · inner  a function asks `__dsp(id)` first and returns at once when the answer is yes ("inner": it has no name)
 *   answer      what a function with a name returns, changed: true for false, one more, one item less
 *   if          the condition of an `if`, a `? :`, a JSX `{x && …}`, a Svelte `{#if x}` or of an attribute that is on or off, turned round
 *   value       a comparison turned round, a number (not 0 or 1) one higher: what tells apart two tests that notice the same functions
 *   seen        never broken: it has no safe empty answer · path: never broken: a `case`, a `catch`, the other side of `??` `||` `&&` was
 *               reached · file: the module was loaded
 * What a condition and an answer were (yes, no) is written too: two tests are the same only when they take the same way (plan.js).
 * A line stays a line, so what a test or an error says of a place is still true (a TypeScript file gets one more, its first). The parser is the project's own TypeScript
 * (dev-spec has no dependency); a file it can't read whole is left as it is, and a Vue template too: it sees no global.
 */

// Jest runs the code in a context of its own, whose `process` is a copy: either way to the probe serves
const ASK = (id) => `(globalThis.__dsp||globalThis.process?.__dsp)?.(${id},globalThis)`;
const GIVE = (name) => `(globalThis.${name}||globalThis.process?.${name}||((i,v)=>v))`;
const RE_PARTS = /\.(?:svelte|vue)$/;
const ON_OFF = "disabled|hidden|checked|open|required|read[oO]nly|multiple|inert|selected|aria-(?:disabled|hidden|checked|pressed|expanded|selected|busy|invalid|required|modal)";
const RE_ON_OFF = new RegExp("^(?:" + ON_OFF + ")$");
const RE_MARKUP = new RegExp("\\{(?:#if|:else\\s+if)\\s+|\\s(?:(" + ON_OFF + "|class:[\\w-]+)|[\\w:|-]+)=\\{", "g");

// Where the expression that starts at i ends: its closing brace, strings and templates read → the brace's place | -1.
function braceEnd(text, i) {
  for (let deep = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") { for (i++; i < text.length && text[i] !== c; i++) if (text[i] === "\\") i++; } else if (c === "`") {
      for (i++; i < text.length && text[i] !== "`"; i++) { if (text[i] === "\\") i++; else if (text[i] === "$" && text[i + 1] === "{") i = braceEnd(text, i + 2); if (i < 0) return -1; }
    } else if (c === "{") deep++;
    else if (c === "}" && deep-- === 0) return i;
  }
  return -1;
}

// The parts of a file that hold code → [{ at, text, ts, jsx, part, markup, turns }] — turns: the whole expression is a condition
function codeParts(file, text) {
  if (!RE_PARTS.test(file)) return [{ at: 0, text, ts: /\.[cm]?tsx?$/.test(file), jsx: /x$/.test(file) || /\.[cm]?js$/.test(file) }];
  const out = [], re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
  let ts = false;
  for (let m; (m = re.exec(text));) { ts = ts || /lang=["']ts/.test(m[1]); out.push({ at: m.index + m[0].indexOf(">", 7) + 1, text: m[2], ts: /lang=["']ts/.test(m[1]), jsx: false, part: true }); }
  if (!/\.svelte$/.test(file)) return out;
  const markup = text.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!-{2}[\s\S]*?-{2}>/g, (s) => s.replace(/[^\n]/g, " "));
  for (const m of markup.matchAll(RE_MARKUP)) {
    const at = m.index + m[0].length, end = braceEnd(markup, at);
    if (end > at) out.push({ at, text: markup.slice(at, end), ts, jsx: false, part: true, markup: true, turns: m[0][0] === "{" || !!m[1] });
  }
  return out;
}

// ts: the project's `typescript` · next(): a new id → { text, places } | null (not read)
function markJs(ts, file, text, next) {
  const places = [], edits = [], K = ts.SyntaxKind; // edits: [position, text, closes]
  const COMPARES = new Set([K.EqualsEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsToken, K.ExclamationEqualsEqualsToken, K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken, K.InstanceOfKeyword, K.InKeyword]);
  const joins = (n) => ts.isBinaryExpression(n) && (n.operatorToken.kind === K.AmpersandAmpersandToken || n.operatorToken.kind === K.BarBarToken);
  const compares = (n) => ts.isBinaryExpression(n) && COMPARES.has(n.operatorToken.kind);
  for (const p of codeParts(file, text)) {
    const kind = p.ts ? (p.jsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : ts.ScriptKind.JSX;
    const sf = ts.createSourceFile("x" + (p.ts ? (p.jsx ? ".tsx" : ".ts") : ".jsx"), p.markup ? "(" + p.text + ")" : p.text, ts.ScriptTarget.Latest, true, kind);
    if ((sf.parseDiagnostics || []).length) { if (p.markup) continue; return null; }
    const base = p.markup ? p.at - 1 : p.at;
    const line = (pos) => text.slice(0, base + pos).split("\n").length;
    const start = (n) => n.getStart(sf);
    const nameOf = (n) => {
      const inClass = n.parent && ts.isClassLike(n.parent) && n.parent.name ? n.parent.name.getText(sf) + "." : "";
      if (n.name && n.name.getText) return inClass + n.name.getText(sf);
      if (ts.isConstructorDeclaration(n)) return (inClass || "class.") + "constructor";
      let q = n.parent; // const save = useCallback(() => …) · { save: () => … }
      while (q && (ts.isParenthesizedExpression(q) || ts.isCallExpression(q) || ts.isAsExpression(q))) q = q.parent;
      return q && (ts.isVariableDeclaration(q) || ts.isPropertyAssignment(q) || ts.isPropertyDeclaration(q)) && q.name ? q.name.getText(sf) : "";
    };
    const place = (what, n, name) => { const id = next(); places.push({ id, kind: what, name, line: line(start(n)) }); return id; };
    const around = (n, before, after) => { edits.push([base + start(n), before, false], [base + n.end, after, true]); };
    const turned = (n, what, own) => around(n, `${GIVE("__dspIf")}(${place(what, n, own)},(`, "),globalThis)");
    const reached = (n, own) => around(n, `(${ASK(place("path", n, own))},(`, "))");
    // what a function answers: an element, an object or a function is no plain value to change
    const changes = (e) => !(ts.isObjectLiteralExpression(e) || ts.isFunctionLike(e) || ts.isNewExpression(e) || ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e));
    const answers = (f, own) => {
      let id = 0;
      const one = (e) => {
        if (!e || !changes(e)) return;
        id = id || place("answer", f, own);
        around(e, `${GIVE("__dspOut")}(${id},(`, "),globalThis)");
      };
      const find = (n) => { if (ts.isReturnStatement(n)) one(n.expression && bare(n.expression)); else if (!ts.isFunctionLike(n) && !ts.isClassLike(n)) ts.forEachChild(n, find); };
      if (ts.isBlock(f.body)) ts.forEachChild(f.body, find); else one(bare(f.body));
    };
    const bare = (n) => { while (ts.isParenthesizedExpression(n)) n = n.expression; return n; };
    // `a && !b` in a condition: each side alone (a comparison is marked where it is found)
    const sided = new Set();
    const sides = (n, own) => { n = bare(n); if (joins(n)) sided.add(n); if (joins(n)) for (const s of [n.left, n.right]) { if (!joins(bare(s)) && !compares(bare(s))) turned(s, "value", own); sides(s, own); } };
    const visit = (n, owner, inside) => {
      if (ts.isEnumDeclaration(n) || (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n))) return;
      let own = owner, within = inside;
      if (ts.isFunctionLike(n) && n.body) {
        const name = nameOf(n);
        own = name || owner;
        within = true;
        // a constructor that must call super() first has nothing safe to answer at once
        const derived = ts.isConstructorDeclaration(n) && (n.parent.heritageClauses || []).some((h) => h.token === K.ExtendsKeyword);
        const id = place(derived ? "seen" : name ? "fn" : "inner", n, own);
        if (derived) edits.push([base + start(n.body) + 1, `;${ASK(id)};`, false]);
        else if (ts.isBlock(n.body)) {
          let at = start(n.body) + 1;
          for (const s of n.body.statements) { if (ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression)) at = s.end; else break; } // "use strict"
          edits.push([base + at, `;if(${ASK(id)})return;`, false]);
        } else edits.push([base + start(n.body), `(${ASK(id)}?undefined:(`, false], [base + n.body.end, "))", true]);
        if (name && !derived && !n.asteriskToken) answers(n, own);
      }
      const first = ts.isPropertyDeclaration(n) && n.initializer && ts.isClassLike(n.parent) && !(n.modifiers || []).some((k) => k.kind === K.StaticKeyword || k.kind === K.DeclareKeyword) ? bare(n.initializer) : null;
      if (first) {
        within = true;
        if (changes(first) && !/^\$/.test(first.getText(sf))) { own = nameOf(n) || own; around(first, `${GIVE("__dspOut")}(${place("answer", n, own)},(`, "),globalThis)"); } // ($state(…): Svelte wants it bare)
      }
      const c = ts.isIfStatement(n) ? n.expression : ts.isConditionalExpression(n) ? n.condition : null;
      if (c) { turned(c, "if", own); if (within) sides(c, own); }
      const x = ts.isJsxExpression(n) && n.expression;
      if (x && ts.isJsxAttribute(n.parent) ? RE_ON_OFF.test(n.parent.name.getText(sf)) : x && joins(x)) turned(ts.isJsxAttribute(n.parent) ? x : x.left, "if", own);
      if (within && compares(n)) turned(n, "value", own);
      if (within && ts.isBinaryExpression(n) && (joins(n) ? !sided.has(n) : n.operatorToken.kind === K.QuestionQuestionToken)) reached(n.right, own);
      if (within && (ts.isCaseOrDefaultClause(n) ? n.statements.length : ts.isCatchClause(n))) edits.push([base + (n.block ? start(n.block) + 1 : start(n.statements[0])), `;${ASK(place("path", n, own))};`, false]);
      if (within && ts.isNumericLiteral(n) && n.parent.name !== n && n.parent.propertyName !== n && !/^[01]$/.test(n.text)) { // 0 and 1 count and point, and stand in every loop
        const id = place("value", n, own);
        around(n, "(", `+(${ASK(id)}?1:0))`);
      }
      ts.forEachChild(n, (k) => visit(k, own, within));
    };
    if (p.turns) turned(sf.statements[0].expression.expression, "if", "");
    // a component's script runs for each one that is shown: its first level is inside a test
    ts.forEachChild(sf, (k) => visit(k, "", !!p.part));
    if (p.ts && !p.part && edits.length && !text.startsWith("#!")) edits.push([0, "// @ts-nocheck\n", false]); // (in a comment of the other kind TypeScript does not read it)
  }
  if (!places.length) return { text, places };
  // At one position: first what closes there, the inner node's (pushed later) before the outer's; then what opens, in order.
  const order = edits.map((e, i) => [...e, i]).sort((a, b) => a[0] - b[0] || (a[2] && b[2] ? b[3] - a[3] : a[2] ? -1 : b[2] ? 1 : a[3] - b[3]));
  let out = "", at = 0;
  for (const [pos, s] of order) { out += text.slice(at, pos) + s; at = pos; }
  out += text.slice(at);
  if (!RE_PARTS.test(file)) { const id = next(); places.push({ id, kind: "file", name: "", line: 1 }); out += `\n;${ASK(id)};\n`; }
  return { text: out, places };
}

module.exports = { markJs };
