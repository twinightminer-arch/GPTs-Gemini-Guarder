param([Parameter(Mandatory=$true)][string]$InstallDir)
$ErrorActionPreference = 'Stop'
$expected = [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE 'AppData\Local\Programs\GPTDaddy'))
if (-not [string]::Equals([IO.Path]::GetFullPath($InstallDir).TrimEnd('\'), $expected, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected installation directory' }
$processes = @(Get-CimInstance Win32_Process)
foreach ($process in $processes) {
  if ($process.ProcessId -eq $PID) { continue }
  $exe = [string]$process.ExecutablePath
  $command = [string]$process.CommandLine
  $ownedBinary = [string]::Equals($exe,(Join-Path $expected 'gemini-window.exe'),[StringComparison]::OrdinalIgnoreCase) -or ([string]::Equals($exe,(Join-Path $expected 'node.exe'),[StringComparison]::OrdinalIgnoreCase) -and $command.Contains((Join-Path $expected 'main.mjs')))
  $ownedRunner = $process.Name -eq 'powershell.exe' -and $command.Contains((Join-Path $expected 'scripts\runtime-daemon.ps1'))
  if ($ownedBinary -or $ownedRunner) { Stop-Process -Id $process.ProcessId -ErrorAction SilentlyContinue }
}
