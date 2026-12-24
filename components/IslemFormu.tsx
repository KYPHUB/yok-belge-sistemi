'use client'

import { useRef, useState, useTransition } from 'react'
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react'

type Sonuc = { hata?: string; tamam?: boolean } | void

/**
 * Sunucu işlemine (server action) bağlı basit form. Hata/başarı mesajını ve
 * bekleme durumunu kendisi yönetir.
 */
export default function IslemFormu({
  islem,
  children,
  dugme,
  dugmeSinifi = 'btn-primary',
  basariMesaji,
  sifirla = false,
  className = 'space-y-4',
}: {
  islem: (fd: FormData) => Promise<Sonuc>
  children: React.ReactNode
  dugme: string
  dugmeSinifi?: string
  basariMesaji?: string
  sifirla?: boolean
  className?: string
}) {
  const [bekliyor, baslat] = useTransition()
  const [mesaj, setMesaj] = useState<{ tur: 'hata' | 'tamam'; metin: string } | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        setMesaj(null)
        baslat(async () => {
          const s = await islem(fd)
          if (s?.hata) setMesaj({ tur: 'hata', metin: s.hata })
          else if (s?.tamam) {
            if (basariMesaji) setMesaj({ tur: 'tamam', metin: basariMesaji })
            if (sifirla) formRef.current?.reset()
          }
        })
      }}
    >
      {mesaj && (
        <div
          className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${
            mesaj.tur === 'hata'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-green-50 text-green-700 border-green-200'
          }`}
          role={mesaj.tur === 'hata' ? 'alert' : 'status'}
        >
          {mesaj.tur === 'hata' ? (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
          )}
          {mesaj.metin}
        </div>
      )}
      {children}
      <button type="submit" disabled={bekliyor} className={dugmeSinifi}>
        {bekliyor && <Loader2 className="w-4 h-4 animate-spin" />}
        {dugme}
      </button>
    </form>
  )
}
