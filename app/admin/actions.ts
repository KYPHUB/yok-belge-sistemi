'use server'

import { revalidatePath } from 'next/cache'
import { db, islemKaydet } from '@/lib/server/db'
import { mevcutKullanici, sifreKurallariniKontrolEt, type Rol } from '@/lib/server/oturum'
import {
  aktifAdminSayisi,
  kullaniciAdiKontrol,
  kullaniciGetir,
  kullaniciGetirAd,
  kullaniciOlustur,
  sifreDegistir,
} from '@/lib/server/kullanicilar'

type Sonuc = { hata?: string; tamam?: boolean }

async function yoneticiMi() {
  const k = await mevcutKullanici()
  return k && k.rol === 'admin' ? k : null
}

function gecerliRol(r: unknown): r is Rol {
  return r === 'admin' || r === 'kullanici'
}

/** Yönetici yeni bir hesap açar: kullanıcı adı + başlangıç şifresi. */
export async function kullaniciEkle(formData: FormData): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return { hata: 'Yetkiniz yok.' }
  const kullaniciAdi = String(formData.get('kullanici_adi') ?? '').trim()
  const adSoyad = String(formData.get('ad_soyad') ?? '').trim().slice(0, 200) || null
  const sifre = String(formData.get('sifre') ?? '')
  const rol = formData.get('rol')

  const adHata = kullaniciAdiKontrol(kullaniciAdi)
  if (adHata) return { hata: adHata }
  if (!gecerliRol(rol)) return { hata: 'Geçersiz rol.' }
  const kural = sifreKurallariniKontrolEt(sifre)
  if (kural) return { hata: kural }
  if (kullaniciGetirAd(kullaniciAdi)) return { hata: 'Bu kullanıcı adı zaten kullanılıyor.' }

  kullaniciOlustur(kullaniciAdi, adSoyad, rol, sifre)
  islemKaydet(admin.id, 'kullanici_ekle', null, `${kullaniciAdi} (${rol === 'admin' ? 'yönetici' : 'kullanıcı'})`)
  revalidatePath('/admin')
  return { tamam: true }
}

/** Yönetici bir kullanıcının şifresini yeniden belirler (şifre unutma durumu). */
export async function sifreBelirle(kullaniciId: number, yeniSifre: string): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return { hata: 'Yetkiniz yok.' }
  const k = kullaniciGetir(kullaniciId)
  if (!k) return { hata: 'Kullanıcı bulunamadı.' }
  const kural = sifreKurallariniKontrolEt(yeniSifre)
  if (kural) return { hata: kural }
  sifreDegistir(k.id, yeniSifre, k.id !== admin.id)
  islemKaydet(admin.id, 'sifre_belirle', null, k.kullanici_adi)
  return { tamam: true }
}

export async function adSoyadGuncelle(kullaniciId: number, adSoyad: string): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return { hata: 'Yetkiniz yok.' }
  db().prepare('UPDATE kullanicilar SET ad_soyad = ? WHERE id = ?').run(adSoyad.trim().slice(0, 200) || null, kullaniciId)
  revalidatePath('/admin')
  return { tamam: true }
}

export async function rolGuncelle(kullaniciId: number, yeniRol: string): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return { hata: 'Yetkiniz yok.' }
  if (!gecerliRol(yeniRol)) return { hata: 'Geçersiz rol.' }
  if (kullaniciId === admin.id) return { hata: 'Kendi rolünüzü değiştiremezsiniz.' }
  const k = kullaniciGetir(kullaniciId)
  if (!k) return { hata: 'Kullanıcı bulunamadı.' }
  if (k.rol === 'admin' && yeniRol !== 'admin' && aktifAdminSayisi() <= 1)
    return { hata: 'Sistemde en az bir yönetici kalmalıdır.' }

  db().prepare('UPDATE kullanicilar SET rol = ? WHERE id = ?').run(yeniRol, kullaniciId)
  islemKaydet(admin.id, 'rol_degistir', null, `${k.kullanici_adi}: ${k.rol} → ${yeniRol}`)
  revalidatePath('/admin')
  return { tamam: true }
}

export async function aktiflikDegistir(kullaniciId: number, aktif: boolean): Promise<Sonuc> {
  const admin = await yoneticiMi()
  if (!admin) return { hata: 'Yetkiniz yok.' }
  if (kullaniciId === admin.id) return { hata: 'Kendi hesabınızı devre dışı bırakamazsınız.' }
  const k = kullaniciGetir(kullaniciId)
  if (!k) return { hata: 'Kullanıcı bulunamadı.' }
  if (!aktif && k.rol === 'admin' && aktifAdminSayisi() <= 1)
    return { hata: 'Sistemde en az bir aktif yönetici kalmalıdır.' }

  const d = db()
  d.transaction(() => {
    d.prepare('UPDATE kullanicilar SET aktif = ? WHERE id = ?').run(aktif ? 1 : 0, kullaniciId)
    if (!aktif) d.prepare('DELETE FROM oturumlar WHERE kullanici_id = ?').run(kullaniciId)
  })()
  islemKaydet(admin.id, aktif ? 'kullanici_etkinlestir' : 'kullanici_devre_disi', null, k.kullanici_adi)
  revalidatePath('/admin')
  return { tamam: true }
}
