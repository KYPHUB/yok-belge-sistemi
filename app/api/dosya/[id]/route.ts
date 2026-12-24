import fs from 'node:fs'
import { Readable } from 'node:stream'
import { NextResponse, type NextRequest } from 'next/server'
import { belgeGetir, dosyaYolunuCoz } from '@/lib/server/belgeler'
import { imzaDogrula } from '@/lib/server/imza'

export const runtime = 'nodejs'

function asciiAd(ad: string) {
  return ad
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[ıİ]/g, 'i')
    .replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's')
    .replace(/[üÜ]/g, 'u')
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_')
}

/** İmzalı ve süreli bağlantı ile belge dosyasını sunar. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id)) return new NextResponse('Geçersiz istek.', { status: 400 })

  const sp = req.nextUrl.searchParams
  const d = imzaDogrula(id, sp.get('k'), sp.get('b'), sp.get('i'))
  if (!d.gecerli) return new NextResponse(d.neden, { status: 403 })

  const b = belgeGetir(id)
  if (!b || !b.dosya_yolu) return new NextResponse('Belge bulunamadı.', { status: 404 })

  let yol: string
  let boyut: number
  try {
    yol = dosyaYolunuCoz(b.dosya_yolu)
    boyut = fs.statSync(yol).size
  } catch {
    return new NextResponse('Dosya bulunamadı.', { status: 404 })
  }

  const uzanti = b.dosya_yolu.split('.').pop() || 'pdf'
  const temel = [b.tarih, b.sayi, b.konu].filter(Boolean).join(' ').slice(0, 90).replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim()
  const ad = `${temel || 'belge'}.${uzanti}`
  const disposition = `${d.kip === 'indir' ? 'attachment' : 'inline'}; filename="${asciiAd(ad)}"; filename*=UTF-8''${encodeURIComponent(ad)}`

  const akis = Readable.toWeb(fs.createReadStream(yol)) as ReadableStream
  return new NextResponse(akis, {
    headers: {
      'Content-Type': b.dosya_turu || 'application/octet-stream',
      'Content-Length': String(boyut),
      'Content-Disposition': disposition,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
