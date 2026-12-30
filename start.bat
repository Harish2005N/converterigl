@echo off
cd /d "%~dp0"
if not exist .venv python -m venv .venv || goto :fail
.venv\Scripts\python -m pip install -q -r backend\requirements.txt || goto :fail
if not exist frontend\node_modules (pushd frontend & call npm install & popd)
start "Smart Image API" .venv\Scripts\python -m uvicorn app.main:app --app-dir backend --port 8000
cd frontend
call npm run dev
goto :eof
:fail
echo Setup failed. Check that Python is installed.
pause
