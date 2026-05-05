from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import coordinator_or_admin, get_current_user
from app.db.session import get_db
from app.models.mission import AssetType, MissionStatus
from app.models.schemas import (
    APIResponse,
    DownloadURLResponse,
    MissionAssetOut,
    MissionCreate,
    MissionOut,
    MissionStatusUpdate,
    MissionUpdate,
)
from app.models.user import RoleEnum, User
from app.services import mission_service, storage_service

router = APIRouter(prefix="/missions", tags=["missions"])


@router.post("/", response_model=APIResponse[MissionOut], status_code=status.HTTP_201_CREATED)
async def create_mission(
    body: MissionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(coordinator_or_admin),
):
    mission = await mission_service.create_mission(db, current_user.id, body)
    await db.commit()
    return APIResponse(data=MissionOut.model_validate(mission))


@router.get("/", response_model=APIResponse[list[MissionOut]])
async def list_missions(
    status: MissionStatus | None = None,
    pilot_id: str | None = None,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    coord_id = None
    p_id = pilot_id
    if current_user.role == RoleEnum.PILOT:
        from app.services import pilot_service
        profile = await pilot_service.get_pilot_by_user_id(db, current_user.id)
        p_id = profile.id if profile else "__none__"

    missions = await mission_service.list_missions(
        db, status=status, pilot_id=p_id, skip=skip, limit=limit
    )
    return APIResponse(
        data=[MissionOut.model_validate(m) for m in missions],
        meta={"skip": skip, "limit": limit, "count": len(missions)},
    )


@router.get("/{mission_id}", response_model=APIResponse[MissionOut])
async def get_mission(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")
    return APIResponse(data=MissionOut.model_validate(mission))


@router.patch("/{mission_id}", response_model=APIResponse[MissionOut])
async def update_mission(
    mission_id: str,
    body: MissionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(coordinator_or_admin),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")
    updated = await mission_service.update_mission(db, mission, body)
    await db.commit()
    return APIResponse(data=MissionOut.model_validate(updated))


@router.patch("/{mission_id}/status", response_model=APIResponse[MissionOut])
async def update_mission_status(
    mission_id: str,
    body: MissionStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")
    try:
        updated = await mission_service.transition_status(
            db, mission, body.status, current_user.id, body.note
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    await db.commit()
    return APIResponse(data=MissionOut.model_validate(updated))


@router.post("/{mission_id}/assets", response_model=APIResponse[MissionAssetOut], status_code=status.HTTP_201_CREATED)
async def upload_asset(
    mission_id: str,
    asset_type: AssetType = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    s3_key = storage_service.upload_file(
        file.file, file.filename or "upload", prefix=f"missions/{mission_id}/assets"
    )
    asset = await mission_service.add_asset(
        db,
        mission_id=mission_id,
        asset_type=asset_type,
        filename=file.filename or "upload",
        s3_key=s3_key,
        content_type=file.content_type,
        uploaded_by=current_user.id,
    )
    await db.commit()
    return APIResponse(data=MissionAssetOut.model_validate(asset))


@router.get("/{mission_id}/assets", response_model=APIResponse[list[MissionAssetOut]])
async def list_assets(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")
    assets = await mission_service.list_assets(db, mission_id)
    return APIResponse(data=[MissionAssetOut.model_validate(a) for a in assets])


@router.get("/{mission_id}/assets/{asset_id}/download", response_model=APIResponse[DownloadURLResponse])
async def get_download_url(
    mission_id: str,
    asset_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    asset = await mission_service.get_asset(db, asset_id)
    if not asset or asset.mission_id != mission_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found")
    url = storage_service.generate_presigned_url(asset.s3_key, expires_in=3600)
    return APIResponse(data=DownloadURLResponse(url=url, expires_in_seconds=3600))
