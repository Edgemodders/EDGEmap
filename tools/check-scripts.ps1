# Compiles EDGEmap's scripts (the framework's and a baked map's) with redscript-cli beside
# Codeware's (the framework needs Codeware), and then with the game's own compiler
# (engine\tools\scc.exe) on a scratch copy of the game's layout. One compile error stops every script in the game, so run this after any
# change to framework\scripts\EDGEmap.reds or to src\bake\script.ts.
#
#   .\tools\check-scripts.ps1 -Scripts <a baked project's source\resources\r6\scripts\EDGEmap>
#       [-GameDir <game folder>] [-Cli <redscript-cli.exe>] [-Out <scratch folder>]
#
# redscript-cli is less strict than the game's compiler in places, so both run. Nothing is written
# next to the game's files.

param(
  [Parameter(Mandatory = $true)][string]$Scripts,
  [string]$GameDir = 'E:\SteamLibrary\steamapps\common\Cyberpunk 2077',
  [string]$Cli = 'E:\Modding\Tools\redscript-cli\redscript-cli.exe',
  [string]$Out = (Join-Path $env:TEMP 'edgemap-script-check'),
  # Other mods' script folders to compile beside EDGEmap's, to see that they live together.
  [string[]]$Beside = @()
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Out | Out-Null

$bundle = Join-Path $GameDir 'r6\cache\final.redscripts'
$bk = Join-Path $GameDir 'r6\cache\final.redscripts.bk'
$source = $(if (Test-Path $bk) { $bk } else { $bundle })
$codeware = Join-Path $GameDir 'red4ext\plugins\Codeware\Scripts'
$base = Join-Path $Out 'base.redscripts'
Copy-Item $source $base -Force

function Invoke-Cli([string[]]$sources, [string]$what) {
  $cliArgs = @('compile')
  foreach ($s in $sources) { $cliArgs += @('-s', $s) }
  $cliArgs += @('-b', $base, '-o', (Join-Path $Out 'check.redscripts'))
  $lines = & $Cli @cliArgs 2>&1 | ForEach-Object { $_.ToString() }
  $mine = @($lines | Select-String -CaseSensitive -Pattern 'ERROR' -Context 0, 4 | Where-Object { $_.Line -match 'EDGEmap' -or ($_.Context.PostContext -join ' ') -match 'EDGEmap' })
  $all = @($lines | Select-String -CaseSensitive -Pattern 'ERROR').Count
  if ($mine.Count) {
    $mine | ForEach-Object { $_.ToString() } | Write-Host
    throw "redscript-cli ($what): $($mine.Count) error(s) in EDGEmap's scripts"
  }
  Write-Host "redscript-cli ($what): 0 errors in EDGEmap's scripts ($all in all)"
}

if (-not (Test-Path $codeware)) { throw "Codeware's scripts were not found in ${codeware}: the framework needs Codeware" }
Invoke-Cli (@($Scripts, $codeware) + $Beside) $(if ($Beside.Count) { "beside Codeware and $($Beside.Count) more" } else { 'beside Codeware' })

$box = Join-Path $Out 'scc'
if (Test-Path $box) { Remove-Item -Recurse -Force $box }
foreach ($d in 'engine\tools', 'r6\cache', 'r6\scripts', 'r6\logs') { New-Item -ItemType Directory -Force (Join-Path $box $d) | Out-Null }
Copy-Item (Join-Path $GameDir 'engine\tools\scc.exe'), (Join-Path $GameDir 'engine\tools\scc_lib.dll') (Join-Path $box 'engine\tools') -Force
Copy-Item $source (Join-Path $box 'r6\cache\final.redscripts') -Force
Copy-Item $Scripts (Join-Path $box 'r6\scripts\EDGEmap') -Recurse -Force
Copy-Item $codeware (Join-Path $box 'r6\scripts\Codeware') -Recurse -Force
$n = 0
foreach ($b in $Beside) { $n++; Copy-Item $b (Join-Path $box "r6\scripts\Beside$n") -Recurse -Force }
& (Join-Path $box 'engine\tools\scc.exe') -compile (Join-Path $box 'r6\scripts') 2>&1 | Out-Null
$log = Get-Content -Encoding utf8 (Join-Path $box 'r6\logs\redscript_rCURRENT.log') -ErrorAction SilentlyContinue
$errors = @($log | Select-String -CaseSensitive -Pattern '\[ERROR' -Context 0, 5)
if ($errors.Count) {
  $errors | ForEach-Object { $_.ToString() } | Write-Host
  throw "The game's compiler (scc.exe): $($errors.Count) error(s)"
}
Write-Host "The game's compiler (scc.exe): 0 errors ($(@($log).Count) log lines)"
