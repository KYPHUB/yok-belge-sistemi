/**
 * Kategori ve anahtar kelime eş düzeydedir: aynı bileşenler, aynı kurallar.
 * Yalnızca ekranda görünen adları ve adres parametreleri farklıdır.
 */
export type EtiketTuru = 'kategori' | 'anahtar'

export interface EtiketKisa {
  id: number
  ad: string
  renk: string
}

export const ETIKET_METIN: Record<
  EtiketTuru,
  { tekil: string; cogul: string; yeni: string; yok: string; ornek: string }
> = {
  kategori: {
    tekil: 'kategori',
    cogul: 'Kategoriler',
    yeni: 'Yeni kategori',
    yok: 'Kategorisiz',
    ornek: 'Erasmus, Senato Kararları, Kadro…',
  },
  anahtar: {
    tekil: 'anahtar kelime',
    cogul: 'Anahtar Kelimeler',
    yeni: 'Yeni anahtar kelime',
    yok: 'Anahtar kelimesiz',
    ornek: 'Resmî Gazete, YKS, kontenjan…',
  },
}

export const etiketAdresi = (tur: EtiketTuru, id: number | 'yok') => `/belgeler?${tur}=${id}`

export const adaGoreSirala = <T extends { ad: string }>(l: T[]) => [...l].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
