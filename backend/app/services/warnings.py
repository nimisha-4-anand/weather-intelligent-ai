from datetime import datetime, timezone
from typing import Any

from backend.app.config import Settings
from backend.app.services.provider import ProviderClient, ProviderError


class OfficialWarningService:
    def __init__(self, settings: Settings, client: ProviderClient) -> None:
        self.settings = settings
        self.client = client

    async def fetch(self, latitude: float, longitude: float) -> dict[str, Any]:
        if self.settings.demo_mode:
            return self._envelope("demo", "AETHER sample snapshot", [], "No verified official warning is available in demo mode.")
        if not self.settings.official_warning_api_url:
            return self._envelope("unavailable", "Not configured", [], "No official warning provider is configured.")

        headers = {}
        if self.settings.official_warning_api_key:
            headers["Authorization"] = f"Bearer {self.settings.official_warning_api_key}"
        try:
            data = await self.client.get_json(
                self.settings.official_warning_api_url,
                params={"latitude": str(latitude), "longitude": str(longitude)},
                headers=headers,
            )
            alerts = data.get("alerts", []) if isinstance(data, dict) else []
            return self._envelope("live", data.get("source", "Configured official warning provider"), alerts)
        except ProviderError as exc:
            return self._envelope("error", "Configured official warning provider", [], str(exc))

    @staticmethod
    def _envelope(mode: str, source: str, alerts: list[Any], disclaimer: str | None = None) -> dict[str, Any]:
        return {
            "mode": mode,
            "source": source,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "data": alerts,
            "disclaimer": disclaimer or "Official warning data from the configured authority.",
        }
