import { notFound } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Download,
  Calendar,
  Hash,
  Building2,
  Users,
  FileText,
  Edit,
  Paperclip,
  Link2,
  Upload,
  History,
} from 'lucide-react'
import { girisGerekli } from '@/lib/server/oturum'
import { anahtarKelimeListesi, belgeGetir, kategoriListesi } from '@/lib/server/belgeler'
import { imzaliBaglanti } from '@/lib/server/imza'
import { aramayiAyristir, tumunuVurgula } from '@/lib/metin'
import { formatTarih, formatTarihSaat } from '@/lib/utils'
import BelgeSilButonu from '@/components/BelgeSilButonu'
import BelgeOnizleme from '@/components/BelgeOnizleme'
import Vurgulu from '@/components/Vurgulu'
import MetniKopyala from '@/components/MetniKopyala'
import BelgeEtiketKutusu from '@/components/BelgeEtiketKutusu'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const b = belgeGetir(Number((await params).id))
  return { title: b ? b.konu.slice(0, 60) : 'Belge' }
}

export default async function BelgeDetayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ vurgu?: string }>
}) {
  const k = await girisGerekli()
  const id = Number((await params).id)
  const { vurgu } = await searchParams
  const belge = Number.isInteger(id) ? belgeGetir(id) : null
  if (!belge) notFound()

  const isAdmin = k.rol === 'admin'
  const terimler = aramayiAyristir(vurgu ?? '')
  const eslesmeSayisi =
    terimler.length && belge.tam_metin
      ? tumunuVurgula(belge.tam_metin, terimler).filter((p) => p.vurgu).length
      : 0

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          href={vurgu ? `/belgeler?q=${encodeURIComponent(vurgu)}` : '/belgeler'}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {vurgu ? 'Arama sonuçlarına dön' : 'Belgelere dön'}
        </Link>

        <div className="flex items-center gap-2">
          {belge.dosya_yolu && (
            <a href={`/api/belgeler/${belge.id}/indir`} className="btn-primary">
              <Download className="w-4 h-4" />
              İndir
            </a>
          )}
          {isAdmin && (
            <Link href={`/belgeler/${id}/duzenle`} className="btn-secondary">
              <Edit className="w-4 h-4" />
              Düzenle
            </Link>
          )}
          {isAdmin && <BelgeSilButonu belgeId={id} />}
        </div>
      </div>

      <h1 className="text-2xl font-bold text-slate-900 mb-6 leading-tight">{belge.konu}</h1>

      <div className={`grid grid-cols-1 gap-6 ${belge.dosya_yolu ? 'lg:grid-cols-2' : ''}`}>
        {belge.dosya_yolu && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <BelgeOnizleme
              url={imzaliBaglanti(belge.id, 'goster')}
              tur={belge.dosya_turu}
              ad={belge.dosya_adi}
              boyut={belge.dosya_boyutu}
              yukseklik="h-[70vh] min-h-[500px]"
            />
          </div>
        )}

        <div className="space-y-6 min-w-0">
          <BelgeEtiketKutusu
            belgeId={belge.id}
            kategoriler={kategoriListesi().map(({ id, ad, renk }) => ({ id, ad, renk }))}
            kategoriIdleri={belge.kategori_idleri}
            kelimeler={anahtarKelimeListesi().map(({ id, ad, renk }) => ({ id, ad, renk }))}
            kelimeIdleri={belge.kelime_idleri}
            yonetici={isAdmin}
            oneriMetni={[belge.konu, belge.tam_metin ?? ''].join(' ')}
          />
          <div className="card">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <MetaRow icon={Hash} label="Belge Sayısı" value={belge.sayi} mono />
              <MetaRow icon={Calendar} label="Belge Tarihi" value={belge.tarih ? formatTarih(belge.tarih) : null} />
              <div className="sm:col-span-2">
                <MetaRow icon={Building2} label="Gönderen" value={belge.gonderen} />
              </div>
              {belge.ilgi && (
                <div className="sm:col-span-2">
                  <MetaRow icon={Link2} label="İlgi" value={belge.ilgi} />
                </div>
              )}
              {belge.ekler && (
                <div className="sm:col-span-2">
                  <MetaRow icon={Paperclip} label="Ekler" value={belge.ekler} />
                </div>
              )}
              {belge.dagitim.length > 0 && (
                <div className="sm:col-span-2">
                  <div className="flex items-start gap-3">
                    <Users className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Dağıtım Yerleri</p>
                      <div className="flex flex-wrap gap-1.5">
                        {belge.dagitim.map((yer, i) => (
                          <span
                            key={i}
                            className="text-xs bg-marka-50 text-marka-700 border border-marka-200 px-2.5 py-1 rounded-full"
                          >
                            {yer}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" />
                {formatTarihSaat(belge.yukleme_tarihi)} · {belge.yukleyen_adi ?? 'bilinmiyor'}
              </span>
              {belge.guncelleme_tarihi && (
                <span className="flex items-center gap-1">
                  <History className="w-3.5 h-3.5" />
                  Son düzenleme {formatTarihSaat(belge.guncelleme_tarihi)} · {belge.guncelleyen_adi ?? 'bilinmiyor'}
                </span>
              )}
            </div>
          </div>

          {belge.tam_metin ? (
            <div className="card">
              <div className="flex items-center justify-between mb-4 gap-2">
                <h2 className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <FileText className="w-4 h-4" />
                  Belge İçeriği
                </h2>
                <div className="flex items-center gap-3">
                  {terimler.length > 0 && (
                    <span className="text-xs text-slate-500">
                      <mark>{eslesmeSayisi}</mark> eşleşme
                    </span>
                  )}
                  <MetniKopyala metin={belge.tam_metin} />
                </div>
              </div>
              <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed bg-slate-50 rounded-lg p-4 max-h-[600px] overflow-y-auto border border-slate-200">
                <Vurgulu parcalar={tumunuVurgula(belge.tam_metin, terimler)} />
              </pre>
            </div>
          ) : (
            <div className="card text-center py-10 text-slate-400">
              <FileText className="w-10 h-10 mx-auto mb-2" />
              <p className="text-sm">Bu belge için metin içeriği bulunmuyor; içerik aramasında çıkmaz.</p>
              {isAdmin && (
                <Link href={`/belgeler/${id}/duzenle`} className="text-sm text-marka-700 hover:underline mt-2 inline-block">
                  Metni elle ekleyin
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MetaRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string | null | undefined
  mono?: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
        <p className={`text-sm text-slate-900 mt-0.5 break-words whitespace-pre-line ${mono ? 'font-mono' : ''}`}>
          {value || <span className="text-slate-300 font-normal">—</span>}
        </p>
      </div>
    </div>
  )
}
