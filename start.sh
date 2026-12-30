#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r backend/requirements.txt
[ -d frontend/node_modules ] || (cd frontend && npm install)
.venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000 &
trap "kill $!" EXIT
cd frontend && npm run dev
