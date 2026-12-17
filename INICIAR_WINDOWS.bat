@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if %errorlevel%==0 (
  set "PY=py"
) else (
  set "PY=python"
)
if not exist ".venv\Scripts\python.exe" (
  echo [Arquivo] Criando ambiente Python...
  %PY% -m venv .venv
  if errorlevel 1 goto :error
)
echo [Arquivo] Instalando dependencias...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto :error
echo.
echo [Arquivo] Acesse http://127.0.0.1:8000
".venv\Scripts\python.exe" -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
pause
exit /b 0
:error
echo.
echo Nao foi possivel iniciar. Verifique se o Python esta instalado e adicionado ao PATH.
pause
exit /b 1
