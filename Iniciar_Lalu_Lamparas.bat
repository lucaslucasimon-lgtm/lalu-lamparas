@echo off
title Lalu Lamparas
cd /d "%~dp0"
echo Iniciando Lalu Lamparas en http://localhost:3000 ...
start "" http://localhost:3000
npm.cmd run dev
pause
