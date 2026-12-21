from types import SimpleNamespace

import pytest

from backend.app.config import Settings
from backend.app.schemas import ChatLocation
from backend.app.services.ai import AIService
from backend.app.services.gemini import GeminiService


class FakeService:
    def __init__(self, result) -> None:
        self.result = result

    async def fetch(self, *_args):
        return self.result


@pytest.mark.asyncio
async def test_demo_response_labels_missing_weather_context() -> None:
    settings = Settings(demo_mode=True, gemini_api_key="")
    ai = AIService(
        settings,
        FakeService({
            "mode": "error",
            "source": "Weather provider",
            "fetched_at": "2026-12-18T09:00:00Z",
            "disclaimer": "Unavailable.",
        }),
        FakeService({
            "mode": "unavailable",
            "source": "Air provider",
            "fetched_at": "2026-12-18T09:00:00Z",
            "disclaimer": "Unavailable.",
        }),
        FakeService({
            "mode": "demo",
            "source": "AETHER sample warnings",
            "fetched_at": "2026-12-18T09:00:00Z",
            "disclaimer": "Sample data.",
        }),
        FakeService({"mode": "unavailable", "source": "Water provider"}),
        GeminiService(settings),
    )
    location = ChatLocation(
        latitude=19.076,
        longitude=72.8777,
        name="Mumbai",
        state="Maharashtra",
        country="India",
    )
    response = await ai.chat("Is it safe?", location, {}, [], None)
    assert response["mode"] == "demo"
    assert response["provider_status"] == "missing"
    assert "DEMO DATA" in response["reply"]
    assert "Current situation" in response["reply"]
    assert "Sources and limitations" in response["reply"]
