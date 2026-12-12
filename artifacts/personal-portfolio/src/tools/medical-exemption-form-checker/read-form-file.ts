// Reads the text of a form from the person's own file, in their browser. A PDF with text in it is read with pdf.js;
// a scanned PDF or a photo is read with Tesseract (OCR) running in a Web Worker. Both libraries and the English
// OCR data load from this site's /form-reader/ folder, and their workers may fetch only from this site, so the file
// and its text never leave the browser. Nothing is stored: the text lives in memory until the page lets it go.
import { FORM_READER_FOLDER } from './form-reader-files.ts';

export type ReadMethod = 'pdf-text' | 'ocr';
export interface FormText { text: string; method: ReadMethod; pages: number }
export interface ReadProgress { step: 'opening' | 'reading-pdf' | 'loading-ocr' | 'reading-page'; page?: number; pages?: number }
export class FormReadError extends Error {}

/** The largest file and the most pages read, as in the Dec 11 design, so a phone does not run out of memory. */
const MAX_FILE_MEGABYTES = 12;
const BYTES_PER_MEGABYTE = 1_048_576;
export const MAX_FILE_BYTES = MAX_FILE_MEGABYTES * BYTES_PER_MEGABYTE;
export const MAX_PAGES = 12;
export const ACCEPTED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/tiff'];
/** A PDF page with fewer characters than this is taken as a scan, and read with OCR. */
const MIN_TEXT_PER_PAGE = 40;
/** Pages and photos are drawn at about this many pixels on the long side: enough for OCR, small enough for a phone. */
const OCR_LONG_SIDE = 2400;
const PDF_SCALE_LIMIT = 4;
/** Text items whose baselines sit within this many PDF units share a line. */
const SAME_LINE = 3;
// Any white space, so a page's characters can be counted without it: "a b\nc" counts 3; "   " counts 0.
// Try it: https://regex101.com/?regex=%5Cs&testString=a%20b%0Ac&flavor=javascript&flags=g
const WHITE_SPACE = /\s/g;

const folderUrl = () => new URL(`${import.meta.env.BASE_URL}${FORM_READER_FOLDER}/`, window.location.href).href;

interface TextItem { str: string; transform: number[]; hasEOL?: boolean }
/** A PDF page's text as lines, top to bottom, from the positions pdf.js gives each piece of text. */
function pageLines(items: TextItem[]): string {
  const rows = items.filter((item) => 'str' in item).reduce<{ y: number; parts: { x: number; text: string }[] }[]>((acc, item) => {
    const [x, y] = [item.transform[4], item.transform[5]];
    const row = acc.find((entry) => Math.abs(entry.y - y) <= SAME_LINE);
    if (row) row.parts.push({ x, text: item.str });
    else acc.push({ y, parts: [{ x, text: item.str }] });
    return acc;
  }, []);
  return rows.sort((a, b) => b.y - a.y).map((row) => row.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(' ')).join('\n');
}

/** One OCR worker for this read, loaded from this site, with its data kept in memory only. */
async function ocrWorker(onProgress: (progress: ReadProgress) => void) {
  onProgress({ step: 'loading-ocr' });
  const { createWorker, OEM } = await import('tesseract.js');
  const base = folderUrl();
  return createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    cacheMethod: 'none',
    gzip: true,
  });
}

/** A canvas holding the image, scaled so its long side is about OCR_LONG_SIDE pixels, turned the way the photo was taken. */
async function imageCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, OCR_LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

async function readImage(file: File, onProgress: (progress: ReadProgress) => void): Promise<FormText> {
  const worker = await ocrWorker(onProgress);
  try {
    onProgress({ step: 'reading-page', page: 1, pages: 1 });
    // A TIFF is passed as it is: browsers cannot draw one, and the OCR library reads it itself.
    const image = file.type === 'image/tiff' ? file : await imageCanvas(file);
    const { data } = await worker.recognize(image);
    return { text: data.text, method: 'ocr', pages: 1 };
  } finally {
    await worker.terminate();
  }
}

async function readPdf(file: File, onProgress: (progress: ReadProgress) => void): Promise<FormText> {
  onProgress({ step: 'reading-pdf' });
  const pdfjs = await import('pdfjs-dist');
  const base = folderUrl();
  pdfjs.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: `${base}pdfjs/`, useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new FormReadError(`The file has ${pdf.numPages} pages. The checker reads up to ${MAX_PAGES}.`);
    const numbers = Array.from({ length: pdf.numPages }, (_, index) => index + 1);
    const texts = await numbers.reduce<Promise<string[]>>(async (done, number) => {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      return [...(await done), pageLines(content.items as TextItem[])];
    }, Promise.resolve([]));
    const scanned = texts.every((text) => text.replace(WHITE_SPACE, '').length < MIN_TEXT_PER_PAGE);
    if (!scanned) return { text: texts.join('\n'), method: 'pdf-text', pages: pdf.numPages };
    // No text layer: draw each page and read it with OCR.
    const worker = await ocrWorker(onProgress);
    try {
      const read = await numbers.reduce<Promise<string[]>>(async (done, number) => {
        const before = await done;
        onProgress({ step: 'reading-page', page: number, pages: pdf.numPages });
        const page = await pdf.getPage(number);
        const unit = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(PDF_SCALE_LIMIT, OCR_LONG_SIDE / Math.max(unit.width, unit.height)) });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const { data } = await worker.recognize(canvas);
        canvas.width = 0;
        return [...before, data.text];
      }, Promise.resolve([]));
      return { text: read.join('\n'), method: 'ocr', pages: pdf.numPages };
    } finally {
      await worker.terminate();
    }
  } finally {
    await task.destroy();
  }
}

/**
 * The first bytes each accepted type starts with, in hex. A file must start the way its type says, so a file with another
 * format inside, such as a BMP named .png, never reaches the OCR library's own decoders: PNG and JPEG are drawn
 * by the browser first, and only a real TIFF is handed to the OCR library as it is.
 */
const FILE_SIGNATURES: Record<string, string[]> = {
  'application/pdf': ['25504446'],
  'image/png': ['89504e47'],
  'image/jpeg': ['ffd8ff'],
  'image/tiff': ['49492a00', '4d4d002a'],
};
const SIGNATURE_BYTES = 4;
const HEX = 16;
const HEX_DIGITS = 2;

async function startsAsItsType(file: File): Promise<boolean> {
  const head = Array.from(new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer()))
    .map((byte) => byte.toString(HEX).padStart(HEX_DIGITS, '0'))
    .join('');
  return (FILE_SIGNATURES[file.type] ?? []).some((signature) => head.startsWith(signature));
}

/** The form's text, read in this browser. Throws FormReadError with a plain message when the file cannot be read. */
export async function readFormFile(file: File, onProgress: (progress: ReadProgress) => void = () => undefined): Promise<FormText> {
  onProgress({ step: 'opening' });
  if (file.size > MAX_FILE_BYTES) throw new FormReadError(`The file is larger than ${MAX_FILE_MEGABYTES} MB. Try a smaller scan or a photo of each page.`);
  if (!ACCEPTED_TYPES.includes(file.type)) throw new FormReadError('The checker reads PDF, PNG, JPEG and TIFF files. Save or photograph the form in one of those.');
  if (!(await startsAsItsType(file))) throw new FormReadError('This file is not the kind its name says. Save or photograph the form again as a PDF, PNG, JPEG or TIFF.');
  try {
    return file.type === 'application/pdf' ? await readPdf(file, onProgress) : await readImage(file, onProgress);
  } catch (error) {
    if (error instanceof FormReadError) throw error;
    throw new FormReadError('The checker could not read this file. Try another copy, or answer the questions yourself.');
  }
}
