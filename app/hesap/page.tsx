import { UserCircle, KeyRound } from 'lucide-react'
import IslemFormu from '@/components/IslemFormu'
import { hesapGuncelle, sifremiDegistir } from '@/app/oturum-islemleri'
import { girisGerekli } from '@/lib/server/oturum'
import { formatTarihSaat } from '@/lib/utils'

export const metadata = { title: 'Hesabım' }

export default async function HesapPage() {
  const k = await girisGerekli()

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hesabım</h1>
        <p className="text-sm text-slate-500 mt-1">
          {k.kullanici_adi} · {k.rol === 'admin' ? 'Yönetici' : 'Kullanıcı'} · Son giriş:{' '}
          {formatTarihSaat(k.son_giris)}
        </p>
      </div>

      <div className="card">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
          <UserCircle className="w-4 h-4" />
          Profil
        </h2>
        <IslemFormu islem={hesapGuncelle} dugme="Kaydet" basariMesaji="Profil güncellendi.">
          <div>
            <label className="label" htmlFor="ad_soyad">Ad Soyad</label>
            <input id="ad_soyad" name="ad_soyad" defaultValue={k.ad_soyad ?? ''} className="input" />
          </div>
        </IslemFormu>
      </div>

      <div className="card">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          Şifre Değiştir
        </h2>
        <IslemFormu
          islem={sifremiDegistir}
          dugme="Şifreyi Değiştir"
          basariMesaji="Şifreniz değiştirildi. Diğer cihazlardaki oturumlar kapatıldı."
          sifirla
        >
          <div>
            <label className="label" htmlFor="eski_sifre">Mevcut Şifre</label>
            <input id="eski_sifre" name="eski_sifre" type="password" className="input" autoComplete="current-password" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="yeni_sifre">Yeni Şifre</label>
              <input id="yeni_sifre" name="yeni_sifre" type="password" className="input" autoComplete="new-password" required minLength={8} />
            </div>
            <div>
              <label className="label" htmlFor="yeni_sifre_tekrar">Yeni Şifre (tekrar)</label>
              <input id="yeni_sifre_tekrar" name="yeni_sifre_tekrar" type="password" className="input" autoComplete="new-password" required />
            </div>
          </div>
        </IslemFormu>
      </div>
    </div>
  )
}
