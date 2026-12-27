# Leitet alle Schreibpfade der Entwicklungswerkzeuge in den Projektordner um.
# Gilt nur für die aktuelle PowerShell-Sitzung. Aufruf:  . .\scripts\env.ps1
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.cache'
foreach ($d in 'npm', 'tmp', 'node-compile', 'playwright', 'npm-prefix') {
  New-Item -ItemType Directory -Force (Join-Path $cache $d) | Out-Null
}
$env:TEMP = Join-Path $cache 'tmp'
$env:TMP = $env:TEMP
$env:npm_config_cache = Join-Path $cache 'npm'
$env:npm_config_prefix = Join-Path $cache 'npm-prefix'
$env:NPM_CONFIG_USERCONFIG = Join-Path $cache 'npmrc-user'
$env:NPM_CONFIG_UPDATE_NOTIFIER = 'false'
$env:NODE_COMPILE_CACHE = Join-Path $cache 'node-compile'
$env:NODE_REPL_HISTORY = Join-Path $cache 'node_repl_history'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $cache 'playwright'
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
