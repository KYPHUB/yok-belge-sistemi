import type { Parca } from '@/lib/metin'

/** Arama eşleşmelerini <mark> ile işaretleyerek gösterir. */
export default function Vurgulu({ parcalar }: { parcalar: Parca[] }) {
  return (
    <>
      {parcalar.map((p, i) => (p.vurgu ? <mark key={i}>{p.metin}</mark> : <span key={i}>{p.metin}</span>))}
    </>
  )
}
