import fs from "node:fs";
import path from "node:path";
import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { jsPDF } from "jspdf";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 34;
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
  contact: { email: string; linkedin: string };
  summary: string;
  roles: ResumeRole[];
  skills: { category: string; items: string }[];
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

function getResumeData(): Omit<ResumeData, "spacing"> {
  return {
    name: "Graham O’Neill",
    headline: "Public Program, Policy, Technology & Administration Executive",
    contact: {
      email: "graham.oneill@gmail.com",
      linkedin: "linkedin.com/in/grahamoneill1",
    },
    summary:
      "Public-program executive with 15 years across tax administration, benefits access, policy and government operations. Connects program rules and frontline work with technology to make services easier to use and administer, with software work spanning tax preparation, VITA administration, tax-benefit cross-enrollment and predictive analytics.",
    roles: [
      {
        company: "Applied Policy Systems LLC",
        title: "Founder",
        dates: "Mar 2026–Present",
        bullets: [
          "Leads software and advisory work connecting policy, operations and technology across tax and public-benefit programs.",
        ],
      },
      {
        company: "Maryland Department of Human Services",
        title: "Director, Office of Benefits Access, Family Investment Administration",
        dates: "Jan 2025–Mar 2026",
        bullets: [
          "Designed a benefit-navigator model at VITA sites and wrote an application for up to $400,000 in state match; the first cohort placed 15 navigators across four jurisdictions.",
          "Replanned SUN Bucks-to-SNAP outreach with mRelief: 170,700 households texted, 2,700+ enrolled in SNAP, and about $5.5 million in benefits over six months.",
        ],
      },
      {
        company: "Prosperity Now",
        title: "Tax Policy Strategist, Taxpayer Opportunity Network",
        dates: "Jan 2022–Aug 2024",
        bullets: [
          "Led a national practitioner network reaching 10,000+ free tax preparation practitioners and served on both IRS Direct File stakeholder committees.",
          "Co-drafted and recruited signers for a $45 million FY24 VITA appropriations petition.",
        ],
      },
      {
        company: "Campaign for Working Families, Philadelphia",
        title: "Director of Partnerships",
        dates: "Oct 2018–Dec 2021",
        bullets: [
          "Moved free tax filing online within two weeks of COVID-19 site closures through Code for America’s GetYourRefund, with about 6,000 virtual returns over two seasons.",
          "Managed $2.2 million+ in grant-funded programs; a partnership with Children’s Hospital of Philadelphia produced 337 returns and nearly $700,000 in refunds.",
        ],
      },
      {
        company: "City of Philadelphia, Department of Revenue",
        title: "Director of Taxpayer Assistance & Credit Programs",
        dates: "Sep 2016–Aug 2018",
        bullets: [
          "Led the You Earned It Philly EITC campaign: 26,000+ returns, $36 million in federal refunds and $7.2 million in preparation fees avoided in tax year 2017.",
        ],
      },
      {
        company: "Benefits Data Trust",
        title: "Outreach, enrollment, quality and policy roles",
        dates: "Mar 2013–2015",
        bullets: [
          "Enrolled clients in 20+ benefit programs across Pennsylvania, Maryland and New York City; supervised 10+ outreach specialists.",
        ],
      },
    ],
    skills: [
      {
        category: "Program leadership",
        items:
          "Tax administration, VITA/TCE, public benefits, government partnerships, cross-enrollment, renewal and churn reduction",
      },
      {
        category: "Technology and policy",
        items:
          "Public-program software, policy implementation, tax-benefit screening, predictive analytics and model governance",
      },
    ],
    education: [
      "B.A. in History, Dickinson College",
      "Current IRS VITA/TCE Advanced certification; first certified in 2016",
    ],
    service: [
      "IRS Electronic Tax Administration Advisory Committee, State/Government Subgroup (2024–2027)",
      "National Taxpayers Union Foundation, Taxpayers First advisory board (since 2023)",
      "New Kensington Community Development Corporation, board president (since 2017)",
    ],
  };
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
  doc.setFontSize(22);
  doc.setTextColor(35, 37, 34);
  doc.text(data.name, MARGIN, y + 20);
  y += 32;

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
  const contact = `${data.contact.email}  |  ${data.contact.linkedin}`;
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
      doc.text("•", MARGIN + 2, y);
      for (const line of lines) {
        doc.text(line, textX, y);
        y += spacing.lineHeight;
      }
      y += spacing.bulletGap;
    }
  }

  y += spacing.sectionGap;
  y = sectionHeading(doc, "Leadership & technical focus", y);
  for (const skill of data.skills) {
    y = writeWrapped(
      doc,
      `${skill.category}: ${skill.items}`,
      MARGIN,
      y,
      CONTENT_W,
      spacing.bodyFontSize,
      spacing.lineHeight,
    );
  }

  y += spacing.sectionGap;
  y = sectionHeading(doc, "Education, certification & service", y);
  for (const item of [...data.education, ...data.service]) {
    y = writeWrapped(
      doc,
      item,
      MARGIN,
      y,
      CONTENT_W,
      8.4,
      spacing.lineHeight - 0.2,
    );
  }

  return y;
}

function makeDocx(data: Omit<ResumeData, "spacing">, spacing: ResumeSpacing) {
  const bodySize = ptToHalfPt(spacing.bodyFontSize);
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
    para([text(data.name, { bold: true, size: ptToHalfPt(21) })], {
      after: 1,
      alignment: AlignmentType.CENTER,
    }),
    para([text(data.headline, { bold: true, size: ptToHalfPt(10) })], {
      after: 2,
      alignment: AlignmentType.CENTER,
    }),
    para(
      [text(`${data.contact.email}  |  ${data.contact.linkedin}`, { size: ptToHalfPt(8.2) })],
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

  children.push(heading("Leadership & technical focus"));
  for (const skill of data.skills) {
    children.push(
      para([text(`${skill.category}: `, { bold: true }), text(skill.items)], { after: 1 }),
    );
  }
  children.push(heading("Education, certification & service"));
  for (const item of [...data.education, ...data.service]) {
    children.push(para([text(item, { size: ptToHalfPt(8.4) })], { after: 1 }));
  }

  return new Document({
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
  const data = getResumeData();
  let spacing = { ...BASE_SPACING };
  let pdf = new jsPDF({ unit: "pt", format: "letter" });
  let finalY = renderPdf(pdf, data, spacing);

  while (finalY > TARGET_Y && spacing.bodyFontSize > 8.2) {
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
    throw new Error(`Résumé exceeds one US Letter page: content ends at ${Math.ceil(finalY)}pt.`);
  }

  const slack = TARGET_Y - finalY;
  if (slack > 16) {
    spacing = {
      ...spacing,
      sectionGap: spacing.sectionGap + Math.min(4, slack / 4),
      roleGap: spacing.roleGap + Math.min(1.4, slack / 8),
      lineHeight: spacing.lineHeight + Math.min(0.6, slack / 45),
    };
    pdf = new jsPDF({ unit: "pt", format: "letter" });
    finalY = renderPdf(pdf, data, spacing);
  }
  if (finalY > TARGET_Y || pdf.getNumberOfPages() !== 1) {
    throw new Error("Résumé did not fit on exactly one US Letter page.");
  }

  const outputDir = path.resolve(import.meta.dirname, "../public/downloads");
  const dataPath = path.resolve(import.meta.dirname, "../src/data/resume-data.json");
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(dataPath, JSON.stringify({ ...data, spacing } satisfies ResumeData, null, 2));
  fs.writeFileSync(
    path.join(outputDir, "graham-oneill-resume.pdf"),
    Buffer.from(pdf.output("arraybuffer")),
  );
  const docxBuffer = await Packer.toBuffer(makeDocx(data, spacing));
  fs.writeFileSync(path.join(outputDir, "graham-oneill-resume.docx"), docxBuffer);
  console.log(`Generated one-page PDF and DOCX; PDF content ends at ${Math.ceil(finalY)}pt.`);
}

main().catch((error) => {
  console.error("Résumé generation failed:", error);
  process.exitCode = 1;
});
