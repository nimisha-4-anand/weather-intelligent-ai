from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AETHER AI"
    app_env: str = "development"
    demo_mode: bool = True
    database_url: str = "sqlite:///./aether.db"
    client_origin: str = "http://localhost:5173"
    open_meteo_api_url: str = "https://api.open-meteo.com/v1"
    open_meteo_air_url: str = "https://air-quality-api.open-meteo.com/v1"
    geocoding_api_url: str = "https://nominatim.openstreetmap.org"
    geocoding_user_agent: str = "AETHER-AI/1.0 (weather and disaster safety application)"
    official_warning_api_url: str = ""
    official_warning_api_key: str = ""
    water_quality_api_url: str = ""
    water_quality_api_key: str = ""
    ai_provider: Literal["gemini"] = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    request_timeout_seconds: float = 12.0
    cache_ttl_seconds: int = 600

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
