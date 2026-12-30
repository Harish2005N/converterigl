# Smart Image MB Reducer & Quality Enhancer

Web app to compress, enhance and convert JPG, PNG and WebP images.

## Features
Quality (10-100%) and target-size compression, resizing, enhancement (auto, brightness, contrast, saturation, sharpness, noise), format conversion, before/after slider, batch processing with ZIP download, drag and drop, dark mode.

## Stack
React, Vite, Tailwind CSS, Lucide; FastAPI, Pillow, OpenCV, NumPy, Uvicorn.

## Structure
    backend/app/  main.py, config.py, routes/, services/, utils/
    frontend/src/ components/, pages/, services/, hooks/, App.jsx

## Requirements
Python 3.10+, Node.js 18+ (20+ recommended).

## Run
Linux/Ubuntu (may need `sudo apt install python3-venv`): `./start.sh`
Windows: double-click `start.bat`
Then open http://localhost:5173

Manual install, from the project folder:

    python3 -m venv .venv
    .venv/bin/pip install -r backend/requirements.txt     # Windows: .venv\Scripts\pip
    .venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000
    # second terminal
    cd frontend && npm install && npm run dev

Optional settings: copy `.env.example` to `.env`.

## Use
Pick a tool, add images, adjust settings, press Process, then download.

## API
Interactive docs: http://127.0.0.1:8000/docs. POST bodies are multipart form data.

| Endpoint | Fields |
|---|---|
| POST /api/compress | file, quality, target_kb, width, height, keep_aspect, output_format, background |
| POST /api/enhance | file, brightness/contrast/saturation (-100..100), sharpness, denoise (0..100), auto, auto_strength |
| POST /api/convert | file, output_format (jpg, png, webp), quality, background |
| POST /api/batch-process | files[], mode, plus the fields above |
| GET /api/download/{file_id} | one-time download |
| GET /api/health | status and limits |

## Privacy and temporary storage
No database. Uploads are processed in memory (large ones are briefly spooled to a temp file by the web framework). Results go to `smart-image-tool` in the system temp folder under random IDs, are deleted after download, and otherwise expire after 14 minutes with a sweep every 30 seconds. The folder is emptied on shutdown; after a crash, old files are removed at next start. The browser keeps its copy until you clear it or leave the page. Images with unchanged "original kept" results retain their metadata. Run a single server process.

## Behaviour notes
- In compression, PNG below 100% quality reduces colours (lossy). Enhance and Convert always write lossless PNG.
- If a target size cannot be reached, the smallest result is returned with a warning. Dimensions are never changed automatically.
- Animated images are not supported.
- For local use: there is no authentication or rate limiting.

## Troubleshooting
- "Cannot reach the server": check the backend is running on port 8000.
- Port in use: change it in the start script and `vite.config.js`.
- Noise reduction is slow on large photos: resize first or lower it to 0.
