"""Redis GEO utilities for pilot location tracking and proximity search."""
import redis.asyncio as aioredis

from app.core.config import settings

_redis: aioredis.Redis | None = None

GEO_KEY = "pilot:locations"


async def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


async def set_pilot_location(pilot_id: str, longitude: float, latitude: float) -> None:
    r = await get_redis()
    await r.geoadd(GEO_KEY, [longitude, latitude, pilot_id])


async def get_pilot_location(pilot_id: str) -> tuple[float, float] | None:
    r = await get_redis()
    result = await r.geopos(GEO_KEY, pilot_id)
    if result and result[0]:
        lon, lat = result[0]
        return float(lon), float(lat)
    return None


async def find_pilots_within_radius(
    longitude: float, latitude: float, radius_km: float
) -> list[dict]:
    """Return pilots within radius_km of (longitude, latitude), sorted by distance."""
    r = await get_redis()
    results = await r.geosearch(
        GEO_KEY,
        longitude=longitude,
        latitude=latitude,
        radius=radius_km,
        unit="km",
        sort="ASC",
        withcoord=True,
        withdist=True,
    )
    return [
        {"pilot_id": item[0], "distance_km": float(item[1]), "longitude": item[2][0], "latitude": item[2][1]}
        for item in results
    ]


async def remove_pilot_location(pilot_id: str) -> None:
    r = await get_redis()
    await r.zrem(GEO_KEY, pilot_id)


async def close_redis() -> None:
    global _redis
    if _redis:
        await _redis.aclose()
        _redis = None
