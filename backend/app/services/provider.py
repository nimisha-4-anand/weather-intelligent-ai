from datetime import datetime, timezone
from typing import Any

import httpx

from backend.app.config import Settings


class ProviderError(RuntimeError):
    pass


class ProviderClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._cache: dict[str, tuple[float, Any]] = {}

    async def get_json(
        self,
        url: str,
        params: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
        cache_key: str | None = None,
    ) -> Any:
        key = cache_key or f"{url}:{params!s}"
        now = datetime.now(timezone.utc).timestamp()
        cached = self._cache.get(key)
        if cached and now - cached[0] < self.settings.cache_ttl_seconds:
            return cached[1]

        try:
            async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
                response = await client.get(url, params=params, headers=headers)
                response.raise_for_status()
                value = response.json()
        except (httpx.TimeoutException, httpx.HTTPError, ValueError) as exc:
            raise ProviderError(f"Provider request failed: {exc}") from exc

        self._cache[key] = (now, value)
        return value

    async def post_json(
        self,
        url: str,
        payload: dict[str, Any],
        headers: dict[str, str],
    ) -> Any:
        try:
            async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
                response = await client.post(url, json=payload, headers=headers)
                response.raise_for_status()
                return response.json()
        except (httpx.TimeoutException, httpx.HTTPError, ValueError) as exc:
            raise ProviderError(f"Provider request failed: {exc}") from exc
