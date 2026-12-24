import { redirect } from 'next/navigation'
import GirisKarti from '@/components/GirisKarti'
import IslemFormu from '@/components/IslemFormu'
import { girisYap } from '@/app/oturum-islemleri'
import { kullaniciVarMi, mevcutKullanici } from '@/lib/server/oturum'

export const metadata = { title: 'Giriş' }

export default async function GirisPage({
  searchParams,
}: {
  searchParams: Promise<{ sonra?: string }>
}) {
  if (!kullaniciVarMi()) redirect('/kurulum')
  if (await mevcutKullanici()) redirect('/belgeler')
  const { sonra } = await searchParams

  return (
    <GirisKarti
      baslik="Belge Arşivi"
      altBaslik="Enstitü Belge Arşiv ve Arama Sistemi"
      alt="Hesabınız yoksa veya şifrenizi unuttuysanız yöneticinizle iletişime geçin."
    >
      <IslemFormu islem={girisYap} dugme="Giriş Yap" dugmeSinifi="btn-primary w-full justify-center py-2.5 mt-2">
        <input type="hidden" name="sonra" value={sonra ?? ''} />
        <div>
          <label className="label" htmlFor="kullanici_adi">Kullanıcı Adı</label>
          <input
            id="kullanici_adi"
            name="kullanici_adi"
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="sifre">Şifre</label>
          <input
            id="sifre"
            name="sifre"
            type="password"
            className="input"
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </div>
      </IslemFormu>
    </GirisKarti>
  )
}
