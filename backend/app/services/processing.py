import io
import cv2
import numpy as np
from PIL import Image, ImageColor, ImageEnhance, ImageFilter, ImageOps
from .. import config

FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}

class ImageError(ValueError):
    pass

def load(data: bytes, filename: str):
    if not filename.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        raise ImageError("Only JPG, JPEG, PNG and WebP files are supported.")
    if not data:
        raise ImageError("The file is empty.")
    if len(data) > config.MAX_UPLOAD:
        raise ImageError(f"File is larger than {config.MAX_UPLOAD_MB} MB.")
    try:
        img = Image.open(io.BytesIO(data))
        fmt = img.format
        if fmt not in FORMATS:
            raise ImageError("File content is not a JPG, PNG or WebP image.")
        if img.width * img.height > config.MAX_PIXELS:
            raise ImageError("Image has too many pixels.")
        if getattr(img, "is_animated", False):
            raise ImageError("Animated images are not supported.")
        img = ImageOps.exif_transpose(img)
        alpha = "A" in img.getbands() or "transparency" in img.info
        icc = img.info.get("icc_profile") if img.mode in ("RGB", "RGBA") else None
        img = img.convert("RGBA" if alpha else "RGB")
        if icc:
            img.info["icc_profile"] = icc
    except ImageError:
        raise
    except Exception:
        raise ImageError("The image is corrupted or unreadable.")
    return img, fmt

def resize(img, width=None, height=None, keep_aspect=True):
    if not width and not height:
        return img
    w, h = img.size
    if keep_aspect:
        scale = min(x for x in (width and width / w, height and height / h) if x)
        size = (max(1, round(w * scale)), max(1, round(h * scale)))
    else:
        size = (width or w, height or h)
    if size[0] * size[1] > config.MAX_PIXELS:
        raise ImageError("Requested dimensions are too large.")
    return img.resize(size, Image.LANCZOS)

def encode(img, fmt, quality, background="#ffffff"):
    out = io.BytesIO()
    extra = {"icc_profile": img.info["icc_profile"]} if img.info.get("icc_profile") else {}
    if fmt == "JPEG":
        if img.mode == "RGBA":
            try:
                color = ImageColor.getrgb(background)[:3]
            except ValueError:
                raise ImageError("Invalid background colour.")
            canvas = Image.new("RGB", img.size, color)
            canvas.paste(img, mask=img.getchannel("A"))
            img = canvas
        img.save(out, fmt, quality=quality, optimize=True, progressive=True, **extra)
    elif fmt == "WEBP":
        img.save(out, fmt, quality=quality, lossless=quality == 100, method=4, **extra)
    else:
        if quality < 100:  # PNG is lossless, so size is reduced by limiting the palette
            method = Image.FASTOCTREE if img.mode == "RGBA" else Image.MEDIANCUT
            img = img.quantize(colors=max(8, 256 * quality // 100), method=method)
        img.save(out, fmt, optimize=True, **extra)
    return out.getvalue()

def encode_to_target(img, fmt, max_quality, target, background):
    """Binary search for the highest quality that fits in target bytes."""
    low, high, best = 10, max_quality, None
    while low <= high:
        mid = (low + high) // 2
        data = encode(img, fmt, mid, background)
        if len(data) <= target:
            best, low = (data, mid), mid + 1
        else:
            high = mid - 1
    return best or (encode(img, fmt, 10, background), 10)

def enhance(img, o):
    alpha = img.getchannel("A") if img.mode == "RGBA" else None
    rgb = img.convert("RGB")
    if o.denoise:
        bgr = cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2BGR)
        h = o.denoise / 10
        bgr = cv2.fastNlMeansDenoisingColored(bgr, None, h, h, 7, 21)
        rgb = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    if o.auto:
        fixed = ImageOps.autocontrast(rgb, cutoff=0.5, preserve_tone=True)
        fixed = fixed.filter(ImageFilter.UnsharpMask(radius=1.5, percent=60, threshold=3))
        rgb = Image.blend(rgb, fixed, o.auto_strength / 100)
    for cls, factor in ((ImageEnhance.Brightness, 1 + o.brightness / 200),
                        (ImageEnhance.Contrast, 1 + o.contrast / 200),
                        (ImageEnhance.Color, 1 + o.saturation / 100),
                        (ImageEnhance.Sharpness, 1 + o.sharpness / 50)):
        if factor != 1:
            rgb = cls(rgb).enhance(factor)
    if alpha:
        rgb.putalpha(alpha)
    if img.info.get("icc_profile"):
        rgb.info["icc_profile"] = img.info["icc_profile"]
    return rgb

def process(data: bytes, filename: str, mode: str, o):
    img, source = load(data, filename)
    original_size = img.size
    fmt = source if o.output_format == "keep" else {"jpg": "JPEG", "png": "PNG", "webp": "WEBP"}[o.output_format]
    message = "Done."
    target_met = None
    used = o.quality
    if mode == "compress":
        img = resize(img, o.width, o.height, o.keep_aspect)
        if o.target_kb:
            target = int(o.target_kb * 1024)
            result, used = encode_to_target(img, fmt, o.quality, target, o.background)
            target_met = len(result) <= target
            message = "Target size reached." if target_met else \
                "Target size could not be reached. This is the smallest result; try smaller dimensions or WebP."
        else:
            result = encode(img, fmt, o.quality, o.background)
        if fmt == source and img.size == original_size and len(result) >= len(data) and target_met is not False:
            result, message = data, "Already well optimised, so the original file was kept."
    else:
        if mode == "enhance":
            img = enhance(img, o)
        used = 100 if fmt == "PNG" else o.quality  # PNG stays lossless here
        result = encode(img, fmt, used, o.background)
    return result, {
        "extension": FORMATS[fmt], "original_size": len(data), "size": len(result),
        "reduction": round((1 - len(result) / len(data)) * 100, 1),
        "original_width": original_size[0], "original_height": original_size[1],
        "width": img.width, "height": img.height, "quality": used,
        "target_met": target_met, "message": message,
    }
