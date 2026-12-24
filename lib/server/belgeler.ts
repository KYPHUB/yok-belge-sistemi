import 'server-only'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { db, simdi } from './db'
import { DOSYA_DIZINI } from './ayarlar'
import { katla, aramayiAyristir, type AramaTerimi } from '../metin'
import type { AnahtarKelime, Belge, Kategori } from '../tipler'

// SQLite içinde Türkçe katlama fonksiyonu (filtrelerde kullanılır)
let fonksiyonEklendi = false
function vt() {
  const d = db()
  if (!fonksiyonEklendi) {
    d.function('katla', { deterministic: true }, (s: unknown) =>
      typeof s === 'string' ? katla(s) : s
    )
    fonksiyonEklendi = true
  }
  return d
}

// ── Okuma ──────────────────────────────────────────────────────────

type HamBelge = Omit<Belge, 'dagitim' | 'kategori_idleri' | 'kelime_idleri'> & { dagitim: string }

function donustur(h: HamBelge): Belge {
  let dagitim: string[] = []
  try {
    const p = JSON.parse(h.dagitim)
    if (Array.isArray(p)) dagitim = p.filter((x) => typeof x === 'string')
  } catch {}
  return { ...h, dagitim, kategori_idleri: belgeninKategorileri(h.id), kelime_idleri: belgeninKelimeleri(h.id) }
}

export function belgeGetir(id: number): Belge | null {
  const h = vt()
    .prepare(
      `SELECT b.*, y.ad_soyad AS yukleyen_adi_ad, y.kullanici_adi AS yukleyen_email,
              g.ad_soyad AS guncelleyen_adi_ad, g.kullanici_adi AS guncelleyen_email
         FROM belgeler b
         LEFT JOIN kullanicilar y ON y.id = b.yukleyen_id
         LEFT JOIN kullanicilar g ON g.id = b.guncelleyen_id
        WHERE b.id = ?`
    )
    .get(id) as
    | (HamBelge & {
        yukleyen_adi_ad: string | null
        yukleyen_email: string | null
        guncelleyen_adi_ad: string | null
        guncelleyen_email: string | null
      })
    | undefined
  if (!h) return null
  return donustur({
    ...h,
    yukleyen_adi: h.yukleyen_adi_ad || h.yukleyen_email,
    guncelleyen_adi: h.guncelleyen_adi_ad || h.guncelleyen_email,
  })
}

// ── Arama ──────────────────────────────────────────────────────────

export type Siralama = 'tarih' | 'eski' | 'yukleme' | 'alaka'

export interface AramaParametreleri {
  q?: string
  baslangic?: string
  bitis?: string
  gonderen?: string
  /** Kategori kimliği ya da "yok" (kategorisiz belgeler) */
  kategori?: number | 'yok'
  /** Anahtar kelime kimliği ya da "yok" (anahtar kelimesiz belgeler) */
  anahtar?: number | 'yok'
  sirala?: Siralama
  sayfa?: number
  sayfaBoyutu?: number
}

export interface BelgeOzeti {
  id: number
  sayi: string | null
  tarih: string | null
  konu: string
  gonderen: string | null
  ilgi: string | null
  tam_metin: string | null
  dosya_var: number
  dosya_turu: string | null
  yukleme_tarihi: string
  kategori_idleri: number[]
  kelime_idleri: number[]
}

export interface AramaSonucu {
  belgeler: BelgeOzeti[]
  toplam: number
  sayfa: number
  sayfaSayisi: number
  terimler: AramaTerimi[]
  /** Tam kelime bulunamadı, kelime içi (parça) eşleşmeler gösteriliyor */
  parcaEslesme: boolean
}

const TARIH_RE = /^\d{4}-\d{2}-\d{2}$/

function ftsIfadesi(terimler: AramaTerimi[]): string {
  // Her terim önek olarak aranır: "senato" → senato, senatosu, senatonun ...
  return terimler.map((t) => `"${t.kelimeler.join(' ')}"*`).join(' AND ')
}

const FTS_BIRLESIK = `(f.konu || ' ' || f.sayi || ' ' || f.gonderen || ' ' || f.dagitim || ' ' || f.ilgi || ' ' || f.ekler || ' ' || f.tam_metin || ' ' || f.anahtar)`

export function belgeAra(p: AramaParametreleri): AramaSonucu {
  const d = vt()
  const terimler = aramayiAyristir(p.q?.trim() ?? '')
  const sayfaBoyutu = p.sayfaBoyutu ?? 25
  const sayfa = Math.max(1, Math.floor(p.sayfa ?? 1))

  const filtreler: string[] = []
  const filtreParam: unknown[] = []
  if (p.baslangic && TARIH_RE.test(p.baslangic)) {
    filtreler.push('b.tarih >= ?')
    filtreParam.push(p.baslangic)
  }
  if (p.bitis && TARIH_RE.test(p.bitis)) {
    filtreler.push('b.tarih <= ?')
    filtreParam.push(p.bitis)
  }
  if (p.gonderen?.trim()) {
    filtreler.push(`katla(b.gonderen) LIKE ?`)
    filtreParam.push(`%${katla(p.gonderen.trim()).replace(/[%_]/g, '')}%`)
  }
  if (p.kategori === 'yok') {
    filtreler.push('NOT EXISTS (SELECT 1 FROM belge_kategorileri bk WHERE bk.belge_id = b.id)')
  } else if (typeof p.kategori === 'number' && Number.isInteger(p.kategori)) {
    filtreler.push('EXISTS (SELECT 1 FROM belge_kategorileri bk WHERE bk.belge_id = b.id AND bk.kategori_id = ?)')
    filtreParam.push(p.kategori)
  }
  if (p.anahtar === 'yok') {
    filtreler.push('NOT EXISTS (SELECT 1 FROM belge_anahtar_kelimeleri ba WHERE ba.belge_id = b.id)')
  } else if (typeof p.anahtar === 'number' && Number.isInteger(p.anahtar)) {
    filtreler.push('EXISTS (SELECT 1 FROM belge_anahtar_kelimeleri ba WHERE ba.belge_id = b.id AND ba.kelime_id = ?)')
    filtreParam.push(p.anahtar)
  }

  const calistir = (kip: 'fts' | 'parca' | 'yok') => {
    const kosullar = [...filtreler]
    const param = [...filtreParam]
    let birlesim = ''
    if (kip === 'fts') {
      birlesim = 'JOIN belgeler_fts f ON f.rowid = b.id'
      kosullar.unshift('belgeler_fts MATCH ?')
      param.unshift(ftsIfadesi(terimler))
    } else if (kip === 'parca') {
      birlesim = 'JOIN belgeler_fts f ON f.rowid = b.id'
      for (const t of terimler)
        for (const k of t.kelimeler) {
          kosullar.push(`${FTS_BIRLESIK} LIKE ?`)
          param.push(`%${k}%`)
        }
    }
    const where = kosullar.length ? 'WHERE ' + kosullar.join(' AND ') : ''

    let siralama: string
    switch (p.sirala) {
      case 'eski':
        siralama = 'b.tarih IS NULL, b.tarih ASC, b.yukleme_tarihi ASC'
        break
      case 'yukleme':
        siralama = 'b.yukleme_tarihi DESC'
        break
      case 'alaka':
        siralama =
          kip === 'fts'
            ? 'bm25(belgeler_fts, 10.0, 6.0, 3.0, 1.0, 2.0, 1.0, 1.0, 8.0), b.tarih DESC'
            : 'b.tarih IS NULL, b.tarih DESC, b.yukleme_tarihi DESC'
        break
      default:
        // Varsayılan: belgenin kendi tarihine göre yeniden eskiye
        siralama = 'b.tarih IS NULL, b.tarih DESC, b.yukleme_tarihi DESC'
    }

    const toplam = (
      d.prepare(`SELECT COUNT(*) AS n FROM belgeler b ${birlesim} ${where}`).get(...param) as {
        n: number
      }
    ).n

    const belgeler = d
      .prepare(
        `SELECT b.id, b.sayi, b.tarih, b.konu, b.gonderen, b.ilgi,
                ${terimler.length ? 'b.tam_metin' : 'NULL AS tam_metin'},
                (b.dosya_yolu IS NOT NULL) AS dosya_var, b.dosya_turu, b.yukleme_tarihi,
                (SELECT group_concat(bk.kategori_id) FROM belge_kategorileri bk WHERE bk.belge_id = b.id) AS kategori_idleri,
                (SELECT group_concat(ba.kelime_id) FROM belge_anahtar_kelimeleri ba WHERE ba.belge_id = b.id) AS kelime_idleri
           FROM belgeler b ${birlesim} ${where}
          ORDER BY ${siralama}
          LIMIT ? OFFSET ?`
      )
      .all(...param, sayfaBoyutu, (sayfa - 1) * sayfaBoyutu)
      .map((r) => {
        const h = r as Omit<BelgeOzeti, 'kategori_idleri' | 'kelime_idleri'> & {
          kategori_idleri: string | null
          kelime_idleri: string | null
        }
        const ayir = (s: string | null) => (s ? s.split(',').map(Number) : [])
        return { ...h, kategori_idleri: ayir(h.kategori_idleri), kelime_idleri: ayir(h.kelime_idleri) }
      }) as BelgeOzeti[]

    return { toplam, belgeler }
  }

  let sonuc: { toplam: number; belgeler: BelgeOzeti[] }
  let parcaEslesme = false
  if (terimler.length === 0) {
    sonuc = calistir('yok')
  } else {
    sonuc = calistir('fts')
    if (sonuc.toplam === 0) {
      sonuc = calistir('parca')
      parcaEslesme = sonuc.toplam > 0
    }
  }

  return {
    ...sonuc,
    sayfa,
    sayfaSayisi: Math.max(1, Math.ceil(sonuc.toplam / sayfaBoyutu)),
    terimler,
    parcaEslesme,
  }
}

export function gonderenListesi(): string[] {
  return (
    vt()
      .prepare(
        `SELECT gonderen, COUNT(*) n FROM belgeler
          WHERE gonderen IS NOT NULL AND gonderen <> ''
          GROUP BY gonderen ORDER BY n DESC LIMIT 100`
      )
      .all() as { gonderen: string }[]
  ).map((r) => r.gonderen)
}

export function istatistikler() {
  const d = vt()
  const ayBasi = new Date()
  ayBasi.setDate(1)
  ayBasi.setHours(0, 0, 0, 0)
  return {
    toplam: (d.prepare('SELECT COUNT(*) n FROM belgeler').get() as { n: number }).n,
    buAy: (
      d.prepare('SELECT COUNT(*) n FROM belgeler WHERE yukleme_tarihi >= ?').get(
        ayBasi.toISOString()
      ) as { n: number }
    ).n,
  }
}

// ── Yazma ──────────────────────────────────────────────────────────

export interface BelgeGirdisi {
  sayi: string | null
  tarih: string | null
  konu: string
  gonderen: string | null
  dagitim: string[]
  ilgi: string | null
  ekler: string | null
  tam_metin: string | null
  kategoriler: number[]
  /** undefined ise belgenin mevcut anahtar kelimelerine dokunulmaz */
  kelimeler?: number[]
}

/** Formdan gelen ham değerleri temizler/doğrular. Hata varsa mesaj döner. */
export function girdiyiDogrula(ham: Record<string, unknown>): BelgeGirdisi | string {
  const s = (k: string, maks: number) => {
    const v = ham[k]
    if (typeof v !== 'string') return null
    const t = v.trim()
    return t ? t.slice(0, maks) : null
  }
  const konu = s('konu', 1000)
  if (!konu) return 'Konu alanı zorunludur.'
  const tarih = s('tarih', 10)
  if (tarih) {
    if (!TARIH_RE.test(tarih)) return 'Belge tarihi geçersiz.'
    const t = new Date(tarih + 'T00:00:00Z')
    if (isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== tarih)
      return 'Belge tarihi geçersiz.'
  }
  const dagitimHam = ham.dagitim
  const dagitim = (
    Array.isArray(dagitimHam) ? dagitimHam : typeof dagitimHam === 'string' ? dagitimHam.split('\n') : []
  )
    .map((x) => String(x).trim())
    .filter(Boolean)
    .slice(0, 100)
    .map((x) => x.slice(0, 300))

  return {
    sayi: s('sayi', 200),
    tarih,
    konu,
    gonderen: s('gonderen', 500),
    dagitim,
    ilgi: s('ilgi', 4000),
    ekler: s('ekler', 4000),
    tam_metin: s('tam_metin', 2_000_000),
    kategoriler: kategoriIdleriniAyikla(ham.kategoriler),
    kelimeler: ham.kelimeler === undefined ? undefined : kategoriIdleriniAyikla(ham.kelimeler),
  }
}

function ftsYaz(id: number, g: BelgeGirdisi) {
  const d = vt()
  d.prepare('DELETE FROM belgeler_fts WHERE rowid = ?').run(id)
  d.prepare(
    `INSERT INTO belgeler_fts (rowid, konu, sayi, gonderen, dagitim, ilgi, ekler, tam_metin, anahtar)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    katla(g.konu),
    katla(g.sayi ?? ''),
    katla(g.gonderen ?? ''),
    katla(g.dagitim.join(' \n ')),
    katla(g.ilgi ?? ''),
    katla(g.ekler ?? ''),
    katla(g.tam_metin ?? ''),
    anahtarMetni(id)
  )
}

export interface DosyaBilgisi {
  yol: string
  ad: string
  tur: string
  boyut: number
  ozet: string
}

export function belgeEkle(g: BelgeGirdisi, dosya: DosyaBilgisi | null, kullaniciId: number): number {
  const d = vt()
  return d.transaction(() => {
    const r = d
      .prepare(
        `INSERT INTO belgeler (sayi, tarih, konu, gonderen, dagitim, ilgi, ekler, tam_metin,
                               dosya_yolu, dosya_adi, dosya_turu, dosya_boyutu, dosya_ozeti, yukleyen_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        g.sayi,
        g.tarih,
        g.konu,
        g.gonderen,
        JSON.stringify(g.dagitim),
        g.ilgi,
        g.ekler,
        g.tam_metin,
        dosya?.yol ?? null,
        dosya?.ad ?? null,
        dosya?.tur ?? null,
        dosya?.boyut ?? null,
        dosya?.ozet ?? null,
        kullaniciId
      )
    const id = Number(r.lastInsertRowid)
    ftsYaz(id, g)
    belgeKategorileriniAyarla(id, g.kategoriler)
    if (g.kelimeler) belgeKelimeleriniAyarla(id, g.kelimeler)
    return id
  })()
}

export function belgeGuncelle(id: number, g: BelgeGirdisi, kullaniciId: number) {
  const d = vt()
  d.transaction(() => {
    d.prepare(
      `UPDATE belgeler SET sayi = ?, tarih = ?, konu = ?, gonderen = ?, dagitim = ?, ilgi = ?,
              ekler = ?, tam_metin = ?, guncelleme_tarihi = ?, guncelleyen_id = ?
        WHERE id = ?`
    ).run(
      g.sayi,
      g.tarih,
      g.konu,
      g.gonderen,
      JSON.stringify(g.dagitim),
      g.ilgi,
      g.ekler,
      g.tam_metin,
      simdi(),
      kullaniciId,
      id
    )
    ftsYaz(id, g)
    belgeKategorileriniAyarla(id, g.kategoriler)
    if (g.kelimeler) belgeKelimeleriniAyarla(id, g.kelimeler)
  })()
}

export function belgeSil(id: number): { dosya_yolu: string | null; konu: string } | null {
  const d = vt()
  return d.transaction(() => {
    const b = d.prepare('SELECT dosya_yolu, konu FROM belgeler WHERE id = ?').get(id) as
      | { dosya_yolu: string | null; konu: string }
      | undefined
    if (!b) return null
    d.prepare('DELETE FROM belgeler_fts WHERE rowid = ?').run(id)
    d.prepare('DELETE FROM belgeler WHERE id = ?').run(id)
    return b
  })()
}

/** Aynı dosya ya da aynı sayılı belge daha önce yüklenmiş mi? */
export function mukerrerBul(
  ozet: string | null,
  sayi: string | null
): { tur: 'dosya' | 'sayi'; id: number; konu: string } | null {
  const d = vt()
  if (ozet) {
    const r = d.prepare('SELECT id, konu FROM belgeler WHERE dosya_ozeti = ? LIMIT 1').get(ozet) as
      | { id: number; konu: string }
      | undefined
    if (r) return { tur: 'dosya', ...r }
  }
  if (sayi && sayi.length >= 4) {
    const r = d
      .prepare('SELECT id, konu FROM belgeler WHERE sayi = ? COLLATE NOCASE LIMIT 1')
      .get(sayi) as { id: number; konu: string } | undefined
    if (r) return { tur: 'sayi', ...r }
  }
  return null
}

// ── Dosya deposu ───────────────────────────────────────────────────

export const IZINLI_TURLER: Record<string, { uzanti: string; imza: (b: Buffer) => boolean }> = {
  'application/pdf': { uzanti: 'pdf', imza: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  'image/png': {
    uzanti: 'png',
    imza: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  'image/jpeg': { uzanti: 'jpg', imza: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
}

export function dosyaTurunuBelirle(icerik: Buffer): string | null {
  for (const [tur, t] of Object.entries(IZINLI_TURLER)) if (t.imza(icerik)) return tur
  return null
}

export function dosyaYolunuCoz(goreli: string): string {
  const tam = path.resolve(DOSYA_DIZINI, goreli)
  if (!tam.startsWith(path.resolve(DOSYA_DIZINI) + path.sep)) throw new Error('Geçersiz dosya yolu')
  return tam
}

export function dosyaKaydet(icerik: Buffer, tur: string, orijinalAd: string): DosyaBilgisi {
  const simdiT = new Date()
  const klasor = `${simdiT.getFullYear()}/${String(simdiT.getMonth() + 1).padStart(2, '0')}`
  const goreli = `${klasor}/${crypto.randomUUID()}.${IZINLI_TURLER[tur].uzanti}`
  const tam = dosyaYolunuCoz(goreli)
  fs.mkdirSync(path.dirname(tam), { recursive: true })
  fs.writeFileSync(tam, icerik, { flag: 'wx' })
  return {
    yol: goreli,
    ad: path.basename(orijinalAd).slice(0, 255),
    tur,
    boyut: icerik.length,
    ozet: dosyaOzeti(icerik),
  }
}

export function dosyaOzeti(icerik: Buffer): string {
  return crypto.createHash('sha256').update(icerik).digest('hex')
}

export function dosyaSil(goreli: string | null) {
  if (!goreli) return
  try {
    fs.unlinkSync(dosyaYolunuCoz(goreli))
  } catch {}
}

// ── Kategoriler (manuel sınıflandırma) ─────────────────────────────

export const KATEGORI_RENKLERI = ['mavi', 'yesil', 'mor', 'turuncu', 'kirmizi', 'sari', 'turkuaz', 'gri'] as const

function kategoriIdleriniAyikla(ham: unknown): number[] {
  const dizi = Array.isArray(ham) ? ham : typeof ham === 'string' && ham ? ham.split(',') : []
  return Array.from(new Set(dizi.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))).slice(0, 50)
}

function belgeninKategorileri(belgeId: number): number[] {
  return (
    vt().prepare('SELECT kategori_id FROM belge_kategorileri WHERE belge_id = ?').all(belgeId) as {
      kategori_id: number
    }[]
  ).map((r) => r.kategori_id)
}

/** Belgenin kategorilerini verilen listeyle değiştirir (var olmayan kimlikler yok sayılır). */
export function belgeKategorileriniAyarla(belgeId: number, kategoriIdleri: number[]) {
  const d = vt()
  d.transaction(() => {
    d.prepare('DELETE FROM belge_kategorileri WHERE belge_id = ?').run(belgeId)
    const ekle = d.prepare(
      'INSERT OR IGNORE INTO belge_kategorileri (belge_id, kategori_id) SELECT ?, id FROM kategoriler WHERE id = ?'
    )
    for (const k of kategoriIdleri) ekle.run(belgeId, k)
  })()
}

export function kategoriListesi(): Kategori[] {
  return vt()
    .prepare(
      `SELECT k.id, k.ad, k.renk, k.aciklama,
              (SELECT COUNT(*) FROM belge_kategorileri bk WHERE bk.kategori_id = k.id) AS belge_sayisi
         FROM kategoriler k
        ORDER BY k.ad COLLATE NOCASE`
    )
    .all() as Kategori[]
}

export function kategorisizBelgeSayisi(): number {
  return (
    vt()
      .prepare(
        'SELECT COUNT(*) n FROM belgeler b WHERE NOT EXISTS (SELECT 1 FROM belge_kategorileri bk WHERE bk.belge_id = b.id)'
      )
      .get() as { n: number }
  ).n
}

export function kategoriGetir(id: number): Kategori | null {
  return (
    (vt()
      .prepare(
        `SELECT k.id, k.ad, k.renk, k.aciklama,
                (SELECT COUNT(*) FROM belge_kategorileri bk WHERE bk.kategori_id = k.id) AS belge_sayisi
           FROM kategoriler k WHERE k.id = ?`
      )
      .get(id) as Kategori | undefined) ?? null
  )
}

/** Aynı adda (büyük/küçük harf ve Türkçe karakter farkı gözetmeden) kategori var mı? */
export function kategoriBul(ad: string, haricId = 0): Kategori | null {
  const hedef = katla(ad.trim())
  return kategoriListesi().find((k) => k.id !== haricId && katla(k.ad) === hedef) ?? null
}

export function kategoriEkle(ad: string, renk: string, aciklama: string | null, kullaniciId: number): number {
  const r = vt()
    .prepare('INSERT INTO kategoriler (ad, renk, aciklama, olusturan_id) VALUES (?, ?, ?, ?)')
    .run(ad.trim(), renk, aciklama, kullaniciId)
  return Number(r.lastInsertRowid)
}

export function kategoriGuncelle(id: number, ad: string, renk: string, aciklama: string | null) {
  vt().prepare('UPDATE kategoriler SET ad = ?, renk = ?, aciklama = ? WHERE id = ?').run(ad.trim(), renk, aciklama, id)
}

/** Kategoriyi siler; belgeler silinmez, yalnızca bu kategoriden çıkar. */
export function kategoriSil(id: number) {
  vt().prepare('DELETE FROM kategoriler WHERE id = ?').run(id)
}

export function topluKategoriIslemi(belgeIdleri: number[], kategoriId: number, islem: 'ekle' | 'cikar'): number {
  const d = vt()
  return d.transaction(() => {
    let n = 0
    const sorgu =
      islem === 'ekle'
        ? d.prepare(
            'INSERT OR IGNORE INTO belge_kategorileri (belge_id, kategori_id) SELECT id, ? FROM belgeler WHERE id = ?'
          )
        : d.prepare('DELETE FROM belge_kategorileri WHERE kategori_id = ? AND belge_id = ?')
    for (const b of belgeIdleri) n += sorgu.run(kategoriId, b).changes
    return n
  })()
}

// ── Anahtar kelimeler (etiketler) ──────────────────────────────────

function belgeninKelimeleri(belgeId: number): number[] {
  return (
    vt()
      .prepare(
        `SELECT ba.kelime_id FROM belge_anahtar_kelimeleri ba
           JOIN anahtar_kelimeler a ON a.id = ba.kelime_id
          WHERE ba.belge_id = ? ORDER BY a.ad COLLATE NOCASE`
      )
      .all(belgeId) as { kelime_id: number }[]
  ).map((r) => r.kelime_id)
}

/** Belgenin anahtar kelimelerinin arama indeksine yazılacak (katlanmış) metni. */
function anahtarMetni(belgeId: number): string {
  const r = vt()
    .prepare(
      `SELECT group_concat(a.ad, ' ; ') AS m FROM belge_anahtar_kelimeleri ba
         JOIN anahtar_kelimeler a ON a.id = ba.kelime_id WHERE ba.belge_id = ?`
    )
    .get(belgeId) as { m: string | null }
  return katla(r.m ?? '')
}

function anahtarIndeksiniGuncelle(belgeIdleri: number[]) {
  const s = vt().prepare('UPDATE belgeler_fts SET anahtar = ? WHERE rowid = ?')
  for (const id of belgeIdleri) s.run(anahtarMetni(id), id)
}

/** Belgenin anahtar kelimelerini verilen listeyle değiştirir. */
export function belgeKelimeleriniAyarla(belgeId: number, kelimeIdleri: number[]) {
  const d = vt()
  d.transaction(() => {
    d.prepare('DELETE FROM belge_anahtar_kelimeleri WHERE belge_id = ?').run(belgeId)
    const ekle = d.prepare(
      'INSERT OR IGNORE INTO belge_anahtar_kelimeleri (belge_id, kelime_id) SELECT ?, id FROM anahtar_kelimeler WHERE id = ?'
    )
    for (const k of kelimeIdleri) ekle.run(belgeId, k)
    anahtarIndeksiniGuncelle([belgeId])
  })()
}

export function anahtarKelimeListesi(): AnahtarKelime[] {
  return vt()
    .prepare(
      `SELECT a.id, a.ad, a.renk, a.aciklama,
              (SELECT COUNT(*) FROM belge_anahtar_kelimeleri ba WHERE ba.kelime_id = a.id) AS belge_sayisi
         FROM anahtar_kelimeler a
        ORDER BY a.ad COLLATE NOCASE`
    )
    .all() as AnahtarKelime[]
}

export function anahtarKelimesizBelgeSayisi(): number {
  return (
    vt()
      .prepare(
        'SELECT COUNT(*) n FROM belgeler b WHERE NOT EXISTS (SELECT 1 FROM belge_anahtar_kelimeleri ba WHERE ba.belge_id = b.id)'
      )
      .get() as { n: number }
  ).n
}

export function anahtarKelimeGetir(id: number): AnahtarKelime | null {
  return (
    (vt()
      .prepare(
        `SELECT a.id, a.ad, a.renk, a.aciklama,
                (SELECT COUNT(*) FROM belge_anahtar_kelimeleri ba WHERE ba.kelime_id = a.id) AS belge_sayisi
           FROM anahtar_kelimeler a WHERE a.id = ?`
      )
      .get(id) as AnahtarKelime | undefined) ?? null
  )
}

/** Aynı adda (büyük/küçük harf ve Türkçe karakter farkı gözetmeden) anahtar kelime var mı? */
export function anahtarKelimeBul(ad: string, haricId = 0): AnahtarKelime | null {
  const hedef = katla(ad.trim())
  return anahtarKelimeListesi().find((k) => k.id !== haricId && katla(k.ad) === hedef) ?? null
}

export function anahtarKelimeEkle(ad: string, renk: string, aciklama: string | null, kullaniciId: number): number {
  const r = vt()
    .prepare('INSERT INTO anahtar_kelimeler (ad, renk, aciklama, olusturan_id) VALUES (?, ?, ?, ?)')
    .run(ad.trim(), renk, aciklama, kullaniciId)
  return Number(r.lastInsertRowid)
}

export function anahtarKelimeGuncelle(id: number, ad: string, renk: string, aciklama: string | null) {
  const d = vt()
  d.transaction(() => {
    d.prepare('UPDATE anahtar_kelimeler SET ad = ?, renk = ?, aciklama = ? WHERE id = ?').run(ad.trim(), renk, aciklama, id)
    const belgeler = (
      d.prepare('SELECT belge_id FROM belge_anahtar_kelimeleri WHERE kelime_id = ?').all(id) as { belge_id: number }[]
    ).map((r) => r.belge_id)
    anahtarIndeksiniGuncelle(belgeler)
  })()
}

/** Anahtar kelimeyi siler; belgeler silinmez, yalnızca bu etiketten arınır. */
export function anahtarKelimeSil(id: number) {
  const d = vt()
  d.transaction(() => {
    const belgeler = (
      d.prepare('SELECT belge_id FROM belge_anahtar_kelimeleri WHERE kelime_id = ?').all(id) as { belge_id: number }[]
    ).map((r) => r.belge_id)
    d.prepare('DELETE FROM anahtar_kelimeler WHERE id = ?').run(id)
    anahtarIndeksiniGuncelle(belgeler)
  })()
}

export function topluAnahtarKelimeIslemi(belgeIdleri: number[], kelimeId: number, islem: 'ekle' | 'cikar'): number {
  const d = vt()
  return d.transaction(() => {
    let n = 0
    const sorgu =
      islem === 'ekle'
        ? d.prepare(
            'INSERT OR IGNORE INTO belge_anahtar_kelimeleri (belge_id, kelime_id) SELECT id, ? FROM belgeler WHERE id = ?'
          )
        : d.prepare('DELETE FROM belge_anahtar_kelimeleri WHERE kelime_id = ? AND belge_id = ?')
    for (const b of belgeIdleri) n += sorgu.run(kelimeId, b).changes
    anahtarIndeksiniGuncelle(belgeIdleri)
    return n
  })()
}
