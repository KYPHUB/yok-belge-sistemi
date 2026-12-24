import { NextResponse, type NextRequest } from 'next/server'
import { mevcutKullanici } from '@/lib/server/oturum'
import { belgeGetir } from '@/lib/server/belgeler'
import { imzaliBaglanti } from '@/lib/server/imza'

export const runtime = 'nodejs'

/**
 * Oturumu açık kullanıcıyı belgeye ait süreli, imzalı indirme bağlantısına
 * yönlendirir. (Listede/detayda "İndir" düğmesi buraya gelir.)
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const k = await mevcutKullanici()
  if (!k) return NextResponse.redirect(new URL('/giris', req.url))

  const id = Number((await params).id)
  const b = Number.isInteger(id) ? belgeGetir(id) : null
  if (!b || !b.dosya_yolu) return new NextResponse('Belge bulunamadı.', { status: 404 })

  const kip = req.nextUrl.searchParams.get('goster') === '1' ? 'goster' : 'indir'
  return NextResponse.redirect(new URL(imzaliBaglanti(id, kip), req.url), 303)
}
