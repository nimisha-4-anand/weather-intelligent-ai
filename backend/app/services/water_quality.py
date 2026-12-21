from datetime import datetime, timezone
from typing import Any

from backend.app.config import Settings
from backend.app.services.provider import ProviderClient, ProviderError


class WaterQualityService:
    def __init__(self, settings: Settings, client: ProviderClient) -> None:
        self.settings = settings
        self.client = client

    async def fetch(self, station_id: str) -> dict[str, Any]:
        if self.settings.demo_mode:
            return self._envelope("demo", "AETHER sample snapshot", None)
        if not self.settings.water_quality_api_url:
            return self._envelope("unavailable", "Not configured", None)

        headers = {}
        if self.settings.water_quality_api_key:
            headers["Authorization"] = f"Bearer {self.settings.water_quality_api_key}"
        try:
            data = await self.client.get_json(
                self.settings.water_quality_api_url,
                params={"station_id": station_id},
                headers=headers,
            )
            measurements = data.get("measurements") if isinstance(data, dict) else None
            return self._envelope("live", data.get("source", "Configured water provider"), measurements)
        except ProviderError as exc:
            return self._envelope("error", "Configured water provider", None, str(exc))

    @staticmethod
    def _envelope(mode: str, source: str, measurements: dict[str, Any] | None, error: str | None = None) -> dict[str, Any]:
        return {
            "mode": mode,
            "source": source,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "data": measurements,
            "wqi": None,
            "disclaimer": "WQI is unavailable. A value is never invented." if measurements is None else
                "WQI calculation requires a documented methodology and complete measurements.",
            "error": error,
        }
