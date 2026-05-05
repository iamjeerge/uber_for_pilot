"""Phase 7 – Hotel recommendations via OSM Overpass API with 24h Redis cache."""
from __future__ import annotations

import hashlib
import json
import math

import aiohttp

from app.core.config import settings
from app.core.geo import get_redis
from app.models.schemas import HotelRecommendation, HotelRecommendationsResponse

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

_FALLBACK_CHAINS = [
    ("Marriott (nearby)", "$120-$200/night"),
    ("Hilton (nearby)", "$110-$180/night"),
    ("Hampton Inn (nearby)", "$90-$140/night"),
    ("Holiday Inn (nearby)", "$85-$130/night"),
    ("Best Western (nearby)", "$70-$110/night"),
]


def _cache_key(lat: float, lon: float, radius_km: float) -> str:
    payload = f"{round(lat, 2)},{round(lon, 2)},{radius_km}"
    return f"hotels:{hashlib.md5(payload.encode()).hexdigest()}"


def _dist_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    a = math.sin(math.radians(lat2 - lat1) / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(
        math.radians(lon2 - lon1) / 2
    ) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _price_from_stars(stars: str | None) -> str:
    return {"1": "$50-$80/night", "2": "$60-$100/night", "3": "$90-$150/night",
            "4": "$150-$250/night", "5": "$250+/night"}.get(str(stars or ""), "$80-$150/night")


async def get_hotel_recommendations(
    mission_id: str,
    lat: float,
    lon: float,
    radius_km: float | None = None,
) -> HotelRecommendationsResponse:
    if radius_km is None:
        radius_km = settings.HOTEL_SEARCH_RADIUS_KM

    cache_key = _cache_key(lat, lon, radius_km)
    r = await get_redis()
    cached = await r.get(cache_key)
    if cached:
        hotels = [HotelRecommendation(**h) for h in json.loads(cached)]
        return HotelRecommendationsResponse(
            mission_id=mission_id, hotels=hotels,
            search_lat=lat, search_lon=lon, radius_km=radius_km, cached=True,
        )

    radius_m = int(radius_km * 1000)
    query = (
        f'[out:json][timeout:25];'
        f'(node["tourism"="hotel"](around:{radius_m},{lat},{lon});'
        f'node["tourism"="motel"](around:{radius_m},{lat},{lon});'
        f'node["amenity"="hotel"](around:{radius_m},{lat},{lon}););out body;'
    )

    hotels: list[HotelRecommendation] = []
    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as sess:
            async with sess.post(OVERPASS_URL, data={"data": query}) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    for el in data.get("elements", [])[:20]:
                        tags = el.get("tags", {})
                        name = tags.get("name") or "Unnamed Hotel"
                        addr = " ".join(
                            p for p in [
                                tags.get("addr:housenumber", ""),
                                tags.get("addr:street", ""),
                                tags.get("addr:city", ""),
                            ] if p
                        ) or "Address not available"
                        el_lat, el_lon = el.get("lat", lat), el.get("lon", lon)
                        hotels.append(HotelRecommendation(
                            name=name, address=addr,
                            distance_to_site_km=round(_dist_km(lat, lon, el_lat, el_lon), 3),
                            estimated_price_range=_price_from_stars(tags.get("stars")),
                            lat=el_lat, lon=el_lon, source="osm",
                        ))
    except Exception:
        pass

    if not hotels:
        hotels = [
            HotelRecommendation(name=name, address="Contact hotel directly",
                                distance_to_site_km=0.0, estimated_price_range=price, source="static")
            for name, price in _FALLBACK_CHAINS
        ]

    hotels.sort(key=lambda h: h.distance_to_site_km)
    await r.setex(cache_key, settings.HOTEL_CACHE_TTL_SECONDS, json.dumps([h.model_dump() for h in hotels]))

    return HotelRecommendationsResponse(
        mission_id=mission_id, hotels=hotels,
        search_lat=lat, search_lon=lon, radius_km=radius_km, cached=False,
    )
