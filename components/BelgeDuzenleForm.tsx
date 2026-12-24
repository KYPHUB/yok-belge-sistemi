'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Save, Loader2, AlertCircle, ArrowLeft } from 'lucide-react'
import { belgeyiGuncelle } from '@/app/belgeler/actions'
import type { Belge } from '@/lib/tipler'
import EtiketSecici from './EtiketSecici'
import { adaGoreSirala, type EtiketKisa } from '@/lib/etiket'

export default function BelgeDuzenleForm({
  belge,
  kategoriler: ilkKategoriler,
  kelimeler: ilkKelimeler,
}: {
  belge: Belge
  kategoriler: EtiketKisa[]
  kelimeler: EtiketKisa[]
}) {
  const [kategoriler, setKategoriler] = useState(ilkKategoriler)
  const [kelimeler, setKelimeler] = useState(ilkKelimeler)
  const [kategoriIdleri, setKategoriIdleri] = useState<number[]>(belge.kategori_idleri)
  const [kelimeIdleri, setKelimeIdleri] = useState<number[]>(belge.kelime_idleri)
  const [form, setForm] = useState({
    sayi: belge.sayi ?? '',
    tarih: belge.tarih ?? '',
    konu: belge.konu,
    gonderen: belge.gonderen ?? '',
    dagitim: belge.dagitim.join('\n'),
    ilgi: belge.ilgi ?? '',
    ekler: belge.ekler ?? '',
    tam_metin: belge.tam_metin ?? '',
  })
  const [hata, setHata] = useState('')
  const [bekliyor, baslat] = useTransition()
  const router = useRouter()

  const alan = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value })),
  })

  const kaydet = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.konu.trim()) {
      setHata('Konu zorunludur.')
      return
    }
    setHata('')
    baslat(async () => {
      const s = await belgeyiGuncelle(belge.id, { ...form, kategoriler: kategoriIdleri, kelimeler: kelimeIdleri })
      if (s.hata) setHata(s.hata)
      else {
        router.push('/belgeler/' + belge.id)
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={kaydet} className="space-y-4">
      {hata && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200">
          <AlertCircle className="w-4 h-4" />
          {hata}
        </div>
      )}

      <div className="card space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Belge Sayısı</label>
            <input type="text" {...alan('sayi')} className="input font-mono" placeholder="E-27482191" />
          </div>
          <div>
            <label className="label">Belge Tarihi</label>
            <input type="date" {...alan('tarih')} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">
              Konu <span className="text-red-500">*</span>
            </label>
            <input type="text" {...alan('konu')} className="input" required />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Kategoriler</label>
            <EtiketSecici
              tur="kategori"
              etiketler={kategoriler}
              secili={kategoriIdleri}
              onChange={setKategoriIdleri}
              onYeni={(e) => setKategoriler((l) => adaGoreSirala([...l, e]))}
              oneriMetni={[form.konu, form.tam_metin].join(' ')}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Anahtar Kelimeler</label>
            <EtiketSecici
              tur="anahtar"
              etiketler={kelimeler}
              secili={kelimeIdleri}
              onChange={setKelimeIdleri}
              onYeni={(e) => setKelimeler((l) => adaGoreSirala([...l, e]))}
              oneriMetni={[form.konu, form.tam_metin].join(' ')}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Gönderen</label>
            <input type="text" {...alan('gonderen')} className="input" placeholder="Yükseköğretim Kurulu Başkanlığı" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">
              Dağıtım Yerleri <span className="text-xs text-slate-400">(her satıra bir yer)</span>
            </label>
            <textarea {...alan('dagitim')} className="input h-20 resize-y" />
          </div>
          <div>
            <label className="label">İlgi</label>
            <textarea {...alan('ilgi')} className="input h-20 resize-y" />
          </div>
          <div>
            <label className="label">Ekler</label>
            <textarea {...alan('ekler')} className="input h-20 resize-y" />
          </div>
        </div>

        <div>
          <label className="label">Belge Metni (arama bu metin üzerinde yapılır)</label>
          <textarea {...alan('tam_metin')} className="input h-72 resize-y font-mono text-xs" />
        </div>
      </div>

      <div className="flex justify-between">
        <Link href={`/belgeler/${belge.id}`} className="btn-secondary">
          <ArrowLeft className="w-4 h-4" />
          Vazgeç
        </Link>
        <button type="submit" disabled={bekliyor} className="btn-primary px-6">
          {bekliyor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Kaydet
        </button>
      </div>
    </form>
  )
}
