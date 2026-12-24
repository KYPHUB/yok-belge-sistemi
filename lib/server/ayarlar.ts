import 'server-only'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

/** Tüm kalıcı veri (veritabanı + yüklenen dosyalar) bu klasörde durur. */
export const VERI_DIZINI = path.resolve(process.env.VERI_DIZINI || path.join(process.cwd(), 'veri'))
export const DOSYA_DIZINI = path.join(VERI_DIZINI, 'dosyalar')
export const VERITABANI_YOLU = path.join(VERI_DIZINI, 'belge-arsivi.db')

/** İndirme bağlantılarının geçerlilik süresi (saniye) */
export const INDIRME_SURESI_SN = Number(process.env.INDIRME_BAGLANTI_SURESI_SN || 3600)

/** Oturum süresi (gün) */
export const OTURUM_SURESI_GUN = Number(process.env.OTURUM_SURESI_GUN || 7)

/** Davet / şifre sıfırlama bağlantısı süresi (saat) */
export const DAVET_SURESI_SAAT = Number(process.env.DAVET_SURESI_SAAT || 72)

/** HTTPS arkasında çalışıyorsanız true yapın (çerezler yalnızca HTTPS'te gönderilir). */
export const GUVENLI_CEREZ = process.env.GUVENLI_CEREZ === 'true'

export const MAKS_DOSYA_MB = Number(process.env.MAKS_DOSYA_MB || 50)

fs.mkdirSync(DOSYA_DIZINI, { recursive: true })

let gizliAnahtar: Buffer | null = null

/**
 * İmzalı bağlantılar için gizli anahtar. .env'de GIZLI_ANAHTAR verilmezse
 * ilk çalıştırmada rastgele üretilip veri klasörüne kaydedilir.
 */
export function gizliAnahtariAl(): Buffer {
  if (gizliAnahtar) return gizliAnahtar
  if (process.env.GIZLI_ANAHTAR && process.env.GIZLI_ANAHTAR.length >= 32) {
    gizliAnahtar = Buffer.from(process.env.GIZLI_ANAHTAR)
    return gizliAnahtar
  }
  const dosya = path.join(VERI_DIZINI, '.gizli-anahtar')
  if (!fs.existsSync(dosya)) {
    fs.writeFileSync(dosya, crypto.randomBytes(48).toString('base64url'), { mode: 0o600 })
  }
  gizliAnahtar = Buffer.from(fs.readFileSync(dosya, 'utf8').trim())
  return gizliAnahtar
}
