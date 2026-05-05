import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.deps import coordinator_or_admin, get_current_user
from app.db.session import get_db
from app.models.mission import AuditLog, AssetType, Incident, MissionStatus
from app.models.schemas import (
    APIResponse,
    AssignPilotRequest,
    AuditLogOut,
    DownloadURLResponse,
    FindNearestPilotResponse,
    HotelRecommendationsResponse,
    IncidentCreate,
    IncidentOut,
    MissionAssetOut,
    MissionCreate,
    MissionOut,
    MissionStatusUpdate,
    MissionUpdate,
    TravelEstimateResponse,
    WeatherCheckResponse,
)
from app.models.user import RoleEnum, User
from app.services import mission_service, pilot_matching, storage_service, travel_cost, hotel_recommendations, weather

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


# ── Phase 5 – Nearest Pilot Matching ─────────────────────────────────────────

@router.post("/{mission_id}/find-nearest-pilot", response_model=APIResponse[FindNearestPilotResponse])
async def find_nearest_pilot(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(coordinator_or_admin),
):
    """Run matching algorithm and return ranked list without dispatching."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    ranked = await pilot_matching.find_nearest_pilots(
        db, mission, radius_km=settings.PILOT_SEARCH_RADIUS_KM
    )

    from app.models.schemas import PilotMatchResult
    return APIResponse(
        data=FindNearestPilotResponse(
            mission_id=mission_id,
            ranked_pilots=[PilotMatchResult(**p) for p in ranked],
            search_radius_km=settings.PILOT_SEARCH_RADIUS_KM,
            algorithm_inputs={
                "required_certifications": mission.required_certifications,
                "required_capabilities": mission.required_capabilities,
                "mission_lat": mission.latitude,
                "mission_lon": mission.longitude,
            },
        )
    )


@router.post("/{mission_id}/dispatch", response_model=APIResponse[dict])
async def dispatch_mission(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(coordinator_or_admin),
):
    """Dispatch mission to nearest eligible pilot (BRIEFED → DISPATCHED)."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")
    if mission.status != MissionStatus.BRIEFED:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Mission must be in BRIEFED status to dispatch (current: {mission.status.value})",
        )

    try:
        pilot, audit_details = await pilot_matching.dispatch_to_nearest_pilot(
            db, mission, current_user.id, radius_km=settings.PILOT_SEARCH_RADIUS_KM
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    await db.commit()

    # Fire-and-forget FCM notification
    from app.services import notifications
    if pilot.user and pilot.user.fcm_token:
        import asyncio
        asyncio.create_task(
            notifications.notify_pilot_dispatched(pilot.user.fcm_token, mission.title, mission_id)
        )

    return APIResponse(data={
        "mission_id": mission_id,
        "assigned_pilot_id": pilot.id,
        "assigned_pilot_name": pilot.user.full_name if pilot.user else "Unknown",
        "distance_km": audit_details.get("ranked_list", [{}])[0].get("distance_km", 0),
        "selection_reason": audit_details.get("selection_reason"),
    })


@router.patch("/{mission_id}/assign-pilot", response_model=APIResponse[MissionOut])
async def assign_pilot_override(
    mission_id: str,
    body: AssignPilotRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(coordinator_or_admin),
):
    """Coordinator override: manually assign a pilot with logged reason."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    try:
        await pilot_matching.assign_pilot_override(
            db, mission, body.pilot_id, current_user.id, body.override_reason
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    await db.commit()
    return APIResponse(data=MissionOut.model_validate(mission))


# ── Phase 6 – Travel Cost Calculation ────────────────────────────────────────

@router.get("/{mission_id}/travel-estimate", response_model=APIResponse[TravelEstimateResponse])
async def get_travel_estimate(
    mission_id: str,
    pilot_id: str = Query(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    """Estimate pilot travel cost to mission site (distance, drive time, mileage, per diem)."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    from app.services import pilot_service
    pilot = await pilot_service.get_pilot_by_id(db, pilot_id)
    if not pilot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pilot not found")

    try:
        estimate = travel_cost.estimate_travel_cost(pilot, mission)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))

    return APIResponse(data=estimate)


# ── Phase 7 – Hotel Recommendations ──────────────────────────────────────────

@router.get("/{mission_id}/hotel-recommendations", response_model=APIResponse[HotelRecommendationsResponse])
async def get_hotel_recommendations(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    """Suggest lodging for missions requiring overnight pilot travel."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    result = await hotel_recommendations.get_hotel_recommendations(
        mission_id=mission_id,
        lat=mission.latitude,
        lon=mission.longitude,
    )
    return APIResponse(data=result)


# ── Additional – Weather Check ────────────────────────────────────────────────

@router.get("/{mission_id}/weather-check", response_model=APIResponse[WeatherCheckResponse])
async def check_weather(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Wind speed, precipitation, visibility → suitability score + go/no-go recommendation."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    result = await weather.check_weather(mission_id, mission.latitude, mission.longitude)
    return APIResponse(data=result)


# ── Additional – Incident Reporting ──────────────────────────────────────────

@router.post("/{mission_id}/incidents", response_model=APIResponse[IncidentOut], status_code=status.HTTP_201_CREATED)
async def report_incident(
    mission_id: str,
    body: IncidentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Log a safety incident or near-miss; creates admin review queue item."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    incident = Incident(
        id=str(uuid.uuid4()),
        mission_id=mission_id,
        reported_by_id=current_user.id,
        severity=body.severity,
        description=body.description,
        status="open",
    )
    db.add(incident)
    await db.commit()
    await db.refresh(incident)
    return APIResponse(data=IncidentOut.model_validate(incident))


@router.get("/{mission_id}/incidents", response_model=APIResponse[list[IncidentOut]])
async def list_incidents(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    result = await db.execute(
        select(Incident).where(Incident.mission_id == mission_id).order_by(Incident.created_at.desc())
    )
    incidents = list(result.scalars().all())
    return APIResponse(data=[IncidentOut.model_validate(i) for i in incidents])


# ── Additional – Audit Trail ──────────────────────────────────────────────────

@router.get("/{mission_id}/audit", response_model=APIResponse[list[AuditLogOut]])
async def get_audit_trail(
    mission_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(coordinator_or_admin),
):
    """Full decision log: all status changes, dispatch reasoning, and coordinator overrides."""
    mission = await mission_service.get_mission(db, mission_id)
    if not mission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mission not found")

    result = await db.execute(
        select(AuditLog).where(AuditLog.mission_id == mission_id).order_by(AuditLog.created_at.asc())
    )
    logs = list(result.scalars().all())
    return APIResponse(data=[AuditLogOut.model_validate(log) for log in logs])
