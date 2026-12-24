'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { belgeBilgileriniCikar } from '@/lib/belgeParser'
import BelgeOnizleme from '@/components/BelgeOnizleme'
import EtiketSecici from '@/components/EtiketSecici'
import { adaGoreSirala, type EtiketKisa } from '@/lib/etiket'
import type { BelgeAlanlari } from '@/lib/tipler'
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  X,
  ArrowLeft,
  Image,
  Sparkles,
  Eye,
  Plus,
} from 'lucide-react'

type Step = 'upload' | 'ocr' | 'form' | 'saving' | 'done'

interface OcrProgress {
  status: string
  progress: number
  page: number
  total: number
}

const MAX_FILE_MB = 50
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf']
const BOS_FORM: BelgeAlanlari = { sayi: '', tarih: '', konu: '', gonderen: '', dagitim: '', ilgi: '', ekler: '' }

// OCR dosyaları sunucudan (public/ocr) yüklenir: internet bağlantısı gerekmez
function ocrAyarlari(logger: (m: any) => void) {
  const kok = window.location.origin
  return {
    workerPath: `${kok}/ocr/worker.min.js`,
    corePath: `${kok}/ocr/core`,
    langPath: `${kok}/ocr/dil`,
    workerBlobURL: false,
    gzip: true,
    logger,
  }
}

export default function BelgeYukleme({
  kategoriler: ilkKategoriler,
  kelimeler: ilkKelimeler,
}: {
  kategoriler: EtiketKisa[]
  kelimeler: EtiketKisa[]
}) {
  // Bu ekrandan yeni kategori / anahtar kelime eklenebildiği için listeler yerelde tutulur
  const [kategoriler, setKategoriler] = useState(ilkKategoriler)
  const [kelimeler, setKelimeler] = useState(ilkKelimeler)
  const [kelimeIdleri, setKelimeIdleri] = useState<number[]>([])
  // Seçilen kategoriler ve anahtar kelimeler art arda yüklemelerde korunur (ör. hepsi "Erasmus")
  const [kategoriIdleri, setKategoriIdleri] = useState<number[]>([])
  const [step, setStep] = useState<Step>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null)
  const [ocrText, setOcrText] = useState('')
  const [ocrProgress, setOcrProgress] = useState<OcrProgress>({ status: '', progress: 0, page: 0, total: 0 })
  const [form, setForm] = useState<BelgeAlanlari>(BOS_FORM)
  const [otomatik, setOtomatik] = useState<Set<keyof BelgeAlanlari>>(new Set())
  const [kaynak, setKaynak] = useState<'dijital' | 'ocr' | 'karisik' | null>(null)
  const [error, setError] = useState('')
  const [mukerrer, setMukerrer] = useState<{ tur: 'dosya' | 'sayi'; id: number; konu: string } | null>(null)
  const [kaydedilenId, setKaydedilenId] = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const iptalRef = useRef(false)

  const router = useRouter()

  // Önizleme URL'ini bellekte tutmamak için temizle
  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl)
    }
  }, [filePreviewUrl])

  const sifirla = () => {
    iptalRef.current = true
    setStep('upload')
    setFile(null)
    setFilePreviewUrl(null)
    setOcrText('')
    setForm(BOS_FORM)
    setOtomatik(new Set())
    setKaynak(null)
    setMukerrer(null)
    setError('')
  }

  // ── Dosya doğrulama ─────────────────────────────────────────────
  const validateFile = (f: File): string | null => {
    if (!ALLOWED_TYPES.includes(f.type)) return 'Sadece JPG, PNG veya PDF dosyaları kabul edilir.'
    if (f.size > MAX_FILE_MB * 1024 * 1024) return `Dosya boyutu ${MAX_FILE_MB} MB'ı geçemez.`
    return null
  }

  // ── Dosya seçildi ────────────────────────────────────────────────
  const processFile = useCallback(async (f: File) => {
    const err = validateFile(f)
    if (err) {
      setError(err)
      return
    }

    iptalRef.current = false
    setFile(f)
    setError('')
    setMukerrer(null)
    setFilePreviewUrl(URL.createObjectURL(f))
    setOcrProgress({ status: 'Hazırlanıyor...', progress: 0, page: 0, total: 0 })
    setStep('ocr')

    try {
      await runOCR(f)
      if (!iptalRef.current) setStep('form')
    } catch (e) {
      if (iptalRef.current) return
      // OCR başarısız olsa bile belge elle doldurularak kaydedilebilir
      setError('Metin tanıma tamamlanamadı: ' + (e as Error).message + ' — Alanları elle doldurabilirsiniz.')
      setStep('form')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) processFile(f)
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) processFile(f)
  }

  // ── OCR Ana Fonksiyon ────────────────────────────────────────────
  const runOCR = async (f: File) => {
    const cikarilan =
      f.type === 'application/pdf' ? await runOCROnPDF(f) : await runOCROnImage(f)
    if (iptalRef.current) return

    setOcrText(cikarilan)

    // Belge başlık ve üstveri alanlarını otomatik doldur
    const bilgiler = belgeBilgileriniCikar(cikarilan)
    setForm(bilgiler)
    setOtomatik(
      new Set((Object.keys(bilgiler) as (keyof BelgeAlanlari)[]).filter((k) => bilgiler[k].trim() !== ''))
    )
  }

  const runOCROnImage = async (f: File): Promise<string> => {
    const { createWorker } = await import('tesseract.js')
    setKaynak('ocr')
    setOcrProgress({ status: 'Türkçe dil paketi yükleniyor...', progress: 0, page: 1, total: 1 })
    const worker = await createWorker(
      'tur',
      1,
      ocrAyarlari((m) => {
        if (m.status === 'recognizing text')
          setOcrProgress({ status: 'Metin tanınıyor...', progress: Math.round(m.progress * 100), page: 1, total: 1 })
      })
    )
    try {
      await worker.setParameters({ preserve_interword_spaces: '1' } as any)
      const { data } = await worker.recognize(f)
      return data.text
    } finally {
      await worker.terminate()
    }
  }

  const pdfSatirlariBirlestir = (items: any[]): string => {
    let sonuc = ''
    let oncekiY: number | null = null
    for (const item of items) {
      const y = item.transform?.[5]
      if (oncekiY !== null && typeof y === 'number' && Math.abs(y - oncekiY) > 4) {
        if (!sonuc.endsWith('\n')) sonuc += '\n'
      } else if (sonuc.length > 0 && !sonuc.endsWith('\n') && !sonuc.endsWith(' ')) {
        sonuc += ' '
      }
      sonuc += item.str
      if (item.hasEOL) sonuc += '\n'
      if (typeof y === 'number') oncekiY = y
    }
    return sonuc.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  }

  const runOCROnPDF = async (f: File): Promise<string> => {
    const pdfjsLib = await import('pdfjs-dist')
    ;(pdfjsLib as any).GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs'

    const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise
    const totalPages = pdf.numPages
    const texts: string[] = []
    let worker: any = null
    let dijital = 0
    let taranmis = 0
    let aktifSayfa = 1

    try {
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (iptalRef.current) return ''
        const page = await pdf.getPage(pageNum)
        aktifSayfa = pageNum

        // Önce dijital metin dene (YÖK'ten gelen e-imzalı PDF'ler)
        const directText = pdfSatirlariBirlestir((await page.getTextContent()).items)
        if (directText.replace(/\s/g, '').length > 80) {
          texts.push(directText)
          dijital++
          setOcrProgress({
            status: `Sayfa ${pageNum} / ${totalPages} — dijital metin okundu`,
            progress: 100,
            page: pageNum,
            total: totalPages,
          })
          continue
        }

        // Dijital metin yoksa: sayfayı ~300 DPI'da çiz ve OCR uygula
        taranmis++
        const temel = page.getViewport({ scale: 1 })
        const olcek = Math.min(4, Math.max(2, 2480 / temel.width))
        const viewport = page.getViewport({ scale: olcek })
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        const ctx = canvas.getContext('2d')!
        await page.render({ canvasContext: ctx, viewport }).promise

        if (!worker) {
          setOcrProgress({ status: 'Türkçe dil paketi yükleniyor...', progress: 0, page: pageNum, total: totalPages })
          const { createWorker } = await import('tesseract.js')
          worker = await createWorker(
            'tur',
            1,
            ocrAyarlari((m) => {
              if (m.status === 'recognizing text')
                setOcrProgress({
                  status: `Sayfa ${aktifSayfa} / ${totalPages} metin tanınıyor...`,
                  progress: Math.round(m.progress * 100),
                  page: aktifSayfa,
                  total: totalPages,
                })
            })
          )
          await worker.setParameters({ preserve_interword_spaces: '1' })
        }

        setOcrProgress({ status: `Sayfa ${pageNum} / ${totalPages} metin tanınıyor...`, progress: 0, page: pageNum, total: totalPages })
        const { data } = await worker.recognize(canvas)
        texts.push(data.text)
        canvas.width = canvas.height = 0 // belleği serbest bırak
      }
    } finally {
      if (worker) await worker.terminate()
    }

    setKaynak(dijital && taranmis ? 'karisik' : dijital ? 'dijital' : 'ocr')
    return texts.join('\n\n─── Sayfa Sonu ───\n\n')
  }

  // ── Kaydet ─────────────────────────────────────────────────────
  const handleSave = async (mukerrerOnay = false) => {
    if (!form.konu.trim()) {
      setError('Konu alanı zorunludur.')
      return
    }
    if (!file) return

    setStep('saving')
    setError('')
    setMukerrer(null)

    const fd = new FormData()
    fd.set('dosya', file)
    for (const [k, v] of Object.entries(form)) fd.set(k, v)
    fd.set('tam_metin', ocrText)
    for (const k of kategoriIdleri) fd.append('kategoriler', String(k))
    for (const k of kelimeIdleri) fd.append('kelimeler', String(k))
    if (mukerrerOnay) fd.set('mukerrer_onay', '1')

    try {
      const res = await fetch('/api/belgeler', { method: 'POST', body: fd })
      if (res.status === 401) {
        router.push('/giris')
        return
      }
      const json = await res.json().catch(() => ({}))
      if (res.status === 409 && json.mukerrer) {
        setMukerrer(json.mukerrer)
        setStep('form')
        return
      }
      if (!res.ok) throw new Error(json.hata || `Sunucu hatası (${res.status})`)
      setKaydedilenId(json.id)
      setStep('done')
      router.refresh()
    } catch (e) {
      setError('Kaydedilemedi: ' + (e as Error).message)
      setStep('form')
    }
  }

  // Ctrl+S ile kaydet
  useEffect(() => {
    if (step !== 'form') return
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  const alanGuncelle = (k: keyof BelgeAlanlari, v: string) => {
    setForm((f) => ({ ...f, [k]: v }))
    setOtomatik((s) => {
      if (!s.has(k)) return s
      const n = new Set(s)
      n.delete(k)
      return n
    })
  }

  const Etiket = ({ alan, children, zorunlu }: { alan: keyof BelgeAlanlari; children: React.ReactNode; zorunlu?: boolean }) => (
    <label className="label flex items-center gap-1.5">
      {children}
      {zorunlu && <span className="text-red-500">*</span>}
      {otomatik.has(alan) && (
        <span
          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full"
          title="Belgeden otomatik okundu — lütfen kontrol edin"
        >
          <Sparkles className="w-2.5 h-2.5" />
          otomatik
        </span>
      )}
    </label>
  )

  // ════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════

  if (step === 'done') {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-6">
          <CheckCircle className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Belge başarıyla kaydedildi!</h2>
        <p className="text-slate-500 mt-2">Belge artık içerik aramasında bulunabilir.</p>
        <div className="flex justify-center gap-3 mt-8">
          {kaydedilenId && (
            <Link href={`/belgeler/${kaydedilenId}`} className="btn-secondary">
              <Eye className="w-4 h-4" />
              Belgeyi Görüntüle
            </Link>
          )}
          <button onClick={sifirla} className="btn-primary">
            <Plus className="w-4 h-4" />
            Yeni Belge Yükle
          </button>
        </div>
        <Link href="/belgeler" className="inline-block mt-4 text-sm text-slate-500 hover:text-slate-800">
          Belge listesine dön
        </Link>
      </div>
    )
  }

  if (step === 'ocr') {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-marka-100 rounded-full mb-6 animate-pulse">
          <FileText className="w-10 h-10 text-marka-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Belge okunuyor...</h2>
        <p className="text-sm text-slate-500 mb-6">{ocrProgress.status}</p>

        <div className="bg-slate-200 rounded-full h-3 mb-3">
          <div
            className="bg-marka-600 h-3 rounded-full transition-all duration-200"
            style={{ width: `${ocrProgress.progress}%` }}
          />
        </div>
        <p className="text-sm font-semibold text-marka-600">{ocrProgress.progress}%</p>

        {ocrProgress.total > 1 && (
          <p className="text-xs text-slate-400 mt-2">
            Sayfa {ocrProgress.page} / {ocrProgress.total}
          </p>
        )}

        <button onClick={sifirla} className="btn-secondary mt-8">
          <X className="w-4 h-4" />
          İptal
        </button>

        <p className="text-xs text-slate-400 mt-6">
          Metin tanıma bilgisayarınızda yapılır; belge dışarıya gönderilmez ve internet bağlantısı gerekmez.
        </p>
      </div>
    )
  }

  if (step === 'saving') {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-marka-100 rounded-full mb-6">
          <Loader2 className="w-10 h-10 text-marka-600 animate-spin" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Belge kaydediliyor...</h2>
        <p className="text-sm text-slate-500 mt-2">Dosya arşive ekleniyor ve arama indeksine yazılıyor.</p>
      </div>
    )
  }

  if (step === 'upload') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Belge Yükle</h1>
          <p className="text-sm text-slate-500 mt-1">Taranan belgeyi veya dijital PDF&apos;i sisteme ekleyin.</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200 mb-4">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <label
          htmlFor="fileInput"
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-16 cursor-pointer transition-colors ${
            isDragging ? 'border-marka-500 bg-marka-50' : 'border-slate-300 bg-slate-50 hover:border-marka-400 hover:bg-marka-50/50'
          }`}
        >
          <div className="flex gap-4 mb-4">
            <div className="p-3 bg-white rounded-xl shadow-sm">
              <Image className="w-8 h-8 text-marka-500" />
            </div>
            <div className="p-3 bg-white rounded-xl shadow-sm">
              <FileText className="w-8 h-8 text-red-500" />
            </div>
          </div>
          <p className="text-base font-semibold text-slate-700">Sürükle bırak veya tıkla</p>
          <p className="text-sm text-slate-500 mt-1">JPG, PNG, PDF — maks. {MAX_FILE_MB} MB</p>
          <input id="fileInput" type="file" accept=".jpg,.jpeg,.png,.pdf" className="hidden" onChange={handleFileInput} />
        </label>

        <div className="mt-6 bg-marka-50 border border-marka-200 rounded-xl p-4 text-sm text-marka-800">
          <p className="font-semibold mb-1">💡 Okuma hakkında</p>
          <ul className="space-y-0.5 text-marka-700 text-xs">
            <li>• Dijital (e-imzalı) PDF ise metin doğrudan ve hatasız çıkarılır</li>
            <li>• Taranmış belgelerde Türkçe OCR uygulanır; 300 DPI tarama en iyi sonucu verir</li>
            <li>• Sayı, tarih, konu, gönderen, ilgi, ekler ve dağıtım alanları otomatik doldurulur</li>
          </ul>
        </div>
      </div>
    )
  }

  // ── FORM adımı ──────────────────────────────────────────────────
  const otomatikSayisi = otomatik.size
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={sifirla} className="btn-secondary">
          <ArrowLeft className="w-4 h-4" />
          Geri
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Belge Bilgilerini Kontrol Edin</h1>
          <p className="text-sm text-slate-500">
            {otomatikSayisi > 0
              ? `${otomatikSayisi} alan belgeden otomatik dolduruldu. Gerekirse düzeltip kaydedin.`
              : 'Alanlar otomatik bulunamadı; lütfen belgeye bakarak doldurun.'}
            {kaynak === 'dijital' && ' (Dijital PDF — metin hatasız okundu)'}
            {kaynak === 'karisik' && ' (Bazı sayfalar taranmış — OCR uygulandı)'}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200 mb-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {mukerrer && (
        <div className="flex flex-wrap items-center gap-3 p-4 bg-amber-50 text-amber-900 rounded-lg text-sm border border-amber-300 mb-4">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-600" />
          <div className="flex-1 min-w-[240px]">
            <p className="font-semibold">
              {mukerrer.tur === 'dosya' ? 'Bu dosya daha önce yüklenmiş.' : 'Aynı sayılı bir belge zaten arşivde var.'}
            </p>
            <Link href={`/belgeler/${mukerrer.id}`} target="_blank" className="underline">
              {mukerrer.konu}
            </Link>
          </div>
          <button onClick={() => setMukerrer(null)} className="btn-secondary">
            Vazgeç
          </button>
          <button onClick={() => handleSave(true)} className="btn-primary bg-amber-600 hover:bg-amber-700">
            Yine de Kaydet
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sol: Dosya önizleme (kaydırırken sabit kalır) */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <BelgeOnizleme url={filePreviewUrl!} tur={file?.type ?? null} ad={file?.name ?? null} boyut={file?.size} />
        </div>

        {/* Sağ: Form */}
        <div className="space-y-4">
          <div className="card">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Belge Bilgileri</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Etiket alan="sayi">Belge Sayısı</Etiket>
                <input
                  type="text"
                  value={form.sayi}
                  onChange={(e) => alanGuncelle('sayi', e.target.value)}
                  className="input font-mono"
                  placeholder="E-27482191"
                />
              </div>

              <div>
                <Etiket alan="tarih">Belge Tarihi</Etiket>
                <input
                  type="date"
                  value={form.tarih}
                  onChange={(e) => alanGuncelle('tarih', e.target.value)}
                  className={`input ${!form.tarih ? 'border-amber-300 bg-amber-50/40' : ''}`}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {form.tarih
                    ? 'Aramalar bu tarihe göre sıralanır; yükleme tarihi ayrıca saklanır.'
                    : 'Tarih bulunamadı — belgenin üzerindeki tarihi girmeniz önerilir.'}
                </p>
              </div>

              <div className="sm:col-span-2">
                <Etiket alan="konu" zorunlu>
                  Konu
                </Etiket>
                <input
                  type="text"
                  value={form.konu}
                  onChange={(e) => alanGuncelle('konu', e.target.value)}
                  className="input"
                  placeholder="7592 sayılı Kanun hk."
                  autoFocus={!form.konu}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="label">Kategoriler</label>
                <EtiketSecici
                  tur="kategori"
                  etiketler={kategoriler}
                  secili={kategoriIdleri}
                  onChange={setKategoriIdleri}
                  onYeni={(e) => setKategoriler((l) => adaGoreSirala([...l, e]))}
                  oneriMetni={[form.konu, ocrText].join(' ')}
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
                  oneriMetni={[form.konu, ocrText].join(' ')}
                />
              </div>

              <div className="sm:col-span-2">
                <Etiket alan="gonderen">Gönderen</Etiket>
                <input
                  type="text"
                  value={form.gonderen}
                  onChange={(e) => alanGuncelle('gonderen', e.target.value)}
                  className="input"
                  placeholder="Yükseköğretim Kurulu Başkanlığı"
                />
              </div>

              <div className="sm:col-span-2">
                <Etiket alan="dagitim">
                  Dağıtım Yerleri <span className="text-xs font-normal text-slate-400">(her satıra bir yer)</span>
                </Etiket>
                <textarea
                  value={form.dagitim}
                  onChange={(e) => alanGuncelle('dagitim', e.target.value)}
                  className="input h-20 resize-y"
                  placeholder={'Rektörlük\nAkademik Birimler\nİdari Birimler'}
                />
              </div>

              <div>
                <Etiket alan="ilgi">İlgi</Etiket>
                <textarea
                  value={form.ilgi}
                  onChange={(e) => alanGuncelle('ilgi', e.target.value)}
                  className="input h-20 resize-y"
                  placeholder="İlgi yazı / mevzuat..."
                />
              </div>

              <div>
                <Etiket alan="ekler">Ekler</Etiket>
                <textarea
                  value={form.ekler}
                  onChange={(e) => alanGuncelle('ekler', e.target.value)}
                  className="input h-20 resize-y"
                  placeholder="Ek-1: ..., Ek-2: ..."
                />
              </div>
            </div>
          </div>

          {/* OCR Metni */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Belge Metni</h2>
              <span className="text-xs text-slate-400">Hataları düzeltebilirsiniz — arama bu metin üzerinde yapılır</span>
            </div>
            <textarea
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              className="input h-52 resize-y font-mono text-xs"
              placeholder="Belgeden okunan metin burada görünecek..."
            />
            <div className="flex justify-between items-center mt-2 text-[11px] text-slate-400">
              <span>{ocrText.trim() ? `${ocrText.trim().split(/\s+/).length.toLocaleString('tr-TR')} kelime` : 'Metin yok'}</span>
              <button
                type="button"
                className="text-marka-700 hover:underline"
                onClick={() => {
                  const b = belgeBilgileriniCikar(ocrText)
                  setForm(b)
                  setOtomatik(new Set((Object.keys(b) as (keyof BelgeAlanlari)[]).filter((k) => b[k].trim())))
                }}
                title="Düzelttiğiniz metinden alanları yeniden doldur"
              >
                Alanları metinden yeniden doldur
              </button>
            </div>
          </div>

          {/* Kaydet */}
          <div className="flex gap-3 justify-end items-center">
            <span className="text-xs text-slate-400 mr-auto hidden sm:block">Kısayol: Ctrl+S</span>
            <button onClick={sifirla} className="btn-secondary">
              <X className="w-4 h-4" />
              İptal
            </button>
            <button onClick={() => handleSave()} className="btn-primary px-6">
              <Upload className="w-4 h-4" />
              Belgeyi Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
