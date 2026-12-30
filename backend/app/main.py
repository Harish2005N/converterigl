import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from . import config
from .routes.api import router
from .utils import storage

async def cleaner():
    while True:
        storage.sweep()
        await asyncio.sleep(30)

@asynccontextmanager
async def lifespan(app):
    config.TEMP_DIR.mkdir(mode=0o700, exist_ok=True)
    task = asyncio.create_task(cleaner())
    yield
    task.cancel()
    for path in config.TEMP_DIR.glob("*"):
        path.unlink(missing_ok=True)

app = FastAPI(title="Smart Image MB Reducer & Quality Enhancer", lifespan=lifespan)

allowed_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def limit_body(request: Request, call_next):
    length = request.headers.get("content-length", "")
    files = config.MAX_BATCH if request.url.path == "/api/batch-process" else 1
    if length.isdigit() and int(length) > config.MAX_UPLOAD * files + 1_000_000:
        return JSONResponse({"detail": "Upload is too large."}, 413)
    return await call_next(request)

app.include_router(router)
