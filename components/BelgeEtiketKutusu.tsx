'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FolderTree, Hash, Loader2, Check } from 'lucide-react'
import EtiketSecici from './EtiketSecici'
import EtiketCipi from './EtiketCipi'
import { belgeEtiketleri } from '@/app/kategoriler/actions'
import { ETIKET_METIN, adaGoreSirala, type EtiketKisa, type EtiketTuru } from '@/lib/etiket'

/**
 * Belge detay sayfasındaki kutu: kategoriler + anahtar kelimeler. Yönetici
 * tıklayarak değiştirir (anında kaydedilir), kullanıcı yalnızca görür.
 */
export default function BelgeEtiketKutusu({
  belgeId,
  kategoriler,
  kategoriIdleri,
  kelimeler,
  kelimeIdleri,
  yonetici,
  oneriMetni,
}: {
  belgeId: number
  kategoriler: EtiketKisa[]
  kategoriIdleri: number[]
  kelimeler: EtiketKisa[]
  kelimeIdleri: number[]
  yonetici: boolean
  oneriMetni?: string
}) {
  if (!yonetici && kategoriIdleri.length === 0 && kelimeIdleri.length === 0) return null
  const ortak = { belgeId, yonetici, oneriMetni }
  return (
    <div className="card py-4 space-y-4">
      <Bolum tur="kategori" ilkEtiketler={kategoriler} ilkSecili={kategoriIdleri} {...ortak} />
      <Bolum tur="anahtar" ilkEtiketler={kelimeler} ilkSecili={kelimeIdleri} {...ortak} />
    </div>
  )
}

function Bolum({
  tur,
  belgeId,
  ilkEtiketler,
  ilkSecili,
  yonetici,
  oneriMetni,
}: {
  tur: EtiketTuru
  belgeId: number
  ilkEtiketler: EtiketKisa[]
  ilkSecili: number[]
  yonetici: boolean
  oneriMetni?: string
}) {
  const [etiketler, setEtiketler] = useState(ilkEtiketler)
  const [secili, setSecili] = useState(ilkSecili)
  const [bekliyor, baslat] = useTransition()
  const [kaydedildi, setKaydedildi] = useState(false)
  const [hata, setHata] = useState('')
  const router = useRouter()

  const degistir = (idler: number[]) => {
    const onceki = secili
    setSecili(idler)
    setHata('')
    baslat(async () => {
      const s = await belgeEtiketleri(tur, belgeId, idler)
      if (s.hata) {
        setSecili(onceki)
        setHata(s.hata)
        return
      }
      setKaydedildi(true)
      setTimeout(() => setKaydedildi(false), 1500)
      router.refresh()
    })
  }

  const gorunen = etiketler.filter((e) => secili.includes(e.id))
  if (!yonetici && gorunen.length === 0) return null
  const Ikon = tur === 'kategori' ? FolderTree : Hash

  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h2 className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          <Ikon className="w-3.5 h-3.5" />
          {ETIKET_METIN[tur].cogul}
        </h2>
        {yonetici && (
          <span className="text-[11px] text-slate-500 flex items-center gap-1" role="status">
            {bekliyor ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Kaydediliyor…
              </>
            ) : kaydedildi ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" /> Kaydedildi
              </>
            ) : (
              'Tıklayınca kaydedilir'
            )}
          </span>
        )}
      </div>
      {yonetici ? (
        <EtiketSecici
          tur={tur}
          etiketler={etiketler}
          secili={secili}
          onChange={degistir}
          onYeni={(e) => setEtiketler((l) => adaGoreSirala([...l, e]))}
          oneriMetni={oneriMetni}
          devreDisi={bekliyor}
        />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {gorunen.map((e) => (
            <EtiketCipi key={e.id} tur={tur} etiket={e} />
          ))}
        </div>
      )}
      {hata && <p className="text-xs text-red-600 mt-2">{hata}</p>}
    </section>
  )
}
