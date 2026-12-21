from datetime import datetime, timezone
from typing import Any

from backend.app.config import Settings
from backend.app.services.provider import ProviderClient, ProviderError


DEMO_AIR = {
    "current": {
        "us_aqi": 76,
        "pm2_5": 18,
        "pm10": 32,
        "nitrogen_dioxide": 24,
        "sulphur_dioxide": 8,
        "ozone": 62,
        "carbon_monoxide": 0.4,
    }
}


class AirQualityService:
    def __init__(self, settings: Settings, client: ProviderClient) -> None:
        self.settings = settings
        self.client = client

    async def fetch(self, latitude: float, longitude: float) -> dict[str, Any]:
        if self.settings.demo_mode:
            return self._envelope("demo", "AETHER sample snapshot", DEMO_AIR)

        url = f"{self.settings.open_meteo_air_url.rstrip('/')}/air-quality"
        params = {
            "latitude": str(latitude),
            "longitude": str(longitude),
            "current": "us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide",
            "timezone": "auto",
        }
        try:
            data = await self.client.get_json(url, params=params)
            return self._envelope("live", "Open-Meteo Air Quality", data)
        except ProviderError as exc:
            return self._envelope("error", "Open-Meteo Air Quality", {}, str(exc))

    @staticmethod
    def _envelope(mode: str, source: str, data: dict[str, Any], error: str | None = None) -> dict[str, Any]:
        return {
            "mode": mode,
            "source": source,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "data": data,
            "scale": "US AQI",
            "disclaimer": "Sample data — not live." if mode == "demo" else (
                "Provider request failed; no live reading is available." if error else
                "US AQI scale. This is supplementary data, not a CPCB official observation."
            ),
            "error": error,
        }
