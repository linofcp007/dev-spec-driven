"use strict";

/**
 * dev-spec-driven engine — the exposed surface (1.62): what a feature opens to whoever can reach the server, and the question an
 * attack tool asks of it first. A plain feature without +sec that lets people sign in, reads a record by the id of the request,
 * has an admin area, takes an upload, fetches an address someone typed or hands out a shared link is asked about each, once,
 * until the spec answers — never a gate. +sec owns the question (its Access control, its abuse cases): never asked beside it.
 *
 * SURFACES holds one row per surface: the words that name it and the words that answer ITS question — a limit on attempts says
 * nothing about somebody else's order. The answer belongs in a criterion ("IF another user asks for the order THEN …"): every
 * criterion needs a test (trace_check), so the attack becomes one without a check of its own. A written `## Exposed surface` /
 * `## Access control` section of the design answers them all ("None: an internal batch job, no route").
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let activeDesign, designWeighState, isRecord, normalizeLang, RE_OTHER_USER_ROW, RE_RATE_LIMIT, specTemplateSets, userSpecText, withoutOutOfScope;
function __link(E) { ({ activeDesign, designWeighState, isRecord, normalizeLang, RE_OTHER_USER_ROW, RE_RATE_LIMIT, specTemplateSets, userSpecText, withoutOutOfScope } = E); }

const EXPOSED_SINCE = "1.62"; // a design approved before it is never flagged (the design weigh rule)
const word = (alts) => new RegExp("(?<![\\p{L}\\p{N}_-])(?:" + alts.join("|") + ")(?![\\p{L}\\p{N}_-])", "iu");
const FILE = "(?:files?|documents?|images?|photos?|pictures?|pdfs?|csvs?|receipts?|ficheiros?|arquivos?|documentos?|imagens?|im[áa]gen(?:es)?|fotos?|fotografias?|recibos?|archivos?)";
const A = "(?:an?|the|their|its|his|her|your|my|any|uma?|uns|umas|o|os|as|seus?|suas?|un[oa]?s?|el|la|los|las|sus?)";

// Who may do it, said for the one who may not: another user, a signed-in person who is no admin — or open on purpose.
const ACCESS = [
  "401(?![\\s-]+(?!unauthori[sz]ed)\\p{L})", "unauthenticated", "(?:only|solely)[\\s-]+(?:by[\\s-]+)?(?:an?[\\s-]+|the[\\s-]+|its[\\s-]+|their[\\s-]+)?(?:owners?|users?[\\s-]+who|authors?|creators?|admins?|administrators?|staff|managers?|members?|customers?)",
  "belongs?[\\s-]+to[\\s-]+(?:another|someone|a[\\s-]+different)", "(?:not|isn'?t|aren'?t)[\\s-]+(?:theirs|an?[\\s-]+admin\\p{L}*)", "non-?admins?", "(?:must|shall|may|can)[\\s-]?not[\\s-]+(?:access|open|see|read|reach)", "n[ãa]o[\\s-]+(?:podem?|deve(?:m|r[ãa]o)?)[\\s-]+(?:aceder|acessar|ver|abrir|ler)", "no[\\s-]+(?:pueden?|deben?)[\\s-]+(?:acceder|ver|abrir|leer)", "without[\\s-]+the[\\s-]+(?:\\p{L}+[\\s-]+)?(?:role|permission)",
  "public[\\s-]+(?:on[\\s-]+purpose|by[\\s-]+design)", "no[\\s-]+(?:login|account|sign-?in|authentication)[\\s-]+(?:is[\\s-]+)?(?:needed|required)", "anyone[\\s-]+(?:may|can)[\\s-]+(?:read|see|view|open)",
  "(?:s[óo]|apenas|somente)[\\s-]+(?:pel[oa]s?[\\s-]+|[oa]s?[\\s-]+|um[\\s-]+)?(?:dono|propriet[áa]ri[oa]|autor|administrador|admin|gestor|gerente|membro|cliente|utilizador|usu[áa]rio)\\p{L}*",
  "n[ãa]o[\\s-]+(?:é|seja|for)[\\s-]+(?:um[\\s-]+)?admin\\p{L}*", "sem[\\s-]+(?:o[\\s-]+papel|a[\\s-]+permiss[ãa]o|permiss[ãa]o)", "p[úu]blic[oa]s?[\\s-]+de[\\s-]+prop[óo]sito", "sem[\\s-]+(?:in[íi]cio[\\s-]+de[\\s-]+sess[ãa]o|login|conta)",
  "s[óo]lo[\\s-]+(?:por[\\s-]+)?(?:el[\\s-]+|la[\\s-]+|los[\\s-]+|las[\\s-]+|un[\\s-]+)?(?:due[ñn]o|propietari[oa]|autor|administrador|admin|gestor|gerente|miembro|cliente|usuario)\\p{L}*",
  "no[\\s-]+(?:es|sea)[\\s-]+(?:un[\\s-]+)?admin\\p{L}*", "sin[\\s-]+(?:el[\\s-]+rol|el[\\s-]+permiso|permisos?)", "p[úu]blic[oa]s?[\\s-]+a[\\s-]+prop[óo]sito", "sin[\\s-]+(?:iniciar[\\s-]+sesi[óo]n|cuenta)",
];
const accessAnswered = (t) => RE_OTHER_USER_ROW.test(t) || word(ACCESS).test(t);

// "after login", "requires a login", "the last login" speak of a login somebody else built.
const NOT_BUILT = "(?<!(?<![\\p{L}\\p{N}])(?:after|before|since|last|previous|first|every|each|requires?|needs?|without|no|ap[óo]s|depois[\\s]+d[oe]|[úu]ltimo|sem|requer|exige|tras|despu[ée]s[\\s]+del?|sin|requiere)[\\s-]+(?:(?:the|an?|their|o|um|el|un)[\\s-]+)?)";
const SURFACES = {
  login: {
    named: () => word([
      NOT_BUILT + "log-?ins?", "log(?:s|ging)?[\\s-]+in[\\s-]+(?:with|using|by|to)", "authenticat(?:es?|ing)[\\s-]+(?:with|using|by)", "(?:to|can|could|may|must|shall)[\\s-]+log[\\s-]+in", NOT_BUILT + "sign(?:s|ing)?[\\s-]?(?:in|up)(?:[\\s-]+(?:with|using|form|page|screen))",
      "(?:to|can|could|may|must|shall)[\\s-]+sign[\\s-]+(?:in|up)", "sign-?up(?![\\s-]+(?:numbers?|rates?|counts?|statistics|stats|trends?))", "(?:forgot(?:ten)?|resets?|resetting|changes?)[\\s-]+(?:" + A + "[\\s-]+)?passwords?", "password[\\s-]+(?:reset|recovery)", "magic[\\s-]+links?", "one-?time[\\s-]+(?:codes?|passwords?)",
      "(?:iniciar|inicia|iniciam|iniciando)[\\s-]+sess[ãa]o", "entrar?[\\s-]+com[\\s-]+(?:o[\\s-]+)?(?:e-?mail|utilizador|usu[áa]rio)", "(?:recuperar|repor|redefinir|alterar)[\\s-]+(?:a[\\s-]+)?(?:palavra-passe|senha|password)", "recupera[çc][ãa]o[\\s-]+d[ae][\\s-]+(?:palavra-passe|senha|password)",
      "(?:iniciar|inicia|inician|iniciando)[\\s-]+sesi[óo]n", "(?:recuperar|restablecer|cambiar)[\\s-]+(?:la[\\s-]+|su[\\s-]+)?contrase[ñn]a",
    ]),
    answered: (t) => RE_RATE_LIMIT.test(t) || word([
      "attempts?", "tries", "lock-?outs?", "lock(?:s|ed)?[\\s-]+out", "brute[\\s-]?force", "back-?off", "captcha", "cool-?down", "too[\\s-]+many", "identity[\\s-]+providers?", "single[\\s-]+sign-?on", "sso", "oauth2?", "oidc", "openid", "saml", "passkeys?",
      "social[\\s-]+logins?", "(?:log|sign)[\\s-]+in[\\s-]+with[\\s-]+(?:google|apple|github|gitlab|microsoft|facebook)", "auth0", "clerk(?:\\.(?:com|dev|js)|[\\s-]+auth\\p{L}*)", "cognito", "keycloak", "okta", "(?:microsoft|azure|ms)[\\s-]+entra", "entra[\\s-]+id", "supabase[\\s-]+auth", "firebase[\\s-]+auth", "tentativas?", "for[çc]a[\\s-]+bruta", "intentos?", "fuerza[\\s-]+bruta", "demasiad[oa]s?",
    ]).test(t),
  },
  record: {
    // /orders/:id · /orders/{id} · /orders/<int:id> — a path with a parameter, in code or prose; or "by its id"
    named: () => /(?:\/[\w.~-]{1,40})+\/(?::[A-Za-z_]\w{0,40}|\{[A-Za-z_]\w{0,40}\}|<(?:\w{1,20}:)?\w{1,40}>)|(?<![\p{L}\p{N}_-])(?<!(?:sort(?:s|ed|ing)?|order(?:ed|ing)|group(?:s|ed|ing)?|ordenad[oa]s?|agrupad[oa]s?)[\s-]+)(?:by|pel[oa]|por)[\s-]+(?:(?:its|their|the|an?|seu|su|el)[\s-]+)?(?:ids?|identifier|identificador)(?![\p{L}\p{N}_-])/iu,
    answered: accessAnswered,
  },
  admin: {
    named: () => word([
      "admin(?:istration|istrator|s)?[\\s-]+(?:panel|page|area|dashboard|console|section|screen|ui|interface|endpoints?|routes?)", "back-?[\\s]?office",
      "(?:painel|p[áa]gina|[áa]rea|consola|console)[\\s-]+(?:de[\\s-]+|do[\\s-]+)?(?:administra(?:[çc][ãa]o|dor)|admin)", "(?:panel|p[áa]gina|[áa]rea|consola)[\\s-]+(?:de[\\s-]+|del[\\s-]+)?(?:administra(?:ci[óo]n|dor)|admin)",
    ]),
    answered: accessAnswered,
  },
  upload: {
    named: () => word([
      "upload(?:s|ed|ing)?(?![\\s-]+(?:speed|progress|bandwidth|rate))", "attach(?:es|ed|ing)?[\\s-]+(?:" + A + "[\\s-]+)?(?:\\p{L}+[\\s-]+)?" + FILE + "(?![\\s-]+to[\\s-]+(?:the|an?|every)[\\s-]+e-?mail)",
      "(?:carregar?|carregam|enviar?|enviam|anexar?|anexam)[\\s-]+(?:" + A + "[\\s-]+)?" + FILE, "(?:subir|suben?|adjuntar?|adjuntan)[\\s-]+(?:" + A + "[\\s-]+)?" + FILE,
    ]),
    answered: (t) => word([
      "\\d+[\\s-]?(?:kb|mb|gb)", "(?:max(?:imum)?|largest)[\\s-]+(?:file[\\s-]+)?size", "(?:allowed|accepted|supported)[\\s-]+(?:file[\\s-]+)?(?:types?|formats?|extensions?)", "file[\\s-]+types?", "only[\\s-]+(?:pdf|png|jpe?g|csv|images?)", "allow-?list",
      "tamanho[\\s-]+m[áa]ximo", "tipos?[\\s-]+(?:de[\\s-]+(?:ficheiro|arquivo)[\\s-]+)?(?:permitid|aceit)\\p{L}*", "(?:s[óo]|apenas)[\\s-]+(?:pdf|png|jpe?g|csv|imagens)", "tama[ñn]o[\\s-]+m[áa]ximo", "tipos?[\\s-]+(?:de[\\s-]+archivo[\\s-]+)?(?:permitid|aceptad)\\p{L}*", "s[óo]lo[\\s-]+(?:pdf|png|jpe?g|csv|im[áa]genes)",
    ]).test(t),
  },
  url: {
    named: () => word([
      "from[\\s-]+(?:" + A + "[\\s-]+)?(?:\\p{L}+[\\s-]+)?urls?", "(?:pastes?|enters?|provides?|submits?|gives?|types?)[\\s-]+(?:" + A + "[\\s-]+)?(?:\\p{L}+[\\s-]+)?(?:urls?|links?)", "webhook[\\s-]+(?:urls?|address(?:es)?)", "callback[\\s-]+urls?", "link[\\s-]+previews?", "fetch(?:es)?[\\s-]+(?:" + A + "[\\s-]+)?(?:remote|url)\\p{L}*",
      "a[\\s-]+partir[\\s-]+d[eoa][\\s-]+(?:um[\\s-]+|uma[\\s-]+)?(?:url|link)", "(?:cola|colam|colar|introduz|introduzir|indica|indicar|insere|inserir)[\\s-]+(?:" + A + "[\\s-]+)?(?:url|link)", "(?:url|endere[çc]o)[\\s-]+(?:do|de)[\\s-]+webhook",
      "desde[\\s-]+(?:una?[\\s-]+|la[\\s-]+)?(?:url|enlace)", "(?:pega|pegan|pegar|introduce|introducir|indica|indicar)[\\s-]+(?:" + A + "[\\s-]+)?(?:url|enlace)", "(?:url|direcci[óo]n)[\\s-]+del[\\s-]+webhook",
    ]),
    answered: (t) => word([
      "ssrf", "(?:internal|private)[\\s-]+(?:address(?:es)?|networks?|hosts?|ips?|ranges?)", "loopback", "localhost", "metadata[\\s-]+(?:endpoint|address|service)", "169\\.254[.\\d]*", "allow-?list", "allowed[\\s-]+(?:hosts?|domains?)",
      "(?:rede|redes)[\\s-]+(?:interna|privada)s?", "endere[çc]os?[\\s-]+(?:interno|privado)s?", "(?:dom[íi]nios|hosts)[\\s-]+permitidos", "(?:red|redes)[\\s-]+(?:interna|privada)s?", "direcci(?:[óo]n|ones)[\\s-]+(?:interna|privada)s?",
    ]).test(t),
  },
  link: {
    named: () => word([
      "shar(?:e|ed|eable|able|ing)[\\s-]+(?:" + A + "[\\s-]+|public[\\s-]+)?(?:links?|urls?)", "public[\\s-]+(?:links?|urls?)", "anyone[\\s-]+with[\\s-]+the[\\s-]+link", "invit(?:e|ation)[\\s-]+links?",
      "partilhar?[\\s-]+(?:um|o)[\\s-]+(?:link|liga[çc][ãa]o)", "compartilhar?[\\s-]+(?:um|o)[\\s-]+link", "comparte[\\s-]+(?:un|el)[\\s-]+enlace", "(?:links?|liga[çc](?:[ãa]o|[õo]es))[\\s-]+(?:p[úu]blic[oa]s?|partilh[áa]ve(?:l|is)|compartilh[áa]ve(?:l|is)|de[\\s-]+(?:partilha|compartilhamento|convite))", "enlaces?[\\s-]+(?:p[úu]blicos?|compartidos?|para[\\s-]+compartir|de[\\s-]+invitaci[óo]n)",
    ]),
    answered: (t) => word([
      "expir\\p{L}*", "revo(?:k|g|c)\\p{L}*", "unguessable", "hard[\\s-]+to[\\s-]+guess", "random[\\s-]+tokens?", "(?:128|256)[\\s-]?bits?", "signed[\\s-]+(?:links?|urls?)", "caduc\\p{L}*", "(?:token|c[óo]digo)[\\s-]+aleat[óo]rio",
    ]).test(t),
  },
};
const KINDS = Object.keys(SURFACES);
const EXPOSED_SYN = ["exposed surface", "attack surface", "abuse cases", "access control", "superfície exposta", "superficie exposta", "superfície de ataque", "superficie de ataque",
  "casos de abuso", "controlo de acesso", "controle de acesso", "superficie expuesta", "control de acceso"];
const RE_NAMED = new Map(); // kind → its regex, built on first use
const named = (k) => { if (!RE_NAMED.has(k)) RE_NAMED.set(k, SURFACES[k].named()); return RE_NAMED.get(k); };

// → null when not asked (a bugfix, a spike, a change; +sec), else { open: [{ kind, word }] — named and not answered, in SURFACES'
// order —, answered: [kinds], section: the design's section answers them all }. texts: { reqs, design }, the raw files.
function exposedState(projectDir, tracks, kind, lang, texts) {
  if ((kind || "feature") !== "feature" || tracks.includes("sec")) return null;
  const none = { open: [], answered: [], section: false };
  const reqs = withoutOutOfScope(texts.reqs), design = withoutOutOfScope(texts.design);
  // a cheap pre-check on the raw text: a spec that names no surface never builds the template lines
  if (!KINDS.some((k) => named(k).test(reqs) || named(k).test(design))) return none;
  const lng = normalizeLang(lang || "en");
  const sets = specTemplateSets(projectDir, lng);
  const user = [reqs, design].map((t) => userSpecText(t, tracks, sets, { code: true })).join("\n"); // (a route is written in backticks)
  const found = KINDS.map((k) => ({ kind: k, m: named(k).exec(user) })).filter((x) => x.m);
  if (!found.length) return none;
  const section = designWeighState(activeDesign(design, tracks), EXPOSED_SYN, 0).status === "filled";
  const open = section ? [] : found.filter((x) => !SURFACES[x.kind].answered(user));
  return { open: open.map((x) => ({ kind: x.kind, word: x.m[0].trim().replace(/\s+/g, " ").toLowerCase() })),
    answered: found.map((x) => x.kind).filter((k) => !open.some((o) => o.kind === k)), section };
}
const askList = (open, W) => open.map((o) => `${W.name[o.kind]} ('${o.word}'): ${W.ask[o.kind]}`).join("; ");

// clarify's nudge → { code: "exposed-surface-unstated", signals: [words], surfaces: [kinds] } + question, or null (stable).
function exposedNudge(state, lang) {
  if (!state || !state.open.length) return null;
  const W = i18n.msg(lang).designWeigh.exposed;
  return { nudge: { code: "exposed-surface-unstated", signals: state.open.map((o) => o.word), surfaces: state.open.map((o) => o.kind) }, question: W.clarify(askList(state.open, W)) };
}

const EXPOSED_CHECK = "exposed-surface"; // spec_doctor's warn over the same state — never an approval check
function exposedCheck(state, lang, approval) {
  const D = i18n.msg(lang).designWeigh, W = D.exposed;
  if (!state.open.length) return { id: EXPOSED_CHECK, status: "pass", detail: state.section ? W.section : W.answered(state.answered.map((k) => W.name[k]).join(", ")) };
  const detail = W.open(askList(state.open, W));
  const legacy = isRecord(approval) && approval.exposed !== true;
  return legacy ? { id: EXPOSED_CHECK, status: "pass", detail: D.legacyApproval(detail, EXPOSED_SINCE) } : { id: EXPOSED_CHECK, status: "warn", detail };
}

module.exports = { exposedState, exposedNudge, exposedCheck, EXPOSED_CHECK, __link };
