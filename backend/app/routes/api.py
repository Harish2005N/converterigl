import io, os, shutil, subprocess, tempfile, zipfile
from pathlib import Path
from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask
from .. import config
from ..services.processing import ImageError, process
from ..utils import storage

router = APIRouter(prefix="/api")
SUFFIX = {"compress": "compressed", "enhance": "enhanced", "convert": "converted"}

class Options:
    def __init__(self,
                 quality: int = Form(80, ge=10, le=100),
                 target_kb: Optional[float] = Form(None, gt=0),
                 width: Optional[int] = Form(None, ge=1, le=12000),
                 height: Optional[int] = Form(None, ge=1, le=12000),
                 keep_aspect: bool = Form(True),
                 output_format: Literal["keep", "jpg", "png", "webp"] = Form("keep"),
                 background: str = Form("#ffffff", pattern="^#[0-9a-fA-F]{6}$"),
                 brightness: int = Form(0, ge=-100, le=100),
                 contrast: int = Form(0, ge=-100, le=100),
                 saturation: int = Form(0, ge=-100, le=100),
                 sharpness: int = Form(0, ge=0, le=100),
                 denoise: int = Form(0, ge=0, le=100),
                 auto: bool = Form(False),
                 auto_strength: int = Form(70, ge=0, le=100)):
        self.__dict__.update({k: v for k, v in locals().items() if k != "self"})

def run(upload: UploadFile, mode: str, options: Options):
    data = upload.file.read(config.MAX_UPLOAD + 1)
    result, info = process(data, upload.filename or "", mode, options)
    info["filename"] = f"{storage.safe_stem(upload.filename)}_{SUFFIX[mode]}.{info.pop('extension')}"
    return result, info

def single(upload, mode, options):
    try:
        result, info = run(upload, mode, options)
    except ImageError as e:
        raise HTTPException(400, str(e))
    info["file_id"] = storage.save(result, info["filename"])
    return info

# Plain "def" routes run in a thread pool, so processing does not block the server.
@router.post("/compress")
def compress(file: UploadFile = File(...), o: Options = Depends()):
    return single(file, "compress", o)

@router.post("/enhance")
def enhance(file: UploadFile = File(...), o: Options = Depends()):
    return single(file, "enhance", o)

@router.post("/convert")
def convert(file: UploadFile = File(...), o: Options = Depends()):
    if o.output_format == "keep":
        raise HTTPException(422, "Choose an output format.")
    return single(file, "convert", o)

@router.post("/pdf-to-word")
def pdf_to_word(file: UploadFile = File(...)):
    data = file.file.read(config.MAX_UPLOAD + 1)
    if len(data) > config.MAX_UPLOAD:
        raise HTTPException(413, "File is too large.")
    stem = storage.safe_stem(file.filename or "document")
    with tempfile.TemporaryDirectory() as tmp:
        in_path = Path(tmp) / f"{stem}.pdf"
        out_path = Path(tmp) / f"{stem}.docx"
        in_path.write_bytes(data)
        try:
            from pdf2docx import Converter
            cv = Converter(str(in_path))
            cv.convert(str(out_path))
            cv.close()
        except Exception as e:
            raise HTTPException(400, f"PDF to Word conversion failed: {e}")
        out_bytes = out_path.read_bytes()
    file_id = storage.save(out_bytes, f"{stem}.docx")
    return {
        "file_id": file_id,
        "filename": f"{stem}.docx",
        "original_size": len(data),
        "processed_size": len(out_bytes),
    }

@router.post("/pptx-to-pdf")
def pptx_to_pdf(file: UploadFile = File(...)):
    data = file.file.read(config.MAX_UPLOAD + 1)
    if len(data) > config.MAX_UPLOAD:
        raise HTTPException(413, "File is too large.")
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise HTTPException(501, "LibreOffice is not installed on this server. Deploy backend with Docker.")
    stem = storage.safe_stem(file.filename or "presentation")
    ext = Path(file.filename or "").suffix.lower() or ".pptx"
    with tempfile.TemporaryDirectory() as tmp:
        in_path = Path(tmp) / f"{stem}{ext}"
        in_path.write_bytes(data)
        proc = subprocess.run(
            [soffice, "--headless", "--convert-to", "pdf", "--outdir", tmp, str(in_path)],
            capture_output=True,
            text=True,
            timeout=120,
        )
        out_path = Path(tmp) / f"{stem}.pdf"
        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(400, f"PowerPoint conversion failed: {proc.stderr or proc.stdout}")
        out_bytes = out_path.read_bytes()
    file_id = storage.save(out_bytes, f"{stem}.pdf")
    return {
        "file_id": file_id,
        "filename": f"{stem}.pdf",
        "original_size": len(data),
        "processed_size": len(out_bytes),
    }

@router.post("/batch-process")
def batch(files: List[UploadFile] = File(...),
          mode: Literal["compress", "enhance", "convert"] = Form(...),
          o: Options = Depends()):
    if len(files) > config.MAX_BATCH:
        raise HTTPException(400, f"Upload at most {config.MAX_BATCH} files.")
    if mode == "convert" and o.output_format == "keep":
        raise HTTPException(422, "Choose an output format.")
    results, names, archive = [], set(), io.BytesIO()
    with zipfile.ZipFile(archive, "w") as z:
        for index, upload in enumerate(files):
            try:
                data, info = run(upload, mode, o)
            except ImageError as e:
                results.append({"index": index, "source": upload.filename, "error": str(e)})
                continue
            stem, ext = info["filename"].rsplit(".", 1)
            name, n = info["filename"], 2
            while name in names:
                name, n = f"{stem}_{n}.{ext}", n + 1
            names.add(name)
            z.writestr(name, data)
            info.update(filename=name, index=index, source=upload.filename,
                        file_id=storage.save(data, name))
            results.append(info)
    if not names:
        raise HTTPException(400, "No file could be processed: " + results[0]["error"])
    return {"results": results, "zip_id": storage.save(archive.getvalue(), "processed_images.zip")}

@router.get("/download/{file_id}")
def download(file_id: str):
    path = storage.find(file_id)
    if not path:
        raise HTTPException(404, "File not found or expired. Process the image again.")
    return FileResponse(path, filename=path.name.split("__", 1)[1],
                        headers={"Cache-Control": "no-store"},
                        background=BackgroundTask(path.unlink, missing_ok=True))

@router.get("/health")
def health():
    return {"status": "ok", "max_upload_mb": config.MAX_UPLOAD_MB, "max_batch_files": config.MAX_BATCH}
