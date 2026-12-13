@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 goto missing
where npm.cmd >nul 2>&1
if errorlevel 1 goto missing
call npm ci --ignore-scripts --omit=dev --no-audit --no-fund --prefer-offline
if errorlevel 1 goto failed
if not exist .env node -e "const fs=require('fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('VAULT_KEY=','VAULT_KEY='+require('crypto').randomBytes(32).toString('hex')),{flag:'wx'})"
if errorlevel 1 goto failed
echo Keep this window open for schedules. Back up data and .env together.
if not defined SJ_HEADLESS start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 3; Start-Process 'http://127.0.0.1:8766/'"
call npm start
if errorlevel 1 goto failed
exit /b
:missing
echo Install Node.js 24 with npm from https://nodejs.org/ and reopen this file.
pause
exit /b 1
:failed
echo Startup failed. Check npm connectivity, folder permissions and port 8766 above.
pause
exit /b 1
