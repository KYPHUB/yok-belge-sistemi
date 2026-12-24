'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Download, Image as ImageIcon, FolderInput, FolderMinus, Loader2, X, CheckCircle, Trash2 } from 'lucide-react'
import Vurgulu from './Vurgulu'
import EtiketCipi from './EtiketCipi'
import { topluEtiket } from '@/app/kategoriler/actions'
import { belgeleriTopluSil } from '@/app/belgeler/actions'
import { ETIKET_METIN, type EtiketKisa, type EtiketTuru } from '@/lib/etiket'
import { formatTarihKisa } from '@/lib/utils'
import type { Parca } from '@/lib/metin'

export interface TabloSatiri {
  id: number
  tarih: string | null
  sayi: string | null
  konu: string
  gonderen: string | null
  dosyaVar: boolean
  pdf: boolean
  kategoriIdleri: number[]
  kelimeIdleri: number[]
  konuParcalar: Parca[] | null
  kesit: Parca[] | null
  href: string
}

export default function BelgeTablosu({
  satirlar,
  kategoriler,
  kelimeler,
  yonetici,
  aktifEtiket,
  altBilgi,
}: {
  satirlar: TabloSatiri[]
  kategoriler: EtiketKisa[]
  kelimeler: EtiketKisa[]
  yonetici: boolean
  /** Listede süzülen kategori / anahtar kelime (varsa) */
  aktifEtiket: { tur: EtiketTuru; id: number } | null
  altBilgi?: React.ReactNode
}) {
  const [secili, setSecili] = useState<Set<number>>(new Set())
  const [hedef, setHedef] = useState('')
  const [mesaj, setMesaj] = useState<{ tur: 'tamam' | 'hata'; metin: string } | null>(null)
  const [bekliyor, baslat] = useTransition()
  const router = useRouter()

  const gruplar: { tur: EtiketTuru; etiketler: EtiketKisa[] }[] = [
    { tur: 'kategori', etiketler: kategoriler },
    { tur: 'anahtar', etiketler: kelimeler },
  ]
  const hepsiSecili = satirlar.length > 0 && satirlar.every((s) => secili.has(s.id))

  const degistir = (id: number) =>
    setSecili((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const uygula = (tur: EtiketTuru, id: number, islem: 'ekle' | 'cikar') => {
    const idler = Array.from(secili)
    const ad = gruplar.find((g) => g.tur === tur)?.etiketler.find((e) => e.id === id)?.ad
    setMesaj(null)
    baslat(async () => {
      const s = await topluEtiket(tur, idler, id, islem)
      if (s.hata) {
        setMesaj({ tur: 'hata', metin: s.hata })
        return
      }
      setMesaj({
        tur: 'tamam',
        metin:
          islem === 'ekle'
            ? `${idler.length} belgeye "${ad}" eklendi.`
            : `${idler.length} belgeden "${ad}" çıkarıldı.`,
      })
      setSecili(new Set())
      router.refresh()
    })
  }

  const topluSil = () => {
    const idler = Array.from(secili)
    if (
      !confirm(
        `Seçilen ${idler.length} belge ve dosyaları KALICI olarak silinecek.
Bu işlem geri alınamaz. Emin misiniz?`
      )
    )
      return
    setMesaj(null)
    baslat(async () => {
      const s = await belgeleriTopluSil(idler)
      if (s.hata) {
        setMesaj({ tur: 'hata', metin: s.hata })
        return
      }
      setMesaj({ tur: 'tamam', metin: `${s.adet} belge silindi.` })
      setSecili(new Set())
      router.refresh()
    })
  }

  return (
    <>
      {/* Toplu işlem çubuğu (yalnızca yönetici, belge seçilince) */}
      {yonetici && secili.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 mb-2 rounded-xl shadow-lg bg-marka-700 text-white text-sm sticky top-20 z-20">
          <span className="font-semibold">{secili.size} belge seçildi</span>
          <span className="opacity-60">|</span>
          {gruplar.every((g) => g.etiketler.length === 0) ? (
            <span>
              Önce{' '}
              <Link href="/kategoriler" className="underline font-medium">
                kategori veya anahtar kelime oluşturun
              </Link>
              .
            </span>
          ) : (
            <>
              <select
                value={hedef}
                onChange={(e) => setHedef(e.target.value)}
                className="text-slate-900 text-sm rounded-md px-2 py-1 border-0 focus:ring-2 focus:ring-white max-w-[220px]"
                aria-label="Kategori veya anahtar kelime seçin"
              >
                <option value="">Kategori / anahtar kelime…</option>
                {gruplar
                  .filter((g) => g.etiketler.length > 0)
                  .map((g) => (
                    <optgroup key={g.tur} label={ETIKET_METIN[g.tur].cogul}>
                      {g.etiketler.map((e) => (
                        <option key={e.id} value={`${g.tur}:${e.id}`}>
                          {e.ad}
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </select>
              <button
                disabled={!hedef || bekliyor}
                onClick={() => {
                  const [tur, id] = hedef.split(':')
                  uygula(tur as EtiketTuru, Number(id), 'ekle')
                }}
                className="inline-flex items-center gap-1.5 bg-white text-marka-800 font-medium px-3 py-1 rounded-md hover:bg-marka-50 disabled:opacity-50"
              >
                {bekliyor ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderInput className="w-4 h-4" />}
                Ekle
              </button>
            </>
          )}
          {aktifEtiket && (
            <button
              disabled={bekliyor}
              onClick={() => uygula(aktifEtiket.tur, aktifEtiket.id, 'cikar')}
              className="inline-flex items-center gap-1.5 bg-marka-800 border border-marka-400 px-3 py-1 rounded-md hover:bg-marka-900"
            >
              <FolderMinus className="w-4 h-4" />
              Bu {aktifEtiket.tur === 'kategori' ? 'kategoriden' : 'anahtar kelimeden'} çıkar
            </button>
          )}
          <button
            disabled={bekliyor}
            onClick={topluSil}
            className="ml-auto inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 px-3 py-1 rounded-md font-medium disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Seçilenleri sil
          </button>
          <button onClick={() => setSecili(new Set())} className="p-1 rounded hover:bg-marka-800" title="Seçimi temizle">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mesaj && (
        <div className="mb-2 rounded-xl overflow-hidden border border-slate-200">
        <div
          className={`flex items-center gap-2 px-4 py-2.5 text-sm ${
            mesaj.tur === 'tamam' ? 'bg-green-50 text-green-800 border-green-200' : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          {mesaj.metin}
          <button onClick={() => setMesaj(null)} className="ml-auto opacity-60 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-left">
              {yonetici && (
                <th className="pl-4 py-3 w-8">
                  <input
                    type="checkbox"
                    checked={hepsiSecili}
                    onChange={() => setSecili(hepsiSecili ? new Set() : new Set(satirlar.map((s) => s.id)))}
                    className="rounded border-slate-300 text-marka-700 focus:ring-marka-500"
                    title="Bu sayfadakilerin tümünü seç"
                  />
                </th>
              )}
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 w-28">Tarih</th>
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 w-64">Sayı</th>
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Konu</th>
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right w-16">İndir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {satirlar.map((b) => (
              <tr
                key={b.id}
                className={`transition-colors align-top ${secili.has(b.id) ? 'bg-marka-50' : 'hover:bg-marka-50/50'}`}
              >
                {yonetici && (
                  <td className="pl-4 py-3">
                    <input
                      type="checkbox"
                      checked={secili.has(b.id)}
                      onChange={() => degistir(b.id)}
                      className="rounded border-slate-300 text-marka-700 focus:ring-marka-500 mt-0.5"
                      aria-label={`${b.konu} seç`}
                    />
                  </td>
                )}
                <td className="px-4 py-3 whitespace-nowrap text-slate-600 font-mono text-xs">
                  {b.tarih ? formatTarihKisa(b.tarih) : <span className="text-slate-300" title="Belge tarihi girilmemiş">—</span>}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                  {b.sayi || <span className="text-slate-300">—</span>}
                </td>
                <td className="px-4 py-3">
                  <Link href={b.href} className="font-medium text-marka-700 hover:text-marka-900 hover:underline leading-snug">
                    {b.konuParcalar ? <Vurgulu parcalar={b.konuParcalar} /> : b.konu}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                    {b.gonderen && <span className="text-xs text-slate-500 line-clamp-1">{b.gonderen}</span>}
                    {gruplar.map((g) => {
                      const idler = g.tur === 'kategori' ? b.kategoriIdleri : b.kelimeIdleri
                      return g.etiketler
                        .filter((e) => idler.includes(e.id))
                        .map((e) => <EtiketCipi key={g.tur + e.id} tur={g.tur} etiket={e} />)
                    })}
                  </div>
                  {b.kesit && (
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed bg-slate-50 rounded px-2 py-1 border border-slate-100">
                      <Vurgulu parcalar={b.kesit} />
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end">
                    {b.dosyaVar && (
                      <a
                        href={`/api/belgeler/${b.id}/indir`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-green-700 hover:bg-green-50 transition-colors"
                        title={b.pdf ? 'PDF indir' : 'Görseli indir'}
                      >
                        {b.pdf ? <Download className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {altBilgi}
      </div>
    </>
  )
}
