"""
Seed script: creates sample coordinator, 3 pilots, 2 drones, 1 mission.

Usage:
    cd backend
    python ../scripts/seed.py
"""
import asyncio
import os
import sys
from pathlib import Path

# Ensure backend app is importable
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker


DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+asyncpg://pilotuser:pilotpass@localhost:5432/pilotops",
)

engine = create_async_engine(DATABASE_URL, echo=False)
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def seed() -> None:
    async with SessionLocal() as session:
        # ── Coordinator ───────────────────────────────────────────────────────
        from app.models.user import User, UserRole  # noqa: PLC0415

        coordinator = User(
            email="coordinator@pilotops.dev",
            full_name="Alex Coordinator",
            role=UserRole.COORDINATOR,
            hashed_password="$2b$12$placeholder_bcrypt_hash",
            is_active=True,
        )
        session.add(coordinator)

        # ── Pilots ────────────────────────────────────────────────────────────
        pilots = [
            User(
                email=f"pilot{i}@pilotops.dev",
                full_name=f"Pilot {name}",
                role=UserRole.PILOT,
                hashed_password="$2b$12$placeholder_bcrypt_hash",
                is_active=True,
            )
            for i, name in enumerate(["Alpha", "Bravo", "Charlie"], start=1)
        ]
        session.add_all(pilots)

        await session.flush()

        # ── Drones ────────────────────────────────────────────────────────────
        from app.models.drone import Drone, DroneStatus  # noqa: PLC0415

        drones = [
            Drone(
                serial_number="DJI-M300-001",
                model="DJI Matrice 300 RTK",
                status=DroneStatus.AVAILABLE,
                owner_id=pilots[0].id,
            ),
            Drone(
                serial_number="DJI-M300-002",
                model="DJI Matrice 300 RTK",
                status=DroneStatus.AVAILABLE,
                owner_id=pilots[1].id,
            ),
        ]
        session.add_all(drones)

        await session.flush()

        # ── Mission ───────────────────────────────────────────────────────────
        from app.models.mission import Mission, MissionStatus  # noqa: PLC0415

        mission = Mission(
            title="Site Survey — Downtown Tower",
            description="Aerial survey of downtown construction site, 5km radius",
            status=MissionStatus.PENDING,
            coordinator_id=coordinator.id,
            assigned_pilot_id=pilots[0].id,
            assigned_drone_id=drones[0].id,
            latitude=37.7749,
            longitude=-122.4194,
            altitude_m=120.0,
        )
        session.add(mission)

        await session.commit()

    print("Seed complete:")
    print("  - 1 coordinator: coordinator@pilotops.dev")
    print("  - 3 pilots: pilot1@pilotops.dev, pilot2@pilotops.dev, pilot3@pilotops.dev")
    print("  - 2 drones: DJI-M300-001, DJI-M300-002")
    print("  - 1 mission: Site Survey — Downtown Tower")


if __name__ == "__main__":
    asyncio.run(seed())
