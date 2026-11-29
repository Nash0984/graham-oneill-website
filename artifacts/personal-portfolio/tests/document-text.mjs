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
 * Words are returned in reading order (line by line, left to right). PDF
 * writers such as Chrome often split one word into several text runs, so runs
 * that touch on the same line are joined back into one word, as pdftotext does.
 */
export async function readPdfWordBoxes(pdfPath) {
  const pages = await loadPdfPages(pdfPath);
  return pages.map(({ width, height, items, styles }) => {
    const pieces = items.flatMap((item, itemIndex) => {
      if (!item.str.trim()) return [];
      const [, , , scaleY, x, y] = item.transform;
      const fontSize = Math.abs(scaleY) || item.height;
      const style = styles[item.fontName] ?? {};
      // pdf.js reports NaN metrics for Type 3 fonts, which Chrome writes for
      // some OpenType fonts such as Inter; fall back as for a missing value.
      const ascent = Number.isFinite(style.ascent) ? style.ascent : 0.8;
      const descent = Number.isFinite(style.descent) ? style.descent : -0.2;
      const top = height - (y + ascent * fontSize);
      const bottom = height - (y + descent * fontSize);
      const perCharacter = item.str.length ? item.width / item.str.length : 0;
      return [...item.str.matchAll(/\S+/g)].map((match) => ({
        text: match[0],
        xMin: x + match.index * perCharacter,
        xMax: x + (match.index + match[0].length) * perCharacter,
        yMin: top,
        yMax: bottom,
        baseline: y,
        fontSize,
        // A piece can join a neighbouring run only at the run's own edge.
        opensRun: match.index === 0,
        closesRun: match.index + match[0].length === item.str.length,
        itemIndex,
      }));
    });

    pieces.sort((a, b) => b.baseline - a.baseline);
    const lines = [];
    for (const piece of pieces) {
      const line = lines.at(-1);
      if (line && Math.abs(line[0].baseline - piece.baseline) <= line[0].fontSize * 0.3) line.push(piece);
      else lines.push([piece]);
    }

    const words = [];
    for (const line of lines) {
      line.sort((a, b) => a.xMin - b.xMin);
      let current = null;
      for (const piece of line) {
        const touches = current
          && current.closesRun
          && piece.opensRun
          && piece.itemIndex !== current.itemIndex
          && piece.xMin - current.xMax <= Math.min(current.fontSize, piece.fontSize) * 0.15;
        if (touches) {
          current.text += piece.text;
          current.xMax = Math.max(current.xMax, piece.xMax);
          current.yMin = Math.min(current.yMin, piece.yMin);
          current.yMax = Math.max(current.yMax, piece.yMax);
          current.closesRun = piece.closesRun;
          current.itemIndex = piece.itemIndex;
        } else {
          if (current) words.push(current);
          current = { ...piece };
        }
      }
      if (current) words.push(current);
    }

    return {
      width,
      height,
      words: words.map(({ text, xMin, yMin, xMax, yMax }) => ({ text, xMin, yMin, xMax, yMax })),
    };
  });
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
