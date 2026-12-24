'use client'

import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

export default function MetniKopyala({ metin }: { metin: string }) {
  const [tamam, setTamam] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(metin)
        } catch {
          const ta = document.createElement('textarea')
          ta.value = metin
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          ta.remove()
        }
        setTamam(true)
        setTimeout(() => setTamam(false), 1500)
      }}
      className="flex items-center gap-1 text-xs text-slate-500 hover:text-marka-700"
      title="Metni panoya kopyala"
    >
      {tamam ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
      {tamam ? 'Kopyalandı' : 'Kopyala'}
    </button>
  )
}
