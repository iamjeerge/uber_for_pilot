import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import coordinator_or_admin, get_current_user
from app.core.geo import find_pilots_within_radius, get_redis, set_pilot_location
from app.db.session import get_db
from app.models.schemas import (
    APIResponse,
    DroneCreate,
    DroneOut,
    NearbyPilotsResponse,
    NearbyPilotResult,
    PilotAvailabilityUpdate,
    PilotLocationPing,
    PilotProfileCreate,
    PilotProfileOut,
    PilotProfileUpdate,
    VerifyPilotRequest,
)
from app.models.user import RoleEnum, User
from app.services import pilot_service
from app.core.config import settings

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


# ── Phase 4 – Pilot Location Tracking ────────────────────────────────────────

@router.post("/location", response_model=APIResponse[dict], status_code=status.HTTP_200_OK)
async def update_location(
    body: PilotLocationPing,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Pilot mobile app sends GPS ping → stored in Redis GEO with TTL."""
    profile = await pilot_service.get_pilot_by_user_id(db, current_user.id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot profile not found")

    await set_pilot_location(profile.id, body.longitude, body.latitude)

    # Persist extended metadata alongside the GEO entry
    r = await get_redis()
    meta_key = f"pilot:meta:{profile.id}"
    meta = {
        "pilot_id": profile.id,
        "latitude": body.latitude,
        "longitude": body.longitude,
        "accuracy": body.accuracy,
        "speed": body.speed,
        "heading": body.heading,
        "battery": body.battery,
    }
    await r.setex(meta_key, settings.LOCATION_TTL_SECONDS, json.dumps(meta))

    # Broadcast to WS subscribers
    from app.routers.websocket import broadcaster
    import asyncio
    from datetime import datetime, timezone
    await broadcaster.broadcast({**meta, "timestamp": datetime.now(timezone.utc).isoformat()})

    return APIResponse(data={"status": "location updated", "pilot_id": profile.id})


@router.get("/nearby", response_model=APIResponse[NearbyPilotsResponse])
async def nearby_pilots(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(default=50.0),
    _: User = Depends(coordinator_or_admin),
):
    """Return pilots within radius_km of (lat, lng) from Redis GEO."""
    results = await find_pilots_within_radius(longitude=lng, latitude=lat, radius_km=radius_km)
    pilots = [
        NearbyPilotResult(
            pilot_id=r["pilot_id"],
            distance_km=r["distance_km"],
            latitude=r["latitude"],
            longitude=r["longitude"],
        )
        for r in results
    ]
    return APIResponse(
        data=NearbyPilotsResponse(pilots=pilots, search_lat=lat, search_lng=lng, radius_km=radius_km)
    )


# ── Additional – Availability Calendar ───────────────────────────────────────

@router.put("/{pilot_id}/availability", response_model=APIResponse[PilotProfileOut])
async def update_availability(
    pilot_id: str,
    body: PilotAvailabilityUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Pilot sets available windows; Phase 5 matching respects this."""
    profile = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")
    if profile.user_id != current_user.id and current_user.role not in (RoleEnum.COORDINATOR, RoleEnum.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    profile.availability_windows = [w.model_dump() for w in body.availability_windows]
    if body.status is not None:
        profile.status = body.status
    await db.commit()
    return APIResponse(data=PilotProfileOut.model_validate(profile))
