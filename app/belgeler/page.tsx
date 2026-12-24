import Link from 'next/link'
import {
  Search,
  FileText,
  Calendar,
  Upload,
  Building2,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Info,
  Pencil,
} from 'lucide-react'
import { girisGerekli } from '@/lib/server/oturum'
import {
  belgeAra,
  gonderenListesi,
  istatistikler,
  kategoriListesi,
  kategorisizBelgeSayisi,
  anahtarKelimeListesi,
  anahtarKelimesizBelgeSayisi,
  type Siralama,
} from '@/lib/server/belgeler'
import { kesitOlustur } from '@/lib/metin'
import { renk } from '@/lib/kategoriRenk'
import { ETIKET_METIN, etiketAdresi, type EtiketTuru } from '@/lib/etiket'
import KategoriMenusu, { type MenuBolumu } from '@/components/KategoriMenusu'
import BelgeTablosu, { type TabloSatiri } from '@/components/BelgeTablosu'

export const metadata = { title: 'Belgeler' }

interface SearchParams {
  q?: string
  tarih_baslangic?: string
  tarih_bitis?: string
  gonderen?: string
  kategori?: string
  anahtar?: string
  sirala?: string
  sayfa?: string
}

const SIRALAMALAR: { deger: Siralama; ad: string }[] = [
  { deger: 'tarih', ad: 'Belge tarihi (yeni → eski)' },
  { deger: 'eski', ad: 'Belge tarihi (eski → yeni)' },
  { deger: 'yukleme', ad: 'Son yüklenenler' },
  { deger: 'alaka', ad: 'En alakalı' },
]

export default async function BelgelerPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const k = await girisGerekli()
  const yonetici = k.rol === 'admin'
  const p = await searchParams
  const sirala = (SIRALAMALAR.find((s) => s.deger === p.sirala)?.deger ?? 'tarih') as Siralama

  const kategoriler = kategoriListesi()
  const kelimeler = anahtarKelimeListesi()
  const listeler = { kategori: kategoriler, anahtar: kelimeler }

  // Adresteki seçim: geçerli bir kimlik, "yok" ya da null
  const secim = (tur: EtiketTuru): number | 'yok' | null => {
    if (p[tur] === 'yok') return 'yok'
    return listeler[tur].find((x) => x.id === Number(p[tur]))?.id ?? null
  }
  const bolumler: MenuBolumu[] = [
    { tur: 'kategori', etiketler: kategoriler, aktif: secim('kategori'), bos: kategorisizBelgeSayisi() },
    { tur: 'anahtar', etiketler: kelimeler, aktif: secim('anahtar'), bos: anahtarKelimesizBelgeSayisi() },
  ]
  const aktifTur = bolumler.find((b) => b.aktif !== null)?.tur ?? null
  const aktifSecim = aktifTur ? secim(aktifTur) : null
  const aktif = aktifTur ? listeler[aktifTur].find((x) => x.id === aktifSecim) : undefined

  const sonuc = belgeAra({
    q: p.q,
    baslangic: p.tarih_baslangic,
    bitis: p.tarih_bitis,
    gonderen: p.gonderen,
    kategori: secim('kategori') ?? undefined,
    anahtar: secim('anahtar') ?? undefined,
    sirala,
    sayfa: Number(p.sayfa) || 1,
  })
  const gonderenler = gonderenListesi()
  const ist = istatistikler()

  const aramaFiltresiVar = !!(p.q || p.tarih_baslangic || p.tarih_bitis || p.gonderen)
  const aramaVar = sonuc.terimler.length > 0

  const url = (degisiklik: Record<string, string | undefined>) => {
    const u = new URLSearchParams()
    for (const [anahtar, v] of Object.entries({ ...p, ...degisiklik })) if (v) u.set(anahtar, v)
    const qs = u.toString()
    return `/belgeler${qs ? '?' + qs : ''}`
  }

  const satirlar: TabloSatiri[] = sonuc.belgeler.map((b) => {
    const konuEslesme = aramaVar ? kesitOlustur(b.konu, sonuc.terimler, 2000) : null
    return {
      id: b.id,
      tarih: b.tarih,
      sayi: b.sayi,
      konu: b.konu,
      gonderen: b.gonderen,
      dosyaVar: !!b.dosya_var,
      pdf: b.dosya_turu === 'application/pdf',
      kategoriIdleri: b.kategori_idleri,
      kelimeIdleri: b.kelime_idleri,
      konuParcalar: konuEslesme,
      kesit:
        aramaVar && !konuEslesme
          ? kesitOlustur(b.tam_metin, sonuc.terimler) ?? kesitOlustur(b.ilgi, sonuc.terimler)
          : null,
      href: `/belgeler/${b.id}${p.q ? `?vurgu=${encodeURIComponent(p.q)}` : ''}`,
    }
  })

  const baslik = aktif
    ? aktif.ad
    : aktifTur
      ? `${ETIKET_METIN[aktifTur].yok} Belgeler`
      : 'Tüm Belgeler'

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-8 flex gap-6">
      {/* Sol menü: kategoriler ve anahtar kelimeler */}
      <aside className="hidden lg:block w-60 flex-shrink-0">
        <div className="sticky top-24">
          <KategoriMenusu bolumler={bolumler} toplam={ist.toplam} yonetici={yonetici} q={p.q} />
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Küçük ekranlarda sol menünün yerine çipler */}
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-3 mb-3 -mx-1 px-1">
          <Link
            href="/belgeler"
            className={`whitespace-nowrap text-xs px-3 py-1.5 rounded-full border ${
              !aktifTur ? 'bg-marka-700 text-white border-marka-700' : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            Tümü
          </Link>
          {bolumler.flatMap((b) =>
            b.etiketler.map((e) => (
              <Link
                key={b.tur + e.id}
                href={etiketAdresi(b.tur, e.id)}
                className={`whitespace-nowrap text-xs px-3 py-1.5 rounded-full border flex items-center gap-1.5 ${
                  b.aktif === e.id ? 'bg-marka-700 text-white border-marka-700' : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${renk(e.renk).nokta}`} />
                {e.ad}
              </Link>
            ))
          )}
        </div>

        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              {aktif && <span className={`w-3.5 h-3.5 rounded-full flex-shrink-0 ${renk(aktif.renk).nokta}`} />}
              <span className="truncate">{baslik}</span>
              {aktif && yonetici && (
                <Link href={`/kategoriler#${aktifTur}`} className="text-slate-400 hover:text-marka-700" title="Düzenle">
                  <Pencil className="w-4 h-4" />
                </Link>
              )}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {aktifTur && <span>{ETIKET_METIN[aktifTur].cogul} · </span>}
              {aktif?.aciklama && <span>{aktif.aciklama} · </span>}
              {aramaFiltresiVar || aktifTur
                ? `${sonuc.toplam.toLocaleString('tr-TR')} belge${aramaFiltresiVar ? ' bulundu' : ''} · belge tarihine göre sıralı`
                : `Arşivde ${ist.toplam.toLocaleString('tr-TR')} belge · bu ay ${ist.buAy} yeni`}
            </p>
          </div>
          {yonetici && (
            <Link href="/belgeler/yukle" className="btn-primary flex-shrink-0">
              <Upload className="w-4 h-4" />
              Belge Yükle
            </Link>
          )}
        </div>

        {/* Arama + filtre */}
        <form method="GET" className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 mb-6">
          {p.kategori && <input type="hidden" name="kategori" value={p.kategori} />}
          {p.anahtar && <input type="hidden" name="anahtar" value={p.anahtar} />}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label className="label" htmlFor="q">
                <Search className="inline w-3.5 h-3.5 mr-1" />
                {aktif ? `"${aktif.ad}" içinde ara` : 'İçerikte Ara'}
              </label>
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={p.q}
                placeholder='Senato, Erasmus, 7592 sayılı kanun, "tam ifade"…'
                className="input"
                autoFocus={!aramaFiltresiVar && !aktifTur}
              />
            </div>
            <div className="md:col-span-3">
              <label className="label" htmlFor="gonderen">
                <Building2 className="inline w-3.5 h-3.5 mr-1" />
                Gönderen
              </label>
              <input
                id="gonderen"
                name="gonderen"
                list="gonderen-listesi"
                defaultValue={p.gonderen}
                placeholder="YÖK, Rektörlük…"
                className="input"
              />
              <datalist id="gonderen-listesi">
                {gonderenler.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="tarih_baslangic">
                <Calendar className="inline w-3.5 h-3.5 mr-1" />
                Başlangıç
              </label>
              <input id="tarih_baslangic" name="tarih_baslangic" type="date" defaultValue={p.tarih_baslangic} className="input" title="Belgenin kendi tarihine göre" />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="tarih_bitis">
                <Calendar className="inline w-3.5 h-3.5 mr-1" />
                Bitiş
              </label>
              <input id="tarih_bitis" name="tarih_bitis" type="date" defaultValue={p.tarih_bitis} className="input" title="Belgenin kendi tarihine göre" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <ArrowDownUp className="w-4 h-4 text-slate-400" />
              <label htmlFor="sirala">Sıralama:</label>
              <select id="sirala" name="sirala" defaultValue={sirala} className="input py-1.5 w-auto">
                {SIRALAMALAR.map((s) => (
                  <option key={s.deger} value={s.deger}>
                    {s.ad}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              {aramaFiltresiVar && (
                <Link
                  href={
                    p.kategori ? `/belgeler?kategori=${p.kategori}` : p.anahtar ? `/belgeler?anahtar=${p.anahtar}` : '/belgeler'
                  }
                  className="btn-secondary"
                >
                  Temizle
                </Link>
              )}
              <button type="submit" className="btn-primary px-6">
                <Search className="w-4 h-4" />
                Ara
              </button>
            </div>
          </div>
        </form>

        {sonuc.parcaEslesme && (
          <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl mb-4 text-sm">
            <Info className="w-4 h-4 flex-shrink-0" />
            Bu kelimelerle başlayan bir eşleşme bulunamadı; kelimelerin içinde geçtiği belgeler gösteriliyor.
          </div>
        )}

        {satirlar.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <FileText className="w-14 h-14 mx-auto mb-4 text-slate-200" />
            <p className="font-semibold text-slate-700">Belge bulunamadı</p>
            <p className="text-sm mt-1 max-w-md mx-auto">
              {aramaFiltresiVar
                ? 'Farklı kelimeler deneyin, tarih aralığını genişletin ya da filtreleri temizleyin.'
                : aktif
                  ? `Burada henüz belge yok.${
                      yonetici ? ' "Tüm Belgeler"de belgeleri işaretleyip üstteki çubuktan ekleyebilirsiniz.' : ''
                    }`
                  : aktifTur
                    ? `${ETIKET_METIN[aktifTur].yok} belge kalmamış.`
                    : 'Henüz hiç belge yüklenmemiş.'}
            </p>
            {!aramaFiltresiVar && !aktifTur && yonetici && (
              <Link href="/belgeler/yukle" className="btn-primary mt-4 inline-flex">
                <Upload className="w-4 h-4" />
                İlk Belgeyi Yükle
              </Link>
            )}
            {aktifTur && yonetici && (
              <Link href="/belgeler" className="btn-secondary mt-4 inline-flex">
                Tüm Belgelere Git
              </Link>
            )}
          </div>
        ) : (
          <BelgeTablosu
            satirlar={satirlar}
            kategoriler={kategoriler.map(({ id, ad, renk }) => ({ id, ad, renk }))}
            kelimeler={kelimeler.map(({ id, ad, renk }) => ({ id, ad, renk }))}
            yonetici={yonetici}
            aktifEtiket={aktif && aktifTur ? { tur: aktifTur, id: aktif.id } : null}
            altBilgi={
              sonuc.sayfaSayisi > 1 ? (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm">
                  <span className="text-slate-500">
                    Sayfa {sonuc.sayfa} / {sonuc.sayfaSayisi}
                  </span>
                  <div className="flex gap-2">
                    {sonuc.sayfa > 1 && (
                      <Link href={url({ sayfa: sonuc.sayfa - 1 > 1 ? String(sonuc.sayfa - 1) : undefined })} className="btn-secondary py-1.5">
                        <ChevronLeft className="w-4 h-4" /> Önceki
                      </Link>
                    )}
                    {sonuc.sayfa < sonuc.sayfaSayisi && (
                      <Link href={url({ sayfa: String(sonuc.sayfa + 1) })} className="btn-secondary py-1.5">
                        Sonraki <ChevronRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              ) : null
            }
          />
        )}
      </div>
    </div>
  )
}
