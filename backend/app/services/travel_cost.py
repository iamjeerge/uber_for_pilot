"""Phase 6 – Travel cost estimation (Haversine, IRS mileage, per diem)."""
from __future__ import annotations

import math

from app.core.config import settings
from app.models.mission import Mission
from app.models.pilot import PilotProfile
from app.models.schemas import TravelCostBreakdown, TravelEstimateResponse


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def estimate_travel_cost(pilot: PilotProfile, mission: Mission) -> TravelEstimateResponse:
    if pilot.home_latitude is None or pilot.home_longitude is None:
        raise ValueError("Pilot has no home location set")

    distance_km = haversine_km(
        pilot.home_latitude, pilot.home_longitude,
        mission.latitude, mission.longitude,
    )

    drive_time_min = (distance_km / settings.DRIVE_SPEED_KMH) * 60
    mileage_cost_usd = distance_km * settings.IRS_MILEAGE_RATE_USD_PER_KM

    per_diem_usd = 0.0
    if drive_time_min > settings.PER_DIEM_THRESHOLD_HOURS * 60:
        per_diem_usd = settings.PER_DIEM_USD

    total = round(mileage_cost_usd + per_diem_usd, 2)
    breakdown = TravelCostBreakdown(
        distance_km=round(distance_km, 3),
        drive_time_min=round(drive_time_min, 1),
        mileage_cost_usd=round(mileage_cost_usd, 2),
        per_diem_usd=round(per_diem_usd, 2),
    )

    return TravelEstimateResponse(
        pilot_id=pilot.id,
        mission_id=mission.id,
        distance_km=round(distance_km, 3),
        drive_time_min=round(drive_time_min, 1),
        mileage_cost_usd=round(mileage_cost_usd, 2),
        per_diem_usd=round(per_diem_usd, 2),
        total_cost_usd=total,
        breakdown=breakdown,
    )
