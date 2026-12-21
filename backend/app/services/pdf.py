from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def build_weather_report(title: str, payload: dict) -> bytes:
    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=A4)
    styles = getSampleStyleSheet()
    story = [
        Paragraph(title, styles["Title"]),
        Spacer(1, 12),
        Paragraph(
            "AETHER AI report — demo or live source status is shown below. "
            "This report is not an official warning.",
            styles["Normal"],
        ),
        Spacer(1, 12),
    ]
    for key, value in payload.items():
        story.append(Paragraph(f"<b>{key.replace('_', ' ').title()}:</b> {value}", styles["BodyText"]))
        story.append(Spacer(1, 6))
    document.build(story)
    return buffer.getvalue()
