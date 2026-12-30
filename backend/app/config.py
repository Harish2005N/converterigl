import os, tempfile
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "20"))
MAX_UPLOAD = MAX_UPLOAD_MB * 1024 * 1024
MAX_BATCH = int(os.getenv("MAX_BATCH_FILES", "20"))
MAX_PIXELS = int(os.getenv("MAX_MEGAPIXELS", "40")) * 1_000_000
TTL = min(int(os.getenv("FILE_TTL_SECONDS", "840")), 840)  # + 30s sweep stays under 15 min
TEMP_DIR = Path(tempfile.gettempdir()) / "smart-image-tool"
