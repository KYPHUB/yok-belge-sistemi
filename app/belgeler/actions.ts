'use server'

import { revalidatePath } from 'next/cache'
import { islemKaydet } from '@/lib/server/db'
import { mevcutKullanici } from '@/lib/server/oturum'
import { belgeGetir, belgeGuncelle, belgeSil, dosyaSil, girdiyiDogrula } from '@/lib/server/belgeler'

type Sonuc = { hata?: string; tamam?: boolean; adet?: number }

/** Seçilen belgeleri (ve dosyalarını) kalıcı olarak siler. Yalnızca yönetici. */
export async function belgeleriTopluSil(idler: number[]): Promise<Sonuc> {
  const k = await mevcutKullanici()
  if (!k) return { hata: 'Oturum açmanız gerekiyor.' }
  if (k.rol !== 'admin') return { hata: 'Belgeleri yalnızca yöneticiler silebilir.' }
  const temiz = Array.from(new Set(idler.filter((x) => Number.isInteger(x)))).slice(0, 500)
  if (!temiz.length) return { hata: 'Belge seçilmedi.' }

  let adet = 0
  for (const id of temiz) {
    const silinen = belgeSil(id)
    if (!silinen) continue
    dosyaSil(silinen.dosya_yolu)
    islemKaydet(k.id, 'belge_sil', id, silinen.konu.slice(0, 200))
    adet++
  }
  revalidatePath('/belgeler', 'layout')
  return { tamam: true, adet }
}

export async function belgeyiGuncelle(id: number, alanlar: Record<string, unknown>): Promise<Sonuc> {
  const k = await mevcutKullanici()
  if (!k) return { hata: 'Oturum açmanız gerekiyor.' }
  const b = belgeGetir(id)
  if (!b) return { hata: 'Belge bulunamadı.' }
  if (k.rol !== 'admin') return { hata: 'Belgeleri yalnızca yöneticiler düzenleyebilir.' }

  const g = girdiyiDogrula(alanlar)
  if (typeof g === 'string') return { hata: g }
  belgeGuncelle(id, g, k.id)
  islemKaydet(k.id, 'belge_guncelle', id, g.konu.slice(0, 200))
  revalidatePath('/belgeler')
  revalidatePath(`/belgeler/${id}`)
  return { tamam: true }
}

export async function belgeyiSil(id: number): Promise<Sonuc> {
  const k = await mevcutKullanici()
  if (!k) return { hata: 'Oturum açmanız gerekiyor.' }
  if (k.rol !== 'admin') return { hata: 'Belgeleri yalnızca yöneticiler silebilir.' }
  const silinen = belgeSil(id)
  if (!silinen) return { hata: 'Belge bulunamadı.' }
  dosyaSil(silinen.dosya_yolu)
  islemKaydet(k.id, 'belge_sil', id, silinen.konu.slice(0, 200))
  revalidatePath('/belgeler')
  return { tamam: true }
}
