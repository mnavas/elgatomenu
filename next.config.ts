import type { NextConfig } from "next";

// Receipt OCR (tesseract.js) starts a worker thread from a file inside its
// package and loads its WebAssembly core and language data from disk. Bundled by
// Next, the worker file went missing in the Docker image ("Cannot find module
// …/worker-script/node/index.js") and every receipt stayed "processing" forever.
// So: load it from node_modules at runtime, and copy everything it opens into
// the standalone output, including the Spanish data (OCR works offline).
const OCR_FILES = [
  "tesseract.js", "tesseract.js-core", "@tesseract.js-data/spa/4.0.0_best_int",
  "bmp-js", "idb-keyval", "is-url", "node-fetch", "whatwg-url", "tr46", "webidl-conversions",
  "regenerator-runtime", "wasm-feature-detect", "zlibjs",
].map(p => `./node_modules/${p}/**/*`);

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['tesseract.js'],
  outputFileTracingIncludes: {
    '/api/ocr': OCR_FILES,
  },
};

export default nextConfig;
