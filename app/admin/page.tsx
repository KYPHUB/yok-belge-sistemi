import Link from 'next/link'
import { Users, History } from 'lucide-react'
import KullaniciYonetimi from '@/components/KullaniciYonetimi'
import { adminGerekli } from '@/lib/server/oturum'
import { kullaniciListesi, sonIslemler } from '@/lib/server/kullanicilar'
import { istatistikler } from '@/lib/server/belgeler'
import { formatTarihSaat } from '@/lib/utils'

export const metadata = { title: 'Yönetim' }

const ISLEM_ADLARI: Record<string, string> = {
  giris: 'Giriş yaptı',
  kurulum: 'Sistemi kurdu',
  belge_yukle: 'Belge yükledi',
  belge_guncelle: 'Belge düzenledi',
  belge_sil: 'Belge sildi',
  kullanici_ekle: 'Kullanıcı ekledi',
  sifre_belirle: 'Şifre belirledi',
  kategori_ekle: 'Kategori oluşturdu',
  kategori_guncelle: 'Kategori düzenledi',
  kategori_sil: 'Kategori sildi',
  kategori_ata: 'Kategoriye belge ekledi',
  kategori_cikar: 'Kategoriden belge çıkardı',
  anahtar_ekle: 'Anahtar kelime oluşturdu',
  anahtar_guncelle: 'Anahtar kelime düzenledi',
  anahtar_sil: 'Anahtar kelime sildi',
  anahtar_ata: 'Anahtar kelimeye belge ekledi',
  anahtar_cikar: 'Anahtar kelimeden belge çıkardı',
  sifre_sifirlama: 'Şifresini sıfırladı',
  sifre_degistirme: 'Şifresini değiştirdi',
  rol_degistir: 'Rol değiştirdi',
  kullanici_etkinlestir: 'Kullanıcıyı etkinleştirdi',
  kullanici_devre_disi: 'Kullanıcıyı devre dışı bıraktı',
}

export default async function AdminPage() {
  const admin = await adminGerekli()
  const kullanicilar = kullaniciListesi()
  const islemler = sonIslemler(100).filter((i) => i.islem !== 'giris').slice(0, 60)
  const ist = istatistikler()

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-marka-100 rounded-lg">
              <Users className="w-5 h-5 text-marka-700" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Yönetim</h1>
          </div>
          <p className="text-sm text-slate-500 ml-12">Kullanıcıları ve sistem hareketlerini yönetin.</p>
        </div>
        <div className="flex gap-3">
          <Istatistik etiket="Toplam belge" deger={ist.toplam} />
          <Istatistik etiket="Bu ay yüklenen" deger={ist.buAy} />
          <Istatistik etiket="Aktif kullanıcı" deger={kullanicilar.filter((k) => k.aktif).length} />
        </div>
      </div>

      <KullaniciYonetimi kullanicilar={kullanicilar} mevcutKullaniciId={admin.id} />

      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500" />
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Son İşlemler</h2>
        </div>
        {islemler.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-8">Henüz işlem kaydı yok.</p>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
            {islemler.map((i) => (
              <li key={i.id} className="px-6 py-2.5 text-sm flex flex-wrap items-baseline gap-x-2">
                <span className="text-xs text-slate-400 font-mono w-36 flex-shrink-0">
                  {formatTarihSaat(i.tarih)}
                </span>
                <span className="font-medium text-slate-800">{i.kullanici ?? 'Silinmiş kullanıcı'}</span>
                <span className="text-slate-600">{ISLEM_ADLARI[i.islem] ?? i.islem}</span>
                {i.belge_id && i.islem !== 'belge_sil' ? (
                  <Link href={`/belgeler/${i.belge_id}`} className="text-marka-700 hover:underline truncate max-w-md">
                    {i.aciklama}
                  </Link>
                ) : (
                  i.aciklama && <span className="text-slate-500 truncate max-w-md">{i.aciklama}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Istatistik({ etiket, deger }: { etiket: string; deger: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-center shadow-sm">
      <p className="text-xl font-bold text-slate-900">{deger.toLocaleString('tr-TR')}</p>
      <p className="text-xs text-slate-500">{etiket}</p>
    </div>
  )
}
