param(
    [int]$Port = 3000,
    [int]$SagPort = 24681,
    [switch]$WithSilverBullet,
    [int]$SbPort = 3001,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$BinDir = Join-Path $Root 'bin'
$DataDir = Join-Path $Root 'data'
$SpaceDir = Join-Path $Root 'space'
$LogDir = Join-Path $DataDir 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$MinGitCmd = Join-Path $BinDir 'mingit\cmd'
if (Test-Path $MinGitCmd) {
    $env:PATH = "$MinGitCmd;$env:PATH"
}

$SagCmd = Join-Path $Root 'tools\sag-cli\node_modules\.bin\sag.cmd'
$ServerScript = Join-Path $Root 'server\index.mjs'
$SbExe = Join-Path $BinDir 'silverbullet.exe'
$NodeExe = (Get-Command node -ErrorAction Stop).Source

function Test-LocalPort([int]$TargetPort) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $TargetPort, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(250, $false)
        if ($ok) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

Write-Output '1. Checking SAG-Wiki service and index...'
& $SagCmd config --enable | Out-Null
$sagStatus = (& $SagCmd api status --json) | ConvertFrom-Json
if (-not $sagStatus.running) {
    & $SagCmd api start --host 127.0.0.1 --port $SagPort | Out-Null
}
& $SagCmd add $SpaceDir --types md,txt,html,pdf,docx,pptx,xlsx --json | Out-Null

$existingKeys = (& $SagCmd api key list --json) | ConvertFrom-Json
$mcpFile = Join-Path $DataDir 'sag-mcp.json'
if ($existingKeys.Count -eq 0) {
    & $SagCmd api key create --name "workstation" --path $SpaceDir --json | Out-Null
    $mcpText = (& $SagCmd api mcp config) -join "`n"
    [System.IO.File]::WriteAllText($mcpFile, $mcpText, [System.Text.UTF8Encoding]::new($false))
} elseif (-not (Test-Path $mcpFile)) {
    $mcpText = (& $SagCmd api mcp config) -join "`n"
    [System.IO.File]::WriteAllText($mcpFile, $mcpText, [System.Text.UTF8Encoding]::new($false))
}

Write-Output "2. Starting FlowMark Web App on http://127.0.0.1:$Port..."
if (-not (Test-LocalPort $Port)) {
    $env:WORKSTATION_PORT = "$Port"
    $wsOut = Join-Path $LogDir 'workstation.out.log'
    $wsErr = Join-Path $LogDir 'workstation.err.log'
    $wsProc = Start-Process -FilePath $NodeExe -ArgumentList "`"$ServerScript`"" -WorkingDirectory $Root -WindowStyle Hidden -RedirectStandardOutput $wsOut -RedirectStandardError $wsErr -PassThru
    Set-Content -Path (Join-Path $DataDir 'workstation.pid') -Value $wsProc.Id -Encoding ASCII
}

if ($WithSilverBullet -and (Test-Path $SbExe) -and -not (Test-LocalPort $SbPort)) {
    Write-Output "3. Starting optional SilverBullet raw editor on http://127.0.0.1:$SbPort..."
    $sbOut = Join-Path $LogDir 'silverbullet.out.log'
    $sbErr = Join-Path $LogDir 'silverbullet.err.log'
    $sbProc = Start-Process -FilePath $SbExe -ArgumentList "-L 127.0.0.1 -p $SbPort `"$DataDir`"" -WorkingDirectory $Root -WindowStyle Hidden -RedirectStandardOutput $sbOut -RedirectStandardError $sbErr -PassThru
    Set-Content -Path (Join-Path $DataDir 'silverbullet.pid') -Value $sbProc.Id -Encoding ASCII
}

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    if (Test-LocalPort $Port) {
        $ready = $true
        break
    }
    Start-Sleep -Milliseconds 300
}

if (-not $ready) {
    throw "FlowMark server failed to start within timeout. Check logs in $LogDir"
}

Write-Output "FlowMark ready!"
Write-Output "  FlowMark UI  : http://127.0.0.1:$Port"
Write-Output "  SAG-Wiki MCP : http://127.0.0.1:$SagPort/mcp"

if (-not $NoBrowser) {
    Start-Process "http://127.0.0.1:$Port"
}
