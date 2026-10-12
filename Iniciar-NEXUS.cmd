@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "try { $s = Invoke-RestMethod -Uri 'http://127.0.0.1:4174/api/steam/status' -TimeoutSec 2; if ($s.ready -eq $true) { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 (
  start "" "http://127.0.0.1:4174"
  exit /b 0
)
set "NEXUS_NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" (
    set "NEXUS_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
  ) else (
  echo NEXUS necesita Node.js 22 o superior para consultar Steam.
  echo Instala Node.js desde https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
  )
)
if not exist "dist\index.html" (
  echo Falta la web preparada. Utiliza la entrega NEXUS-Steam o ejecuta pnpm build.
  pause
  exit /b 1
)
echo Abre http://127.0.0.1:4174 en tu navegador.
echo Manten esta ventana abierta mientras usas NEXUS. Ctrl+C para cerrar.
"%NEXUS_NODE%" server\index.mjs --open
pause
