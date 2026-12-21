# AETHER AI

AETHER AI is a responsive weather intelligence and disaster-safety application built with React, TypeScript, Vite, and a FastAPI backend.

## Quick start

```powershell
npm.cmd install
python -m pip install -r requirements.txt
npm.cmd run dev
```

In a second terminal:

```powershell
Copy-Item .env.example .env
npm.cmd run server
```

The frontend is available at `http://localhost:5173`. The FastAPI backend is available at `http://localhost:8787`, with interactive documentation at `http://localhost:8787/docs`.

## Demo and live modes

`DEMO_MODE=true` is the safe default. Demo responses contain explicit sample data, a source label, a fetch timestamp, and a disclaimer.

Set `DEMO_MODE=false` to request configured live providers. Live provider failures return an explicit `error` mode and never substitute sample readings. The UI remains usable when the backend is unavailable.

## Environment configuration

Copy `.env.example` to `.env`. Server credentials remain on the FastAPI server and are never exposed to Vite.

| Variable | Purpose |
| --- | --- |
| `DEMO_MODE` | `true` for sample data, `false` for provider-backed requests |
| `DATABASE_URL` | SQLAlchemy database URL; defaults to SQLite |
| `CLIENT_ORIGIN` | Allowed frontend origin |
| `OPEN_METEO_API_URL` | Open-Meteo forecast API base URL |
| `OPEN_METEO_AIR_URL` | Open-Meteo air-quality API base URL |
| `GEOCODING_API_URL` | OpenStreetMap Nominatim base URL |
| `GEOCODING_USER_AGENT` | Identifying application User-Agent for Nominatim |
| `OFFICIAL_WARNING_API_URL` | Configured official warning provider endpoint |
| `OFFICIAL_WARNING_API_KEY` | Server-only official warning credential |
| `WATER_QUALITY_API_URL` | Configured government or approved water provider endpoint |
| `WATER_QUALITY_API_KEY` | Server-only water provider credential |
| `AI_PROVIDER` | AI provider; currently `gemini` |
| `GEMINI_API_KEY` | Server-only Google Gemini API key |
| `GEMINI_MODEL` | Gemini model identifier; default `gemini-2.5-flash` |

Provider URLs and terms must be verified before production use. Official warning and water-quality provider APIs require provider-specific access.

## Backend modules

- `backend/app/main.py` — FastAPI application and API routes
- `backend/app/config.py` — environment configuration
- `backend/app/db.py` — SQLAlchemy engine and session
- `backend/app/models.py` — saved locations, subscriptions, alert history, preferences
- `backend/app/services/provider.py` — shared HTTP client, timeout, and cache
- `backend/app/services/weather.py` — Open-Meteo weather integration
- `backend/app/services/air_quality.py` — Open-Meteo US AQI integration
- `backend/app/services/geocoding.py` — Nominatim search and reverse geocoding integration
- `backend/app/services/warnings.py` — configurable official warning provider
- `backend/app/services/water_quality.py` — configurable water provider
- `backend/app/services/gemini.py` — official Google Gen AI SDK client and error mapping
- `backend/app/services/context.py` — retrieved weather/environment context builder
- `backend/app/services/ai.py` — AETHER AI orchestration and demo-mode behavior
- `backend/app/services/risk.py` — transparent advisory rule engine
- `backend/app/services/pdf.py` — PDF report generation

The weather, air, geocoding, official warning, water, and AI integrations are separate modules. Provider failures are surfaced as explicit error states.

## Database and migrations

```powershell
npm.cmd run migrate
```

The initial migration creates saved locations, alert subscriptions, alert history, and user preferences. Development startup also creates tables for convenience; production should use Alembic migrations.

## Tests

```powershell
npm.cmd run server:test
npm.cmd test
npm.cmd run build
```

Backend tests cover demo data labels, source/timestamps, invalid coordinates, risk rules, Gemini initialization, invalid keys, quota errors, timeouts, unavailable models, empty responses, missing context, AI demo behavior, and PDF generation.

Frontend tests cover location validation/storage, geocoding normalization, browser location detection, and frontend-to-backend chat request integration.

## Gemini setup

1. Open Google AI Studio and create a Gemini API key.
2. Copy `.env.example` to `.env`.
3. Set:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
DEMO_MODE=true
```

4. Install the backend dependencies:

```powershell
python -m pip install -r requirements.txt
```

5. Start FastAPI:

```powershell
npm.cmd run server
```

6. Start the frontend in another terminal:

```powershell
npm.cmd run dev
```

The key is read only by the FastAPI backend. It is never placed in Vite variables or returned by API responses.

### Testing Gemini

The automated tests use mocked Gemini responses and do not require a real API call:

```powershell
npm.cmd run server:test
```

To test a real key manually, set `DEMO_MODE=false`, configure `GEMINI_API_KEY`, start the backend, and submit a chat request through `http://localhost:8787/docs` or the dashboard.

### Gemini troubleshooting

- `missing_api_key`: set `GEMINI_API_KEY` in backend `.env`.
- `invalid_api_key`: create a new key in Google AI Studio and verify it is not restricted incorrectly.
- `quota_exceeded`: check the Gemini project quota and billing limits.
- `model_unavailable`: verify `GEMINI_MODEL` is available for your Gemini project.
- `timeout`: retry or increase `REQUEST_TIMEOUT_SECONDS`.
- `empty_response`: retry; the backend does not convert an empty result into a fabricated answer.
- Demo mode with no key intentionally uses the AETHER demo response and labels it as sample data.

## API endpoints

- `GET /api/health`
- `GET /api/weather?latitude=&longitude=`
- `GET /api/air?latitude=&longitude=`
- `GET /api/geocoding?q=`
- `GET /api/geocoding/reverse?latitude=&longitude=`
- `GET /api/warnings?latitude=&longitude=`
- `GET /api/water?station_id=`
- `POST /api/risk`
- `POST /api/ai/chat`
- `POST /api/locations`
- `GET /api/locations`
- `DELETE /api/locations/{id}`
- `POST /api/reports/pdf`

## Safety and data limitations

- AETHER does not predict earthquakes or exact disaster occurrence.
- AI-generated risk is advisory and is never an official warning.
- Official warning providers must supply authority-approved data.
- WQI is never calculated or invented without actual measurements and a documented methodology.
- Demo readings are sample data and must not be interpreted as live conditions.
- AETHER is not an emergency dispatch service. For immediate danger, use local emergency services.

## AI chat request

`POST /api/ai/chat` accepts:

- `message`: user question
- `location`: selected latitude, longitude, name, and address components
- `context`: optional structured frontend context
- `conversation_context`: recent user/model turns
- `water_station_id`: optional verified water station identifier

The backend retrieves weather, air-quality, and official-warning context when coordinates are supplied. It includes source names and timestamps in the prompt and never silently substitutes sample readings for live data.

## Location behavior

- A location is not selected automatically. The user must search or explicitly request browser geolocation.
- Browser geolocation requires a user action and permission; denied or unavailable permission provides manual search and retry.
- Search and reverse geocoding use OpenStreetMap Nominatim through the FastAPI server.
- Nominatim requests use an identifying User-Agent, caching, and a 1-request-per-second server-side limit.
- Search and reverse results are normalized to city, district, state, country, postal code, and validated coordinates.
- The selected location is stored locally and weather/air requests refresh whenever coordinates change.
- Demo weather remains explicitly labelled; geocoding is not represented as sample location data.

## External access still required

The complete interface and demo workflow work without credentials. Production live features require verified access to the relevant official or supplementary providers:

- IMD, NDMA SACHET, CPCB, or approved official warning feeds
- Government water-quality monitoring sources
- A configured Gemini API key for live AI responses
- A production database and secrets manager
- Provider-specific commercial-use and attribution approval
