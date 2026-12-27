# Builds the Windows app and its installer: dist/Rivermere-GP-Setup.exe
#   pwsh win/build.ps1 [-Version 1.2.3]
# Needs Windows, Node.js, the .NET SDK and Inno Setup 6.7 or newer. The rest comes with the packages.
param([string]$Version)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Step([string]$What, [scriptblock]$How) {
  Write-Host "== $What"
  & $How
  if ($LASTEXITCODE -ne 0) { throw "$What could not be built" }
}

if (-not $Version) { $Version = (Get-Content 'package.json' -Raw | ConvertFrom-Json).version }
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "A version looks like 1.2.3, not like '$Version'" }

Step 'The game' { node build.mjs }
Step 'The app' { dotnet build win/RivermereGP.csproj --configuration Release --nologo "-p:Version=$Version" }

$out = 'win/bin/Release/net48'
$parts = 'Rivermere GP.exe', 'Rivermere GP.exe.config', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'runtimes/win-x64/native/WebView2Loader.dll', 'game/game.html', 'licences/WebView2.txt'
foreach ($part in $parts) {
  if (-not (Test-Path "$out/$part")) {
    Get-ChildItem $out -Recurse -File | ForEach-Object { Write-Host $_.FullName }
    throw "$part is missing"
  }
}

# Microsoft's small installer for WebView2 goes along for computers that do not have it. Only the real one: its signature is checked
Write-Host '== WebView2'
$small = 'win/obj/MicrosoftEdgeWebview2Setup.exe'
Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $small
$signature = Get-AuthenticodeSignature $small
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation') { throw "The installer for WebView2 is not signed by Microsoft: $($signature.Status)" }

$compiler = Get-ChildItem "${env:ProgramFiles(x86)}/Inno Setup */ISCC.exe", "$env:ProgramFiles/Inno Setup */ISCC.exe" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
if (-not $compiler) { throw 'Inno Setup is missing: https://jrsoftware.org/isinfo.php' }
Step 'The installer' { & $compiler.FullName '/Qp' "/DVersion=$Version" 'win/setup.iss' }

$setup = Get-Item 'dist/Rivermere-GP-Setup.exe'
Write-Host ('dist/{0}, version {1}, {2:N1} MB' -f $setup.Name, $Version, ($setup.Length / 1MB))
