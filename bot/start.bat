@echo off
setlocal enabledelayedexpansion
set "BOT=%~dp0"
set "ROOT=%~dp0.."

if exist "%BOT%run.pid" (
  set "PID="
  set /p PID=<"%BOT%run.pid"
  if defined PID (
    tasklist /FI "PID eq !PID!" 2>nul | findstr /C:"!PID!" >nul
    if not errorlevel 1 (
      echo Borealis is already running ^(pid !PID!^).
      exit /b 0
    )
  )
  del /q "%BOT%run.pid" >nul 2>nul
)

if not exist "%ROOT%\.tools\node\node.exe" (
  where node >nul 2>nul || (
    echo Node.js not found. Install Node 20+ or keep the portable copy in .tools\node.
    pause
    exit /b 1
  )
)

wscript //nologo "%BOT%start.vbs"