/**
 * Türkçe metin yardımcıları — hem sunucuda (arama indeksi) hem tarayıcıda kullanılır.
 *
 * `katla()` metni aramaya uygun hale getirir: küçük harf + Türkçe karakterleri
 * ASCII karşılığına indirger (İ/I/ı → i, ş → s, ğ → g ...). Her karakter TEK
 * karaktere dönüştüğü için katlanmış metindeki konumlar orijinal metindekiyle
 * birebir aynıdır; bu sayede eşleşmeyi orijinal metin üzerinde vurgulayabiliriz.
 */

const HARITA: Record<string, string> = {
  İ: 'i', I: 'i', ı: 'i', î: 'i', Î: 'i',
  Ş: 's', ş: 's',
  Ğ: 'g', ğ: 'g',
  Ç: 'c', ç: 'c',
  Ö: 'o', ö: 'o',
  Ü: 'u', ü: 'u', û: 'u', Û: 'u',
  Â: 'a', â: 'a',
}

export function katla(metin: string): string {
  let sonuc = ''
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i]
    const h = HARITA[c]
    if (h) {
      sonuc += h
      continue
    }
    const k = c.toLowerCase()
    sonuc += k.length === 1 ? k : c
  }
  return sonuc
}

export interface AramaTerimi {
  /** Katlanmış, tek tek kelimeler (öbek ise birden fazla) */
  kelimeler: string[]
  /** Kullanıcı tırnak içinde yazdıysa tam öbek olarak aranır */
  obek: boolean
}

/** Arama kutusundaki ifadeyi terimlere ayırır. "tırnaklı ifade" öbek olarak kalır. */
export function aramayiAyristir(sorgu: string): AramaTerimi[] {
  const terimler: AramaTerimi[] = []
  const re = /"([^"]+)"|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(sorgu)) !== null) {
    const ham = m[1] ?? m[2]
    const kelimeler = katla(ham)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
    if (kelimeler.length === 0) continue
    terimler.push({ kelimeler, obek: m[1] !== undefined })
  }
  return terimler.slice(0, 12)
}

export interface Parca {
  metin: string
  vurgu: boolean
}

/** Metnin tamamını, terimlerin geçtiği tüm yerleri işaretleyerek parçalara böler. */
export function tumunuVurgula(metin: string, terimler: AramaTerimi[]): Parca[] {
  if (!metin || terimler.length === 0) return [{ metin, vurgu: false }]
  const katli = katla(metin)
  const igneler = terimler.flatMap((t) => (t.obek ? [t.kelimeler.join(' ')] : t.kelimeler))
  const isaret = new Uint8Array(metin.length)
  for (const igne of igneler) {
    if (!igne) continue
    let i = 0
    while ((i = katli.indexOf(igne, i)) !== -1) {
      isaret.fill(1, i, i + igne.length)
      i += igne.length
    }
  }
  const parcalar: Parca[] = []
  let bas = 0
  for (let i = 1; i <= metin.length; i++) {
    if (i === metin.length || isaret[i] !== isaret[bas]) {
      parcalar.push({ metin: metin.slice(bas, i), vurgu: isaret[bas] === 1 })
      bas = i
    }
  }
  return parcalar
}

/**
 * Metin içinde terimlerin geçtiği ilk yeri bulur, etrafından kısa bir kesit alır
 * ve eşleşen kısımları işaretler. Eşleşme yoksa null döner.
 */
export function kesitOlustur(
  metin: string | null | undefined,
  terimler: AramaTerimi[],
  uzunluk = 220
): Parca[] | null {
  if (!metin || terimler.length === 0) return null
  const katli = katla(metin)

  // Aranacak iğneler: öbekler bütün halde, diğerleri kelime kelime
  const igneler = terimler
    .flatMap((t) => (t.obek ? [t.kelimeler.join(' ')] : t.kelimeler))
    .filter((s) => s.length > 0)
  if (igneler.length === 0) return null

  // Tüm eşleşme aralıklarını topla
  const araliklar: [number, number][] = []
  for (const igne of igneler) {
    let baslangic = 0
    let idx: number
    while ((idx = katli.indexOf(igne, baslangic)) !== -1) {
      araliklar.push([idx, idx + igne.length])
      baslangic = idx + igne.length
      if (araliklar.length > 200) break
    }
  }
  if (araliklar.length === 0) return null
  araliklar.sort((a, b) => a[0] - b[0])

  // Kesit penceresi: ilk eşleşmeden biraz önce başla
  const ilk = araliklar[0][0]
  let bas = Math.max(0, ilk - Math.floor(uzunluk / 3))
  let son = Math.min(metin.length, bas + uzunluk)
  // Kelime ortasından başlamamak için boşluğa hizala
  if (bas > 0) {
    const bosluk = metin.indexOf(' ', bas)
    if (bosluk !== -1 && bosluk < ilk) bas = bosluk + 1
  }
  if (son < metin.length) {
    const bosluk = metin.lastIndexOf(' ', son)
    if (bosluk > ilk) son = bosluk
  }

  const parcalar: Parca[] = []
  if (bas > 0) parcalar.push({ metin: '… ', vurgu: false })
  let imlec = bas
  for (const [a, b] of araliklar) {
    if (b <= imlec || a >= son) continue
    const aa = Math.max(a, imlec)
    const bb = Math.min(b, son)
    if (aa > imlec) parcalar.push({ metin: metin.slice(imlec, aa), vurgu: false })
    parcalar.push({ metin: metin.slice(aa, bb), vurgu: true })
    imlec = bb
  }
  if (imlec < son) parcalar.push({ metin: metin.slice(imlec, son), vurgu: false })
  if (son < metin.length) parcalar.push({ metin: ' …', vurgu: false })

  // Satır sonlarını kesitte boşluğa çevir
  return parcalar.map((p) => ({ ...p, metin: p.metin.replace(/\s+/g, ' ') }))
}
