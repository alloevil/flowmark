param(
    [switch]$StopSag
)

$Root = Split-Path -Parent $PSScriptRoot
$DataDir = Join-Path $Root 'data'
$SagCmd = Join-Path $Root 'tools\sag-cli\node_modules\.bin\sag.cmd'

foreach ($name in @('workstation', 'silverbullet', 'guard')) {
    $pidFile = Join-Path $DataDir "$name.pid"
    if (Test-Path $pidFile) {
        $procId = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()
        if ($procId -match '^\d+$') {
            $p = Get-Process -Id ([int]$procId) -ErrorAction SilentlyContinue
            if ($p) {
                Stop-Process -Id ([int]$procId) -Force -ErrorAction SilentlyContinue
                Write-Output "Stopped $name (PID $procId)"
            }
        }
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
}

if ($StopSag -and (Test-Path $SagCmd)) {
    & $SagCmd api stop
    Write-Output 'Stopped SAG-Wiki API'
}

Write-Output 'FlowMark stopped.'
