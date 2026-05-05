import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.mission import Mission, MissionAsset, MissionStatus, MissionStatusLog, VALID_TRANSITIONS
from app.models.schemas import MissionCreate, MissionUpdate


async def create_mission(db: AsyncSession, coordinator_id: str, data: MissionCreate) -> Mission:
    mission = Mission(
        id=str(uuid.uuid4()),
        coordinator_id=coordinator_id,
        **data.model_dump(),
    )
    db.add(mission)
    await db.flush()
    return mission


async def get_mission(db: AsyncSession, mission_id: str) -> Mission | None:
    result = await db.execute(
        select(Mission)
        .options(selectinload(Mission.assets), selectinload(Mission.status_log))
        .where(Mission.id == mission_id)
    )
    return result.scalar_one_or_none()


async def list_missions(
    db: AsyncSession,
    status: MissionStatus | None = None,
    pilot_id: str | None = None,
    coordinator_id: str | None = None,
    skip: int = 0,
    limit: int = 50,
) -> list[Mission]:
    q = select(Mission)
    if status:
        q = q.where(Mission.status == status)
    if pilot_id:
        q = q.where(Mission.pilot_id == pilot_id)
    if coordinator_id:
        q = q.where(Mission.coordinator_id == coordinator_id)
    q = q.order_by(Mission.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    return list(result.scalars().all())


async def update_mission(db: AsyncSession, mission: Mission, data: MissionUpdate) -> Mission:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(mission, field, value)
    await db.flush()
    return mission


async def transition_status(
    db: AsyncSession,
    mission: Mission,
    new_status: MissionStatus,
    changed_by: str,
    note: str | None = None,
) -> Mission:
    allowed = VALID_TRANSITIONS.get(mission.status, [])
    if new_status not in allowed:
        raise ValueError(
            f"Cannot transition from {mission.status.value} to {new_status.value}. "
            f"Allowed: {[s.value for s in allowed]}"
        )

    log_entry = MissionStatusLog(
        id=str(uuid.uuid4()),
        mission_id=mission.id,
        from_status=mission.status.value,
        to_status=new_status.value,
        changed_by=changed_by,
        note=note,
    )
    db.add(log_entry)
    mission.status = new_status
    await db.flush()
    return mission


async def add_asset(
    db: AsyncSession,
    mission_id: str,
    asset_type,
    filename: str,
    s3_key: str,
    content_type: str | None,
    uploaded_by: str,
) -> MissionAsset:
    asset = MissionAsset(
        id=str(uuid.uuid4()),
        mission_id=mission_id,
        asset_type=asset_type,
        filename=filename,
        s3_key=s3_key,
        content_type=content_type,
        uploaded_by=uploaded_by,
    )
    db.add(asset)
    await db.flush()
    return asset


async def get_asset(db: AsyncSession, asset_id: str) -> MissionAsset | None:
    result = await db.execute(select(MissionAsset).where(MissionAsset.id == asset_id))
    return result.scalar_one_or_none()


async def list_assets(db: AsyncSession, mission_id: str) -> list[MissionAsset]:
    result = await db.execute(select(MissionAsset).where(MissionAsset.mission_id == mission_id))
    return list(result.scalars().all())
