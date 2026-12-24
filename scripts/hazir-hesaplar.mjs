/**
 * Deneme / tanıtım için iki hazır hesap oluşturur (zaten varsa dokunmaz):
 *
 *   Yönetici  →  kullanıcı adı: admin      şifre: admin123
 *   Kullanıcı →  kullanıcı adı: kullanici  şifre: kullanici123
 *
 * Kullanım:  npm run hazir-hesaplar
 *
 * UYARI: Bu şifreler herkesçe bilinir. Sistemi gerçek belgelerle kullanmaya
 * başlamadan önce "Hesabım" sayfasından şifreleri değiştirin.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const HESAPLAR = [
  { kullanici_adi: 'admin', sifre: 'admin123', ad_soyad: 'Sistem Yöneticisi', rol: 'admin' },
  { kullanici_adi: 'kullanici', sifre: 'kullanici123', ad_soyad: 'Deneme Kullanıcısı', rol: 'kullanici' },
]

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(kok)

let veriDizini = process.env.VERI_DIZINI
if (!veriDizini && fs.existsSync('.env.local')) {
  const m = fs.readFileSync('.env.local', 'utf8').match(/^\s*VERI_DIZINI\s*=\s*(.+)\s*$/m)
  if (m) veriDizini = m[1].trim().replace(/^["']|["']$/g, '')
}
const dbYolu = path.join(path.resolve(veriDizini || 'veri'), 'belge-arsivi.db')
if (!fs.existsSync(dbYolu)) {
  console.error(`Veritabanı bulunamadı: ${dbYolu} — sistemi en az bir kez başlatın (npm start).`)
  process.exit(1)
}

const db = new Database(dbYolu)
db.pragma('busy_timeout = 5000')
if (!db.prepare("SELECT 1 FROM pragma_table_info('kullanicilar') WHERE name = 'kullanici_adi'").get()) {
  console.error('Veritabanı eski sürümde. Önce sistemi yeni sürümle bir kez başlatın (npm start).')
  process.exit(1)
}

for (const h of HESAPLAR) {
  if (db.prepare('SELECT 1 FROM kullanicilar WHERE kullanici_adi = ? COLLATE NOCASE').get(h.kullanici_adi)) {
    console.log(`  - "${h.kullanici_adi}" zaten var, dokunulmadı.`)
    continue
  }
  const tuz = crypto.randomBytes(16)
  const hash = crypto.scryptSync(h.sifre, tuz, 64, { N: 16384, r: 8, p: 1 })
  db.prepare('INSERT INTO kullanicilar (kullanici_adi, ad_soyad, rol, sifre_hash) VALUES (?, ?, ?, ?)').run(
    h.kullanici_adi,
    h.ad_soyad,
    h.rol,
    `scrypt$${tuz.toString('hex')}$${hash.toString('hex')}`
  )
  console.log(`  + "${h.kullanici_adi}" oluşturuldu (${h.rol === 'admin' ? 'Yönetici' : 'Kullanıcı'}), şifre: ${h.sifre}`)
}
db.close()
console.log('\nUYARI: Gerçek kullanıma geçmeden önce bu şifreleri "Hesabım" sayfasından değiştirin.')
