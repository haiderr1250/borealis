@echo off
setlocal
set "BOT=%~dp0"

if not exist "%BOT%run.pid" (
  echo Borealis is not running.
  exit /b 0
)

wscript //nologo "%BOT%stop.vbs"
