"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export type ReportPayload = {
  title: string;
  startedAt?: string | null;
  submittedAt?: string | null;
  durationSeconds?: number | null;
  totalMarks?: number | null;
  marksObtained?: number | null;
  correct?: number;
  incorrect?: number;
  unattempted?: number;
  accuracy?: number | null;
  subjects?: Array<{
    subject: string;
    correct: number;
    incorrect: number;
    unattempted: number;
    marks: number;
    timeSeconds: number;
  }>;
  questions?: Array<{
    position: number;
    subject?: string | null;
    chapter?: string | null;
    selected?: string | null;
    correctAnswer?: string | null;
    result?: string | null;
    timeSeconds?: number;
    solution?: string | null;
  }>;
};

function fmtSec(s?: number | null) {
  const n = Math.max(0, Math.floor(Number(s || 0)));
  const m = Math.floor(n / 60);
  const r = n % 60;
  return `${m}m ${r}s`;
}

export function downloadAttemptPdf(report: ReportPayload) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Exam Engineer — Test Report", margin, y);
  y += 28;
  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text(report.title || "Untitled test", margin, y);
  y += 18;
  doc.text(`Date: ${report.submittedAt || report.startedAt || "—"}`, margin, y);
  y += 16;
  doc.text(`Duration: ${fmtSec(report.durationSeconds)}`, margin, y);
  y += 28;

  doc.setFont("helvetica", "bold");
  doc.text("Summary", margin, y);
  y += 10;
  autoTable(doc, {
    startY: y,
    head: [["Metric", "Value"]],
    body: [
      ["Marks", `${report.marksObtained ?? 0} / ${report.totalMarks ?? 0}`],
      ["Correct", String(report.correct ?? 0)],
      ["Incorrect", String(report.incorrect ?? 0)],
      ["Unattempted", String(report.unattempted ?? 0)],
      ["Accuracy", report.accuracy != null ? `${(Number(report.accuracy) * 100).toFixed(1)}%` : "—"],
    ],
    margin: { left: margin, right: margin },
    theme: "grid",
  });

  // @ts-expect-error autotable augments doc
  y = (doc.lastAutoTable?.finalY || y) + 24;
  doc.setFont("helvetica", "bold");
  doc.text("Subject-wise Analysis", margin, y);
  y += 8;
  autoTable(doc, {
    startY: y,
    head: [["Subject", "Correct", "Incorrect", "Unattempted", "Marks", "Time"]],
    body: (report.subjects || []).map((s) => [
      s.subject,
      String(s.correct),
      String(s.incorrect),
      String(s.unattempted),
      String(s.marks),
      fmtSec(s.timeSeconds),
    ]),
    margin: { left: margin, right: margin },
    theme: "grid",
  });

  // @ts-expect-error autotable augments doc
  y = (doc.lastAutoTable?.finalY || y) + 24;
  doc.addPage();
  y = margin;
  doc.setFont("helvetica", "bold");
  doc.text("Question-wise Time", margin, y);
  y += 8;
  autoTable(doc, {
    startY: y,
    head: [["#", "Subject", "Chapter", "Selected", "Correct", "Result", "Time"]],
    body: (report.questions || []).map((q) => [
      String(q.position),
      q.subject || "",
      q.chapter || "",
      q.selected || "—",
      q.correctAnswer || "—",
      q.result || "—",
      fmtSec(q.timeSeconds),
    ]),
    margin: { left: margin, right: margin },
    styles: { fontSize: 8 },
    theme: "grid",
  });

  const withSolutions = (report.questions || []).filter((q) => q.solution);
  if (withSolutions.length) {
    doc.addPage();
    y = margin;
    doc.setFont("helvetica", "bold");
    doc.text("Solutions (where available)", margin, y);
    y += 20;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const q of withSolutions.slice(0, 40)) {
      const block = `Q${q.position}: ${String(q.solution).slice(0, 800)}`;
      const lines = doc.splitTextToSize(block, 500);
      if (y + lines.length * 12 > 780) {
        doc.addPage();
        y = margin;
      }
      doc.text(lines, margin, y);
      y += lines.length * 12 + 10;
    }
  }

  doc.save(`${(report.title || "test-report").replace(/[^\w.-]+/g, "_")}.pdf`);
}
