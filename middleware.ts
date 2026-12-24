import { NextResponse, type NextRequest } from 'next/server'

/**
 * Hızlı ön kontrol: oturum çerezi yoksa giriş sayfasına yönlendir.
 * Asıl doğrulama (çerezin veritabanında geçerli olup olmadığı) sayfalarda ve
 * API rotalarında yapılır; middleware veritabanına erişmez.
 */

const ACIK_YOLLAR = ['/giris', '/kurulum', '/api/dosya']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (ACIK_YOLLAR.some((y) => pathname === y || pathname.startsWith(y + '/'))) {
    return NextResponse.next()
  }

  if (!request.cookies.get('belge_oturum')) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ hata: 'Oturum açmanız gerekiyor.' }, { status: 401 })
    }
    const url = new URL('/giris', request.url)
    if (pathname !== '/' && pathname !== '/belgeler') url.searchParams.set('sonra', pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|ocr/|pdfjs/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
