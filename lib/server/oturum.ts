import 'server-only'
import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { db, simdi } from './db'
import { GUVENLI_CEREZ, OTURUM_SURESI_GUN } from './ayarlar'

export const OTURUM_CEREZI = 'belge_oturum'

export type Rol = 'admin' | 'kullanici'

export interface Kullanici {
  id: number
  kullanici_adi: string
  ad_soyad: string | null
  rol: Rol
  aktif: number
  olusturma_tarihi: string
  son_giris: string | null
}

// ── Şifreler (scrypt) ──────────────────────────────────────────────

export function sifreHashle(sifre: string): string {
  const tuz = crypto.randomBytes(16)
  const hash = crypto.scryptSync(sifre, tuz, 64, { N: 16384, r: 8, p: 1 })
  return `scrypt$${tuz.toString('hex')}$${hash.toString('hex')}`
}

export function sifreDogrula(sifre: string, kayitli: string | null): boolean {
  if (!kayitli) return false
  const [alg, tuzHex, hashHex] = kayitli.split('$')
  if (alg !== 'scrypt' || !tuzHex || !hashHex) return false
  const beklenen = Buffer.from(hashHex, 'hex')
  const hesap = crypto.scryptSync(sifre, Buffer.from(tuzHex, 'hex'), beklenen.length, {
    N: 16384,
    r: 8,
    p: 1,
  })
  return crypto.timingSafeEqual(beklenen, hesap)
}

export function sifreKurallariniKontrolEt(sifre: string): string | null {
  if (sifre.length < 8) return 'Şifre en az 8 karakter olmalıdır.'
  if (sifre.length > 200) return 'Şifre çok uzun.'
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(sifre) || !/\d/.test(sifre))
    return 'Şifre en az bir harf ve bir rakam içermelidir.'
  return null
}

export function tokenHash(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function rastgeleToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

// ── Oturumlar ──────────────────────────────────────────────────────

export async function oturumAc(kullaniciId: number) {
  const token = rastgeleToken()
  const bitis = new Date(Date.now() + OTURUM_SURESI_GUN * 86400_000)
  const d = db()
  d.prepare('INSERT INTO oturumlar (token_hash, kullanici_id, bitis) VALUES (?, ?, ?)').run(
    tokenHash(token),
    kullaniciId,
    bitis.toISOString()
  )
  d.prepare('UPDATE kullanicilar SET son_giris = ? WHERE id = ?').run(simdi(), kullaniciId)
  // Süresi dolmuş oturumları temizle
  d.prepare('DELETE FROM oturumlar WHERE bitis < ?').run(simdi())

  const c = await cookies()
  c.set(OTURUM_CEREZI, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: GUVENLI_CEREZ,
    path: '/',
    expires: bitis,
  })
}

export async function oturumKapat() {
  const c = await cookies()
  const token = c.get(OTURUM_CEREZI)?.value
  if (token) db().prepare('DELETE FROM oturumlar WHERE token_hash = ?').run(tokenHash(token))
  c.delete(OTURUM_CEREZI)
}

/** Geçerli isteğin kullanıcısı (istek başına bir kez sorgulanır). */
export const mevcutKullanici = cache(async (): Promise<Kullanici | null> => {
  const c = await cookies()
  const token = c.get(OTURUM_CEREZI)?.value
  if (!token) return null
  const satir = db()
    .prepare(
      `SELECT k.id, k.kullanici_adi, k.ad_soyad, k.rol, k.aktif, k.olusturma_tarihi, k.son_giris
         FROM oturumlar o JOIN kullanicilar k ON k.id = o.kullanici_id
        WHERE o.token_hash = ? AND o.bitis > ? AND k.aktif = 1`
    )
    .get(tokenHash(token), simdi()) as Kullanici | undefined
  return satir ?? null
})

export async function girisGerekli(): Promise<Kullanici> {
  const k = await mevcutKullanici()
  if (!k) redirect('/giris')
  return k
}

export async function adminGerekli(): Promise<Kullanici> {
  const k = await girisGerekli()
  if (k.rol !== 'admin') redirect('/belgeler')
  return k
}

export function kullaniciVarMi(): boolean {
  return !!db().prepare('SELECT 1 FROM kullanicilar LIMIT 1').get()
}

// ── Kaba kuvvet koruması (bellek içi) ─────────────────────────────

const denemeler = new Map<string, { sayi: number; ilk: number }>()
const PENCERE_MS = 15 * 60_000
const MAKS_DENEME = 8

export function girisEngelliMi(anahtar: string): boolean {
  const d = denemeler.get(anahtar)
  if (!d) return false
  if (Date.now() - d.ilk > PENCERE_MS) {
    denemeler.delete(anahtar)
    return false
  }
  return d.sayi >= MAKS_DENEME
}

export function basarisizGiris(anahtar: string) {
  const d = denemeler.get(anahtar)
  if (!d || Date.now() - d.ilk > PENCERE_MS) denemeler.set(anahtar, { sayi: 1, ilk: Date.now() })
  else d.sayi++
}

export function girisSayaciniSifirla(anahtar: string) {
  denemeler.delete(anahtar)
}
