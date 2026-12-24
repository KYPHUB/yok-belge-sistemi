import 'server-only'
import { db } from './db'
import { sifreHashle, type Kullanici, type Rol } from './oturum'

/** Kullanıcı adı: 3-32 karakter; harf, rakam, nokta, tire, alt çizgi. */
export function kullaniciAdiKontrol(ad: string): string | null {
  if (!/^[a-zA-Z0-9çğıöşüÇĞİÖŞÜ._-]{3,32}$/.test(ad))
    return 'Kullanıcı adı 3-32 karakter olmalı; yalnızca harf, rakam, nokta, tire ve alt çizgi içerebilir.'
  return null
}

export function kullaniciListesi(): (Kullanici & { belge_sayisi: number })[] {
  return db()
    .prepare(
      `SELECT k.id, k.kullanici_adi, k.ad_soyad, k.rol, k.aktif, k.olusturma_tarihi, k.son_giris,
              (SELECT COUNT(*) FROM belgeler b WHERE b.yukleyen_id = k.id) AS belge_sayisi
         FROM kullanicilar k
        ORDER BY k.aktif DESC, k.rol, k.olusturma_tarihi`
    )
    .all() as (Kullanici & { belge_sayisi: number })[]
}

export function kullaniciGetirAd(kullaniciAdi: string) {
  return db()
    .prepare('SELECT * FROM kullanicilar WHERE kullanici_adi = ?')
    .get(kullaniciAdi.trim()) as (Kullanici & { sifre_hash: string | null }) | undefined
}

export function kullaniciGetir(id: number) {
  return db().prepare('SELECT * FROM kullanicilar WHERE id = ?').get(id) as
    | (Kullanici & { sifre_hash: string | null })
    | undefined
}

export function aktifAdminSayisi(): number {
  return (
    db().prepare("SELECT COUNT(*) n FROM kullanicilar WHERE rol = 'admin' AND aktif = 1").get() as {
      n: number
    }
  ).n
}

export function kullaniciOlustur(kullaniciAdi: string, adSoyad: string | null, rol: Rol, sifre: string): number {
  const r = db()
    .prepare('INSERT INTO kullanicilar (kullanici_adi, ad_soyad, rol, sifre_hash) VALUES (?, ?, ?, ?)')
    .run(kullaniciAdi.trim(), adSoyad, rol, sifreHashle(sifre))
  return Number(r.lastInsertRowid)
}

export function sifreDegistir(kullaniciId: number, yeniSifre: string, digerOturumlariKapat = true) {
  const d = db()
  d.transaction(() => {
    d.prepare('UPDATE kullanicilar SET sifre_hash = ? WHERE id = ?').run(sifreHashle(yeniSifre), kullaniciId)
    if (digerOturumlariKapat) d.prepare('DELETE FROM oturumlar WHERE kullanici_id = ?').run(kullaniciId)
  })()
}

// ── İşlem kayıtları ────────────────────────────────────────────────

export interface IslemKaydi {
  id: number
  tarih: string
  islem: string
  belge_id: number | null
  aciklama: string | null
  kullanici: string | null
}

export function sonIslemler(limit = 100): IslemKaydi[] {
  return db()
    .prepare(
      `SELECT i.id, i.tarih, i.islem, i.belge_id, i.aciklama,
              COALESCE(k.ad_soyad, k.kullanici_adi) AS kullanici
         FROM islem_kayitlari i LEFT JOIN kullanicilar k ON k.id = i.kullanici_id
        ORDER BY i.id DESC LIMIT ?`
    )
    .all(limit) as IslemKaydi[]
}
