import asyncio
from types import SimpleNamespace

import pytest
from google.genai import errors

from backend.app.config import Settings
from backend.app.services.gemini import (
    GeminiConfigurationError,
    GeminiService,
    GeminiServiceError,
)


class FakeModels:
    def __init__(self, response=None, exception=None) -> None:
        self.response = response
        self.exception = exception

    async def generate_content(self, **_kwargs):
        if self.exception:
            raise self.exception
        return self.response


class FakeClient:
    def __init__(self, response=None, exception=None) -> None:
        self.aio = SimpleNamespace(
            models=FakeModels(response=response, exception=exception)
        )


def settings(key: str = "test-key") -> Settings:
    return Settings(
        demo_mode=False,
        gemini_api_key=key,
        gemini_model="gemini-test",
        request_timeout_seconds=0.1,
    )


@pytest.mark.asyncio
async def test_gemini_success_uses_configured_model() -> None:
    service = GeminiService(
        settings(),
        client=FakeClient(response=SimpleNamespace(text="AETHER answer")),
    )
    result = await service.generate(
        "Will it rain?",
        {"location": {"name": "Mumbai"}},
        [],
    )
    assert result.text == "AETHER answer"
    assert result.model_identifier == "gemini-test"


@pytest.mark.asyncio
async def test_gemini_client_is_initialized_with_backend_key() -> None:
    captured: dict[str, str] = {}

    def client_factory(*, api_key: str):
        captured["api_key"] = api_key
        return FakeClient(response=SimpleNamespace(text="AETHER answer"))

    service = GeminiService(settings("backend-secret"), client_factory=client_factory)
    await service.generate("Question", {}, [])
    assert captured == {"api_key": "backend-secret"}


@pytest.mark.asyncio
async def test_gemini_missing_key_is_safe() -> None:
    service = GeminiService(settings(""))
    with pytest.raises(GeminiConfigurationError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "missing_api_key"
    assert "API key" in str(exc.value)


@pytest.mark.asyncio
async def test_gemini_invalid_key_is_mapped_without_credentials() -> None:
    service = GeminiService(
        settings(),
        client=FakeClient(exception=errors.ClientError(401, {"error": {"message": "bad"}})),
    )
    with pytest.raises(GeminiServiceError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "invalid_api_key"
    assert exc.value.status_code == 401
    assert "test-key" not in str(exc.value)


@pytest.mark.asyncio
async def test_gemini_quota_error_is_mapped() -> None:
    service = GeminiService(
        settings(),
        client=FakeClient(exception=errors.ClientError(429, {"error": {"message": "quota"}})),
    )
    with pytest.raises(GeminiServiceError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "quota_exceeded"
    assert exc.value.status_code == 429


@pytest.mark.asyncio
async def test_gemini_unavailable_model_is_mapped() -> None:
    service = GeminiService(
        settings(),
        client=FakeClient(exception=errors.ClientError(404, {"error": {"message": "model"}})),
    )
    with pytest.raises(GeminiServiceError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "model_unavailable"


@pytest.mark.asyncio
async def test_gemini_timeout_is_mapped() -> None:
    async def timeout(**_kwargs):
        await asyncio.sleep(1)

    client = FakeClient()
    client.aio.models.generate_content = timeout
    service = GeminiService(settings(), client=client)
    with pytest.raises(GeminiServiceError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "timeout"
    assert exc.value.status_code == 504


@pytest.mark.asyncio
async def test_gemini_empty_response_is_mapped() -> None:
    service = GeminiService(
        settings(),
        client=FakeClient(response=SimpleNamespace(text="")),
    )
    with pytest.raises(GeminiServiceError) as exc:
        await service.generate("Question", {}, [])
    assert exc.value.code == "empty_response"
