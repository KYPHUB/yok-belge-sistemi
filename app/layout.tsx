import type { Metadata } from 'next'
import '@fontsource-variable/inter'
import './globals.css'
import Navbar from '@/components/Navbar'
import { mevcutKullanici } from '@/lib/server/oturum'

export const metadata: Metadata = {
  title: { default: 'Belge Arşivi', template: '%s · Belge Arşivi' },
  description: 'Enstitü Belge Arşiv ve Akıllı Arama Sistemi',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const k = await mevcutKullanici()

  return (
    <html lang="tr">
      <body>
        {k && (
          <Navbar kullanici={{ id: k.id, kullanici_adi: k.kullanici_adi, ad_soyad: k.ad_soyad, rol: k.rol }} />
        )}
        <main className="min-h-screen">{children}</main>
      </body>
    </html>
  )
}
