import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import PDFDocument from "pdfkit";
import { config } from "../config/index.js";
import { memory } from "./store.js";
import { analyticsOverview } from "./analytics.service.js";
import { getProfile } from "./user.service.js";
import { MEDICAL_DISCLAIMER, VITAL_TYPES } from "../utils/constants.js";

export async function generateReport(userId, { periodStart, periodEnd } = {}) {
  const profile = getProfile(userId);
  const overview = analyticsOverview(userId);
  const reportIdCode = `VSA-${new Date().toISOString().slice(0, 10)}-${String(memory.reports.length + 1).padStart(3, "0")}`;
  const reportsDir = path.join(config.storagePath, "reports");
  await fsp.mkdir(reportsDir, { recursive: true });
  const pdfPath = path.join(reportsDir, `${reportIdCode}.pdf`);
  await writePdf(pdfPath, { reportIdCode, profile, overview });
  const stat = await fsp.stat(pdfPath);
  const hash = createHash("sha256").update(await fsp.readFile(pdfPath)).digest("hex");
  const report = {
    id: randomUUID(),
    userId,
    reportType: "health_summary",
    reportIdCode,
    periodStart: periodStart || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    periodEnd: periodEnd || new Date().toISOString(),
    summary: overview,
    insights: overview.insights,
    wellnessScore: overview.wellnessScore,
    pdfPath,
    pdfSizeBytes: stat.size,
    hash,
    generatedAt: new Date().toISOString()
  };
  memory.reports.push(report);
  return report;
}

export function listReports(userId) {
  return memory.reports.filter(report => report.userId === userId).sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt));
}

function writePdf(pdfPath, { reportIdCode, profile, overview }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "A4" });
    const stream = fs.createWriteStream(pdfPath);
    doc.pipe(stream);
    doc.fontSize(24).text("VitalScan AI", { continued: false });
    doc.fontSize(14).fillColor("#555").text("Health Summary Report");
    doc.moveDown();
    doc.fillColor("#000").fontSize(12).text(`Report ID: ${reportIdCode}`);
    doc.text(`Patient: ${profile.firstName} ${profile.lastName}`);
    doc.text(`Generated: ${new Date().toLocaleString()}`);
    doc.moveDown();
    doc.fontSize(18).text(`Wellness Score: ${overview.wellnessScore}/100`);
    doc.moveDown();
    doc.fontSize(16).text("Latest Vitals");
    for (const vital of VITAL_TYPES) {
      const reading = overview.latest.find(row => row.vital === vital);
      doc.fontSize(11).text(`${vital.toUpperCase()}: ${reading ? `${reading.value} (${reading.status})` : "No reading"}`);
    }
    doc.addPage().fontSize(16).text("AI Insights");
    for (const insight of overview.insights) {
      doc.moveDown(0.4).fontSize(12).text(`- ${insight.text}`);
    }
    doc.addPage().fontSize(16).text("Reference Notice");
    doc.fontSize(11).text(MEDICAL_DISCLAIMER);
    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });
}
