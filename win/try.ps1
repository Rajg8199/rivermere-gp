# Treats dist/Rivermere-GP-Setup.exe the way a player does: installs it over the version that is offered now, plays, lets the page crash, starts it twice, and removes it again.
#   pwsh win/try.ps1 [-Out folder]
# Only for a computer that nobody plays on: at the end Rivermere GP is gone from it.
param([string]$Out = 'dist/windows-test')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$Out = (New-Item -ItemType Directory -Force $Out).FullName
$setup = (Resolve-Path 'dist/Rivermere-GP-Setup.exe').Path
$place = Join-Path $env:LOCALAPPDATA 'Programs\Rivermere GP'
$game = Join-Path $place 'Rivermere GP.exe'
$data = Join-Path $env:LOCALAPPDATA 'Rivermere GP'
$links = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) | ForEach-Object { Join-Path $_ 'Rivermere GP.lnk' }
$three = { param($v) if ($v) { ($v.Trim() -split '\.')[0..2] -join '.' } } # 1.2.3, whatever else stands behind it
$new = & $three ([System.Diagnostics.FileVersionInfo]::GetVersionInfo($setup).FileVersion)
$script:bad = 0
$script:lines = @()
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

function Check([string]$What, [bool]$Good, [string]$Note = '') {
  $line = ('ok   ', 'FAIL ')[[int](-not $Good)] + $What + $(if ($Note) { "  ($Note)" })
  Write-Host $line
  $script:lines += $line
  if (-not $Good) { $script:bad++ }
}

# the whole screen, to see what a player sees
function Photo([string]$Name) {
  try {
    $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $picture = [System.Drawing.Bitmap]::new($area.Width, $area.Height)
    $canvas = [System.Drawing.Graphics]::FromImage($picture)
    $canvas.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
    $picture.Save((Join-Path $Out "$Name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    $canvas.Dispose()
    $picture.Dispose()
  } catch { Write-Host "no picture of ${Name}: $_" }
}

# which version of the game is installed
function Installed { & $three (Get-Item $game -ErrorAction SilentlyContinue).VersionInfo.ProductVersion }

function Until([scriptblock]$Is, [int]$Seconds) {
  $end = (Get-Date).AddSeconds($Seconds)
  while (-not (& $Is)) { if ((Get-Date) -gt $end) { return $false }; Start-Sleep -Milliseconds 300 }
  return $true
}

# starts the game with a script in its page, see Rehearsal in App.cs, and shows what it wrote down
function Play([string]$Name, [string]$With, [hashtable]$More = @{}) {
  $words = @{
    SCRIPT = (Resolve-Path $With).Path; LOG = (Join-Path $Out "$Name.txt"); SHOT = (Join-Path $Out "$Name.png"); DATA = (Join-Path $env:TEMP 'Rivermere GP test')
    SIZE = '960x600'; LIMIT = '1500'
    # rate: a sound card like in most Windows computers. A runner has none at all, and what the browser puts in its place is kinder than a real one
    QUERY = '&debug=1&seed=7&rate=48000'
    # the runner has no graphics chip: Windows then works Direct3D out by itself, which is slow but takes the same way as a real one
    ARGS = '--use-angle=d3d11-warp --ignore-gpu-blocklist --enable-unsafe-swiftshader'
  }
  foreach ($word in $More.Keys) { $words[$word] = $More[$word] }
  foreach ($word in $words.Keys) { Set-Item "env:RIVERMERE_$word" $words[$word] }
  $began = Get-Date
  $run = Start-Process $game -PassThru
  $null = $run.Handle # without this the exit code is lost
  $ended = $run.WaitForExit(1600 * 1000)
  if (-not $ended) { $run.Kill() }
  foreach ($word in $words.Keys) { Remove-Item "env:RIVERMERE_$word" }
  $log = Join-Path $Out "$Name.txt"
  Write-Host "---- $Name"
  if (Test-Path $log) { Get-Content $log | ForEach-Object { Write-Host $_ } }
  Check "the test '$Name' in the app" ($ended -and $run.ExitCode -eq 0) ('code {0}, {1:N0} s' -f $run.ExitCode, ((Get-Date) - $began).TotalSeconds)
}

# ---- the version that players have today, with a career begun in it: the new one will be installed over it. The very first release has none before it
$older = Join-Path $env:TEMP 'Rivermere-GP-older.exe'
try { Invoke-WebRequest 'https://github.com/Rajg8199/rivermere-gp/releases/latest/download/Rivermere-GP-Setup.exe' -OutFile $older -MaximumRetryCount 3 -RetryIntervalSec 5 } catch { Write-Host "no older version to begin with: $_" }
$update = Test-Path $older
if ($update) {
  $null = Start-Process $older -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait -PassThru
  Check 'the version offered today can be installed' (Test-Path $game) (Installed)
  Play 'older' 'win/old.js'
}

# ---- first by hand, to see the pages of the installer
try {
  $wizard = Start-Process $setup -PassThru
  if (Until { Get-Process 'Rivermere-GP-Setup*' -ErrorAction SilentlyContinue | Where-Object MainWindowTitle } 30) {
    Start-Sleep 2
    Photo 'installer-1'
    [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
    $null = Until { (Test-Path $links[1]) -and (Installed) -eq $new } 90
    Start-Sleep 4
    Photo 'installer-2'
  } else { Write-Host 'the installer showed no window' }
} catch { Write-Host "the installer by hand: $_" }
Get-Process 'Rivermere-GP-Setup*' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 2

# ---- then without questions, over what is there already, as a newer version would do it
$run = Start-Process $setup -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', "/LOG=`"$(Join-Path $Out 'installer.txt')`"" -Wait -PassThru
Check 'the installer comes to its end' ($run.ExitCode -eq 0) "code $($run.ExitCode)"
Check 'the game is where it belongs, without an administrator' (Test-Path $game) $place
foreach ($link in $links) { Check 'there is a way to it' (Test-Path $link) $link }
$entry = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{C1AABA25-90ED-4156-BF34-88E7F6A91502}_is1' -ErrorAction SilentlyContinue
Check 'Windows lists it among the apps' ($entry.DisplayName -eq 'Rivermere GP') "$($entry.DisplayName) $($entry.DisplayVersion)"
$size = (Get-ChildItem $place -Recurse -File | Measure-Object Length -Sum).Sum
Write-Host ('{0:N1} MB on disk, {1:N1} MB to download' -f ($size / 1MB), ((Get-Item $setup).Length / 1MB))

# ---- the game itself, first with what the older version left behind
if ($update) {
  Check 'the update has replaced the older version' ((Installed) -eq $new) "$(Installed) is installed, the installer brings $new"
  Play 'kept' 'win/kept.js'
}
Play 'game' 'win/test.js'
Play 'again' 'win/again.js' @{ CRASH = '1'; QUERY = '&debug=1&seed=7' }

# ---- as a player starts it: no test, no help. Without a graphics chip the game can only say so here, but the window is the real one
$first = Start-Process $game -PassThru
$null = $first.Handle
$null = Until { (Get-Process -Id $first.Id -ErrorAction SilentlyContinue).MainWindowTitle } 30
Start-Sleep 3
Photo 'window-1'
Start-Sleep 45
Photo 'window-2'
Check 'it runs like any other program' (-not $first.HasExited)
$second = Start-Process $game -PassThru
$null = $second.Handle
Check 'a second start only calls the first' ($second.WaitForExit(20000) -and $second.ExitCode -eq 0 -and -not $first.HasExited)
$null = (Get-Process -Id $first.Id).CloseMainWindow()
Check 'it closes when it is told to' ($first.WaitForExit(20000)) "code $($first.ExitCode)"
if (-not $first.HasExited) { $first.Kill() }
Check 'it remembers the place of its window' (Test-Path (Join-Path $data 'window.txt')) "$(Get-Content (Join-Path $data 'window.txt') -ErrorAction SilentlyContinue)"
Get-Content (Join-Path $data 'log.txt') -ErrorAction SilentlyContinue | ForEach-Object { Write-Host $_ }

# ---- and away with it
Start-Process (Join-Path $place 'unins000.exe') -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait
Check 'it can be removed' (Until { -not (Test-Path $game) -and -not (Test-Path $links[0]) -and -not (Test-Path $links[1]) } 60)
Check 'progress stays, unless the player says otherwise' (Test-Path $data) $data

if ($env:GITHUB_STEP_SUMMARY) { ('### The Windows app', '', '```') + $script:lines + '```' | Out-File $env:GITHUB_STEP_SUMMARY -Append -Encoding utf8 }
Write-Host "$($script:lines.Count - $script:bad) of $($script:lines.Count) are fine"
exit [int]($script:bad -gt 0)
