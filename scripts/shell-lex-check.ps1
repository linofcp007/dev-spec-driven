# What PowerShell's own parser makes of each text of -In (a JSON list): the places of those where the approval is a command. Nothing is run.
param($In, $Out)
$t = Get-Content -Raw -Encoding UTF8 $In | ConvertFrom-Json
$hit = New-Object System.Collections.Generic.List[int]
for ($i = 0; $i -lt $t.Count; $i++) {
  $tk = $null; $er = $null
  $a = [System.Management.Automation.Language.Parser]::ParseInput($t[$i], [ref]$tk, [ref]$er)
  if ($er.Count) { continue }
  $f = $a.Find({ param($n) $n -is [System.Management.Automation.Language.CommandAst] -and $n.CommandElements.Count -ge 5 -and "$($n.CommandElements[0])" -eq 'node' -and "$($n.CommandElements[1])" -eq 'cli/dev-spec.js' -and "$($n.CommandElements[2])" -eq 'approve' }, $true)
  if ($f) { $hit.Add($i) }
}
[IO.File]::WriteAllText($Out, (ConvertTo-Json -Compress @($hit)))
"$($PSVersionTable.PSVersion) $($t.Count) texts, $($hit.Count) run the approval"
