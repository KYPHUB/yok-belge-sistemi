'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { FolderTree, Hash, Plus, Pencil, Trash2, Loader2, AlertCircle, Check, X } from 'lucide-react'
import { etiketKaydet, etiketSil } from '@/app/kategoriler/actions'
import { RENKLER, renk } from '@/lib/kategoriRenk'
import { ETIKET_METIN, etiketAdresi, type EtiketTuru } from '@/lib/etiket'
import type { Kategori } from '@/lib/tipler'

function RenkSecici({ deger, onChange }: { deger: string; onChange: (r: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      {Object.entries(RENKLER).map(([k, v]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          title={v.ad}
          aria-label={v.ad}
          aria-pressed={deger === k}
          className={`w-5 h-5 rounded-full ${v.nokta} ring-offset-2 transition ${
            deger === k ? 'ring-2 ring-slate-700' : 'opacity-70 hover:opacity-100'
          }`}
        />
      ))}
    </div>
  )
}

type Taslak = { id?: number; ad: string; renk: string; aciklama: string }

/** Kategoriler ve anahtar kelimeler için ortak yönetim kartı. */
export default function EtiketYonetimi({ tur, etiketler }: { tur: EtiketTuru; etiketler: Kategori[] }) {
  const metin = ETIKET_METIN[tur]
  const renkler = Object.keys(RENKLER)
  const [yeni, setYeni] = useState<Taslak>({ ad: '', renk: renkler[etiketler.length % renkler.length], aciklama: '' })
  const [duzenlenen, setDuzenlenen] = useState<Taslak | null>(null)
  const [hata, setHata] = useState('')
  const [bekliyor, baslat] = useTransition()

  const calistir = (fn: () => Promise<{ hata?: string }>, sonra?: () => void) => {
    setHata('')
    baslat(async () => {
      const s = await fn()
      if (s.hata) setHata(s.hata)
      else sonra?.()
    })
  }

  const Ikon = tur === 'kategori' ? FolderTree : Hash

  return (
    <section id={tur} className="card p-0 overflow-hidden scroll-mt-24">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
        <h2 className="flex items-center gap-2 text-xs font-semibold text-slate-600 uppercase tracking-wider">
          <Ikon className="w-4 h-4" />
          {metin.cogul} ({etiketler.length})
        </h2>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          calistir(
            () => etiketKaydet(tur, yeni),
            () => setYeni({ ad: '', renk: renkler[(renkler.indexOf(yeni.renk) + 1) % renkler.length], aciklama: '' })
          )
        }}
        className="p-5 space-y-3 border-b border-slate-200"
      >
        <div>
          <label className="label" htmlFor={`${tur}_ad`}>{metin.yeni}</label>
          <input
            id={`${tur}_ad`}
            value={yeni.ad}
            onChange={(e) => setYeni((y) => ({ ...y, ad: e.target.value }))}
            className="input"
            placeholder={metin.ornek}
            required
            maxLength={60}
          />
        </div>
        <input
          value={yeni.aciklama}
          onChange={(e) => setYeni((y) => ({ ...y, aciklama: e.target.value }))}
          className="input"
          placeholder="Açıklama (isteğe bağlı)"
          aria-label="Açıklama"
          maxLength={500}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <RenkSecici deger={yeni.renk} onChange={(r) => setYeni((y) => ({ ...y, renk: r }))} />
          <button type="submit" disabled={bekliyor} className="btn-primary">
            {bekliyor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Oluştur
          </button>
        </div>
        {hata && (
          <p className="flex items-center gap-2 p-3 rounded-lg text-sm border bg-red-50 text-red-700 border-red-200">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {hata}
          </p>
        )}
      </form>

      {etiketler.length === 0 ? (
        <p className="text-center text-sm text-slate-500 py-10">Henüz {metin.tekil} yok. İlkini yukarıdan oluşturun.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {etiketler.map((k) =>
            duzenlenen?.id === k.id ? (
              <li key={k.id} className="px-5 py-4 bg-marka-50/40">
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    calistir(() => etiketKaydet(tur, duzenlenen), () => setDuzenlenen(null))
                  }}
                >
                  <input
                    value={duzenlenen.ad}
                    onChange={(e) => setDuzenlenen({ ...duzenlenen, ad: e.target.value })}
                    className="input"
                    aria-label="Ad"
                    required
                    maxLength={60}
                    autoFocus
                  />
                  <input
                    value={duzenlenen.aciklama}
                    onChange={(e) => setDuzenlenen({ ...duzenlenen, aciklama: e.target.value })}
                    className="input"
                    placeholder="Açıklama (isteğe bağlı)"
                    aria-label="Açıklama"
                    maxLength={500}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <RenkSecici deger={duzenlenen.renk} onChange={(r) => setDuzenlenen({ ...duzenlenen, renk: r })} />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setDuzenlenen(null)} className="btn-secondary py-1.5">
                        <X className="w-4 h-4" />
                        Vazgeç
                      </button>
                      <button type="submit" disabled={bekliyor} className="btn-primary py-1.5">
                        <Check className="w-4 h-4" />
                        Kaydet
                      </button>
                    </div>
                  </div>
                </form>
              </li>
            ) : (
              <li key={k.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <Link href={etiketAdresi(tur, k.id)} className="flex items-center gap-3 min-w-0 group">
                  <span className={`w-3 h-3 rounded-full flex-shrink-0 ${renk(k.renk).nokta}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900 group-hover:text-marka-700 group-hover:underline truncate">
                      {k.ad}
                    </span>
                    {k.aciklama && <span className="block text-xs text-slate-500 truncate">{k.aciklama}</span>}
                  </span>
                </Link>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">{k.belge_sayisi} belge</span>
                  <button
                    onClick={() => setDuzenlenen({ id: k.id, ad: k.ad, renk: k.renk, aciklama: k.aciklama ?? '' })}
                    className="p-1.5 rounded-md text-slate-400 hover:text-marka-700 hover:bg-marka-50"
                    title="Düzenle"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          `"${k.ad}" silinsin mi?\n\nBelgeler silinmez; bu ${metin.tekil} ${k.belge_sayisi} belgeden çıkarılır.`
                        )
                      )
                        calistir(() => etiketSil(tur, k.id))
                    }}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                    title="Sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}
    </section>
  )
}
