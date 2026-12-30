"""
Standalone Cloudflare R2 Storage Helper (boto3 S3-compatible).
Extracted cleanly from Lumina Edu LK without Telethon dependencies.
"""

import os
from pathlib import Path
from typing import Optional

import boto3
from boto3.s3.transfer import TransferConfig
from botocore.config import Config

R2_ENDPOINT = os.getenv("R2_ENDPOINT_URL", "")
R2_ACCESS_KEY = os.getenv("R2_ACCESS_KEY_ID", "")
R2_SECRET_KEY = os.getenv("R2_SECRET_ACCESS_KEY", "")
R2_BUCKET = os.getenv("R2_BUCKET_NAME", "lumina-edu-lk-media")
R2_PUBLIC_BASE = os.getenv("R2_PUBLIC_CDN_URL", "https://lumina-cdn.alstudyhub6.workers.dev")

_s3_client = None
_s3_transfer_cfg = TransferConfig(
    multipart_threshold=16 * 1024 * 1024,
    max_concurrency=3,
    multipart_chunksize=4 * 1024 * 1024,
    max_io_queue=4,
    io_chunksize=262144,
    use_threads=True,
)


def get_r2_client():
    global _s3_client
    if _s3_client is None and R2_ENDPOINT and R2_ACCESS_KEY and R2_SECRET_KEY:
        _s3_client = boto3.client(
            "s3",
            endpoint_url=R2_ENDPOINT,
            aws_access_key_id=R2_ACCESS_KEY,
            aws_secret_access_key=R2_SECRET_KEY,
            config=Config(
                max_pool_connections=32,
                tcp_keepalive=True,
                retries={"max_attempts": 2, "mode": "standard"},
            ),
        )
    return _s3_client


def upload_to_r2(local_path: Path, object_key: str, content_type: str = "application/octet-stream") -> str:
    s3 = get_r2_client()
    if s3 is None:
        return f"{R2_PUBLIC_BASE.rstrip('/')}/{object_key}"

    s3.upload_file(
        str(local_path),
        R2_BUCKET,
        object_key,
        ExtraArgs={
            "ContentType": content_type,
            "CacheControl": "public, max-age=31536000, immutable",
        },
        Config=_s3_transfer_cfg,
    )
    return f"{R2_PUBLIC_BASE.rstrip('/')}/{object_key}"
