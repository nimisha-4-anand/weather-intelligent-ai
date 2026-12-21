from dataclasses import dataclass


@dataclass(frozen=True)
class RiskAssessment:
    level: str
    reason: str
    rules: list[str]


def assess_risk(
    rain_probability: float | None,
    rainfall_mm: float | None,
    temperature_c: float | None,
    wind_speed_kmh: float | None,
    visibility_km: float | None,
) -> RiskAssessment:
    """Transparent advisory rules. These are not event probabilities or official warnings."""
    rules: list[str] = []
    score = 0
    severe_rain = False

    if rain_probability is not None and rainfall_mm is not None:
        if rain_probability >= 80 and rainfall_mm >= 50:
            score += 4
            severe_rain = True
            rules.append("Rain probability >= 80% and rainfall >= 50 mm")
        elif rain_probability >= 60 and rainfall_mm >= 20:
            score += 3
            rules.append("Rain probability >= 60% and rainfall >= 20 mm")
        elif rain_probability >= 40 or rainfall_mm >= 10:
            score += 2
            rules.append("Rain probability >= 40% or rainfall >= 10 mm")
    if temperature_c is not None:
        if temperature_c >= 40:
            score += 3
            rules.append("Temperature >= 40°C")
        elif temperature_c >= 35:
            score += 2
            rules.append("Temperature >= 35°C")
        elif temperature_c <= 0:
            score += 2
            rules.append("Temperature <= 0°C")
    if wind_speed_kmh is not None:
        if wind_speed_kmh >= 90:
            score += 3
            rules.append("Wind speed >= 90 km/h")
        elif wind_speed_kmh >= 60:
            score += 2
            rules.append("Wind speed >= 60 km/h")
    if visibility_km is not None and visibility_km <= 1:
        score += 2
        rules.append("Visibility <= 1 km")

    if severe_rain or score >= 8:
        level = "Severe"
    elif score >= 6:
        level = "High"
    elif score >= 2:
        level = "Moderate"
    else:
        level = "Low"

    if not rules:
        rules.append("No configured threshold was met")
    reason = f"Advisory score {score}; level is based only on the listed thresholds."
    return RiskAssessment(level=level, reason=reason, rules=rules)
