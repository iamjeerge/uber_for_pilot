"""Weather go/no-go check for missions (additional feature)."""
from __future__ import annotations

import aiohttp

from app.core.config import settings
from app.models.schemas import WeatherCheckResponse

OPENWEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"
_WIND_LIMIT_MS = 10.0
_PRECIP_LIMIT_MM = 0.5
_VIS_LIMIT_M = 3000.0


def _assess(wind_ms: float | None, precip_mm: float | None, vis_m: float | None) -> tuple[float, str, list[str]]:
    score = 1.0
    reasons: list[str] = []

    if wind_ms is not None and wind_ms > _WIND_LIMIT_MS:
        score -= 0.4
        reasons.append(f"High wind: {wind_ms:.1f} m/s > {_WIND_LIMIT_MS} m/s limit")

    if precip_mm is not None and precip_mm > _PRECIP_LIMIT_MM:
        score -= 0.3
        reasons.append(f"Precipitation: {precip_mm:.1f} mm/h > {_PRECIP_LIMIT_MM} mm/h limit")

    if vis_m is not None and vis_m < _VIS_LIMIT_M:
        score -= 0.3
        reasons.append(f"Low visibility: {vis_m:.0f} m < {_VIS_LIMIT_M:.0f} m minimum")

    score = max(0.0, round(score, 2))
    rec = "go" if score >= 0.8 else ("caution" if score >= 0.5 else "no-go")
    return score, rec, reasons


async def check_weather(mission_id: str, lat: float, lon: float) -> WeatherCheckResponse:
    if not settings.OPENWEATHER_API_KEY:
        return WeatherCheckResponse(
            mission_id=mission_id,
            suitability_score=1.0,
            recommendation="go",
            reasons=["Weather API not configured; pilot must assess conditions independently"],
        )

    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as sess:
            async with sess.get(
                OPENWEATHER_URL,
                params={"lat": lat, "lon": lon, "appid": settings.OPENWEATHER_API_KEY, "units": "metric"},
            ) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"API status {resp.status}")
                data = await resp.json()
    except Exception:
        return WeatherCheckResponse(
            mission_id=mission_id, suitability_score=0.5, recommendation="caution",
            reasons=["Weather data temporarily unavailable — exercise pilot judgment"],
        )

    wind_ms = data.get("wind", {}).get("speed")
    vis_m = data.get("visibility")
    precip_mm = data.get("rain", {}).get("1h", 0.0) + data.get("snow", {}).get("1h", 0.0)
    temp_c = data.get("main", {}).get("temp")
    description = (data.get("weather") or [{}])[0].get("description")

    score, rec, reasons = _assess(wind_ms, precip_mm or None, float(vis_m) if vis_m is not None else None)

    return WeatherCheckResponse(
        mission_id=mission_id,
        temperature_c=temp_c,
        wind_speed_ms=wind_ms,
        precipitation_mm=precip_mm,
        visibility_m=float(vis_m) if vis_m is not None else None,
        weather_description=description,
        suitability_score=score,
        recommendation=rec,
        reasons=reasons or ["All weather parameters within acceptable range"],
    )
