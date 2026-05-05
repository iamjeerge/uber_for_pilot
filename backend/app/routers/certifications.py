from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import admin_only, get_current_user
from app.db.session import get_db
from app.models.pilot import CertTypeEnum
from app.models.schemas import APIResponse, CertificationCreate, CertificationOut
from app.models.user import RoleEnum, User
from app.services import certification_service, pilot_service, storage_service

router = APIRouter(prefix="/pilots", tags=["certifications"])


@router.post(
    "/{pilot_id}/certifications",
    response_model=APIResponse[CertificationOut],
    status_code=status.HTTP_201_CREATED,
)
async def upload_certification(
    pilot_id: str,
    cert_type: CertTypeEnum = Form(...),
    cert_number: str | None = Form(None),
    issued_at: str | None = Form(None),
    expires_at: str | None = Form(None),
    file: UploadFile | None = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    if profile.user_id != current_user.id and current_user.role not in (RoleEnum.COORDINATOR, RoleEnum.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    from datetime import date
    issued = date.fromisoformat(issued_at) if issued_at else None
    expires = date.fromisoformat(expires_at) if expires_at else None

    doc_s3_key = None
    if file and file.filename:
        doc_s3_key = storage_service.upload_file(file.file, file.filename, prefix=f"certs/{pilot_id}")

    cert = await certification_service.create_certification(
        db,
        pilot_id=pilot_id,
        cert_type=cert_type,
        cert_number=cert_number,
        issued_at=issued,
        expires_at=expires,
        doc_s3_key=doc_s3_key,
    )
    await db.commit()
    return APIResponse(data=CertificationOut.model_validate(cert))


@router.post(
    "/{pilot_id}/certifications/json",
    response_model=APIResponse[CertificationOut],
    status_code=status.HTTP_201_CREATED,
)
async def create_certification_json(
    pilot_id: str,
    body: CertificationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """JSON-only variant (no file upload) for programmatic use."""
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    if profile.user_id != current_user.id and current_user.role not in (RoleEnum.COORDINATOR, RoleEnum.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    cert = await certification_service.create_certification(
        db,
        pilot_id=pilot_id,
        cert_type=body.cert_type,
        cert_number=body.cert_number,
        issued_at=body.issued_at,
        expires_at=body.expires_at,
    )
    await db.commit()
    return APIResponse(data=CertificationOut.model_validate(cert))


@router.get("/{pilot_id}/certifications", response_model=APIResponse[list[CertificationOut]])
async def list_certifications(
    pilot_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    certs = await certification_service.list_certifications(db, pilot_id)
    return APIResponse(data=[CertificationOut.model_validate(c) for c in certs])


@router.delete("/{pilot_id}/certifications/{cert_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_certification(
    pilot_id: str,
    cert_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cert = await certification_service.get_certification(db, cert_id)
    if not cert or cert.pilot_id != pilot_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certification not found")
    if cert.pilot_id != pilot_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if profile and profile.user_id != current_user.id and current_user.role not in (
        RoleEnum.COORDINATOR,
        RoleEnum.ADMIN,
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    if cert.doc_s3_key:
        try:
            storage_service.delete_object(cert.doc_s3_key)
        except Exception:
            pass

    await certification_service.delete_certification(db, cert)
    await db.commit()


@router.get("/admin/certifications/expiring", response_model=APIResponse[list[CertificationOut]])
async def expiring_certifications(
    days: int = 30,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(admin_only),
):
    certs = await certification_service.list_expiring_certifications(db, days=days)
    return APIResponse(
        data=[CertificationOut.model_validate(c) for c in certs],
        meta={"days_ahead": days, "count": len(certs)},
    )
