import { FolderTree } from 'lucide-react'
import EtiketYonetimi from '@/components/EtiketYonetimi'
import { adminGerekli } from '@/lib/server/oturum'
import { anahtarKelimeListesi, kategoriListesi } from '@/lib/server/belgeler'

export const metadata = { title: 'Kategoriler ve Anahtar Kelimeler' }

export default async function KategorilerPage() {
  await adminGerekli()

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-marka-100 rounded-lg">
          <FolderTree className="w-5 h-5 text-marka-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kategoriler ve Anahtar Kelimeler</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-3xl">
            Bir belgeye istediğiniz kadar kategori ve anahtar kelime verebilirsiniz. Belge yüklerken ya da belge
            sayfasında tıklayarak seçin; birden çok belge için Belgeler listesinde kutucukları işaretleyip üstteki
            çubuğu kullanın.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <EtiketYonetimi tur="kategori" etiketler={kategoriListesi()} />
        <EtiketYonetimi tur="anahtar" etiketler={anahtarKelimeListesi()} />
      </div>
    </div>
  )
}
