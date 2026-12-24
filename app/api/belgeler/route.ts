import { NextResponse, type NextRequest } from 'next/server'
import { mevcutKullanici } from '@/lib/server/oturum'
import { islemKaydet } from '@/lib/server/db'
import { MAKS_DOSYA_MB } from '@/lib/server/ayarlar'
import {
  belgeEkle,
  dosyaKaydet,
  dosyaOzeti,
  dosyaSil,
  dosyaTurunuBelirle,
  girdiyiDogrula,
  mukerrerBul,
} from '@/lib/server/belgeler'

export const runtime = 'nodejs'

/** Aynı sitenin dışından gelen form gönderimlerini reddet (CSRF). */
function ayniKaynakMi(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** Yeni belge yükleme: dosya + üstveri + OCR metni tek istekte gelir. */
export async function POST(req: NextRequest) {
  const k = await mevcutKullanici()
  if (!k) return NextResponse.json({ hata: 'Oturum açmanız gerekiyor.' }, { status: 401 })
  if (k.rol !== 'admin') return NextResponse.json({ hata: 'Belge yükleme yetkiniz yok.' }, { status: 403 })
  if (!ayniKaynakMi(req)) return NextResponse.json({ hata: 'Geçersiz istek kaynağı.' }, { status: 403 })

  let fd: FormData
  try {
    fd = await req.formData()
  } catch {
    return NextResponse.json({ hata: 'Form verisi okunamadı.' }, { status: 400 })
  }

  const girdi = girdiyiDogrula({
    ...Object.fromEntries(fd.entries()),
    kategoriler: fd.getAll('kategoriler'),
    kelimeler: fd.getAll('kelimeler'),
  })
  if (typeof girdi === 'string') return NextResponse.json({ hata: girdi }, { status: 400 })

  const dosya = fd.get('dosya')
  if (!(dosya instanceof File) || dosya.size === 0)
    return NextResponse.json({ hata: 'Dosya bulunamadı.' }, { status: 400 })
  if (dosya.size > MAKS_DOSYA_MB * 1024 * 1024)
    return NextResponse.json({ hata: `Dosya boyutu ${MAKS_DOSYA_MB} MB'ı geçemez.` }, { status: 413 })

  const icerik = Buffer.from(await dosya.arrayBuffer())
  // Uzantıya değil dosyanın gerçek içeriğine bak
  const tur = dosyaTurunuBelirle(icerik)
  if (!tur) return NextResponse.json({ hata: 'Sadece PDF, JPG veya PNG dosyaları kabul edilir.' }, { status: 415 })

  if (fd.get('mukerrer_onay') !== '1') {
    const m = mukerrerBul(dosyaOzeti(icerik), girdi.sayi)
    if (m) return NextResponse.json({ mukerrer: m }, { status: 409 })
  }

  const bilgi = dosyaKaydet(icerik, tur, dosya.name || 'belge')
  try {
    const id = belgeEkle(girdi, bilgi, k.id)
    islemKaydet(k.id, 'belge_yukle', id, girdi.konu.slice(0, 200))
    return NextResponse.json({ id }, { status: 201 })
  } catch (e) {
    dosyaSil(bilgi.yol)
    console.error('Belge kaydedilemedi', e)
    return NextResponse.json({ hata: 'Belge veritabanına kaydedilemedi.' }, { status: 500 })
  }
}
