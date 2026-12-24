/**
 * Alan ayrıştırıcısı ve arama yardımcıları için hızlı testler.
 * Çalıştırma: npm run test:ayristirici
 */
import assert from 'node:assert/strict'
import { belgeBilgileriniCikar } from '../lib/belgeParser.ts'
import { katla, aramayiAyristir, kesitOlustur, tumunuVurgula } from '../lib/metin.ts'

let gecen = 0
function test(ad: string, fn: () => void) {
  try {
    fn()
    gecen++
    console.log('  ✓', ad)
  } catch (e) {
    console.error('  ✗', ad)
    throw e
  }
}

// Dijital PDF'ten gelen tipik YÖK yazısı
const yok = `T.C.
YÜKSEKÖĞRETİM KURULU BAŞKANLIĞI
Eğitim-Öğretim Dairesi Başkanlığı
Sayı : E-75850160-104.01.01-283925 16.11.2026
Konu : 7592 Sayılı Kanun Kapsamında
Yapılacak İşlemler
DAĞITIM YERLERİNE
İlgi : a) 12.10.2026 tarihli ve 7592 sayılı Kanun.
b) Başkanlığımızın 01.11.2026 tarihli yazısı.
Bilindiği üzere, 7592 sayılı Kanun ile Yükseköğretim Kanununda yapılan değişiklikler doğrultusunda üniversitelerin senatosu tarafından alınacak kararlar hakkında açıklama yapılması gerekmektedir.
Bilgilerinizi ve gereğini rica ederim.
Prof. Dr. Ad SOYAD
Başkan Vekili
Ek: Uygulama Esasları (3 Sayfa)
Dağıtım:
Gereği:
Tüm Üniversitelere
Bilgi:
Milli Eğitim Bakanlığına, Maliye Bakanlığına
Bu belge güvenli elektronik imza ile imzalanmıştır.
Evrak Tarih ve Sayısı: 16.11.2026-283925`

test('YÖK yazısı: sayı', () => {
  assert.equal(belgeBilgileriniCikar(yok).sayi, 'E-75850160-104.01.01-283925')
})
test('YÖK yazısı: tarih (sayı satırındaki tarih, ilgideki tarihler değil)', () => {
  assert.equal(belgeBilgileriniCikar(yok).tarih, '2026-11-16')
})
test('YÖK yazısı: çok satırlı konu', () => {
  assert.equal(belgeBilgileriniCikar(yok).konu, '7592 Sayılı Kanun Kapsamında Yapılacak İşlemler')
})
test('YÖK yazısı: gönderen', () => {
  assert.equal(
    belgeBilgileriniCikar(yok).gonderen,
    'YÜKSEKÖĞRETİM KURULU BAŞKANLIĞI - Eğitim-Öğretim Dairesi Başkanlığı'
  )
})
test('YÖK yazısı: ilgi maddeleri', () => {
  const ilgi = belgeBilgileriniCikar(yok).ilgi
  assert.match(ilgi, /^a\) 12\.10\.2026/)
  assert.match(ilgi, /b\) Başkanlığımızın/)
  assert.doesNotMatch(ilgi, /Bilindiği/)
})
test('YÖK yazısı: ekler', () => {
  assert.equal(belgeBilgileriniCikar(yok).ekler, 'Uygulama Esasları (3 Sayfa)')
})
test('YÖK yazısı: dağıtım listesi (virgülle ayrılmış dahil)', () => {
  assert.deepEqual(belgeBilgileriniCikar(yok).dagitim.split('\n'), [
    'Tüm Üniversitelere',
    'Milli Eğitim Bakanlığına',
    'Maliye Bakanlığına',
  ])
})

// OCR çıktısı: tipik okuma hataları
const ocr = `T.C.
ANKARA ÜNİVERSİTESİ
Rektörlüğü
Sayi ; E- 12345678-302.99-55
Tarih: 3 Mart 2026
Konu; Erasmus+ Personel Hareketliliği
SOSYAL BİLİMLER ENSTİTÜSÜ MÜDÜRLÜĞÜNE
Üniversitemiz senatosunun kararı uyarınca...`

test('OCR: "Sayi ;" ve boşluklu numara', () => {
  assert.equal(belgeBilgileriniCikar(ocr).sayi, 'E-12345678-302.99-55')
})
test('OCR: yazıyla tarih', () => {
  assert.equal(belgeBilgileriniCikar(ocr).tarih, '2026-03-03')
})
test('OCR: "Konu;" ve hitap satırında durma', () => {
  assert.equal(belgeBilgileriniCikar(ocr).konu, 'Erasmus+ Personel Hareketliliği')
})
test('OCR: sayı numarasındaki "02.08-4122" tarih sanılmaz, ilgideki tarih seçilmez', () => {
  const t = `T.C.
YÜKSEKÖĞRETİM KURULU BAŞKANLIĞI
Sayı : E-75850160-302.08-412233                24.10.2026
Konu : Erasmus+ Programı Hibe Dağılımı
İlgi : 15.09.2026 tarihli ve 2547 sayılı Kanun.
Bilgilerinizi rica ederim.`
  const b = belgeBilgileriniCikar(t)
  assert.equal(b.tarih, '2026-10-24')
  assert.equal(b.sayi, 'E-75850160-302.08-412233')
})
test('Konu, boş satır olmadan başlayan gövde metnini almaz', () => {
  const t = `Konu : Lisansüstü Eğitim Yönetmeliği Değişikliği
Senato tarafından kabul edilen yönetmelik değişikliği ekte sunulmuştur. Üniversite senatosunun kararları bu doğrultuda güncellenmelidir.`
  assert.equal(belgeBilgileriniCikar(t).konu, 'Lisansüstü Eğitim Yönetmeliği Değişikliği')
})
test('Geçersiz tarih reddedilir', () => {
  assert.equal(belgeBilgileriniCikar('Tarih: 31.02.2026').tarih, '')
})
test('Boş metin çökmez', () => {
  const b = belgeBilgileriniCikar('')
  assert.equal(b.konu, '')
  assert.equal(b.tarih, '')
})

// Arama yardımcıları
test('katla: Türkçe karakterler ve uzunluk korunur', () => {
  const s = 'İSTANBUL Şişli ığdır ÇÖĞÜ'
  assert.equal(katla(s), 'istanbul sisli igdir cogu')
  assert.equal(katla(s).length, s.length)
})
test('aramayiAyristir: tırnaklı öbek ve kelimeler', () => {
  const t = aramayiAyristir('"7592 sayılı" Senato')
  assert.deepEqual(t, [
    { kelimeler: ['7592', 'sayili'], obek: true },
    { kelimeler: ['senato'], obek: false },
  ])
})
test('kesitOlustur: "senato" araması "senatosu" geçen yeri vurgular', () => {
  const k = kesitOlustur(yok, aramayiAyristir('senato'))!
  const vurgulu = k.filter((p) => p.vurgu).map((p) => p.metin)
  assert.deepEqual(vurgulu, ['senato'])
  assert.ok(k.map((p) => p.metin).join('').includes('senatosu'))
})
test('tumunuVurgula: büyük/küçük harf ve Türkçe karakter duyarsız', () => {
  const p = tumunuVurgula('ERASMUS ve Erasmus ile erasmus', aramayiAyristir('erasmus'))
  assert.equal(p.filter((x) => x.vurgu).length, 3)
  assert.equal(p.map((x) => x.metin).join(''), 'ERASMUS ve Erasmus ile erasmus')
})

console.log(`\n${gecen} test geçti.`)
