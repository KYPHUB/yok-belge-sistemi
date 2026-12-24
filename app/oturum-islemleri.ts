'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { db, islemKaydet } from '@/lib/server/db'
import {
  oturumAc,
  oturumKapat,
  sifreDogrula,
  sifreHashle,
  sifreKurallariniKontrolEt,
  kullaniciVarMi,
  girisEngelliMi,
  basarisizGiris,
  girisSayaciniSifirla,
  mevcutKullanici,
  tokenHash,
  OTURUM_CEREZI,
} from '@/lib/server/oturum'
import {
  kullaniciAdiKontrol,
  kullaniciGetirAd,
  kullaniciGetir,
  kullaniciOlustur,
  sifreDegistir,
} from '@/lib/server/kullanicilar'

type Sonuc = { hata?: string; tamam?: boolean }

const SAHTE_HASH = sifreHashle('zamanlama-esitleme-icin-sahte-sifre')

function guvenliYonlendirme(sonra: unknown): string {
  return typeof sonra === 'string' && sonra.startsWith('/') && !sonra.startsWith('//')
    ? sonra
    : '/belgeler'
}

export async function girisYap(formData: FormData): Promise<Sonuc> {
  const kullaniciAdi = String(formData.get('kullanici_adi') ?? '').trim()
  const sifre = String(formData.get('sifre') ?? '')
  if (!kullaniciAdi || !sifre) return { hata: 'Kullanıcı adı ve şifre gerekli.' }

  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'yerel'
  const anahtar = `${kullaniciAdi.toLowerCase()}|${ip}`
  if (girisEngelliMi(anahtar))
    return { hata: 'Çok fazla hatalı deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin.' }

  const k = kullaniciGetirAd(kullaniciAdi)
  // Kullanıcı yoksa da şifre doğrulaması kadar zaman harca (kullanıcı adı tahminini zorlaştırır)
  const dogru = k ? sifreDogrula(sifre, k.sifre_hash) : (sifreDogrula(sifre, SAHTE_HASH), false)
  if (!k || !dogru) {
    basarisizGiris(anahtar)
    return { hata: 'Kullanıcı adı veya şifre hatalı.' }
  }
  if (!k.aktif) return { hata: 'Hesabınız devre dışı bırakılmış. Yöneticinizle görüşün.' }

  girisSayaciniSifirla(anahtar)
  await oturumAc(k.id)
  islemKaydet(k.id, 'giris')
  redirect(guvenliYonlendirme(formData.get('sonra')))
}

export async function cikisYap() {
  await oturumKapat()
  redirect('/giris')
}

/** İlk kurulum: sistemde hiç kullanıcı yokken ilk yöneticiyi oluşturur. */
export async function ilkYoneticiyiOlustur(formData: FormData): Promise<Sonuc> {
  if (kullaniciVarMi()) return { hata: 'Kurulum zaten tamamlanmış.' }
  const kullaniciAdi = String(formData.get('kullanici_adi') ?? '').trim()
  const adSoyad = String(formData.get('ad_soyad') ?? '').trim() || null
  const sifre = String(formData.get('sifre') ?? '')
  const tekrar = String(formData.get('sifre_tekrar') ?? '')
  const adHata = kullaniciAdiKontrol(kullaniciAdi)
  if (adHata) return { hata: adHata }
  const kural = sifreKurallariniKontrolEt(sifre)
  if (kural) return { hata: kural }
  if (sifre !== tekrar) return { hata: 'Şifreler eşleşmiyor.' }

  const id = db().transaction(() => {
    if (kullaniciVarMi()) return null
    return kullaniciOlustur(kullaniciAdi, adSoyad, 'admin', sifre)
  })()
  if (!id) return { hata: 'Kurulum zaten tamamlanmış.' }
  islemKaydet(id, 'kurulum', null, 'İlk yönetici oluşturuldu')
  await oturumAc(id)
  redirect('/belgeler')
}

export async function hesapGuncelle(formData: FormData): Promise<Sonuc> {
  const k = await mevcutKullanici()
  if (!k) return { hata: 'Oturum açmanız gerekiyor.' }
  const adSoyad = String(formData.get('ad_soyad') ?? '').trim().slice(0, 200) || null
  db().prepare('UPDATE kullanicilar SET ad_soyad = ? WHERE id = ?').run(adSoyad, k.id)
  return { tamam: true }
}

export async function sifremiDegistir(formData: FormData): Promise<Sonuc> {
  const k = await mevcutKullanici()
  if (!k) return { hata: 'Oturum açmanız gerekiyor.' }
  const eski = String(formData.get('eski_sifre') ?? '')
  const yeni = String(formData.get('yeni_sifre') ?? '')
  const tekrar = String(formData.get('yeni_sifre_tekrar') ?? '')
  const kayit = kullaniciGetir(k.id)
  if (!kayit || !sifreDogrula(eski, kayit.sifre_hash)) return { hata: 'Mevcut şifre hatalı.' }
  const kural = sifreKurallariniKontrolEt(yeni)
  if (kural) return { hata: kural }
  if (yeni !== tekrar) return { hata: 'Yeni şifreler eşleşmiyor.' }

  // Şifre değişince bu oturum hariç tüm oturumları kapat
  const c = await cookies()
  const mevcutToken = c.get(OTURUM_CEREZI)?.value
  const d = db()
  d.transaction(() => {
    sifreDegistir(k.id, yeni, false)
    d.prepare('DELETE FROM oturumlar WHERE kullanici_id = ? AND token_hash <> ?').run(
      k.id,
      mevcutToken ? tokenHash(mevcutToken) : ''
    )
  })()
  islemKaydet(k.id, 'sifre_degistirme')
  return { tamam: true }
}
