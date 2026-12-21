import asyncio
from typing import Any

from backend.app.schemas import ChatLocation
from backend.app.services.provider import ProviderError


class ContextBuilder:
    def __init__(
        self,
        weather_service: Any,
        air_service: Any,
        warning_service: Any,
        water_service: Any,
    ) -> None:
        self.weather = weather_service
        self.air = air_service
        self.warnings = warning_service
        self.water = water_service

    async def build(
        self,
        location: ChatLocation | None,
        supplied_context: dict[str, Any],
        water_station_id: str | None,
    ) -> tuple[dict[str, Any], list[str]]:
        retrieved: dict[str, Any] = {}
        sources: list[str] = []

        if location is not None:
            weather_task = self.weather.fetch(location.latitude, location.longitude)
            air_task = self.air.fetch(location.latitude, location.longitude)
            warning_task = self.warnings.fetch(location.latitude, location.longitude)
            responses = await asyncio.gather(
                weather_task,
                air_task,
                warning_task,
                return_exceptions=True,
            )
            for key, response in zip(("weather", "air_quality", "official_warnings"), responses):
                if isinstance(response, ProviderError):
                    retrieved[key] = {
                        "mode": "error",
                        "source": key,
                        "disclaimer": "Service unavailable.",
                    }
                elif isinstance(response, Exception):
                    raise response
                else:
                    retrieved[key] = response
                    source = response.get("source")
                    if isinstance(source, str):
                        sources.append(source)

        if water_station_id:
            try:
                water = await self.water.fetch(water_station_id)
            except ProviderError:
                water = {
                    "mode": "error",
                    "source": "Water quality provider",
                    "disclaimer": "Service unavailable.",
                }
            retrieved["water_quality"] = water
            source = water.get("source")
            if isinstance(source, str):
                sources.append(source)

        context = {
            "location": location.model_dump() if location else None,
            "retrieved_data": retrieved,
            "provided_context": supplied_context,
            "data_rules": {
                "live": "Use only values whose mode is live.",
                "demo": "Values with mode demo are sample data and must be labelled DEMO DATA.",
                "error_or_unavailable": "State that the value is unavailable.",
                "official_warning": "Official warning data is authoritative; do not invent warnings.",
            },
        }
        return context, list(dict.fromkeys(sources))
