'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, Loader2 } from 'lucide-react'
import { belgeyiSil } from '@/app/belgeler/actions'

export default function BelgeSilButonu({ belgeId }: { belgeId: number }) {
  const [bekliyor, baslat] = useTransition()
  const router = useRouter()

  const sil = () => {
    if (!confirm('Bu belge ve dosyası kalıcı olarak silinecek. Bu işlem geri alınamaz. Emin misiniz?')) return
    baslat(async () => {
      const s = await belgeyiSil(belgeId)
      if (s.hata) {
        alert('Silme hatası: ' + s.hata)
        return
      }
      router.push('/belgeler')
      router.refresh()
    })
  }

  return (
    <button onClick={sil} disabled={bekliyor} className="btn-danger">
      {bekliyor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
      Sil
    </button>
  )
}
