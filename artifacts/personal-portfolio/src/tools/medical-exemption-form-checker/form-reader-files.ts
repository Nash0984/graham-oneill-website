// The files the form reader loads in the person's browser, each served from this site under /form-reader/ and
// copied there from its npm package by the build (vite.config.ts). Nothing is loaded from any other site: the
// libraries would otherwise fetch these from a public CDN. public/_headers gives /form-reader/ its own Content
// Security Policy, which lets these workers compile WebAssembly and still lets them reach only this site.
export const FORM_READER_FOLDER = 'form-reader';

/** Served name, then the npm package and the file inside it. */
export const FORM_READER_FILES: { served: string; from: string; file: string }[] = [
  { served: 'worker.min.js', from: 'tesseract.js', file: 'dist/worker.min.js' },
  { served: 'tesseract-core-lstm.wasm.js', from: 'tesseract.js-core', file: 'tesseract-core-lstm.wasm.js' },
  { served: 'tesseract-core-simd-lstm.wasm.js', from: 'tesseract.js-core', file: 'tesseract-core-simd-lstm.wasm.js' },
  { served: 'tesseract-core-relaxedsimd-lstm.wasm.js', from: 'tesseract.js-core', file: 'tesseract-core-relaxedsimd-lstm.wasm.js' },
  { served: 'eng.traineddata.gz', from: '@tesseract.js-data/eng', file: '4.0.0_best_int/eng.traineddata.gz' },
  { served: 'pdf.worker.min.mjs', from: 'pdfjs-dist', file: 'build/pdf.worker.min.mjs' },
  { served: 'pdfjs/jbig2.wasm', from: 'pdfjs-dist', file: 'wasm/jbig2.wasm' },
  { served: 'pdfjs/jbig2_nowasm_fallback.js', from: 'pdfjs-dist', file: 'wasm/jbig2_nowasm_fallback.js' },
  { served: 'pdfjs/openjpeg.wasm', from: 'pdfjs-dist', file: 'wasm/openjpeg.wasm' },
  { served: 'pdfjs/openjpeg_nowasm_fallback.js', from: 'pdfjs-dist', file: 'wasm/openjpeg_nowasm_fallback.js' },
  { served: 'pdfjs/qcms_bg.wasm', from: 'pdfjs-dist', file: 'wasm/qcms_bg.wasm' },
  { served: 'licenses/tesseract.js.txt', from: 'tesseract.js', file: 'LICENSE.md' },
  { served: 'licenses/tesseract.js-core.txt', from: 'tesseract.js-core', file: 'LICENSE' },
  { served: 'licenses/pdfjs-dist.txt', from: 'pdfjs-dist', file: 'LICENSE' },
];
