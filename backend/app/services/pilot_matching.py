"""Phase 5 – Nearest-eligible-pilot dispatch algorithm."""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.geo import find_pilots_within_radius
from app.models.mission import AuditLog, Mission, MissionStatus
from app.models.pilot import PilotProfile, PilotStatusEnum


async def find_nearest_pilots(
    db: AsyncSession,
    mission: Mission,
    radius_km: float = 50.0,
) -> list[dict]:
    """Return ranked list of pilots for a mission. Eligible pilots sorted first by distance."""
    geo_results = await find_pilots_within_radius(
        longitude=mission.longitude,
        latitude=mission.latitude,
        radius_km=radius_km,
    )

    if not geo_results:
        return []

    pilot_ids = [r["pilot_id"] for r in geo_results]
    geo_by_pilot = {r["pilot_id"]: r for r in geo_results}

    result = await db.execute(
        select(PilotProfile)
        .options(
            selectinload(PilotProfile.certifications),
            selectinload(PilotProfile.drones),
            selectinload(PilotProfile.user),
            selectinload(PilotProfile.missions),
        )
        .where(PilotProfile.id.in_(pilot_ids))
    )
    pilots = list(result.scalars().all())

    now = datetime.now(timezone.utc)
    ranked = []

    for pilot in pilots:
        geo = geo_by_pilot.get(pilot.id, {})
        distance_km = float(geo.get("distance_km", 0.0))
        eligible = True
        reasons: list[str] = []

        if not pilot.is_verified:
            eligible = False
            reasons.append("pilot not verified")

        if pilot.status != PilotStatusEnum.AVAILABLE:
            eligible = False
            reasons.append(f"pilot status is {pilot.status.value}")

        active = [
            m for m in pilot.missions
            if m.status in (MissionStatus.DISPATCHED, MissionStatus.IN_PROGRESS)
        ]
        if active:
            eligible = False
            reasons.append("pilot has active mission")

        if pilot.availability_windows and not _is_available_now(pilot.availability_windows, now):
            eligible = False
            reasons.append("outside availability window")

        if mission.required_certifications:
            valid_certs = {c.cert_type.value for c in pilot.certifications if not _is_expired(c)}
            missing = set(mission.required_certifications) - valid_certs
            if missing:
                eligible = False
                reasons.append(f"missing certs: {', '.join(missing)}")

        if mission.required_capabilities:
            caps: set[str] = set(pilot.drone_capabilities or [])
            for drone in pilot.drones:
                if drone.is_active:
                    caps.update(drone.capabilities or [])
            missing_caps = set(mission.required_capabilities) - caps
            if missing_caps:
                eligible = False
                reasons.append(f"missing capabilities: {', '.join(missing_caps)}")

        pilot_cert_types = [c.cert_type.value for c in pilot.certifications]
        all_caps = list({cap for d in pilot.drones if d.is_active for cap in (d.capabilities or [])})
        all_caps += list(pilot.drone_capabilities or [])

        ranked.append({
            "pilot_id": pilot.id,
            "pilot_name": pilot.user.full_name if pilot.user else "Unknown",
            "distance_km": distance_km,
            "certifications": pilot_cert_types,
            "drone_capabilities": list(set(all_caps)),
            "is_eligible": eligible,
            "eligibility_reason": "eligible" if eligible else "; ".join(reasons),
        })

    # Deterministic sort: eligible first, then distance ASC, tiebreaker: pilot_id
    ranked.sort(key=lambda x: (not x["is_eligible"], x["distance_km"], x["pilot_id"]))
    return ranked


async def dispatch_to_nearest_pilot(
    db: AsyncSession,
    mission: Mission,
    actor_id: str,
    radius_km: float = 50.0,
) -> tuple[PilotProfile, dict]:
    """Dispatch mission to nearest eligible pilot. Returns (pilot, audit_details)."""
    ranked = await find_nearest_pilots(db, mission, radius_km)
    eligible = [p for p in ranked if p["is_eligible"]]

    if not eligible:
        raise ValueError("No eligible pilots found within search radius")

    best = eligible[0]

    result = await db.execute(select(PilotProfile).where(PilotProfile.id == best["pilot_id"]))
    pilot = result.scalar_one_or_none()
    if not pilot:
        raise ValueError("Pilot not found")

    mission.pilot_id = pilot.id
    mission.dispatched_at = datetime.now(timezone.utc)
    mission.status = MissionStatus.DISPATCHED
    pilot.status = PilotStatusEnum.ON_MISSION

    audit_details = {
        "algorithm": "nearest_eligible_pilot_v1",
        "search_radius_km": radius_km,
        "candidates_evaluated": len(ranked),
        "eligible_count": len(eligible),
        "ranked_list": [
            {
                "pilot_id": p["pilot_id"],
                "pilot_name": p["pilot_name"],
                "distance_km": p["distance_km"],
                "eligible": p["is_eligible"],
                "reason": p["eligibility_reason"],
            }
            for p in ranked[:10]
        ],
        "selected_pilot_id": pilot.id,
        "selected_pilot_name": best["pilot_name"],
        "selection_reason": f"Nearest eligible pilot at {best['distance_km']:.2f} km",
    }

    log = AuditLog(
        id=str(uuid.uuid4()),
        mission_id=mission.id,
        event_type="auto_dispatch",
        actor_id=actor_id,
        details=audit_details,
    )
    db.add(log)
    await db.flush()
    return pilot, audit_details


async def assign_pilot_override(
    db: AsyncSession,
    mission: Mission,
    pilot_id: str,
    actor_id: str,
    override_reason: str,
) -> PilotProfile:
    """Coordinator manual override: assign a specific pilot with logged reason."""
    result = await db.execute(select(PilotProfile).where(PilotProfile.id == pilot_id))
    pilot = result.scalar_one_or_none()
    if not pilot:
        raise ValueError(f"Pilot {pilot_id} not found")

    mission.pilot_id = pilot.id
    mission.dispatched_at = datetime.now(timezone.utc)
    mission.status = MissionStatus.DISPATCHED
    mission.override_reason = override_reason
    pilot.status = PilotStatusEnum.ON_MISSION

    log = AuditLog(
        id=str(uuid.uuid4()),
        mission_id=mission.id,
        event_type="coordinator_override",
        actor_id=actor_id,
        details={"assigned_pilot_id": pilot_id, "override_reason": override_reason},
    )
    db.add(log)
    await db.flush()
    return pilot


def _is_available_now(windows: list[dict], now: datetime) -> bool:
    day_of_week = now.weekday()  # 0=Monday
    hour = now.hour
    for w in windows:
        if w.get("day_of_week") == day_of_week:
            if w.get("start_hour", 0) <= hour < w.get("end_hour", 24):
                return True
    return False


def _is_expired(cert) -> bool:
    if not cert.expires_at:
        return False
    return cert.expires_at < date.today()
