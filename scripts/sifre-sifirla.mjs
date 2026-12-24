/**
 * Acil durum: yönetici şifresini unuttuysa sunucu bilgisayarından şifre sıfırlar.
 *
 * Kullanım:  npm run sifre-sifirla -- kullaniciadi YeniSifre123
 *            npm run sifre-sifirla -- kullaniciadi YeniSifre123 --admin   (ayrıca yönetici yapar)
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(kok)

const [kullaniciAdi, sifre, ...bayraklar] = process.argv.slice(2)
if (!kullaniciAdi || !sifre) {
  console.error('Kullanım: npm run sifre-sifirla -- <kullanıcı-adı> <yeni-şifre> [--admin]')
  process.exit(1)
}
if (sifre.length < 8) {
  console.error('Şifre en az 8 karakter olmalıdır.')
  process.exit(1)
}

let veriDizini = process.env.VERI_DIZINI
if (!veriDizini && fs.existsSync('.env.local')) {
  const m = fs.readFileSync('.env.local', 'utf8').match(/^\s*VERI_DIZINI\s*=\s*(.+)\s*$/m)
  if (m) veriDizini = m[1].trim().replace(/^["']|["']$/g, '')
}
const dbYolu = path.join(path.resolve(veriDizini || 'veri'), 'belge-arsivi.db')
if (!fs.existsSync(dbYolu)) {
  console.error(`Veritabanı bulunamadı: ${dbYolu} — sistemi en az bir kez başlatın.`)
  process.exit(1)
}

const db = new Database(dbYolu)
db.pragma('foreign_keys = ON')
const k = db.prepare('SELECT id, kullanici_adi FROM kullanicilar WHERE kullanici_adi = ? COLLATE NOCASE').get(kullaniciAdi.trim())
if (!k) {
  console.error(`Kullanıcı bulunamadı: ${kullaniciAdi}`)
  process.exit(1)
}

const tuz = crypto.randomBytes(16)
const hash = crypto.scryptSync(sifre, tuz, 64, { N: 16384, r: 8, p: 1 })
db.transaction(() => {
  db.prepare('UPDATE kullanicilar SET sifre_hash = ?, aktif = 1 WHERE id = ?').run(
    `scrypt$${tuz.toString('hex')}$${hash.toString('hex')}`,
    k.id
  )
  if (bayraklar.includes('--admin')) db.prepare("UPDATE kullanicilar SET rol = 'admin' WHERE id = ?").run(k.id)
  db.prepare('DELETE FROM oturumlar WHERE kullanici_id = ?').run(k.id)
  db.prepare("INSERT INTO islem_kayitlari (kullanici_id, islem, aciklama) VALUES (?, 'sifre_sifirlama', 'Komut satırından')").run(k.id)
})()
db.close()
console.log(`${k.kullanici_adi} için şifre sıfırlandı${bayraklar.includes('--admin') ? ' ve yönetici yapıldı' : ''}.`)
