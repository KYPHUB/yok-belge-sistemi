'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FileText, Upload, Users, LogOut, Menu, X, UserCircle, FolderTree } from 'lucide-react'
import { useState } from 'react'
import { cikisYap } from '@/app/oturum-islemleri'
import type { OturumKullanicisi } from '@/lib/tipler'

export default function Navbar({ kullanici }: { kullanici: OturumKullanicisi }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const pathname = usePathname()

  const navLinks = [
    { href: '/belgeler', label: 'Belgeler', icon: FileText },
    ...(kullanici.rol === 'admin'
      ? [
          { href: '/belgeler/yukle', label: 'Belge Yükle', icon: Upload },
          { href: '/kategoriler', label: 'Kategoriler', icon: FolderTree },
          { href: '/admin', label: 'Yönetim', icon: Users },
        ]
      : []),
  ]

  const isActive = (href: string) =>
    href === '/belgeler'
      ? pathname === '/belgeler' || /^\/belgeler\/\d+/.test(pathname)
      : pathname === href || pathname.startsWith(href + '/')

  const ad = kullanici.ad_soyad || kullanici.kullanici_adi

  return (
    <nav className="bg-gradient-to-b from-marka-900 to-marka-950 text-white shadow-lg shadow-marka-950/20 border-b border-white/5 sticky top-0 z-50 print:hidden">
      <div className="max-w-[1400px] mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link href="/belgeler" className="flex items-center gap-2.5 group">
            <span className="grid place-items-center w-9 h-9 rounded-lg bg-gradient-to-br from-marka-400 to-marka-600 shadow-inner ring-1 ring-white/20 group-hover:from-marka-300 transition">
              <FileText className="w-5 h-5" />
            </span>
            <span className="hidden sm:flex flex-col leading-tight">
              <span className="font-semibold tracking-tight">Belge Arşivi</span>
              <span className="text-[11px] text-marka-300">Enstitü belge ve arama sistemi</span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(href)
                    ? 'bg-white/10 text-white ring-1 ring-inset ring-white/15'
                    : 'text-marka-200 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/hesap"
              className="flex items-center gap-2.5 pl-1 pr-3 py-1 rounded-full text-sm text-marka-100 hover:bg-white/5 hover:text-white transition-colors"
              title="Hesabım"
            >
              <span className="grid place-items-center w-7 h-7 rounded-full bg-white/10 ring-1 ring-white/15 text-xs font-semibold">
                {ad[0]?.toLocaleUpperCase('tr-TR')}
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-medium">{ad}</span>
                <span className="text-[10px] text-marka-300">{kullanici.rol === 'admin' ? 'Yönetici' : 'Kullanıcı'}</span>
              </span>
            </Link>
            <form action={cikisYap}>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-marka-200 hover:text-white hover:bg-white/5 transition-colors"
                title="Çıkış yap"
              >
                <LogOut className="w-4 h-4" />
                Çıkış
              </button>
            </form>
          </div>

          <button className="md:hidden p-2" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menü">
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-marka-700 px-4 py-3 space-y-1">
          {navLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${
                isActive(href) ? 'bg-marka-900 text-white' : 'text-marka-100 hover:bg-marka-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
          <div className="border-t border-marka-700 pt-2 mt-2">
            <Link
              href="/hesap"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-sm text-marka-100"
            >
              <UserCircle className="w-4 h-4" />
              {ad}
            </Link>
            <form action={cikisYap}>
              <button
                type="submit"
                className="flex items-center gap-2 px-3 py-2 text-sm text-marka-100 hover:text-white w-full"
              >
                <LogOut className="w-4 h-4" />
                Çıkış Yap
              </button>
            </form>
          </div>
        </div>
      )}
    </nav>
  )
}
