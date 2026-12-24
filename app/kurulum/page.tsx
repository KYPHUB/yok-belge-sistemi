import { redirect } from 'next/navigation'
import GirisKarti from '@/components/GirisKarti'
import IslemFormu from '@/components/IslemFormu'
import { ilkYoneticiyiOlustur } from '@/app/oturum-islemleri'
import { kullaniciVarMi } from '@/lib/server/oturum'

export const metadata = { title: 'İlk Kurulum' }

export default function KurulumPage() {
  if (kullaniciVarMi()) redirect('/giris')

  return (
    <GirisKarti
      baslik="İlk Kurulum"
      altBaslik="Sistemin ilk yönetici hesabını oluşturun"
      alt="Bu sayfa yalnızca sistemde hiç kullanıcı yokken görünür."
    >
      <IslemFormu
        islem={ilkYoneticiyiOlustur}
        dugme="Yöneticiyi Oluştur"
        dugmeSinifi="btn-primary w-full justify-center py-2.5 mt-2"
      >
        <div>
          <label className="label" htmlFor="ad_soyad">Ad Soyad</label>
          <input id="ad_soyad" name="ad_soyad" className="input" autoComplete="name" autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="kullanici_adi">Kullanıcı Adı</label>
          <input id="kullanici_adi" name="kullanici_adi" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="ornek: admin" required />
          <p className="text-xs text-slate-400 mt-1">Girişte bu adı kullanacaksınız.</p>
        </div>
        <div>
          <label className="label" htmlFor="sifre">Şifre</label>
          <input id="sifre" name="sifre" type="password" className="input" autoComplete="new-password" required minLength={8} />
          <p className="text-xs text-slate-400 mt-1">En az 8 karakter, harf ve rakam içermeli.</p>
        </div>
        <div>
          <label className="label" htmlFor="sifre_tekrar">Şifre (tekrar)</label>
          <input id="sifre_tekrar" name="sifre_tekrar" type="password" className="input" autoComplete="new-password" required />
        </div>
      </IslemFormu>
    </GirisKarti>
  )
}
