/** Kategori renkleri → Tailwind sınıfları (sınıflar sabit yazılmalı ki derlemede kalsın). */
export const RENKLER: Record<string, { ad: string; nokta: string; rozet: string; aktif: string }> = {
  mavi: { ad: 'Mavi', nokta: 'bg-blue-500', rozet: 'bg-blue-50 text-blue-700 border-blue-200', aktif: 'bg-blue-50 text-blue-800' },
  yesil: { ad: 'Yeşil', nokta: 'bg-emerald-500', rozet: 'bg-emerald-50 text-emerald-700 border-emerald-200', aktif: 'bg-emerald-50 text-emerald-800' },
  mor: { ad: 'Mor', nokta: 'bg-violet-500', rozet: 'bg-violet-50 text-violet-700 border-violet-200', aktif: 'bg-violet-50 text-violet-800' },
  turuncu: { ad: 'Turuncu', nokta: 'bg-orange-500', rozet: 'bg-orange-50 text-orange-700 border-orange-200', aktif: 'bg-orange-50 text-orange-800' },
  kirmizi: { ad: 'Kırmızı', nokta: 'bg-red-500', rozet: 'bg-red-50 text-red-700 border-red-200', aktif: 'bg-red-50 text-red-800' },
  sari: { ad: 'Sarı', nokta: 'bg-amber-400', rozet: 'bg-amber-50 text-amber-800 border-amber-200', aktif: 'bg-amber-50 text-amber-900' },
  turkuaz: { ad: 'Turkuaz', nokta: 'bg-cyan-500', rozet: 'bg-cyan-50 text-cyan-700 border-cyan-200', aktif: 'bg-cyan-50 text-cyan-800' },
  gri: { ad: 'Gri', nokta: 'bg-gray-500', rozet: 'bg-gray-100 text-gray-700 border-gray-300', aktif: 'bg-gray-100 text-gray-900' },
}

export function renk(r: string) {
  return RENKLER[r] ?? RENKLER.mavi
}
