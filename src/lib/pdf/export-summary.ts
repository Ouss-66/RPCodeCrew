import { jsPDF } from "jspdf";
import type { Summary } from "@/types/database";

export function exportSummaryToPdf(summary: Summary) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const margin = 18;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = 20;

  // Header accent
  doc.setFillColor(79, 70, 229);
  doc.rect(margin, y, maxWidth, 1.2, "F");
  y += 8;

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(summary.title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 7 + 2;

  // Meta line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const metaParts = [
    "AI StudyMate",
    summary.subject?.name ? `Vak: ${summary.subject.name}` : null,
    `Datum: ${new Date(summary.updated_at || summary.created_at).toLocaleDateString("nl-NL")}`,
  ].filter(Boolean);
  doc.text(metaParts.join("  •  "), margin, y);
  y += 10;

  // Body (clean Markdown markers lightly for readable plain PDF text)
  const plain = summary.content_markdown
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`{1,3}/g, "");

  const paragraphs = plain.split(/\r?\n/);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);

  for (const para of paragraphs) {
    if (!para.trim()) {
      y += 4;
      continue;
    }
    const lines = doc.splitTextToSize(para, maxWidth);
    for (const line of lines) {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, margin, y);
      y += 5.5;
    }
  }

  const safeName = summary.title
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, "-")
    .slice(0, 60);
  doc.save(`${safeName || "samenvatting"}.pdf`);
}
