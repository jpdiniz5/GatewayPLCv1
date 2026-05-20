import io
import os
from datetime import datetime
from typing import List, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.graphics.shapes import Drawing, Line
from reportlab.lib.enums import TA_CENTER, TA_LEFT

from core.config.settings import get_settings
from core.logging.logger import gateway_logger

settings = get_settings()

_REPORTS_DIR = "./reports"


class ReportService:
    def __init__(self):
        os.makedirs(_REPORTS_DIR, exist_ok=True)

    def generate_pdf(
        self,
        title: str,
        generated_by: str,
        tag_ids: List[str],
        from_dt: datetime,
        to_dt: datetime,
        history_data: dict,  # {tag_id: [(timestamp, value, quality), ...]}
    ) -> str:
        filename = f"report_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.pdf"
        filepath = os.path.join(_REPORTS_DIR, filename)

        doc = SimpleDocTemplate(
            filepath,
            pagesize=A4,
            rightMargin=20*mm,
            leftMargin=20*mm,
            topMargin=20*mm,
            bottomMargin=20*mm,
        )

        styles = getSampleStyleSheet()
        elements = []

        # Header
        title_style = ParagraphStyle(
            "Title",
            parent=styles["Title"],
            fontSize=18,
            textColor=colors.HexColor("#1a3c6e"),
            spaceAfter=6,
            alignment=TA_CENTER,
        )
        subtitle_style = ParagraphStyle(
            "Subtitle",
            parent=styles["Normal"],
            fontSize=10,
            textColor=colors.gray,
            spaceAfter=4,
            alignment=TA_CENTER,
        )

        elements.append(Paragraph(settings.APP_NAME, title_style))
        elements.append(Paragraph(title, styles["Heading2"]))
        elements.append(Paragraph(
            f"Período: {from_dt.strftime('%d/%m/%Y %H:%M')} até {to_dt.strftime('%d/%m/%Y %H:%M')}",
            subtitle_style
        ))
        elements.append(Paragraph(f"Gerado por: {generated_by} | {datetime.utcnow().strftime('%d/%m/%Y %H:%M')}", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#1a3c6e"), spaceAfter=10))

        # Data tables per tag
        for tag_id in tag_ids:
            rows = history_data.get(tag_id, [])
            if not rows:
                continue

            elements.append(Paragraph(f"Tag: {tag_id}", styles["Heading3"]))

            # Stats
            values = [float(r[1]) for r in rows if r[1] is not None]
            if values:
                avg_v = sum(values) / len(values)
                min_v = min(values)
                max_v = max(values)
                elements.append(Paragraph(
                    f"Mínimo: {min_v:.3f} | Máximo: {max_v:.3f} | Média: {avg_v:.3f} | Amostras: {len(values)}",
                    styles["Normal"]
                ))
            elements.append(Spacer(1, 4*mm))

            # Table (first 50 rows)
            table_data = [["Timestamp", "Valor", "Qualidade"]]
            for ts, val, qual in rows[:50]:
                ts_str = ts.strftime("%d/%m/%Y %H:%M:%S") if isinstance(ts, datetime) else str(ts)
                table_data.append([ts_str, f"{float(val):.4f}" if val else "N/A", qual or "GOOD"])

            t = Table(table_data, colWidths=[70*mm, 40*mm, 40*mm])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a3c6e")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f5")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ROWHEIGHT", (0, 0), (-1, -1), 6*mm),
            ]))
            elements.append(t)
            elements.append(Spacer(1, 6*mm))

        # Footer
        elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.grey, spaceBefore=10))
        elements.append(Paragraph(
            f"Desenvolvido por: {settings.DEVELOPER} | {settings.DEVELOPER_EMAIL} | WhatsApp: {settings.DEVELOPER_WHATSAPP}",
            subtitle_style
        ))

        doc.build(elements)
        gateway_logger.info("Report generated: %s", filepath)
        return filepath
