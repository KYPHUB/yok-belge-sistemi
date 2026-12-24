'use client'

import { useState, useTransition } from 'react'
import {
  UserPlus,
  Shield,
  User,
  Loader2,
  CheckCircle,
  AlertCircle,
  KeyRound,
  Ban,
  RotateCcw,
  Eye,
  EyeOff,
} from 'lucide-react'
import { kullaniciEkle, rolGuncelle, aktiflikDegistir, sifreBelirle } from '@/app/admin/actions'
import { formatTarih, goreceTarih } from '@/lib/utils'

interface KullaniciSatiri {
  id: number
  kullanici_adi: string
  ad_soyad: string | null
  rol: 'admin' | 'kullanici'
  aktif: number
  olusturma_tarihi: string
  son_giris: string | null
  belge_sayisi: number
}

const ROL_ACIKLAMA = {
  admin: 'Yönetici — belge yükler, düzenler, siler, kategorileri ve kullanıcıları yönetir',
  kullanici: 'Kullanıcı — belgeleri yalnızca görüntüler, arar ve indirir',
}

export default function KullaniciYonetimi({
  kullanicilar,
  mevcutKullaniciId,
}: {
  kullanicilar: KullaniciSatiri[]
  mevcutKullaniciId: number
}) {
  const [form, setForm] = useState({ ad_soyad: '', kullanici_adi: '', sifre: '', rol: 'kullanici' })
  const [sifreGoster, setSifreGoster] = useState(false)
  const [mesaj, setMesaj] = useState<{ tur: 'tamam' | 'hata'; metin: string } | null>(null)
  const [sifreAcik, setSifreAcik] = useState<number | null>(null)
  const [yeniSifre, setYeniSifre] = useState('')
  const [bekliyor, baslat] = useTransition()

  const sonucuIsle = (s: { hata?: string }, basari?: string) => {
    if (s.hata) setMesaj({ tur: 'hata', metin: s.hata })
    else if (basari) setMesaj({ tur: 'tamam', metin: basari })
  }

  const ekle = (e: React.FormEvent) => {
    e.preventDefault()
    setMesaj(null)
    const fd = new FormData()
    for (const [k, v] of Object.entries(form)) fd.set(k, v)
    baslat(async () => {
      const s = await kullaniciEkle(fd)
      sonucuIsle(s, `"${form.kullanici_adi}" hesabı oluşturuldu. Kullanıcı adını ve şifreyi kişiye iletin.`)
      if (!s.hata) setForm({ ad_soyad: '', kullanici_adi: '', sifre: '', rol: 'kullanici' })
    })
  }

  return (
    <div className="space-y-6">
      {/* Yeni kullanıcı */}
      <div className="card">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-2">
          <UserPlus className="w-4 h-4" />
          Yeni Kullanıcı Ekle
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Kullanıcı adı ve başlangıç şifresi belirleyin. Kişi giriş yaptıktan sonra şifresini &quot;Hesabım&quot;
          sayfasından değiştirebilir.
        </p>

        <form onSubmit={ekle} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="label" htmlFor="y_ad">Ad Soyad</label>
            <input
              id="y_ad"
              value={form.ad_soyad}
              onChange={(e) => setForm((f) => ({ ...f, ad_soyad: e.target.value }))}
              className="input"
              placeholder="Ayşe Yılmaz"
            />
          </div>
          <div>
            <label className="label" htmlFor="y_kadi">Kullanıcı Adı *</label>
            <input
              id="y_kadi"
              value={form.kullanici_adi}
              onChange={(e) => setForm((f) => ({ ...f, kullanici_adi: e.target.value.replace(/\s/g, '') }))}
              className="input"
              placeholder="ayilmaz"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="y_sifre">Şifre *</label>
            <div className="relative">
              <input
                id="y_sifre"
                type={sifreGoster ? 'text' : 'password'}
                value={form.sifre}
                onChange={(e) => setForm((f) => ({ ...f, sifre: e.target.value }))}
                className="input pr-9"
                autoComplete="new-password"
                required
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setSifreGoster((g) => !g)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                title={sifreGoster ? 'Gizle' : 'Göster'}
              >
                {sifreGoster ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="y_rol">Rol</label>
            <select
              id="y_rol"
              value={form.rol}
              onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}
              className="input"
            >
              <option value="kullanici">Kullanıcı</option>
              <option value="admin">Yönetici</option>
            </select>
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-3">
            {ROL_ACIKLAMA[form.rol as 'admin' | 'kullanici']} · Şifre en az 8 karakter, harf ve rakam içermeli.
          </p>
          <button type="submit" disabled={bekliyor} className="btn-primary justify-center">
            {bekliyor ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Kullanıcıyı Ekle
          </button>
        </form>

        {mesaj && (
          <div
            className={`flex items-center gap-2 mt-4 p-3 rounded-lg text-sm border ${
              mesaj.tur === 'tamam'
                ? 'bg-green-50 text-green-700 border-green-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {mesaj.tur === 'tamam' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {mesaj.metin}
          </div>
        )}
      </div>

      {/* Kullanıcılar */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Kullanıcılar ({kullanicilar.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {kullanicilar.map((k) => {
            const ben = k.id === mevcutKullaniciId
            return (
              <div key={k.id} className={k.aktif ? '' : 'bg-slate-50 opacity-70'}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-marka-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-semibold text-marka-700">
                        {(k.ad_soyad || k.kullanici_adi || '?')[0].toLocaleUpperCase('tr-TR')}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {k.ad_soyad || k.kullanici_adi}
                        {ben && <span className="text-slate-400 font-normal"> (siz)</span>}
                        {!k.aktif && (
                          <span className="ml-2 text-xs bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                            Devre dışı
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        <span className="font-mono">{k.kullanici_adi}</span> · {k.belge_sayisi} belge yükledi · kayıt{' '}
                        {formatTarih(k.olusturma_tarihi)} · son giriş {k.son_giris ? goreceTarih(k.son_giris) : 'hiç'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {ben ? (
                      <span
                        className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${
                          k.rol === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {k.rol === 'admin' ? <Shield className="w-3 h-3" /> : <User className="w-3 h-3" />}
                        {k.rol === 'admin' ? 'Yönetici' : 'Kullanıcı'}
                      </span>
                    ) : (
                      <select
                        value={k.rol}
                        onChange={(e) => {
                          const v = e.target.value
                          baslat(async () => sonucuIsle(await rolGuncelle(k.id, v), 'Rol güncellendi.'))
                        }}
                        disabled={bekliyor || !k.aktif}
                        className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-marka-500"
                        title="Rol"
                      >
                        <option value="kullanici">Kullanıcı</option>
                        <option value="admin">Yönetici</option>
                      </select>
                    )}
                    <button
                      title="Şifre belirle"
                      disabled={bekliyor || !k.aktif}
                      onClick={() => {
                        setYeniSifre('')
                        setSifreAcik(sifreAcik === k.id ? null : k.id)
                      }}
                      className="p-1.5 rounded-md text-slate-400 hover:text-marka-700 hover:bg-marka-50 disabled:opacity-40"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    {!ben && (
                      <button
                        title={k.aktif ? 'Devre dışı bırak' : 'Yeniden etkinleştir'}
                        disabled={bekliyor}
                        onClick={() => {
                          if (
                            k.aktif &&
                            !confirm(`"${k.kullanici_adi}" devre dışı bırakılsın mı? Oturumları kapatılır, giriş yapamaz.`)
                          )
                            return
                          baslat(async () =>
                            sonucuIsle(
                              await aktiflikDegistir(k.id, !k.aktif),
                              k.aktif ? 'Kullanıcı devre dışı bırakıldı.' : 'Kullanıcı etkinleştirildi.'
                            )
                          )
                        }}
                        className={`p-1.5 rounded-md text-slate-400 ${
                          k.aktif ? 'hover:text-red-600 hover:bg-red-50' : 'hover:text-green-700 hover:bg-green-50'
                        }`}
                      >
                        {k.aktif ? <Ban className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {sifreAcik === k.id && (
                  <form
                    className="flex flex-wrap items-center gap-2 px-6 pb-4 -mt-1"
                    onSubmit={(e) => {
                      e.preventDefault()
                      baslat(async () => {
                        const s = await sifreBelirle(k.id, yeniSifre)
                        sonucuIsle(s, `"${k.kullanici_adi}" için yeni şifre belirlendi.`)
                        if (!s.hata) setSifreAcik(null)
                      })
                    }}
                  >
                    <span className="text-xs text-slate-500">Yeni şifre:</span>
                    <input
                      type="text"
                      value={yeniSifre}
                      onChange={(e) => setYeniSifre(e.target.value)}
                      className="input w-56 py-1.5"
                      autoComplete="off"
                      minLength={8}
                      required
                      autoFocus
                    />
                    <button type="submit" disabled={bekliyor} className="btn-primary py-1.5">
                      Kaydet
                    </button>
                    <button type="button" onClick={() => setSifreAcik(null)} className="btn-secondary py-1.5">
                      Vazgeç
                    </button>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
