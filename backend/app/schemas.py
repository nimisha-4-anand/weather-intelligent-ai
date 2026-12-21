from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class Coordinates(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class DataEnvelope(BaseModel):
    mode: str
    source: str
    fetched_at: datetime
    data: dict
    disclaimer: str


class LocationCreate(Coordinates):
    name: str = Field(min_length=1, max_length=160)
    is_primary: bool = False


class LocationOut(LocationCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class ChatLocation(Coordinates):
    name: str = Field(min_length=1, max_length=160)
    city: str | None = Field(default=None, max_length=120)
    district: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    country: str | None = Field(default=None, max_length=120)
    postal_code: str | None = Field(default=None, max_length=32)


class ConversationTurn(BaseModel):
    role: str = Field(pattern="^(user|model)$")
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    location: ChatLocation | None = None
    context: dict[str, Any] = Field(default_factory=dict, max_length=50)
    conversation_context: list[ConversationTurn] = Field(default_factory=list, max_length=20)
    water_station_id: str | None = Field(default=None, max_length=120)


class ChatResponse(BaseModel):
    reply: str
    mode: str
    status: str
    provider_status: str
    model_identifier: str
    source_references: list[str]
    source: str
    fetched_at: datetime


class RiskRequest(BaseModel):
    rain_probability: float | None = Field(default=None, ge=0, le=100)
    rainfall_mm: float | None = Field(default=None, ge=0)
    temperature_c: float | None = None
    wind_speed_kmh: float | None = Field(default=None, ge=0)
    visibility_km: float | None = Field(default=None, ge=0)


class RiskResponse(BaseModel):
    level: str
    reason: str
    rules: list[str]
    is_official_warning: bool = False
