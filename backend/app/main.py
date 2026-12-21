from contextlib import asynccontextmanager
from datetime import datetime, timezone
import time
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.db import Base, engine, get_db
from backend.app.models import SavedLocation
from backend.app.schemas import (
    ChatRequest,
    ChatResponse,
    Coordinates,
    LocationCreate,
    LocationOut,
    RiskRequest,
    RiskResponse,
)
from backend.app.services.ai import AIService
from backend.app.services.air_quality import AirQualityService
from backend.app.services.geocoding import GeocodingService
from backend.app.services.gemini import GeminiService, GeminiServiceError
from backend.app.services.pdf import build_weather_report
from backend.app.services.provider import ProviderClient
from backend.app.services.risk import assess_risk
from backend.app.services.water_quality import WaterQualityService
from backend.app.services.warnings import OfficialWarningService
from backend.app.services.weather import WeatherService


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        Base.metadata.create_all(bind=engine)
        yield

    app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.client_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["*"],
    )
    rate_windows: dict[str, tuple[float, int]] = {}

    @app.middleware("http")
    async def rate_limit(request: Request, call_next):
        if request.url.path == "/api/ai/chat":
            content_length = request.headers.get("content-length")
            try:
                too_large = content_length is not None and int(content_length) > 20_000
            except ValueError:
                too_large = True
            if too_large:
                return JSONResponse(
                    status_code=413,
                    content={"detail": "Chat request is too large."},
                )
        if request.url.path.startswith("/api") and request.method in {"POST", "PUT", "DELETE"}:
            key = request.client.host if request.client else "unknown"
            now = time.monotonic()
            window_start, count = rate_windows.get(key, (now, 0))
            if now - window_start >= 60:
                window_start, count = now, 0
            count += 1
            rate_windows[key] = (window_start, count)
            if count > 30:
                return JSONResponse(status_code=429, content={"detail": "Too many requests. Retry after one minute."})
        return await call_next(request)
    app.state.settings = settings
    app.state.provider = ProviderClient(settings)
    app.state.weather = WeatherService(settings, app.state.provider)
    app.state.air = AirQualityService(settings, app.state.provider)
    app.state.geocoding = GeocodingService(settings, app.state.provider)
    app.state.warnings = OfficialWarningService(settings, app.state.provider)
    app.state.water = WaterQualityService(settings, app.state.provider)
    app.state.ai = AIService(
        settings,
        app.state.weather,
        app.state.air,
        app.state.warnings,
        app.state.water,
        GeminiService(settings),
    )

    @app.get("/api/health")
    async def health() -> dict:
        return {
            "ok": True,
            "mode": "demo" if settings.demo_mode else "live",
            "app": settings.app_name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    @app.get("/api/weather")
    async def weather(coordinates: Annotated[Coordinates, Query()]) -> dict:
        return await app.state.weather.fetch(coordinates.latitude, coordinates.longitude)

    @app.get("/api/air")
    async def air(coordinates: Annotated[Coordinates, Query()]) -> dict:
        return await app.state.air.fetch(coordinates.latitude, coordinates.longitude)

    @app.get("/api/geocoding")
    async def geocoding(q: str = Query(min_length=1, max_length=120)) -> dict:
        return await app.state.geocoding.search(q)

    @app.get("/api/geocoding/reverse")
    async def reverse_geocoding(coordinates: Annotated[Coordinates, Query()]) -> dict:
        return await app.state.geocoding.reverse(coordinates.latitude, coordinates.longitude)

    @app.get("/api/warnings")
    async def warnings(coordinates: Annotated[Coordinates, Query()]) -> dict:
        return await app.state.warnings.fetch(coordinates.latitude, coordinates.longitude)

    @app.get("/api/water")
    async def water(station_id: str = Query(min_length=1, max_length=120)) -> dict:
        return await app.state.water.fetch(station_id)

    @app.post("/api/risk", response_model=RiskResponse)
    async def risk(payload: RiskRequest) -> RiskResponse:
        assessment = assess_risk(
            payload.rain_probability,
            payload.rainfall_mm,
            payload.temperature_c,
            payload.wind_speed_kmh,
            payload.visibility_km,
        )
        return RiskResponse(
            level=assessment.level,
            reason=assessment.reason,
            rules=assessment.rules,
            is_official_warning=False,
        )

    @app.post("/api/ai/chat", response_model=ChatResponse)
    async def chat(payload: ChatRequest) -> ChatResponse:
        try:
            response = await app.state.ai.chat(
                payload.message,
                payload.location,
                payload.context,
                [turn.model_dump() for turn in payload.conversation_context],
                payload.water_station_id,
            )
            return ChatResponse(**response)
        except GeminiServiceError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.args[0]) from exc

    @app.post("/api/locations", response_model=LocationOut)
    async def create_location(payload: LocationCreate, db: Session = Depends(get_db)) -> LocationOut:
        location = SavedLocation(**payload.model_dump())
        db.add(location)
        db.commit()
        db.refresh(location)
        return LocationOut.model_validate(location)

    @app.get("/api/locations", response_model=list[LocationOut])
    async def list_locations(db: Session = Depends(get_db)) -> list[LocationOut]:
        locations = db.scalars(select(SavedLocation).order_by(SavedLocation.created_at.desc())).all()
        return [LocationOut.model_validate(location) for location in locations]

    @app.delete("/api/locations/{location_id}")
    async def delete_location(location_id: int, db: Session = Depends(get_db)) -> dict:
        location = db.get(SavedLocation, location_id)
        if location is None:
            raise HTTPException(status_code=404, detail="Location not found")
        db.delete(location)
        db.commit()
        return {"deleted": True}

    @app.post("/api/reports/pdf")
    async def report_pdf(payload: dict, request: Request) -> Response:
        title = str(payload.get("title", "AETHER AI Weather Report"))
        safe_payload = {
            key: str(value)[:1000]
            for key, value in payload.items()
            if key != "title"
        }
        pdf = build_weather_report(title, safe_payload)
        return Response(
            content=pdf,
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="aether-report.pdf"'},
        )

    return app


app = create_app()
from contextlib import asynccontextmanager
