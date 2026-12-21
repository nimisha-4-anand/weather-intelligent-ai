from backend.app.services.geocoding import _normalize


def test_nominatim_result_normalizes_location_components() -> None:
    result = _normalize({
        "lat": "19.0760",
        "lon": "72.8777",
        "display_name": "Mumbai, Maharashtra, India",
        "address": {
            "city": "Mumbai",
            "district": "Mumbai",
            "state": "Maharashtra",
            "country": "India",
            "postcode": "400001",
        },
    })
    assert result is not None
    assert result["name"] == "Mumbai"
    assert result["district"] == "Mumbai"
    assert result["state"] == "Maharashtra"
    assert result["country"] == "India"
    assert result["postal_code"] == "400001"


def test_nominatim_result_rejects_invalid_coordinates() -> None:
    assert _normalize({"lat": "91", "lon": "72", "address": {}}) is None
