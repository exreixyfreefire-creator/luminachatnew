"""
Hybrid Media Storage Manager (Oracle Cloud 200 GB Local SSD + Cloudflare R2 Fallback)
Includes:
  - Automatic WhatsApp-style TTL Auto-Delete (default 30 days)
  - 85% Disk Usage FIFO Auto-Cleanup (prevents disk-full crashes forever)
  - Streaming HTTP Range-compatible local file storage for instant video seeking
"""

import asyncio
import os
import shutil
import time
from pathlib import Path
from typing import Optional

from r2_storage import upload_to_r2

_RAW_STORAGE_MODE = os.getenv("STORAGE_MODE", "").strip().lower()
STORAGE_MODE = _RAW_STORAGE_MODE or ("r2" if (os.getenv("R2_ENDPOINT_URL") and os.getenv("R2_ACCESS_KEY_ID")) else "oracle_local")
MEDIA_ROOT = Path(os.getenv("ORACLE_MEDIA_DIR", "/tmp/wavely_media"))
PUBLIC_BASE_URL = os.getenv("PUBLIC_MEDIA_BASE_URL", "").strip().rstrip("/")
MEDIA_TTL_DAYS = int(os.getenv("MEDIA_TTL_DAYS", "30"))
DISK_MAX_PERCENT = float(os.getenv("DISK_MAX_PERCENT", "85.0"))
DISK_TARGET_PERCENT = float(os.getenv("DISK_TARGET_PERCENT", "75.0"))


def ensure_media_dir():
    if STORAGE_MODE == "oracle_local":
        MEDIA_ROOT.mkdir(parents=True, exist_ok=True)


def save_media_file(local_path: Path, object_key: str, content_type: str = "application/octet-stream", request_base_url: str = "") -> str:
    """Stores media on Oracle Cloud Local Block Storage (default) or Cloudflare R2."""
    clean_key = object_key.lstrip("/")
    if STORAGE_MODE == "r2":
        return upload_to_r2(local_path, clean_key, content_type)

    ensure_media_dir()
    dest = MEDIA_ROOT / clean_key
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(str(local_path), str(dest))

    base = PUBLIC_BASE_URL or request_base_url.rstrip("/")
    return f"{base}/media/{clean_key}" if base else f"/media/{clean_key}"


def run_storage_cleanup_once() -> dict:
    """Runs TTL (30-day) + 85% FIFO cleanup on Oracle Local Block Storage."""
    if STORAGE_MODE != "oracle_local" or not MEDIA_ROOT.exists():
        return {"mode": STORAGE_MODE, "deleted_ttl": 0, "deleted_fifo": 0}

    now = time.time()
    ttl_cutoff = now - (MEDIA_TTL_DAYS * 86400)
    deleted_ttl = 0
    deleted_fifo = 0

    all_files = []
    for p in MEDIA_ROOT.rglob("*"):
        if p.is_file():
            try:
                st = p.stat()
                if st.st_mtime < ttl_cutoff:
                    p.unlink(missing_ok=True)
                    deleted_ttl += 1
                else:
                    all_files.append((st.st_mtime, st.st_size, p))
            except Exception:
                pass

    # FIFO cleanup if disk usage exceeds 85%
    try:
        usage = shutil.disk_usage(str(MEDIA_ROOT))
        used_pct = (usage.used / usage.total) * 100.0 if usage.total else 0.0
        if used_pct >= DISK_MAX_PERCENT and all_files:
            all_files.sort(key=lambda x: x[0])  # oldest first
            bytes_to_free = int(((used_pct - DISK_TARGET_PERCENT) / 100.0) * usage.total)
            freed = 0
            for _, fsize, fpath in all_files:
                if freed >= bytes_to_free:
                    break
                try:
                    fpath.unlink(missing_ok=True)
                    freed += fsize
                    deleted_fifo += 1
                except Exception:
                    pass
    except Exception as exc:
        print(f"[storage] FIFO check error: {exc}")

    return {"mode": STORAGE_MODE, "deleted_ttl": deleted_ttl, "deleted_fifo": deleted_fifo}


async def storage_cleanup_background_loop():
    """Periodic 6-hour storage guardian loop."""
    while True:
        try:
            res = await asyncio.to_thread(run_storage_cleanup_once)
            if res.get("deleted_ttl") or res.get("deleted_fifo"):
                print(f"[storage] Cleanup complete: {res}")
        except Exception as exc:
            print(f"[storage] Cleanup loop error: {exc}")
        await asyncio.sleep(6 * 3600)
