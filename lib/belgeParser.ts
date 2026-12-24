/**
 * Türkçe resmi yazı (YÖK, Rektörlük vb.) metninden üstveri alanlarını otomatik çıkarır.
 * Hem dijital PDF metni hem de Tesseract OCR çıktısı üzerinde çalışır; OCR'ın sık
 * yaptığı hatalara (Sayı → Sayi/Say1, ":" → ";" vb.) toleranslıdır.
 */

export interface AyristirilmisBelge {
  sayi: string
  tarih: string // YYYY-AA-GG veya ''
  konu: string
  gonderen: string
  dagitim: string
  ilgi: string
  ekler: string
}

const AYLAR: Record<string, number> = {
  ocak: 1, subat: 2, şubat: 2, mart: 3, nisan: 4, mayis: 5, mayıs: 5, haziran: 6,
  temmuz: 7, agustos: 8, ağustos: 8, eylul: 9, eylül: 9, ekim: 10, kasim: 11, kasım: 11,
  aralik: 12, aralık: 12,
}

// OCR'da etiketlerin ardından gelen ayraç: ":" bazen ";" ya da "." olarak okunur
const AY = '\\s*[:;.]\\s*'

export function belgeBilgileriniCikar(hamMetin: string): AyristirilmisBelge {
  const metin = hamMetin
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
  const satirlar = metin.split('\n').map((s) => s.trim())

  return {
    sayi: sayiCikar(metin),
    tarih: tarihCikar(metin, satirlar),
    konu: konuCikar(satirlar),
    gonderen: gonderenCikar(satirlar),
    dagitim: dagitimCikar(satirlar),
    ilgi: ilgiCikar(satirlar),
    ekler: eklerCikar(satirlar),
  }
}

// ── Yardımcılar ────────────────────────────────────────────────────

function gecerliTarih(g: number, a: number, y: number): string {
  if (y < 1950 || y > 2100 || a < 1 || a > 12 || g < 1 || g > 31) return ''
  const d = new Date(Date.UTC(y, a - 1, g))
  if (d.getUTCMonth() !== a - 1) return '' // 31 Şubat gibi
  return `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}`
}

function sayisalTarih(s: string): string {
  // Sayı numaraları içindeki "02.08-4122" gibi parçaları tarih sanmamak için
  // rakam sınırlarına bak ve satırdaki tüm adayları dene
  for (const m of s.matchAll(/(?<![\d.\-/])(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4})(?![\d.\-/]?\d)/g)) {
    const t = gecerliTarih(+m[1], +m[2], +m[3])
    if (t) return t
  }
  return ''
}

function yaziliTarih(s: string): string {
  const m = s.match(/(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})/)
  if (!m) return ''
  const ay = AYLAR[m[2].toLocaleLowerCase('tr-TR')]
  return ay ? gecerliTarih(+m[1], ay, +m[3]) : ''
}

/** Bir etiketin (Konu, İlgi...) değerini ve devam satırlarını toplar. */
function etiketDegeri(
  satirlar: string[],
  etiket: RegExp,
  durdur: RegExp,
  maksSatir: number,
  ayrac = ' '
): string {
  const bas = satirlar.findIndex((s) => etiket.test(s))
  if (bas === -1) return ''
  const parcalar = [satirlar[bas].replace(etiket, '').trim()]
  for (let i = bas + 1; i < Math.min(bas + 1 + maksSatir, satirlar.length); i++) {
    const s = satirlar[i]
    if (!s || durdur.test(s)) break
    parcalar.push(s)
  }
  return parcalar.filter(Boolean).join(ayrac).trim()
}

// ── Alanlar ────────────────────────────────────────────────────────

function sayiCikar(metin: string): string {
  // "Sayı : E-75850160-312-83925", OCR: "Sayi ; E- 75850160-312-83925"
  const m = metin.match(new RegExp(`Say[ıi1l]${AY}([A-ZÇĞİÖŞÜ]{0,3}\\s*-?\\s*\\d[\\dA-Za-z\\-./ ]{3,})`, 'i'))
  if (m) {
    return m[1]
      .split(/\s{2,}|\n/)[0]
      .replace(/\s*-\s*/g, '-')
      .replace(/\s+\d{1,2}[./]\d{1,2}[./]\d{4}.*$/, '') // Aynı satırdaki tarihi at
      .trim()
      .replace(/[.\-/]+$/, '')
  }
  // E-imza alt bilgisi: "Evrak Tarih ve Sayısı: 16.11.2026-544466"
  const e = metin.match(/Evrak\s+Tarih\s+ve\s+Say[ıi]s[ıi]\s*[:;]\s*\d{1,2}\.\d{1,2}\.\d{4}\s*-\s*(\S+)/i)
  return e ? e[1].trim() : ''
}

function tarihCikar(metin: string, satirlar: string[]): string {
  // 1) Açık etiket: "Tarih : 16.11.2026"
  const etiketli = metin.match(new RegExp(`(?:^|\\n|\\s)Tarih${AY}([^\\n]{6,25})`, 'i'))
  if (etiketli) {
    const t = sayisalTarih(etiketli[1]) || yaziliTarih(etiketli[1])
    if (t) return t
  }

  // 2) E-imza alt bilgisi
  const evrak = metin.match(/Evrak\s+Tarih\s+ve\s+Say[ıi]s[ıi]\s*[:;]\s*([\d./-]{8,10})/i)
  if (evrak) {
    const t = sayisalTarih(evrak[1])
    if (t) return t
  }

  // 3) Üst kısımda (ilk 25 satır) geçen ilk geçerli tarih — resmi yazılarda
  //    tarih sağ üstte, "Sayı" satırının hizasında yer alır
  // İlgi maddeleri ve mevzuat atıflarındaki tarihler belgenin tarihi değildir
  const atif = /kanun|yönetmelik|karar|tarihli|^[İI]lgi\s*[:;.]|^[a-zçğıöşü]\s*\)/i
  for (const s of satirlar.slice(0, 25)) {
    if (atif.test(s)) continue
    const t = sayisalTarih(s) || yaziliTarih(s)
    if (t) return t
  }

  // 4) İmza bloğu (son 15 satır)
  for (const s of satirlar.slice(-15)) {
    if (atif.test(s)) continue
    const t = sayisalTarih(s)
    if (t) return t
  }
  return ''
}

function konuCikar(satirlar: string[]): string {
  return etiketDegeri(
    satirlar,
    new RegExp(`^Konu${AY}`, 'i'),
    // Hitap satırı, başka bir etiket ya da gövde metni (uzun cümle) başlayınca dur
    /^(DA[ĞG]ITIM|[İI]lgi\s*[:;.]|Say[ıi1]\s*[:;.]|Say[ıi]n\b|Kurulumuz|Yükseköğretim Kurulu|.*(?:BAŞKANLIĞINA|REKTÖRLÜĞÜNE|MÜDÜRLÜĞÜNE|DEKANLIĞINA)$|.{80,}|.{30,}[.!?]$)/i,
    4
  )
}

function gonderenCikar(satirlar: string[]): string {
  // "T.C." satırından sonraki 1-3 satır genelde kurum + birim adıdır
  const tc = satirlar.findIndex((s, i) => i < 15 && /^T\s*\.?\s*C\s*\.?$/i.test(s))
  if (tc !== -1) {
    const kurum: string[] = []
    for (let i = tc + 1; i < Math.min(tc + 4, satirlar.length); i++) {
      const s = satirlar[i]
      if (!s) break
      if (/^(ACELE|GÜNLÜDÜR|GİZLİ|KİŞİYE ÖZEL|Say[ıi1]\s*[:;.]|Konu\s*[:;.]|\d{1,2}[./]\d{1,2}[./]\d{4}|.*Mah\b)/i.test(s)) break
      kurum.push(s)
    }
    if (kurum.length) return kurum.join(' - ')
  }

  // Alternatif: üst kısımda kurum ekiyle biten satırlar
  const kurumlar = satirlar
    .slice(0, 12)
    .filter((s) =>
      /(BAŞKANLIĞI|BAKANLIĞI|REKTÖRLÜĞÜ|MÜDÜRLÜĞÜ|ENSTİTÜSÜ|DEKANLIĞI|ÜNİVERSİTESİ|KURULU|SEKRETERLİĞİ)$/i.test(s)
    )
  return kurumlar.slice(0, 2).join(' - ')
}

function ilgiCikar(satirlar: string[]): string {
  const bas = satirlar.findIndex((s) => new RegExp(`^[İI]lgi${AY}`, 'i').test(s))
  if (bas === -1) return ''
  const parcalar = [satirlar[bas].replace(new RegExp(`^[İI]lgi${AY}`, 'i'), '').trim()]
  for (let i = bas + 1; i < Math.min(bas + 6, satirlar.length); i++) {
    const s = satirlar[i]
    if (!s || /^(Say[ıi1]\s*[:;.]|Konu\s*[:;.]|DA[ĞG]ITIM)/i.test(s)) break
    // "a)", "b)" gibi ilgi maddeleri devam eder; uzun cümle gövdeye geçildiğini gösterir
    if (!/^[a-zçğıöşü]\s*\)/i.test(s) && s.length > 60 && /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]/.test(s)) break
    parcalar.push(s)
  }
  return parcalar.filter(Boolean).join('\n').trim()
}

function dagitimCikar(satirlar: string[]): string {
  const idx = satirlar.findIndex((s) => /^Da[ğg][ıi]t[ıi]m\s*[:;.]?$/i.test(s))
  if (idx !== -1) {
    const yerler: string[] = []
    for (let i = idx + 1; i < Math.min(idx + 20, satirlar.length); i++) {
      const s = satirlar[i]
      if (!s) continue
      if (/^(Gereği|Bilgi)\s*[:;.]?$/i.test(s)) continue
      if (/^(T\.?C\.?$|Bu belge|Belge Doğrulama|Doğrulama|Adres|.*Mah\b|Telefon|Tel\s*[:;]|Faks|e-?Posta|KEP|Bilgi için|İnternet|Kep Adresi)/i.test(s)) break
      const temiz = s.replace(/^(Gereği|Bilgi)\s*[:;.]\s*/i, '').trim()
      // "Rektörlüğe, Dekanlığa" gibi virgüllü listeleri ayır
      for (const p of temiz.split(/\s*[,;]\s*/)) if (p.length > 1) yerler.push(p)
    }
    if (yerler.length) return Array.from(new Set(yerler)).join('\n')
  }
  if (satirlar.some((s) => /^DA[ĞG]ITIM YERLER[İI]NE$/i.test(s))) return 'Dağıtım Yerlerine'
  return ''
}

function eklerCikar(satirlar: string[]): string {
  return etiketDegeri(
    satirlar,
    new RegExp(`^Ek(?:ler|\\s*[-:])?${AY}`, 'i'),
    /^(Da[ğg][ıi]t[ıi]m|Bu belge|Doğrulama|Gereği|Bilgi\s*[:;.])/i,
    6,
    '\n'
  )
}
