from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import coordinator_or_admin, get_current_user
from app.db.session import get_db
from app.models.schemas import (
    APIResponse,
    DroneCreate,
    DroneOut,
    PilotProfileCreate,
    PilotProfileOut,
    PilotProfileUpdate,
    VerifyPilotRequest,
)
from app.models.user import RoleEnum, User
from app.services import pilot_service

router = APIRouter(prefix="/pilots", tags=["pilots"])


@router.post("/", response_model=APIResponse[PilotProfileOut], status_code=status.HTTP_201_CREATED)
async def create_pilot_profile(
    body: PilotProfileCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        profile = await pilot_service.create_pilot_profile(db, current_user.id, body)
        await db.commit()
        return APIResponse(data=PilotProfileOut.model_validate(profile))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))


@router.get("/", response_model=APIResponse[list[PilotProfileOut]])
async def list_pilots(
    verified_only: bool = False,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    pilots = await pilot_service.list_pilots(db, verified_only=verified_only, skip=skip, limit=limit)
    return APIResponse(
        data=[PilotProfileOut.model_validate(p) for p in pilots],
        meta={"skip": skip, "limit": limit, "count": len(pilots)},
    )


@router.get("/me", response_model=APIResponse[PilotProfileOut])
async def my_pilot_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = await pilot_service.get_pilot_by_user_id(db, current_user.id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot profile not found")
    return APIResponse(data=PilotProfileOut.model_validate(profile))


@router.get("/{pilot_id}", response_model=APIResponse[PilotProfileOut])
async def get_pilot(
    pilot_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    return APIResponse(data=PilotProfileOut.model_validate(profile))


@router.patch("/{pilot_id}", response_model=APIResponse[PilotProfileOut])
async def update_pilot(
    pilot_id: str,
    body: PilotProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    if profile.user_id != current_user.id and current_user.role not in (RoleEnum.COORDINATOR, RoleEnum.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    updated = await pilot_service.update_pilot_profile(db, profile, body)
    await db.commit()
    return APIResponse(data=PilotProfileOut.model_validate(updated))


@router.patch("/{pilot_id}/verify", response_model=APIResponse[PilotProfileOut])
async def verify_pilot(
    pilot_id: str,
    body: VerifyPilotRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    updated = await pilot_service.verify_pilot(db, profile, body.is_verified)
    await db.commit()
    return APIResponse(data=PilotProfileOut.model_validate(updated))


@router.post("/{pilot_id}/drones", response_model=APIResponse[DroneOut], status_code=status.HTTP_201_CREATED)
async def add_drone(
    pilot_id: str,
    body: DroneCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    if profile.user_id != current_user.id and current_user.role not in (RoleEnum.COORDINATOR, RoleEnum.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    drone = await pilot_service.add_drone(db, pilot_id, body)
    await db.commit()
    return APIResponse(data=DroneOut.model_validate(drone))


@router.get("/{pilot_id}/drones", response_model=APIResponse[list[DroneOut]])
async def list_drones(
    pilot_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    drones = await pilot_service.list_drones(db, pilot_id)
    return APIResponse(data=[DroneOut.model_validate(d) for d in drones])
