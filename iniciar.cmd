@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo O Node.js nao foi encontrado. Instale em https://nodejs.org & pause & exit /b 1)
start "Red Beard Beer" /min node server.js --abrir
