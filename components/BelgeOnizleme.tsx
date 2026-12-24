'use client'

import { useState } from 'react'
import { FileUp, ExternalLink, ZoomIn, ZoomOut, RotateCw } from 'lucide-react'
import { formatBoyut } from '@/lib/utils'

/**
 * Belge önizleme kartı (yükleme ve detay ekranlarında ortak).
 * PDF'ler tarayıcının kendi görüntüleyicisinde, görseller yakınlaştırılabilir
 * ve döndürülebilir şekilde gösterilir.
 */
export default function BelgeOnizleme({
  url,
  tur,
  ad,
  boyut,
  yukseklik = 'h-[600px]',
}: {
  url: string
  tur: string | null
  ad: string | null
  boyut?: number | null
  yukseklik?: string
}) {
  const pdf = tur === 'application/pdf'
  const [yakin, setYakin] = useState(false)
  const [aci, setAci] = useState(0)

  return (
    <div className="card p-0 overflow-hidden">
      <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex items-center gap-2 text-sm font-medium text-slate-600">
        <FileUp className="w-4 h-4 flex-shrink-0" />
        <span className="truncate" title={ad ?? undefined}>
          {ad || 'Belge'}
        </span>
        {boyut ? <span className="text-xs font-normal text-slate-400 flex-shrink-0">{formatBoyut(boyut)}</span> : null}
        <div className="ml-auto flex items-center gap-1 flex-shrink-0">
          {!pdf && (
            <>
              <button
                type="button"
                onClick={() => setAci((a) => (a + 90) % 360)}
                className="p-1 rounded hover:bg-slate-200 text-slate-500"
                title="Döndür"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setYakin((y) => !y)}
                className="p-1 rounded hover:bg-slate-200 text-slate-500"
                title={yakin ? 'Sığdır' : 'Yakınlaştır'}
              >
                {yakin ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
            </>
          )}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded hover:bg-slate-200 text-slate-500"
            title="Yeni sekmede aç"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
      <div className={`${yukseklik} bg-slate-50`}>
        {pdf ? (
          <iframe src={url} className="w-full h-full" title="Belge önizleme" />
        ) : (
          <div className={`w-full h-full ${yakin ? 'overflow-auto' : 'overflow-hidden flex items-center justify-center'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt="Belge önizleme"
              onClick={() => setYakin((y) => !y)}
              style={{ transform: aci ? `rotate(${aci}deg)` : undefined }}
              className={`transition-transform ${
                yakin ? 'max-w-none w-[180%] cursor-zoom-out' : 'w-full h-full object-contain cursor-zoom-in'
              }`}
            />
          </div>
        )}
      </div>
    </div>
  )
}
