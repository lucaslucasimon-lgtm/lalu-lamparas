@echo off
title Lalu Lamparas
where chrome >nul 2>&1
if %errorlevel%==0 (
  start "" chrome --app=https://lalu-lamparas.vercel.app
  exit /b
)
where msedge >nul 2>&1
if %errorlevel%==0 (
  start "" msedge --app=https://lalu-lamparas.vercel.app
  exit /b
)
start "" https://lalu-lamparas.vercel.app
