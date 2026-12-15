param(
    [switch]$SkipBuild,
    [switch]$SkipNpm
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$BinDir = Join-Path $Root 'bin'
$DataDir = Join-Path $Root 'data'
$LogDir = Join-Path $DataDir 'logs'
$SpaceDir = Join-Path $Root 'space'
$WebDir = Join-Path $Root 'web'
$SagDir = Join-Path $Root 'tools\sag-cli'

Write-Output '=== FlowMark Dependency Setup ==='

# 1. Verify Node.js & npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    throw 'Node.js (>= 18) and npm are required. Please install Node.js LTS from https://nodejs.org/ and re-run this script.'
}
Write-Output ("Node : " + (& $nodeCmd.Source -v))
Write-Output ("npm  : " + (& $npmCmd.Source -v))

# 2. Verify Git (bundled MinGit or system Git)
$MinGitExe = Join-Path $BinDir 'mingit\cmd\git.exe'
$GitExe = $null
if (Test-Path $MinGitExe) {
    $GitExe = $MinGitExe
} else {
    $sysGit = Get-Command git -ErrorAction SilentlyContinue
    if ($sysGit) {
        $GitExe = $sysGit.Source
    }
}
if (-not $GitExe) {
    throw 'Git was not found. Install Git for Windows (e.g. `winget install --id Git.Git -e`) or place portable MinGit under `bin/mingit/`.'
}
Write-Output ("Git  : " + (& $GitExe --version))

# 3. Install npm packages (SAG-Wiki CLI + Web UI)
if (-not $SkipNpm) {
    Write-Output 'Installing SAG-Wiki CLI dependencies (tools/sag-cli)...'
    Push-Location $SagDir
    try {
        if (Test-Path 'package-lock.json') {
            & $npmCmd.Source ci --no-audit --no-fund
        } else {
            & $npmCmd.Source install --no-audit --no-fund
        }
        if ($LASTEXITCODE -ne 0) { throw 'npm install failed in tools/sag-cli' }
    } finally {
        Pop-Location
    }

    Write-Output 'Installing Web UI dependencies (web/)...'
    Push-Location $WebDir
    try {
        if (Test-Path 'package-lock.json') {
            & $npmCmd.Source ci --no-audit --no-fund
        } else {
            & $npmCmd.Source install --no-audit --no-fund
        }
        if ($LASTEXITCODE -ne 0) { throw 'npm install failed in web/' }
    } finally {
        Pop-Location
    }
}

# 4. Build Web UI bundle
if (-not $SkipBuild) {
    Write-Output 'Building frontend static assets (web/dist/)...'
    Push-Location $WebDir
    try {
        & $npmCmd.Source run build
        if ($LASTEXITCODE -ne 0) { throw 'npm run build failed in web/' }
    } finally {
        Pop-Location
    }
}

# 5. Ensure local runtime directories & placeholder Secrets.md exist
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $SpaceDir 'Daily') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $SpaceDir 'Projects') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $SpaceDir 'Docs') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $SpaceDir 'Reports') | Out-Null

$SecretsFile = Join-Path $SpaceDir 'Library\Secrets.md'
if (-not (Test-Path $SecretsFile)) {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $SecretsFile) | Out-Null
    $template = @(
        '# Local Secrets (gitignored)'
        ''
        'This file remains local only and is excluded from Git.'
        'Configure your LLM API key directly in the web UI via Model & Keys (bottom-left).'
        'If using the optional SilverBullet raw editor mode, add custom tokens here per Library/Config.md.'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText($SecretsFile, $template + "`r`n", [System.Text.UTF8Encoding]::new($false))
    Write-Output 'Created local template: space/Library/Secrets.md'
}

# 6. Initialize isolated workspace snapshot repository under data/space-git if absent
$SpaceGitDir = Join-Path $DataDir 'space-git'
if (-not (Test-Path $SpaceGitDir)) {
    Write-Output 'Initializing isolated workspace Git safety repository (data/space-git)...'
    & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir init -b main | Out-Null
    & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir config user.name 'FlowMark Guard' | Out-Null
    & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir config user.email 'guard@localhost' | Out-Null
    & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir add -A | Out-Null
    $dirty = & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir status --porcelain
    if ($dirty) {
        & $GitExe --git-dir $SpaceGitDir --work-tree $SpaceDir commit -m 'init: workspace safety baseline' | Out-Null
    }
}

Write-Output ''
Write-Output 'Setup complete! Next step:'
Write-Output '  .\scripts\start-workstation.ps1'
