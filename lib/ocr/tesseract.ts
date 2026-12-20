import path from 'path'
import Tesseract from 'tesseract.js'

// Spanish data ships with the app (@tesseract.js-data/spa), so reading receipts
// works without internet. Before, tesseract downloaded it from a CDN on first use.
const LANG_PATH = path.join(process.cwd(), 'node_modules', '@tesseract.js-data', 'spa', '4.0.0_best_int')

// A receipt that can't be read must never leave the order stuck in "Verificando
// el pago": give up after this long and let staff check the photo by eye.
const OCR_TIMEOUT_MS = 90_000

let worker: Promise<Tesseract.Worker> | null = null

function getWorker(): Promise<Tesseract.Worker> {
  if (!worker) {
    worker = Tesseract.createWorker('spa', Tesseract.OEM.LSTM_ONLY, {
      langPath: LANG_PATH,
      gzip: true,
      cacheMethod: 'none',
      errorHandler: err => console.error('[OCR] worker error:', err),
    }).catch(err => {
      worker = null
      throw err
    })
  }
  return worker
}

export async function runOcr(imageBuffer: Buffer): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`OCR took longer than ${OCR_TIMEOUT_MS / 1000}s`)), OCR_TIMEOUT_MS)
  })
  try {
    const w = await Promise.race([getWorker(), timeout])
    const { data } = await Promise.race([w.recognize(imageBuffer), timeout])
    return data.text
  } catch (err) {
    // Start fresh next time: a broken worker would fail every receipt after it
    const old = worker
    worker = null
    old?.then(w => w.terminate()).catch(() => {})
    throw err
  } finally {
    clearTimeout(timer)
  }
}
