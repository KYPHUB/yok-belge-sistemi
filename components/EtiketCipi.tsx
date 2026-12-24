import Link from 'next/link'
import { Folder, Hash } from 'lucide-react'
import { renk } from '@/lib/kategoriRenk'
import { etiketAdresi, type EtiketKisa, type EtiketTuru } from '@/lib/etiket'

/** Belgelerin altında görünen, tıklayınca o etikete göre süzen çip. */
export default function EtiketCipi({ tur, etiket }: { tur: EtiketTuru; etiket: EtiketKisa }) {
  const Ikon = tur === 'kategori' ? Folder : Hash
  return (
    <Link
      href={etiketAdresi(tur, etiket.id)}
      className={`inline-flex items-center gap-1 text-[11px] leading-none px-2 py-1 rounded-full border ${renk(etiket.renk).rozet} hover:opacity-80`}
    >
      <Ikon className="w-2.5 h-2.5 opacity-60" aria-hidden />
      {etiket.ad}
    </Link>
  )
}
