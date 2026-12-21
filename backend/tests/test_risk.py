from backend.app.services.risk import assess_risk


def test_severe_rain_rules() -> None:
    result = assess_risk(85, 60, None, None, None)
    assert result.level == "Severe"
    assert "Rain probability >= 80%" in result.rules[0]


def test_missing_data_is_low_not_invented() -> None:
    result = assess_risk(None, None, None, None, None)
    assert result.level == "Low"
    assert result.rules == ["No configured threshold was met"]


def test_visibility_and_wind_can_elevate_risk() -> None:
    result = assess_risk(None, None, None, 65, 0.8)
    assert result.level == "Moderate"
    assert len(result.rules) == 2
