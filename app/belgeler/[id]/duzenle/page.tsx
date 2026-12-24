import { notFound, redirect } from 'next/navigation'
import BelgeDuzenleForm from '@/components/BelgeDuzenleForm'
import BelgeOnizleme from '@/components/BelgeOnizleme'
import { girisGerekli } from '@/lib/server/oturum'
import { anahtarKelimeListesi, belgeGetir, kategoriListesi } from '@/lib/server/belgeler'
import { imzaliBaglanti } from '@/lib/server/imza'

export const metadata = { title: 'Belgeyi Düzenle' }

export default async function BelgeDuzenlePage({ params }: { params: Promise<{ id: string }> }) {
  const k = await girisGerekli()
  const id = Number((await params).id)
  const belge = Number.isInteger(id) ? belgeGetir(id) : null
  if (!belge) notFound()

  // Belgeleri yalnızca yöneticiler düzenleyebilir
  if (k.rol !== 'admin') redirect('/belgeler/' + id)

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Belgeyi Düzenle</h1>
      <div className={`grid grid-cols-1 gap-6 ${belge.dosya_yolu ? 'lg:grid-cols-2' : 'max-w-3xl'}`}>
        {belge.dosya_yolu && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <BelgeOnizleme
              url={imzaliBaglanti(belge.id, 'goster')}
              tur={belge.dosya_turu}
              ad={belge.dosya_adi}
              boyut={belge.dosya_boyutu}
              yukseklik="h-[75vh] min-h-[500px]"
            />
          </div>
        )}
        <BelgeDuzenleForm
          belge={belge}
          kategoriler={kategoriListesi()}
          kelimeler={anahtarKelimeListesi()}
        />
      </div>
    </div>
  )
}
