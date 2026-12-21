from datetime import datetime, timezone
from typing import Any

from backend.app.config import Settings
from backend.app.services.provider import ProviderClient, ProviderError


DEMO_WEATHER = {
    "current": {
        "temperature_2m": 29,
        "relative_humidity_2m": 72,
        "apparent_temperature": 32,
        "weather_code": 2,
        "pressure_msl": 1011,
        "wind_speed_10m": 18,
        "wind_direction_10m": 225,
        "wind_gusts_10m": 26,
        "precipitation": 0,
        "cloud_cover": 42,
    },
    "hourly": {
        "time": ["2026-12-18T09:00", "2026-12-18T10:00"],
        "temperature_2m": [29, 30],
        "precipitation_probability": [10, 12],
    },
    "daily": {
        "time": ["2026-12-18"],
        "temperature_2m_max": [32],
        "temperature_2m_min": [24],
        "sunrise": ["2026-12-18T06:52"],
        "sunset": ["2026-12-18T18:08"],
        "precipitation_probability_max": [22],
    },
}


class WeatherService:
    def __init__(self, settings: Settings, client: ProviderClient) -> None:
        self.settings = settings
        self.client = client

    async def fetch(self, latitude: float, longitude: float) -> dict[str, Any]:
        if self.settings.demo_mode:
            return self._envelope("demo", "AETHER sample snapshot", DEMO_WEATHER)

        url = f"{self.settings.open_meteo_api_url.rstrip('/')}/forecast"
        params = {
            "latitude": str(latitude),
            "longitude": str(longitude),
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,precipitation,rain,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
            "hourly": "temperature_2m,precipitation_probability,weather_code",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max",
            "timezone": "auto",
            "forecast_days": "7",
        }
        try:
            data = await self.client.get_json(url, params=params)
            return self._envelope("live", "Open-Meteo Forecast", data)
        except ProviderError as exc:
            return self._envelope("error", "Open-Meteo Forecast", {}, str(exc))

    @staticmethod
    def _envelope(mode: str, source: str, data: dict[str, Any], error: str | None = None) -> dict[str, Any]:
        return {
            "mode": mode,
            "source": source,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "data": data,
            "disclaimer": "Sample data — not live." if mode == "demo" else (
                "Provider request failed; no live reading is available." if error else
                "Supplementary forecast data. Verify official warnings from relevant authorities."
            ),
            "error": error,
        }
