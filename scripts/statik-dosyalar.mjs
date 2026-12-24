/**
 * OCR (Tesseract) ve PDF.js dosyalarını node_modules'tan public/ altına kopyalar.
 * Böylece sistem internet bağlantısı olmadan (kurum içi ağda) tamamen çalışır.
 * `npm install`, `npm run dev` ve `npm run build` öncesinde otomatik çalışır.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(kok, 'public')

function paketDizini(ad) {
  return path.dirname(require.resolve(`${ad}/package.json`, { paths: [kok] }))
}

function kopyala(kaynak, hedef) {
  fs.mkdirSync(path.dirname(hedef), { recursive: true })
  const k = fs.statSync(kaynak)
  if (fs.existsSync(hedef) && fs.statSync(hedef).size === k.size) return false
  fs.copyFileSync(kaynak, hedef)
  return true
}

let n = 0

// Tesseract worker
const tjs = paketDizini('tesseract.js')
n += kopyala(path.join(tjs, 'dist', 'worker.min.js'), path.join(pub, 'ocr', 'worker.min.js'))

// Tesseract çekirdeği (WASM)
const core = paketDizini('tesseract.js-core')
for (const f of fs.readdirSync(core)) {
  if (/^tesseract-core.*\.(js|wasm)$/.test(f)) n += kopyala(path.join(core, f), path.join(pub, 'ocr', 'core', f))
}

// Türkçe dil paketi (best_int: daha doğru tanıma)
const tur = paketDizini('@tesseract.js-data/tur')
n += kopyala(path.join(tur, '4.0.0_best_int', 'tur.traineddata.gz'), path.join(pub, 'ocr', 'dil', 'tur.traineddata.gz'))

// PDF.js worker
const pdfjs = paketDizini('pdfjs-dist')
n += kopyala(path.join(pdfjs, 'build', 'pdf.worker.min.mjs'), path.join(pub, 'pdfjs', 'pdf.worker.min.mjs'))

console.log(`[statik-dosyalar] OCR ve PDF dosyaları hazır (${n} dosya güncellendi).`)
