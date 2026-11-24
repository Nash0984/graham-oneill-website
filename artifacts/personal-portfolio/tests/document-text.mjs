// Reads text from the exported resume files with JavaScript only, so the tests
// run on any build machine. The Cloudflare Pages build image has no pdftotext
// (poppler) or unzip, and its build user cannot install system packages.
import fs from "node:fs";
import zlib from "node:zlib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

async function loadPdfPages(pdfPath) {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const loadingTask = getDocument({ data, useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await loadingTask.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const [, , width, height] = page.view;
      const content = await page.getTextContent();
      pages.push({ width, height, items: content.items, styles: content.styles });
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

/** All text in reading order, one line per PDF text line. */
export async function readPdfText(pdfPath) {
  const pages = await loadPdfPages(pdfPath);
  return pages
    .map(({ items }) => items.map((item) => item.str + (item.hasEOL ? "\n" : " ")).join(""))
    .join("\n");
}

/**
 * Word boxes per page, in points with the origin at the top left, like
 * `pdftotext -bbox`. A text run's width is shared across its words by
 * character count; the top and bottom come from the font's ascent and descent.
 */
export async function readPdfWordBoxes(pdfPath) {
  const pages = await loadPdfPages(pdfPath);
  return pages.map(({ width, height, items, styles }) => ({
    width,
    height,
    words: items.flatMap((item) => {
      if (!item.str.trim()) return [];
      const [, , , scaleY, x, y] = item.transform;
      const fontSize = Math.abs(scaleY) || item.height;
      const style = styles[item.fontName] ?? {};
      const ascent = style.ascent ?? 0.8;
      const descent = style.descent ?? -0.2;
      const top = height - (y + ascent * fontSize);
      const bottom = height - (y + descent * fontSize);
      const perCharacter = item.str.length ? item.width / item.str.length : 0;
      const words = [];
      for (const match of item.str.matchAll(/\S+/g)) {
        words.push({
          text: match[0],
          xMin: x + match.index * perCharacter,
          xMax: x + (match.index + match[0].length) * perCharacter,
          yMin: top,
          yMax: bottom,
        });
      }
      return words;
    }),
  }));
}

/** One file from a ZIP package such as a .docx, read from its central directory. */
export function readZipEntry(zipPath, entryName) {
  const zip = fs.readFileSync(zipPath);
  const endOfDirectory = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endOfDirectory < 0) throw new Error(`${zipPath} is not a ZIP file`);
  const entryCount = zip.readUInt16LE(endOfDirectory + 10);
  let offset = zip.readUInt32LE(endOfDirectory + 16);
  for (let index = 0; index < entryCount; index++) {
    if (zip.readUInt32LE(offset) !== 0x02014b50) throw new Error(`${zipPath} has a damaged directory`);
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localHeader = zip.readUInt32LE(offset + 42);
    const name = zip.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (name === entryName) {
      const localNameLength = zip.readUInt16LE(localHeader + 26);
      const localExtraLength = zip.readUInt16LE(localHeader + 28);
      const start = localHeader + 30 + localNameLength + localExtraLength;
      const body = zip.subarray(start, start + compressedSize);
      if (method === 0) return body.toString("utf8");
      if (method === 8) return zlib.inflateRawSync(body).toString("utf8");
      throw new Error(`${entryName} uses unsupported ZIP method ${method}`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`${zipPath} has no ${entryName}`);
}
