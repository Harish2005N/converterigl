import re, time, uuid
from .. import config

def save(data: bytes, name: str) -> str:
    config.TEMP_DIR.mkdir(mode=0o700, exist_ok=True)
    file_id = uuid.uuid4().hex
    (config.TEMP_DIR / f"{file_id}__{name}").write_bytes(data)
    return file_id

def find(file_id: str):
    if not re.fullmatch(r"[0-9a-f]{32}", file_id):
        return None
    path = next(config.TEMP_DIR.glob(f"{file_id}__*"), None)
    if path and time.time() - path.stat().st_mtime > config.TTL:
        path.unlink(missing_ok=True)
        return None
    return path

def sweep():
    for path in config.TEMP_DIR.glob("*"):
        try:
            if time.time() - path.stat().st_mtime > config.TTL:
                path.unlink()
        except OSError:
            pass

def safe_stem(filename: str) -> str:
    base = (filename or "").replace("\\", "/").split("/")[-1].rsplit(".", 1)[0]
    return re.sub(r"[^A-Za-z0-9_-]+", "_", base).strip("_")[:60] or "image"
