'use client'

import { useMemo, useState, useTransition } from 'react'
import { Check, Plus, Loader2, X, Search, Sparkles } from 'lucide-react'
import { katla } from '@/lib/metin'
import { renk } from '@/lib/kategoriRenk'
import { ETIKET_METIN, type EtiketKisa, type EtiketTuru } from '@/lib/etiket'
import { etiketHizliOlustur } from '@/app/kategoriler/actions'

/** Liste bu sayıyı geçince daraltma kutusu görünür. */
const ARAMA_ESIGI = 12

/**
 * Kategori ve anahtar kelime için ortak seçici: tıklayınca seçilir, tekrar
 * tıklayınca kalkar, birden fazla seçilebilir, "+ Yeni" ile ekrandan ayrılmadan
 * yenisi oluşturulur. Belgenin metninde adı geçenler öneri olarak işaretlenir.
 */
export default function EtiketSecici({
  tur,
  etiketler,
  secili,
  onChange,
  onYeni,
  oneriMetni,
  devreDisi,
}: {
  tur: EtiketTuru
  etiketler: EtiketKisa[]
  secili: number[]
  onChange: (idler: number[]) => void
  onYeni: (e: EtiketKisa) => void
  oneriMetni?: string
  devreDisi?: boolean
}) {
  const metin = ETIKET_METIN[tur]
  const [yeniAcik, setYeniAcik] = useState(false)
  const [yeniAd, setYeniAd] = useState('')
  const [filtre, setFiltre] = useState('')
  const [hata, setHata] = useState('')
  const [bekliyor, baslat] = useTransition()

  // Belge metninde adı geçen, henüz seçilmemiş olanlar
  const oneriler = useMemo(() => {
    if (!oneriMetni) return []
    const sade = (s: string) => katla(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const govde = ` ${sade(oneriMetni)}`
    return etiketler
      .filter((e) => {
        const ad = sade(e.ad)
        return !secili.includes(e.id) && ad.length >= 2 && govde.includes(` ${ad}`)
      })
      .slice(0, 10)
  }, [oneriMetni, etiketler, secili])

  const f = katla(filtre.trim())
  const gorunen = f ? etiketler.filter((e) => secili.includes(e.id) || katla(e.ad).includes(f)) : etiketler

  const degistir = (id: number) => onChange(secili.includes(id) ? secili.filter((x) => x !== id) : [...secili, id])

  const kapat = () => {
    setYeniAcik(false)
    setYeniAd('')
    setHata('')
  }

  const olustur = () => {
    const ad = yeniAd.trim()
    if (!ad || bekliyor) return
    setHata('')
    baslat(async () => {
      const s = await etiketHizliOlustur(tur, ad)
      const e = s.etiket
      if (!e) {
        setHata(s.hata ?? 'Oluşturulamadı.')
        return
      }
      if (!etiketler.some((x) => x.id === e.id)) onYeni(e)
      if (!secili.includes(e.id)) onChange([...secili, e.id])
      kapat()
    })
  }

  return (
    <div className="space-y-2">
      {etiketler.length > ARAMA_ESIGI && (
        <div className="relative w-52">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            placeholder={`${metin.cogul} içinde bul…`}
            aria-label={`${metin.cogul} içinde bul`}
            className="input py-1 pl-8 text-xs"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 max-h-44 overflow-y-auto p-0.5 -m-0.5">
        {gorunen.map((e) => {
          const acik = secili.includes(e.id)
          return (
            <button
              key={e.id}
              type="button"
              disabled={devreDisi}
              onClick={() => degistir(e.id)}
              aria-pressed={acik}
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition ${
                acik
                  ? `${renk(e.renk).rozet} font-medium shadow-sm`
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-800'
              } disabled:opacity-60`}
            >
              {acik ? <Check className="w-3 h-3" /> : <span className={`w-2 h-2 rounded-full ${renk(e.renk).nokta}`} />}
              {e.ad}
            </button>
          )
        })}

        {yeniAcik ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-marka-300 bg-white pl-2.5 pr-1 py-0.5 shadow-sm">
            <input
              value={yeniAd}
              onChange={(e) => setYeniAd(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  olustur()
                } else if (e.key === 'Escape') kapat()
              }}
              placeholder={metin.yeni}
              aria-label={metin.yeni}
              maxLength={60}
              autoFocus
              className="w-36 text-xs outline-none bg-transparent placeholder-slate-400"
            />
            <button
              type="button"
              onClick={olustur}
              disabled={bekliyor || !yeniAd.trim()}
              className="p-0.5 rounded-full text-marka-700 hover:bg-marka-50 disabled:opacity-40"
              title="Oluştur ve seç"
            >
              {bekliyor ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            </button>
            <button type="button" onClick={kapat} className="p-0.5 rounded-full text-slate-400 hover:bg-slate-100" title="Vazgeç">
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        ) : (
          <button
            type="button"
            disabled={devreDisi}
            onClick={() => setYeniAcik(true)}
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-dashed border-slate-300 text-slate-500 hover:border-marka-400 hover:text-marka-700 transition"
          >
            <Plus className="w-3 h-3" />
            {metin.yeni}
          </button>
        )}
      </div>

      {oneriler.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Sparkles className="w-3 h-3 text-amber-500" />
            Belgede geçiyor:
          </span>
          {oneriler.map((e) => (
            <button
              key={e.id}
              type="button"
              disabled={devreDisi}
              onClick={() => degistir(e.id)}
              className="inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full border border-dashed border-slate-300 text-slate-600 hover:border-slate-500 hover:text-slate-900"
            >
              <Plus className="w-3 h-3" />
              {e.ad}
            </button>
          ))}
        </div>
      )}

      {hata && <p className="text-xs text-red-600">{hata}</p>}
    </div>
  )
}
