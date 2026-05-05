import uuid
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.pilot import Certification, CertTypeEnum


async def create_certification(
    db: AsyncSession,
    pilot_id: str,
    cert_type: CertTypeEnum,
    cert_number: str | None,
    issued_at: date | None,
    expires_at: date | None,
    doc_s3_key: str | None = None,
) -> Certification:
    cert = Certification(
        id=str(uuid.uuid4()),
        pilot_id=pilot_id,
        cert_type=cert_type,
        cert_number=cert_number,
        issued_at=issued_at,
        expires_at=expires_at,
        doc_s3_key=doc_s3_key,
    )
    db.add(cert)
    await db.flush()
    return cert


async def list_certifications(db: AsyncSession, pilot_id: str) -> list[Certification]:
    result = await db.execute(select(Certification).where(Certification.pilot_id == pilot_id))
    return list(result.scalars().all())


async def get_certification(db: AsyncSession, cert_id: str) -> Certification | None:
    result = await db.execute(select(Certification).where(Certification.id == cert_id))
    return result.scalar_one_or_none()


async def delete_certification(db: AsyncSession, cert: Certification) -> None:
    await db.delete(cert)
    await db.flush()


async def list_expiring_certifications(db: AsyncSession, days: int = 30) -> list[Certification]:
    cutoff = date.today() + timedelta(days=days)
    result = await db.execute(
        select(Certification)
        .where(Certification.expires_at != None)  # noqa: E711
        .where(Certification.expires_at <= cutoff)
        .where(Certification.expires_at >= date.today())
        .order_by(Certification.expires_at)
    )
    return list(result.scalars().all())
