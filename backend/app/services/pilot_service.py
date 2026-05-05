import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.pilot import Drone, PilotProfile
from app.models.schemas import DroneCreate, PilotProfileCreate, PilotProfileUpdate


async def create_pilot_profile(db: AsyncSession, user_id: str, data: PilotProfileCreate) -> PilotProfile:
    existing = await db.execute(select(PilotProfile).where(PilotProfile.user_id == user_id))
    if existing.scalar_one_or_none():
        raise ValueError("Pilot profile already exists for this user")

    profile = PilotProfile(id=str(uuid.uuid4()), user_id=user_id, **data.model_dump())
    db.add(profile)
    await db.flush()
    return profile


async def get_pilot_by_id(db: AsyncSession, pilot_id: str) -> PilotProfile | None:
    result = await db.execute(
        select(PilotProfile)
        .options(selectinload(PilotProfile.user), selectinload(PilotProfile.drones))
        .where(PilotProfile.id == pilot_id)
    )
    return result.scalar_one_or_none()


async def get_pilot_by_user_id(db: AsyncSession, user_id: str) -> PilotProfile | None:
    result = await db.execute(
        select(PilotProfile)
        .options(selectinload(PilotProfile.user))
        .where(PilotProfile.user_id == user_id)
    )
    return result.scalar_one_or_none()


async def list_pilots(
    db: AsyncSession,
    verified_only: bool = False,
    skip: int = 0,
    limit: int = 50,
) -> list[PilotProfile]:
    q = select(PilotProfile).options(selectinload(PilotProfile.user))
    if verified_only:
        q = q.where(PilotProfile.is_verified == True)  # noqa: E712
    q = q.offset(skip).limit(limit)
    result = await db.execute(q)
    return list(result.scalars().all())


async def update_pilot_profile(
    db: AsyncSession, pilot: PilotProfile, data: PilotProfileUpdate
) -> PilotProfile:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(pilot, field, value)
    await db.flush()
    return pilot


async def verify_pilot(db: AsyncSession, pilot: PilotProfile, is_verified: bool) -> PilotProfile:
    pilot.is_verified = is_verified
    await db.flush()
    return pilot


async def add_drone(db: AsyncSession, pilot_id: str, data: DroneCreate) -> Drone:
    drone = Drone(id=str(uuid.uuid4()), pilot_id=pilot_id, **data.model_dump())
    db.add(drone)
    await db.flush()
    return drone


async def list_drones(db: AsyncSession, pilot_id: str) -> list[Drone]:
    result = await db.execute(select(Drone).where(Drone.pilot_id == pilot_id))
    return list(result.scalars().all())
