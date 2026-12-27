@echo off
chcp 65001 >nul
title Mathematics Explorer
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js wurde nicht gefunden. Benötigt wird Version 22 oder neuer.
  pause
  exit /b 1
)
node scripts\start.mjs %*
if errorlevel 1 pause
