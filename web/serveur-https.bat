@echo off
rem Serveur HTTPS « en classe » (évaluations) : double-cliquer pour lancer.
rem Construit le site s'il n'existe pas encore, gère les certificats, puis sert sur le port 3443.
rem Pour reconstruire le site avant de servir : serveur-https.bat --build
cd /d "%~dp0"
call npm run serveur-https -- %*
pause
