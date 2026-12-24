import { FileText, Search, ScanText, ShieldCheck } from 'lucide-react'

/** Giriş ve kurulum sayfalarının ortak ortalanmış kart düzeni. */
export default function GirisKarti({
  baslik,
  altBaslik,
  children,
  alt,
}: {
  baslik: string
  altBaslik: string
  children: React.ReactNode
  alt?: React.ReactNode
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-marka-950 flex items-center justify-center p-4">
      {/* Arka plan: yumuşak ışık lekeleri + ince ızgara */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full bg-marka-600/30 blur-3xl" />
        <div className="absolute -bottom-48 -right-24 w-[560px] h-[560px] rounded-full bg-marka-400/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="bg-white rounded-2xl shadow-2xl shadow-black/30 ring-1 ring-white/10 p-8">
          <div className="text-center mb-8">
            <div className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-gradient-to-br from-marka-500 to-marka-800 text-white shadow-lg shadow-marka-900/30 mb-4">
              <FileText className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{baslik}</h1>
            <p className="text-sm text-slate-500 mt-1">{altBaslik}</p>
          </div>
          {children}
          {alt && <div className="text-center text-xs text-slate-400 mt-6">{alt}</div>}
        </div>

        <div className="mt-6 flex justify-center gap-5 text-[11px] text-marka-300/80">
          <span className="flex items-center gap-1.5">
            <ScanText className="w-3.5 h-3.5" /> Türkçe OCR
          </span>
          <span className="flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> İçerikte arama
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Yerel ve güvenli
          </span>
        </div>
      </div>
    </div>
  )
}
