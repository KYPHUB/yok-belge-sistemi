/**
 * Arşivin tam yedeğini alır: veritabanı (çalışırken güvenli anlık kopya) +
 * yüklenen tüm dosyalar. Yedek, yedekler/YYYY-AA-GG_SS-DD klasörüne yazılır.
 *
 * Kullanım:  npm run yedekle
 *            npm run yedekle -- E:\Yedekler      (farklı hedef klasör)
 *
 * Windows Görev Zamanlayıcı ile her gece otomatik çalıştırılabilir (README'ye bakın).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(kok)

// .env.local içindeki VERI_DIZINI ayarını oku (varsa)
let veriDizini = process.env.VERI_DIZINI
if (!veriDizini && fs.existsSync('.env.local')) {
  const m = fs.readFileSync('.env.local', 'utf8').match(/^\s*VERI_DIZINI\s*=\s*(.+)\s*$/m)
  if (m) veriDizini = m[1].trim().replace(/^["']|["']$/g, '')
}
veriDizini = path.resolve(veriDizini || 'veri')

const dbYolu = path.join(veriDizini, 'belge-arsivi.db')
if (!fs.existsSync(dbYolu)) {
  console.error(`Veritabanı bulunamadı: ${dbYolu}`)
  process.exit(1)
}

const z = new Date()
const p = (n) => String(n).padStart(2, '0')
const ad = `${z.getFullYear()}-${p(z.getMonth() + 1)}-${p(z.getDate())}_${p(z.getHours())}-${p(z.getMinutes())}`
const hedefKok = path.resolve(process.argv[2] || 'yedekler')
const hedef = path.join(hedefKok, ad)
fs.mkdirSync(hedef, { recursive: true })

// 1) Veritabanı: SQLite'ın çevrimiçi yedekleme API'si (sistem çalışırken de tutarlı)
const db = new Database(dbYolu, { readonly: true })
await db.backup(path.join(hedef, 'belge-arsivi.db'))
db.close()

// 2) Dosyalar ve gizli anahtar
const dosyalar = path.join(veriDizini, 'dosyalar')
let adet = 0
if (fs.existsSync(dosyalar)) {
  fs.cpSync(dosyalar, path.join(hedef, 'dosyalar'), { recursive: true })
  const say = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? say(path.join(d, e.name)) : 1), 0)
  adet = say(dosyalar)
}
const anahtar = path.join(veriDizini, '.gizli-anahtar')
if (fs.existsSync(anahtar)) fs.copyFileSync(anahtar, path.join(hedef, '.gizli-anahtar'))

console.log(`Yedek alındı: ${hedef}`)
console.log(`  veritabanı + ${adet} belge dosyası`)
console.log(`Geri yüklemek için: sistemi durdurun, bu klasörün içeriğini ${veriDizini} içine kopyalayın.`)
