from datetime import datetime, timezone
from typing import Any

from backend.app.config import Settings
from backend.app.schemas import ChatLocation
from backend.app.services.context import ContextBuilder
from backend.app.services.gemini import (
    GeminiConfigurationError,
    GeminiService,
)


class AIService:
    def __init__(
        self,
        settings: Settings,
        weather_service: Any,
        air_service: Any,
        warning_service: Any,
        water_service: Any,
        gemini_service: GeminiService,
    ) -> None:
        self.settings = settings
        self.context_builder = ContextBuilder(
            weather_service,
            air_service,
            warning_service,
            water_service,
        )
        self.gemini = gemini_service

    async def chat(
        self,
        message: str,
        location: ChatLocation | None,
        context: dict[str, Any],
        conversation_context: list[dict[str, str]],
        water_station_id: str | None,
    ) -> dict[str, Any]:
        structured_context, source_references = await self.context_builder.build(
            location,
            context,
            water_station_id,
        )

        if self.settings.demo_mode and not self.gemini.is_configured:
            return self._demo_response(source_references)

        try:
            result = await self.gemini.generate(
                message,
                structured_context,
                conversation_context,
            )
        except GeminiConfigurationError:
            if self.settings.demo_mode:
                return self._demo_response(source_references)
            raise

        return {
            "reply": result.text,
            "mode": "demo" if self.settings.demo_mode else "live",
            "status": "success",
            "provider_status": "live",
            "model_identifier": result.model_identifier,
            "source_references": source_references,
            "source": f"Google Gemini · {result.model_identifier}",
            "fetched_at": datetime.now(timezone.utc),
        }

    def _demo_response(self, source_references: list[str]) -> dict[str, Any]:
        return {
            "reply": (
                "DEMO DATA — sample environmental context is available, not live readings.\n\n"
                "1. Current situation: Live weather and environmental readings are unavailable "
                "because the Gemini API key is not configured.\n"
                "2. Risk level: Uncertain.\n"
                "3. Why this risk exists: No verified current data was retrieved.\n"
                "4. What to do immediately: Check official local authorities and NDMA SACHET.\n"
                "5. What NOT to do: Do not use this demo as an official warning or enter hazardous areas.\n"
                "6. How to protect family and others: Follow local evacuation instructions and prepare "
                "a communication and emergency plan.\n"
                "7. Emergency precautions: Call local emergency services for immediate danger.\n"
                "8. Sources and limitations: Demo data only; this is not an official warning."
            ),
            "mode": "demo",
            "status": "demo",
            "provider_status": "missing",
            "model_identifier": self.settings.gemini_model,
            "source_references": source_references,
            "source": "AETHER demo safety layer",
            "fetched_at": datetime.now(timezone.utc),
        }
