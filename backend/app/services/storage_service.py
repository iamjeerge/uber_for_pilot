"""AWS S3 operations: upload, presigned download URLs."""
import mimetypes
import uuid
from typing import BinaryIO

import boto3
from botocore.exceptions import ClientError

from app.core.config import settings

_s3_client = None


def get_s3_client():
    global _s3_client
    if _s3_client is None:
        _s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID or None,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY or None,
            region_name=settings.AWS_REGION,
        )
    return _s3_client


def upload_file(file_obj: BinaryIO, filename: str, prefix: str = "") -> str:
    """Upload a file and return the S3 key."""
    ext = filename.rsplit(".", 1)[-1] if "." in filename else ""
    key = f"{prefix}/{uuid.uuid4()}.{ext}" if prefix else f"{uuid.uuid4()}.{ext}"
    content_type, _ = mimetypes.guess_type(filename)
    extra = {"ContentType": content_type} if content_type else {}
    get_s3_client().upload_fileobj(file_obj, settings.S3_BUCKET_NAME, key, ExtraArgs=extra)
    return key


def generate_presigned_url(s3_key: str, expires_in: int = 3600) -> str:
    """Return a presigned GET URL valid for expires_in seconds."""
    return get_s3_client().generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET_NAME, "Key": s3_key},
        ExpiresIn=expires_in,
    )


def delete_object(s3_key: str) -> None:
    get_s3_client().delete_object(Bucket=settings.S3_BUCKET_NAME, Key=s3_key)


def check_connectivity() -> bool:
    try:
        get_s3_client().head_bucket(Bucket=settings.S3_BUCKET_NAME)
        return True
    except ClientError:
        return False
