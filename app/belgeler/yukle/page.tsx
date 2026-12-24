import BelgeYukleme from '@/components/BelgeYukleme'
import { adminGerekli } from '@/lib/server/oturum'
import { anahtarKelimeListesi, kategoriListesi } from '@/lib/server/belgeler'

export const metadata = { title: 'Belge Yükle' }

/** Belge yükleme yalnızca yöneticilere açıktır. */
export default async function BelgeYuklePage() {
  await adminGerekli()
  const kategoriler = kategoriListesi().map(({ id, ad, renk }) => ({ id, ad, renk }))
  const kelimeler = anahtarKelimeListesi().map(({ id, ad, renk }) => ({ id, ad, renk }))
  return <BelgeYukleme kategoriler={kategoriler} kelimeler={kelimeler} />
}
