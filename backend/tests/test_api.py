from fastapi.testclient import TestClient

from backend.app.main import create_app


def test_health_is_explicit_about_demo_mode() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["mode"] == "demo"


def test_demo_weather_has_source_and_timestamp() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/api/weather", params={"latitude": 19.076, "longitude": 72.8777})
    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "demo"
    assert body["source"]
    assert body["fetched_at"]
    assert "Sample data" in body["disclaimer"]


def test_invalid_coordinates_are_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/api/weather", params={"latitude": 91, "longitude": 72})
    assert response.status_code == 422


def test_risk_response_is_transparent() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/api/risk",
            json={
                "rain_probability": 85,
                "rainfall_mm": 60,
                "temperature_c": 36,
                "wind_speed_kmh": 65,
                "visibility_km": 0.8,
            },
        )
    assert response.status_code == 200
    body = response.json()
    assert body["level"] == "Severe"
    assert body["is_official_warning"] is False
    assert body["rules"]


def test_demo_ai_never_claims_live_conditions() -> None:
    with TestClient(create_app()) as client:
        response = client.post("/api/ai/chat", json={"message": "Will it rain today?", "context": {}})
    assert response.status_code == 200
    body = response.json()
    assert body["mode"] == "demo"
    assert "unavailable" in body["reply"].lower()
    assert body["provider_status"] == "missing"
    assert body["model_identifier"] == "gemini-2.5-flash"


def test_demo_ai_accepts_selected_location_and_context() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/api/ai/chat",
            json={
                "message": "Is it safe to travel?",
                "location": {
                    "latitude": 19.076,
                    "longitude": 72.8777,
                    "name": "Mumbai",
                    "state": "Maharashtra",
                    "country": "India",
                },
                "context": {"weather": {"mode": "demo"}},
                "conversation_context": [{"role": "user", "content": "Previous question"}],
            },
        )
    assert response.status_code == 200
    assert response.json()["status"] == "demo"


def test_pdf_report_is_generated() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/api/reports/pdf",
            json={"title": "AETHER Test Report", "mode": "demo", "source": "AETHER sample"},
        )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/pdf")
    assert response.content.startswith(b"%PDF")


def test_expensive_endpoint_is_rate_limited() -> None:
    with TestClient(create_app()) as client:
        responses = [
            client.post("/api/risk", json={"rain_probability": 20, "rainfall_mm": 2})
            for _ in range(31)
        ]
    assert responses[0].status_code == 200
    assert responses[-1].status_code == 429
