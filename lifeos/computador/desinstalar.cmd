@echo off
chcp 65001 >nul
setlocal
title LifeOS IA - desinstalar
set "BASE=%LOCALAPPDATA%\LifeOS-IA"
if not exist "%BASE%" (
  echo Não há nada instalado.
  goto fim
)
echo.
echo   Vou desligar a IA e apagar %BASE%
echo   Seus dados do LifeOS não ficam aqui e não são tocados.
echo.
if /i "%~1"=="/sim" goto seguir
set "R="
set /p "R=  Posso apagar? (S/N) "
if /i not "%R%"=="S" if /i not "%R%"=="SIM" (
  echo   Tudo bem. Nada foi apagado.
  goto fim
)
:seguir
if exist "%BASE%\programa\parar.mjs" if exist "%BASE%\node\node.exe" "%BASE%\node\node.exe" "%BASE%\programa\parar.mjs" --desinstalar
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\LifeOS-IA.cmd" del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\LifeOS-IA.cmd"
rmdir /s /q "%BASE%"
if exist "%BASE%" (
  echo Alguma coisa ainda está aberta. Feche as janelas da LifeOS IA e tente de novo.
  if /i not "%~1"=="/sim" pause
  exit /b 1
)
echo   Pronto. Agora pode apagar esta pasta também.
:fim
if /i not "%~1"=="/sim" pause
exit /b 0
