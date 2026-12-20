param([string]$In, [string]$Reader, [int]$Show = 20)
# Is each text of $In - a JSON list of strings - a read to PowerShell's own parser too? Every command, parameter, redirection, member call, type and
# assignment of its tree must be of the closed lists of mcp/lib/engine/ps-reads.js ($Reader, read as text). Nothing of $In is run.
# Started by scripts/ps-reads-check.js. Windows PowerShell 5.1 and PowerShell 7. Exit 1: one is not.
$src = [IO.File]::ReadAllText($Reader)
function Names([string]$re) { $m = [regex]::Matches($src, $re, 'Singleline'); ($m | ForEach-Object { [regex]::Matches($_.Groups[1].Value, '"([^"]*)"') } | ForEach-Object { $_.Groups[1].Value }) -join ' ' }
$cmd = Names 'CMDLETS = set\((.*?)\);'; $par = Names 'PARAMS = set\((.*?)\);'; $cmp = Names 'COMPARES = set\((.*?)\);'
$blk = 'foreach-object foreach %'; $flt = 'where-object where ?'; $els = 'sort'
$met = [regex]::Match($src, 'METHODS = set\("([^"]*)"').Groups[1].Value; $txt = [regex]::Match($src, 'TEXT_OF = set\("([^"]*)"').Groups[1].Value; $gr = [regex]::Match($src, 'GIT_READS = set\("([^"]*)"').Groups[1].Value
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Management.Automation.Language; using System.Text.RegularExpressions;
public static class J {
  static HashSet<string> S(string t) { return new HashSet<string>(t.Split(new[]{' '}, StringSplitOptions.RemoveEmptyEntries), StringComparer.OrdinalIgnoreCase); }
  public static HashSet<string> Cmd, Par, Cmp, Blk, Flt, Met, Txt, Git;
  public static void Set(string c, string p, string m, string b, string f, string e, string x, string g) { Cmd=S(c); Par=S(p); Cmp=S(m); Blk=S(b); Flt=S(f); Met=S(e); Txt=S(x); Git=S(g); }
  static readonly Regex Casts = new Regex(@"^(?:System\.)?(?:string|int|int32|int64|long|double|decimal|bool|char|byte|datetime|timespan|guid|regex|pscustomobject)(?:\[\])?$", RegexOptions.IgnoreCase);
  static readonly Regex Stat = new Regex(@"^(?:System\.)?(?:IO\.File::(?:ReadAllText|ReadAllLines|ReadAllBytes|ReadLines|Exists)|IO\.Directory::Exists|IO\.Path::\w+|Math::\w+|Convert::\w+|BitConverter::\w+|String::(?:Join|Format|IsNullOrEmpty|IsNullOrWhiteSpace)|Text\.Encoding::\w+)$", RegexOptions.IgnoreCase);
  static readonly Regex GitBad = new Regex(@"^-(?:-(?:output|o(?!neline$)|ext|textconv|no-index|open)|[A-Za-z]*[oO])", RegexOptions.IgnoreCase);
  static string Text(Ast a) { var s = a as StringConstantExpressionAst; if (s != null) return s.Value; var k = a as ConstantExpressionAst; if (k != null) return a.Extent.Text; return null; }
  public static string Judge(string t) {
    Token[] tk; ParseError[] er; var root = Parser.ParseInput(t, out tk, out er);
    if (er.Length > 0) return "parse";
    bool table = false, rep = false; string bad = null;
    foreach (Ast a in root.FindAll(x => true, true)) {
      if (a is HashtableAst) table = true;
      var c = a as CommandAst;
      if (c != null) {
        if (c.InvocationOperator != TokenKind.Unknown) bad = "call operator";
        string n = Text(c.CommandElements[0]); if (n == null) { bad = "command not a name"; break; }
        int k = 1; var E = c.CommandElements;
        for (int i = 1; i < E.Count; i++) { var v = E[i] as VariableExpressionAst; if (v != null && v.Splatted) bad = "splat"; }
        if (n == "git") {
          bool paths = false, sub = false;
          for (; k < E.Count; k++) { string w = Text(E[k]); if (w == null && E[k] is CommandParameterAst) { w = E[k].Extent.Text; }
            if (w == "--" ) { paths = true; if (!sub) bad = "git --"; continue; }
            if (E[k].Extent.Text.StartsWith("--%")) bad = "stop";
            if (paths) continue;
            if (w == null) { bad = "git value"; continue; }
            if (!sub) { if (w == "--no-pager") continue; if (E[k] is CommandParameterAst && w != "-C") bad = "git " + w; if (w == "-C") { k++; if (k >= E.Count || Text(E[k]) == null || Text(E[k]).Contains("\"") || (Text(E[k]).EndsWith("\\") && Text(E[k]).Contains(" ")) || Text(E[k]) == "") bad = "git -C"; continue; } if (!Git.Contains(w)) bad = "git " + w; sub = true; continue; }
            if (w == "" || w.Contains("\"") || (w.EndsWith("\\") && w.Contains(" ")) || GitBad.IsMatch(w)) bad = "git word " + w; }
          if (!sub) bad = "git none";
        } else if (Blk.Contains(n)) { for (; k < E.Count; k++) { var p = E[k] as CommandParameterAst; if (p != null) { if (p.Argument != null || !Regex.IsMatch(p.ParameterName, "^(begin|process|end)$", RegexOptions.IgnoreCase)) bad = "% -" + p.ParameterName; } else if (!(E[k] is ScriptBlockExpressionAst)) bad = "% word"; } }
        else if (n.ToLower() == "sort") { for (; k < E.Count; k++) { var p = E[k] as CommandParameterAst; if (p != null) { if (p.Argument != null || !Par.Contains(p.ParameterName)) bad = "sort -" + p.ParameterName; } else foreach (Ast q in (E[k] is ArrayLiteralAst ? (IEnumerable<Ast>)((ArrayLiteralAst)E[k]).Elements : new Ast[]{E[k]})) { string w = Text(q); if (!(q is ScriptBlockExpressionAst) && (w == null || w.StartsWith("-"))) bad = "sort word"; if (q is ScriptBlockExpressionAst && q.Extent.Text.StartsWith("{-")) bad = "sort block"; } } }
        else if (Cmd.Contains(n) || Flt.Contains(n)) { bool f = Flt.Contains(n); bool any = false; for (; k < E.Count; k++) { var p = E[k] as CommandParameterAst; if (p != null) { if (p.Argument != null || !(Par.Contains(p.ParameterName) || (f && any && Cmp.Contains(p.ParameterName)))) bad = n + " -" + p.ParameterName; } else { if (f && !any && !(E[k] is ScriptBlockExpressionAst) && !(E[k] is ConstantExpressionAst) && !(E[k] is ArrayLiteralAst)) bad = "filter by a value"; any = true; } } }
        else bad = "command " + n;
      }
      var r = a as FileRedirectionAst; if (r != null) { var v = r.Location as VariableExpressionAst; if (v == null || v.VariablePath.UserPath.ToLower() != "null") bad = "redirection"; }
      var i2 = a as InvokeMemberExpressionAst;
      if (i2 != null) { string m = Text(i2.Member); if (m == null) bad = "member not a name"; else if (i2.Static) { var te = i2.Expression as TypeExpressionAst; if (te == null || !Stat.IsMatch(te.TypeName.FullName + "::" + m)) bad = "static " + m; }
        else if (string.Equals(m, "replace", StringComparison.OrdinalIgnoreCase)) { rep = true; var me = i2.Expression as MemberExpressionAst; bool s = i2.Expression is StringConstantExpressionAst || i2.Expression is ExpandableStringExpressionAst; if (!s && (me == null || me is InvokeMemberExpressionAst || me.Static || Text(me.Member) == null || !Txt.Contains(Text(me.Member)))) bad = "replace"; }
        else if (!Met.Contains(m)) bad = "method " + m; }
      else { var me = a as MemberExpressionAst; if (me != null && me.Static) { var te = me.Expression as TypeExpressionAst; if (te == null || Text(me.Member) == null || !Stat.IsMatch(te.TypeName.FullName + "::" + Text(me.Member))) bad = "static member"; } }
      var cv = a as ConvertExpressionAst; if (cv != null && !Casts.IsMatch(cv.Type.TypeName.FullName)) bad = "cast " + cv.Type.TypeName.FullName;
      var ty = a as TypeExpressionAst; if (ty != null && !(ty.Parent is MemberExpressionAst)) bad = "type";
      var s2 = a as AssignmentStatementAst; if (s2 != null) { var v = s2.Left as VariableExpressionAst; if (v == null || !v.VariablePath.IsUnqualified || Regex.IsMatch(v.VariablePath.UserPath, "^(ps|executioncontext$)", RegexOptions.IgnoreCase)) bad = "assignment"; if (s2.Parent is AssignmentStatementAst) bad = "chained"; }
      if (a is FunctionDefinitionAst || a is UsingExpressionAst || a is TrapStatementAst || a is ParamBlockAst || a is SwitchStatementAst || a is TryStatementAst || a is AttributeAst || a.GetType().Name.Contains("TypeDefinition") || a.GetType().Name.Contains("UsingStatement") || a.GetType().Name.Contains("Dynamic") || a.GetType().Name.Contains("Configuration") || a.GetType().Name.Contains("PipelineChain")) bad = a.GetType().Name;
      var pl = a as PipelineAst; if (pl != null) { var bg = pl.GetType().GetProperty("Background"); if (bg != null && (bool)bg.GetValue(pl, null)) bad = "background"; }
      if (bad != null) return bad;
    }
    if (table && rep) return "table and replace";
    return "";
  }
}
'@ -ErrorAction Stop
[J]::Set($cmd, $par, $cmp, $blk, $flt, $met, $txt, $gr)
$raw = [IO.File]::ReadAllText($In)
if ($PSVersionTable.PSVersion.Major -lt 6) { Add-Type -AssemblyName System.Web.Extensions; $js = New-Object System.Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue; $list = $js.Deserialize($raw, [string[]]) } else { $list = [System.Text.Json.JsonSerializer]::Deserialize($raw, [string[]]) }
$by = @{}; $ex = @{}
foreach ($t in $list) { $v = [J]::Judge($t); $by[$v] = 1 + [int]$by[$v]; if ($v -and $v -ne 'parse' -and (-not $ex[$v] -or $t.Length -lt $ex[$v].Length)) { $ex[$v] = $t } }
"PowerShell $($PSVersionTable.PSVersion): $($list.Count) texts, $([int]$by['']) read alike, $([int]$by['parse']) it does not parse"
$odd = @($by.GetEnumerator() | Where-Object { $_.Key -and $_.Key -ne 'parse' } | Sort-Object Value -Descending)
foreach ($o in ($odd | Select-Object -First $Show)) { $e = $ex[$o.Key] -replace "`r", '<CR>' -replace "`n", '<LF>'; if ($e.Length -gt 300) { $e = $e.Substring(0, 300) }; "NOT A READ ($($o.Value)): [$($o.Key)] $e" }
exit [int]($odd.Count -gt 0)
