import asyncio
from datetime import datetime, timezone
import time
from typing import Any

from backend.app.config import Settings
from backend.app.services.provider import ProviderClient, ProviderError


def _address_field(address: dict[str, Any], *keys: str) -> str | None:
    for key in keys:
        value = address.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def _normalize(result: dict[str, Any]) -> dict[str, Any] | None:
    try:
        latitude = float(result["lat"])
        longitude = float(result["lon"])
    except (KeyError, TypeError, ValueError):
        return None
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return None

    address = result.get("address", {})
    if not isinstance(address, dict):
        address = {}
    city = _address_field(address, "city", "town", "village", "municipality")
    district = _address_field(address, "district", "county", "state_district")
    state = _address_field(address, "state")
    country = _address_field(address, "country")
    postal_code = _address_field(address, "postcode")
    display_name = result.get("display_name")
    name = city or _address_field(address, "name") or (
        display_name.split(",")[0].strip() if isinstance(display_name, str) else None
    ) or f"{latitude:.4f}, {longitude:.4f}"

    return {
        "name": name,
        "display_name": display_name if isinstance(display_name, str) else name,
        "latitude": latitude,
        "longitude": longitude,
        "city": city,
        "district": district,
        "state": state,
        "country": country,
        "postal_code": postal_code,
    }


class GeocodingService:
    def __init__(self, settings: Settings, client: ProviderClient) -> None:
        self.settings = settings
        self.client = client
        self._request_lock = asyncio.Lock()
        self._last_request = 0.0

    def _headers(self) -> dict[str, str]:
        return {
            "User-Agent": self.settings.geocoding_user_agent,
            "Accept-Language": "en",
        }

    async def _request(self, url: str, params: dict[str, str]) -> Any:
        async with self._request_lock:
            elapsed = time.monotonic() - self._last_request
            if elapsed < 1.0:
                await asyncio.sleep(1.0 - elapsed)
            data = await self.client.get_json(url, params=params, headers=self._headers())
            self._last_request = time.monotonic()
            return data

    async def search(self, query: str) -> dict[str, Any]:
        url = f"{self.settings.geocoding_api_url.rstrip('/')}/search"
        params = {
            "q": query,
            "format": "jsonv2",
            "addressdetails": "1",
            "limit": "8",
            "accept-language": "en",
        }
        try:
            data = await self._request(url, params)
            normalized = [
                location
                for item in data
                if isinstance(item, dict)
                if (location := _normalize(item)) is not None
            ]
            return self._envelope("live", "OpenStreetMap Nominatim", normalized)
        except ProviderError as exc:
            return self._envelope("error", "OpenStreetMap Nominatim", [], str(exc))

    async def reverse(self, latitude: float, longitude: float) -> dict[str, Any]:
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            return self._envelope("error", "OpenStreetMap Nominatim", {}, "Invalid coordinates.")
        url = f"{self.settings.geocoding_api_url.rstrip('/')}/reverse"
        params = {
            "lat": str(latitude),
            "lon": str(longitude),
            "format": "jsonv2",
            "addressdetails": "1",
            "zoom": "10",
            "accept-language": "en",
        }
        try:
            data = await self._request(url, params)
            normalized = _normalize(data) if isinstance(data, dict) else None
            if normalized is None:
                return self._envelope("error", "OpenStreetMap Nominatim", {}, "No valid reverse result.")
            return self._envelope("live", "OpenStreetMap Nominatim", normalized)
        except ProviderError as exc:
            return self._envelope("error", "OpenStreetMap Nominatim", {}, str(exc))

    @staticmethod
    def _envelope(mode: str, source: str, data: Any, error: str | None = None) -> dict[str, Any]:
        return {
            "mode": mode,
            "source": source,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "data": data,
            "disclaimer": "Geocoding result; verify the selected location." if mode == "live" else
                "Geocoding provider unavailable; no location was selected.",
            "error": error,
        }
