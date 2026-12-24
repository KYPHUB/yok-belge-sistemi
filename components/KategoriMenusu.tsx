import Link from 'next/link'
import { Files, Inbox, Plus } from 'lucide-react'
import { renk } from '@/lib/kategoriRenk'
import { ETIKET_METIN, etiketAdresi, type EtiketTuru } from '@/lib/etiket'
import type { Kategori } from '@/lib/tipler'

export interface MenuBolumu {
  tur: EtiketTuru
  etiketler: Kategori[]
  aktif: number | 'yok' | null
  /** Bu türden hiç etiketi olmayan belge sayısı */
  bos: number
}

const satir = (secili: boolean) =>
  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
    secili ? 'bg-marka-50 text-marka-800 font-semibold' : 'text-slate-700 hover:bg-slate-100'
  }`

/** Belgeler sayfasının sol menüsü: tüm belgeler, kategoriler, anahtar kelimeler. */
export default function KategoriMenusu({
  bolumler,
  toplam,
  yonetici,
  q,
}: {
  bolumler: MenuBolumu[]
  toplam: number
  yonetici: boolean
  q?: string
}) {
  // Menüde gezerken arama kelimesi korunur
  const qs = q ? `&q=${encodeURIComponent(q)}` : ''

  return (
    <nav
      className="bg-white rounded-xl border border-slate-200 shadow-sm p-2 max-h-[calc(100vh-7rem)] overflow-y-auto"
      aria-label="Kategoriler ve anahtar kelimeler"
    >
      <Link href={`/belgeler${q ? `?q=${encodeURIComponent(q)}` : ''}`} className={satir(bolumler.every((b) => b.aktif === null))}>
        <Files className="w-4 h-4 text-slate-500" />
        <span className="flex-1">Tüm Belgeler</span>
        <span className="text-xs text-slate-500">{toplam}</span>
      </Link>

      {bolumler.map(({ tur, etiketler, aktif, bos }) => {
        const metin = ETIKET_METIN[tur]
        return (
          <section key={tur} className="space-y-0.5">
            <div className="flex items-center justify-between px-3 pt-4 pb-1.5">
              <h2 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{metin.cogul}</h2>
              {yonetici && (
                <Link
                  href={`/kategoriler#${tur}`}
                  className="p-1 -m-1 rounded text-slate-400 hover:text-marka-700 hover:bg-marka-50"
                  title={`${metin.yeni} / düzenle`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {etiketler.length === 0 && <p className="px-3 py-1.5 text-xs text-slate-500">Henüz {metin.tekil} yok.</p>}

            {etiketler.map((k) => (
              <Link key={k.id} href={etiketAdresi(tur, k.id) + qs} className={satir(aktif === k.id)} title={k.aciklama ?? k.ad}>
                <span className={`w-2.5 h-2.5 mx-[3px] rounded-full flex-shrink-0 ${renk(k.renk).nokta}`} />
                <span className="flex-1 truncate">{k.ad}</span>
                <span className="text-xs text-slate-500">{k.belge_sayisi}</span>
              </Link>
            ))}

            {etiketler.length > 0 && (
              <Link href={etiketAdresi(tur, 'yok') + qs} className={satir(aktif === 'yok')}>
                <Inbox className="w-4 h-4 text-slate-400" />
                <span className="flex-1 text-slate-500">{metin.yok}</span>
                <span className="text-xs text-slate-500">{bos}</span>
              </Link>
            )}
          </section>
        )
      })}
    </nav>
  )
}
