@echo off
chcp 65001 >nul
setlocal
title LifeOS IA - instalar
set "LIFEOS_IA_PASTA=%~dp0."
set "BASE=%LOCALAPPDATA%\LifeOS-IA"
set "VERSAO=v24.24.0"
set "ASSINATURA=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
set "ZIP=%BASE%\node.zip"
if not exist "%~dp0codigo\instalar.mjs" (
  echo Extraia o arquivo .zip inteiro antes de abrir este instalador.
  goto fim_erro
)
echo.
echo   LIFEOS NO COMPUTADOR
echo.
echo   Vou baixar três coisas gratuitas: o Node.js, um motor de IA e o modelo Qwen3.5 4B.
echo   Ocupam cerca de 3 GB em %BASE%
echo   Não uso administrador, não mexo no driver, no registro nem em outros programas.
echo   Para remover tudo, abra o desinstalar. Os detalhes estão no LEIA-ME.txt.
echo.
if /i "%~1"=="/sim" goto seguir
set "R="
set /p "R=  Posso instalar? (S/N) "
if /i not "%R%"=="S" if /i not "%R%"=="SIM" (
  echo   Tudo bem. Nada foi instalado.
  goto fim
)
:seguir
if not exist "%BASE%\programa" mkdir "%BASE%\programa"
if not exist "%BASE%\programa" (
  echo Não consegui criar a pasta %BASE%.
  goto fim_erro
)
if exist "%BASE%\node\node.exe" (
  echo [1 de 4] O Node.js já está aqui.
  goto codigo
)
echo.
echo [1 de 4] Baixando o Node.js...
"%SystemRoot%\System32\curl.exe" -fL --retry 5 --progress-bar -o "%ZIP%" "https://nodejs.org/dist/%VERSAO%/node-%VERSAO%-win-x64.zip"
if errorlevel 1 (
  echo Não consegui baixar o Node.js. Confira a internet e abra de novo.
  goto fim_erro
)
"%SystemRoot%\System32\certutil.exe" -hashfile "%ZIP%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i "%ASSINATURA%" >nul
if errorlevel 1 (
  del "%ZIP%"
  echo O arquivo do Node.js chegou diferente do original. Apaguei e parei aqui.
  goto fim_erro
)
"%SystemRoot%\System32\tar.exe" -xf "%ZIP%" -C "%BASE%"
if errorlevel 1 (
  echo Não consegui abrir o arquivo do Node.js.
  goto fim_erro
)
if exist "%BASE%\node" rmdir /s /q "%BASE%\node"
move "%BASE%\node-%VERSAO%-win-x64" "%BASE%\node" >nul
del "%ZIP%"
:codigo
"%SystemRoot%\System32\xcopy.exe" "%~dp0codigo" "%BASE%\programa" /e /i /y /q >nul
if errorlevel 1 (
  echo Não consegui copiar o programa.
  goto fim_erro
)
"%BASE%\node\node.exe" "%BASE%\programa\instalar.mjs" %2 %3
if errorlevel 1 goto fim_erro
:fim
if /i not "%~1"=="/sim" pause
exit /b 0
:fim_erro
if /i not "%~1"=="/sim" pause
exit /b 1
