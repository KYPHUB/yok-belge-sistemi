/** İstemci ve sunucu tarafında ortak kullanılan veri tipleri. */

export type Rol = 'admin' | 'kullanici'

export interface Kategori {
  id: number
  ad: string
  renk: string
  aciklama: string | null
  belge_sayisi: number
}

/** Kategorilerle aynı yapıdadır; ikisi de aynı bileşenlerle gösterilir. */
export type AnahtarKelime = Kategori

export interface Belge {
  id: number
  sayi: string | null
  tarih: string | null
  konu: string
  gonderen: string | null
  dagitim: string[]
  ilgi: string | null
  ekler: string | null
  tam_metin: string | null
  dosya_yolu: string | null
  dosya_adi: string | null
  dosya_turu: string | null
  dosya_boyutu: number | null
  yukleme_tarihi: string
  yukleyen_id: number | null
  yukleyen_adi: string | null
  guncelleme_tarihi: string | null
  guncelleyen_adi: string | null
  kategori_idleri: number[]
  kelime_idleri: number[]
}

export interface BelgeAlanlari {
  sayi: string
  tarih: string
  konu: string
  gonderen: string
  dagitim: string
  ilgi: string
  ekler: string
}

export interface OturumKullanicisi {
  id: number
  kullanici_adi: string
  ad_soyad: string | null
  rol: Rol
}
