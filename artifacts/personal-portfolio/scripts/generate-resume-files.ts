import fs from "node:fs";
import path from "node:path";
import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { jsPDF } from "jspdf";
import { resolveClaimReferences } from "@workspace/website-claims";
import { validateResumeEvidence } from "./resume-evidence.mjs";
import { writeResumeEvidenceReport } from "./resume-evidence-report.mjs";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 28;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TARGET_Y = PAGE_H - MARGIN;

interface ResumeRole {
  company: string;
  title: string;
  dates: string;
  bullets: string[];
}

interface ResumeSpacing {
  sectionGap: number;
  roleGap: number;
  bulletGap: number;
  lineHeight: number;
  bodyFontSize: number;
  headlineFontSize: number;
}

interface ResumeData {
  name: string;
  headline: string;
  contact: { email: string; linkedin: string; github: string };
  summary: string;
  roles: ResumeRole[];
  skills: string[];
  education: string[];
  service: string[];
  spacing: ResumeSpacing;
}

const BASE_SPACING: ResumeSpacing = {
  sectionGap: 8,
  roleGap: 4,
  bulletGap: 1,
  lineHeight: 11.2,
  bodyFontSize: 9.6,
  headlineFontSize: 10.5,
};

const ptToHalfPt = (pt: number) => Math.round(pt * 2);
const ptToTwip = (pt: number) => Math.round(pt * 20);

function getResumeSourceData(): ResumeData {
  const dataPath = path.resolve(import.meta.dirname, "../src/data/resume-data.json");
  return JSON.parse(fs.readFileSync(dataPath, "utf8")) as ResumeData;
}

function checkResumeEvidence(): void {
  const dataPath = path.resolve(import.meta.dirname, "../src/data/resume-data.json");
  const evidencePath = path.resolve(import.meta.dirname, "../src/data/resume-evidence.json");
  const data = JSON.parse(fs.readFileSync(dataPath, "utf8")) as ResumeData;
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  const errors = validateResumeEvidence(data, evidence, { blockPending: true });
  if (errors.length) {
    throw new Error(`Resume evidence check failed:\n- ${errors.join("\n- ")}`);
  }
}

function sectionHeading(doc: jsPDF, title: string, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.4);
  doc.setTextColor(44, 88, 78);
  doc.text(title.toUpperCase(), MARGIN, y);
  const lineY = y + 3;
  doc.setDrawColor(180, 194, 187);
  doc.setLineWidth(0.45);
  doc.line(MARGIN, lineY, PAGE_W - MARGIN, lineY);
  return lineY + 8;
}

function writeWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  lineHeight: number,
  font: "normal" | "bold" | "italic" = "normal",
): number {
  doc.setFont("helvetica", font);
  doc.setFontSize(fontSize);
  doc.setTextColor(35, 37, 34);
  const lines = doc.splitTextToSize(text, width) as string[];
  for (const line of lines) {
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

function renderPdf(
  doc: jsPDF,
  data: Omit<ResumeData, "spacing">,
  spacing: ResumeSpacing,
): number {
  let y = MARGIN;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(35, 37, 34);
  doc.text(data.name, MARGIN, y + 18);
  y += 26;

  y = writeWrapped(
    doc,
    data.headline,
    MARGIN,
    y,
    CONTENT_W,
    spacing.headlineFontSize,
    spacing.lineHeight,
    "bold",
  );
  const contact = `${data.contact.email}  |  ${data.contact.linkedin}  |  ${data.contact.github}`;
  y = writeWrapped(doc, contact, MARGIN, y, CONTENT_W, 8.2, 9.5);
  y += 2;

  doc.setDrawColor(44, 88, 78);
  doc.setLineWidth(1.1);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += spacing.lineHeight;

  y = sectionHeading(doc, "Profile", y);
  y = writeWrapped(
    doc,
    data.summary,
    MARGIN,
    y,
    CONTENT_W,
    spacing.bodyFontSize,
    spacing.lineHeight,
  );

  y += spacing.sectionGap;
  y = sectionHeading(doc, "Experience", y);

  for (const [index, role] of data.roles.entries()) {
    if (index > 0) y += spacing.roleGap;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(35, 37, 34);
    doc.text(role.company, MARGIN, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.1);
    doc.text(role.dates, PAGE_W - MARGIN, y, { align: "right" });
    y += spacing.lineHeight;
    y = writeWrapped(
      doc,
      role.title,
      MARGIN,
      y,
      CONTENT_W,
      8.35,
      spacing.lineHeight - 0.3,
      "italic",
    );

    for (const bullet of role.bullets) {
      const textX = MARGIN + 12;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(spacing.bodyFontSize);
      doc.setTextColor(35, 37, 34);
      const lines = doc.splitTextToSize(bullet, CONTENT_W - 12) as string[];
      doc.text("-", MARGIN + 2, y);
      for (const line of lines) {
        doc.text(line, textX, y);
        y += spacing.lineHeight;
      }
      y += spacing.bulletGap;
    }
  }

  y += spacing.sectionGap;
  y = sectionHeading(doc, "Leadership and technical focus", y);
  for (const skill of data.skills) {
    y = writeWrapped(
      doc,
      skill,
      MARGIN,
      y,
      CONTENT_W,
      spacing.bodyFontSize,
      spacing.lineHeight,
    );
  }

  y += spacing.sectionGap;
  y = sectionHeading(doc, "Education and certification", y);
  const metaListSize = Math.max(7.8, Math.min(8.4, spacing.bodyFontSize));
  for (const item of data.education) {
    y = writeWrapped(
      doc,
      item,
      MARGIN,
      y,
      CONTENT_W,
      metaListSize,
      spacing.lineHeight - 0.2,
    );
  }

  // Dec 6, 2026: the web Resume lists the boards under their own heading, so the downloads do too.
  y += spacing.sectionGap;
  y = sectionHeading(doc, "Boards and committees", y);
  for (const item of data.service) {
    y = writeWrapped(
      doc,
      item,
      MARGIN,
      y,
      CONTENT_W,
      metaListSize,
      spacing.lineHeight - 0.2,
    );
  }

  return y;
}

function makeDocx(data: Omit<ResumeData, "spacing">, spacing: ResumeSpacing) {
  const bodySize = ptToHalfPt(spacing.bodyFontSize);
  const metaListSize = ptToHalfPt(Math.max(7.8, Math.min(8.4, spacing.bodyFontSize)));
  const lineSpacing = ptToTwip(spacing.lineHeight);
  const after = (points: number) => ptToTwip(points);
  const text = (value: string, options: { bold?: boolean; italic?: boolean; size?: number; color?: string } = {}) =>
    new TextRun({
      text: value,
      font: "Arial",
      size: options.size ?? bodySize,
      bold: options.bold,
      italics: options.italic,
      color: options.color,
    });
  const para = (
    children: TextRun[],
    options: { before?: number; after?: number; alignment?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {},
  ) =>
    new Paragraph({
      children,
      alignment: options.alignment,
      spacing: {
        before: after(options.before ?? 0),
        after: after(options.after ?? 1.8),
        line: lineSpacing,
      },
    });
  const heading = (label: string) =>
    para([text(label.toUpperCase(), { bold: true, size: ptToHalfPt(8.5), color: "2C584E" })], {
      before: spacing.sectionGap,
      after: 3,
    });

  const children: Paragraph[] = [
    para([text(data.name, { bold: true, size: ptToHalfPt(20) })], {
      after: 1,
      alignment: AlignmentType.CENTER,
    }),
    para([text(data.headline, { bold: true, size: ptToHalfPt(10) })], {
      after: 2,
      alignment: AlignmentType.CENTER,
    }),
    para(
      [text(`${data.contact.email}  |  ${data.contact.linkedin}  |  ${data.contact.github}`, { size: ptToHalfPt(8.2) })],
      { after: 6, alignment: AlignmentType.CENTER },
    ),
    heading("Profile"),
    para([text(data.summary)], { after: 3 }),
    heading("Experience"),
  ];

  for (const role of data.roles) {
    children.push(
      para(
        [
          text(role.company, { bold: true, size: ptToHalfPt(9.2) }),
          text(`  |  ${role.dates}`, { size: ptToHalfPt(8.1), color: "555555" }),
        ],
        { before: spacing.roleGap, after: 0.5 },
      ),
      para([text(role.title, { italic: true, size: ptToHalfPt(8.35) })], { after: 0.5 }),
    );
    for (const bullet of role.bullets) {
      children.push(
        new Paragraph({
          children: [text(bullet)],
          bullet: { indent: ptToTwip(12) },
          indent: { hanging: ptToTwip(3) },
          spacing: { after: after(spacing.bulletGap), line: lineSpacing },
        }),
      );
    }
  }

  children.push(heading("Leadership and technical focus"));
  for (const skill of data.skills) {
    children.push(
      para([text(skill)], { after: 1 }),
    );
  }
  children.push(heading("Education and certification"));
  for (const item of data.education) {
    children.push(para([text(item, { size: metaListSize })], { after: 1 }));
  }
  children.push(heading("Boards and committees"));
  for (const item of data.service) {
    children.push(para([text(item, { size: metaListSize })], { after: 1 }));
  }

  return new Document({
    title: "Graham O'Neill, Resume",
    creator: "Graham O'Neill",
    lastModifiedBy: "Graham O'Neill",
    sections: [
      {
        properties: {
          page: {
            size: { width: ptToTwip(PAGE_W), height: ptToTwip(PAGE_H) },
            margin: {
              top: ptToTwip(MARGIN),
              bottom: ptToTwip(MARGIN),
              left: ptToTwip(MARGIN),
              right: ptToTwip(MARGIN),
            },
          },
        },
        children,
      },
    ],
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: bodySize },
          paragraph: { spacing: { line: lineSpacing } },
        },
      },
    },
  });
}

async function main() {
  checkResumeEvidence();
  const sourceData = getResumeSourceData();
  const resolvedData = resolveClaimReferences(sourceData) as ResumeData;
  const { spacing: _sourceSpacing, ...data } = resolvedData;
  let spacing = { ...BASE_SPACING };
  let pdf = new jsPDF({ unit: "pt", format: "letter" });
  let finalY = renderPdf(pdf, data, spacing);

  while (finalY > TARGET_Y && spacing.bodyFontSize > 7.6) {
    spacing = {
      ...spacing,
      bodyFontSize: spacing.bodyFontSize - 0.2,
      lineHeight: spacing.lineHeight - 0.2,
      sectionGap: Math.max(3, spacing.sectionGap - 0.4),
      roleGap: Math.max(1, spacing.roleGap - 0.3),
      bulletGap: Math.max(0, spacing.bulletGap - 0.1),
    };
    pdf = new jsPDF({ unit: "pt", format: "letter" });
    finalY = renderPdf(pdf, data, spacing);
  }
  if (finalY > TARGET_Y) {
    throw new Error(`Resume exceeds one US Letter page: content ends at ${Math.ceil(finalY)}pt.`);
  }

  const slack = TARGET_Y - finalY;
  if (slack > 16) {
    // Spread spare room into the gaps, but keep the tighter layout if the
    // looser one no longer fits: line height grows on every wrapped line.
    const looser = {
      ...spacing,
      sectionGap: spacing.sectionGap + Math.min(4, slack / 4),
      roleGap: spacing.roleGap + Math.min(1.4, slack / 8),
      lineHeight: spacing.lineHeight + Math.min(0.6, slack / 45),
    };
    const looserPdf = new jsPDF({ unit: "pt", format: "letter" });
    const looserY = renderPdf(looserPdf, data, looser);
    if (looserY <= TARGET_Y && looserPdf.getNumberOfPages() === 1) {
      spacing = looser;
      pdf = looserPdf;
      finalY = looserY;
    }
  }
  if (finalY > TARGET_Y || pdf.getNumberOfPages() !== 1) {
    throw new Error("Resume did not fit on exactly one US Letter page.");
  }

  pdf.setProperties({ title: "Graham O'Neill, Resume", author: "Graham O'Neill" });

  const outputDir = path.resolve(import.meta.dirname, "../public/downloads");
  const evidencePath = path.resolve(import.meta.dirname, "../src/data/resume-evidence.json");
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  const reportPath = path.resolve(import.meta.dirname, "../../../generated-artifacts/resume-evidence.html");
  const dataPath = path.resolve(import.meta.dirname, "../src/data/resume-data.json");
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(dataPath, JSON.stringify({ ...sourceData, spacing } satisfies ResumeData, null, 2));
  fs.writeFileSync(
    path.join(outputDir, "graham-oneill-resume.pdf"),
    Buffer.from(pdf.output("arraybuffer")),
  );
  const docxBuffer = await Packer.toBuffer(makeDocx(data, spacing));
  fs.writeFileSync(path.join(outputDir, "graham-oneill-resume.docx"), docxBuffer);
  writeResumeEvidenceReport(sourceData, evidence, reportPath);
  console.log(`Generated one-page PDF and DOCX; PDF content ends at ${Math.ceil(finalY)}pt.`);
  console.log(`Generated private resume evidence report at ${reportPath}.`);
}

main().catch((error) => {
  console.error("Resume generation failed:", error);
  process.exitCode = 1;
});
