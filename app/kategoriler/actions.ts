'use server'

import { revalidatePath } from 'next/cache'
import { islemKaydet } from '@/lib/server/db'
import { mevcutKullanici } from '@/lib/server/oturum'
import {
  KATEGORI_RENKLERI,
  anahtarKelimeBul,
  anahtarKelimeEkle,
  anahtarKelimeGetir,
  anahtarKelimeGuncelle,
  anahtarKelimeListesi,
  anahtarKelimeSil,
  belgeGetir,
  belgeKategorileriniAyarla,
  belgeKelimeleriniAyarla,
  kategoriBul,
  kategoriEkle,
  kategoriGetir,
  kategoriGuncelle,
  kategoriListesi,
  kategoriSil,
  topluAnahtarKelimeIslemi,
  topluKategoriIslemi,
} from '@/lib/server/belgeler'
import type { EtiketKisa, EtiketTuru } from '@/lib/etiket'

/**
 * Kategori ve anahtar kelime işlemleri. İkisi eş düzeydedir ve aynı kurallarla
 * çalışır; aradaki tek fark hangi tabloya yazıldığıdır (TURLER).
 */

type Sonuc = { hata?: string; tamam?: boolean; adet?: number }

const TURLER = {
  kategori: {
    ad: 'Kategori',
    liste: kategoriListesi,
    getir: kategoriGetir,
    bul: kategoriBul,
    ekle: kategoriEkle,
    guncelle: kategoriGuncelle,
    sil: kategoriSil,
    belgeyeAyarla: belgeKategorileriniAyarla,
    toplu: topluKategoriIslemi,
    kayit: 'kategori',
  },
  anahtar: {
    ad: 'Anahtar kelime',
    liste: anahtarKelimeListesi,
    getir: anahtarKelimeGetir,
    bul: anahtarKelimeBul,
    ekle: anahtarKelimeEkle,
    guncelle: anahtarKelimeGuncelle,
    sil: anahtarKelimeSil,
    belgeyeAyarla: belgeKelimeleriniAyarla,
    toplu: topluAnahtarKelimeIslemi,
    kayit: 'anahtar',
  },
} as const

function turBul(tur: unknown) {
  return tur === 'kategori' || tur === 'anahtar' ? TURLER[tur] : null
}

const YETKI_YOK = { hata: 'Bu işlem için yönetici yetkisi gerekir.' }
const GECERSIZ = { hata: 'Geçersiz istek.' }

async function yoneticiMi() {
  const k = await mevcutKullanici()
  return k && k.rol === 'admin' ? k : null
}

function yenile() {
  revalidatePath('/belgeler', 'layout')
  revalidatePath('/kategoriler')
}

function adTemizle(ad: unknown) {
  return String(ad ?? '').trim().replace(/^#\s*/, '').replace(/\s+/g, ' ')
}

function adHatasi(turAdi: string, ad: string) {
  return ad.length < 2 || ad.length > 60 ? `${turAdi} adı 2-60 karakter olmalıdır.` : null
}

/** Yönetim sayfası: yeni kayıt oluşturur ya da (id verilmişse) günceller. */
export async function etiketKaydet(
  tur: EtiketTuru,
  veri: { id?: number; ad: string; renk: string; aciklama: string }
): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return YETKI_YOK
  const t = turBul(tur)
  if (!t) return GECERSIZ
  const ad = adTemizle(veri.ad)
  const aciklama = String(veri.aciklama ?? '').trim().slice(0, 500) || null
  const hata = adHatasi(t.ad, ad)
  if (hata) return { hata }
  if (!(KATEGORI_RENKLERI as readonly string[]).includes(veri.renk)) return { hata: 'Geçersiz renk.' }
  const id = Number(veri.id) || 0
  if (t.bul(ad, id)) return { hata: `"${ad}" zaten var.` }

  if (id) {
    if (!t.getir(id)) return { hata: `${t.ad} bulunamadı.` }
    t.guncelle(id, ad, veri.renk, aciklama)
    islemKaydet(admin.id, `${t.kayit}_guncelle`, null, ad)
  } else {
    t.ekle(ad, veri.renk, aciklama, admin.id)
    islemKaydet(admin.id, `${t.kayit}_ekle`, null, ad)
  }
  yenile()
  return { tamam: true }
}

/** Belge ekranlarındaki "+ Yeni": renk sırayla seçilir; aynı ad varsa var olanı döner. */
export async function etiketHizliOlustur(
  tur: EtiketTuru,
  adHam: string
): Promise<{ hata?: string; etiket?: EtiketKisa }> {
  const admin = await yoneticiMi()
  if (!admin) return YETKI_YOK
  const t = turBul(tur)
  if (!t) return GECERSIZ
  const ad = adTemizle(adHam)
  const hata = adHatasi(t.ad, ad)
  if (hata) return { hata }
  const mevcut = t.bul(ad)
  if (mevcut) return { etiket: { id: mevcut.id, ad: mevcut.ad, renk: mevcut.renk } }
  const renk = KATEGORI_RENKLERI[t.liste().length % KATEGORI_RENKLERI.length]
  const id = t.ekle(ad, renk, null, admin.id)
  islemKaydet(admin.id, `${t.kayit}_ekle`, null, ad)
  yenile()
  return { etiket: { id, ad, renk } }
}

/** Kaydı siler; belgeler silinmez. */
export async function etiketSil(tur: EtiketTuru, id: number): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return YETKI_YOK
  const t = turBul(tur)
  if (!t) return GECERSIZ
  const k = t.getir(id)
  if (!k) return { hata: `${t.ad} bulunamadı.` }
  t.sil(id)
  islemKaydet(admin.id, `${t.kayit}_sil`, null, `${k.ad} (${k.belge_sayisi} belgeden çıkarıldı)`)
  yenile()
  return { tamam: true }
}

/** Tek belgenin kategorilerini / anahtar kelimelerini (detay sayfasından) ayarlar. */
export async function belgeEtiketleri(tur: EtiketTuru, belgeId: number, idler: number[]): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return YETKI_YOK
  const t = turBul(tur)
  if (!t) return GECERSIZ
  const b = belgeGetir(belgeId)
  if (!b) return { hata: 'Belge bulunamadı.' }
  t.belgeyeAyarla(belgeId, idler)
  islemKaydet(admin.id, `${t.kayit}_ata`, belgeId, b.konu.slice(0, 200))
  yenile()
  return { tamam: true }
}

/** Seçilen belgelere topluca ekler ya da onlardan çıkarır. */
export async function topluEtiket(
  tur: EtiketTuru,
  belgeIdleri: number[],
  id: number,
  islem: 'ekle' | 'cikar'
): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return YETKI_YOK
  const t = turBul(tur)
  if (!t || (islem !== 'ekle' && islem !== 'cikar')) return GECERSIZ
  const k = t.getir(id)
  if (!k) return { hata: `${t.ad} bulunamadı.` }
  const idler = belgeIdleri.filter((x) => Number.isInteger(x)).slice(0, 500)
  if (!idler.length) return { hata: 'Belge seçilmedi.' }
  const adet = t.toplu(idler, id, islem)
  islemKaydet(
    admin.id,
    `${t.kayit}_${islem === 'ekle' ? 'ata' : 'cikar'}`,
    idler.length === 1 ? idler[0] : null,
    `${k.ad}: ${idler.length} belge`
  )
  yenile()
  return { tamam: true, adet }
}
