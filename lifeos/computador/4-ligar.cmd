@echo off
chcp 65001 >nul
setlocal
title LifeOS IA
set "LIFEOS_IA_PASTA=%~dp0."
set "BASE=%LOCALAPPDATA%\LifeOS-IA"
if not exist "%BASE%\node\node.exe" (
  echo Ainda não está instalado. Abra o 1-instalar.
  pause
  exit /b 1
)
"%BASE%\node\node.exe" "%BASE%\programa\ligar.mjs" %*
set "S=%ERRORLEVEL%"
if not "%S%"=="0" pause
exit /b %S%
