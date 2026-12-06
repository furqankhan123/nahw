# Generate marginalia readers for the Hidayah matn, one dars per generator run.
# Usage: pwsh scripts/gen_readers.ps1 [-From 2] [-To 57] [-Quality subscription]
# Resumable: skips a dars whose sources/readers-out/<id>.json already exists.
# Then copies the JSON (minus _run/role/partRoles) to readers/hidayah/<id>.json via scripts/keep_readers.py.
param([int]$From = 1, [int]$To = 57, [string]$Quality = "subscription")
$ErrorActionPreference = "Continue"
$nahw = Split-Path -Parent $PSScriptRoot
$gen = "C:\dapps\marginalia-reader-updated"
$out = Join-Path $nahw "sources\readers-out"
New-Item -ItemType Directory -Force $out | Out-Null
$topics = @{}
foreach ($l in Get-Content (Join-Path $nahw "syllabus.md") -Encoding utf8) {
  if ($l -match '^\|\s*(\d\d)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|') { $topics[$matches[1]] = if ($matches[3]) { $matches[3] } else { $matches[2] } }
}
$log = Join-Path $out "run.log"
Get-ChildItem (Join-Path $nahw "sources\matn-text") -Filter *.txt | Sort-Object Name | ForEach-Object {
  $id = $_.BaseName; $nn = $id.Substring(0, 2)
  if ([int]$nn -lt $From -or [int]$nn -gt $To) { return }
  if (Test-Path (Join-Path $out "$id.json")) { "skip $id (done)" | Tee-Object -Append $log; return }
  $ctx = "Hidayat al-Nahw matn, dars ${nn}: $($topics[$nn])"
  "=== $id  $(Get-Date -Format s)  $ctx" | Tee-Object -Append $log
  Push-Location $gen
  node generate.js $_.FullName -o (Join-Path $out "$id.html") --quality $Quality --context $ctx *>&1 | Tee-Object -Append $log
  "exit $LASTEXITCODE" | Tee-Object -Append $log
  Pop-Location
}
python (Join-Path $nahw "scripts\keep_readers.py")
