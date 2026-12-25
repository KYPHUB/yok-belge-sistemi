# Enstitü Belge Arşiv ve Akıllı Arama Sistemi

YÖK ve diğer kurumlardan gelen resmi yazıları tek bir dijital arşivde toplayan,
taranmış kâğıt belgeleri bile okuyup **içindeki her kelimeyi aranabilir** hale getiren
web tabanlı belge yönetim sistemi.

Tamamen **kurum içinde** çalışır: dış servis (Supabase, bulut vb.) yoktur, internet
bağlantısı gerekmez, lisans maliyeti yoktur. Tüm veri tek bir klasörde durur.

---

## Özellikler

- 📄 **PDF + JPG/PNG yükleme** (sürükle-bırak)
- 🔍 **Türkçe OCR** — tarayıcıda çalışır, belge dışarı gönderilmez, internet gerekmez
- 🗂️ **Dijital (e-imzalı) PDF** ise metin doğrudan ve hatasız okunur; karışık PDF'lerde yalnızca taranmış sayfalara OCR uygulanır
- ✨ **Otomatik alan doldurma** — Sayı, Tarih, Konu, Gönderen, İlgi, Ekler, Dağıtım (otomatik dolan alanlar işaretlenir)
- 👀 **Önizlemeli kontrol ekranı** — belge solda (yakınlaştır/döndür), alanlar sağda; kaydırırken önizleme sabit kalır
- 🔎 **İçerik bazlı akıllı arama**
  - "senato" → "senatosu", "senatonun" da bulunur (önek araması)
  - Türkçe karakter ve büyük/küçük harf duyarsız: "İLİŞKİLER" = "iliskiler"
  - `"hibe dağılımı"` gibi tırnaklı ifadeler tam öbek olarak aranır
  - Tam kelime bulunamazsa kelime içi parçalar da taranır ("rasmus" → "Erasmus")
  - Sonuçlarda eşleşmenin geçtiği metin kesiti vurgulanarak gösterilir
- 📅 **Belge tarihi esaslı** — sıralama ve tarih filtreleri belgenin kendi resmi tarihine göre; yükleme tarihi ayrıca saklanır
- 🏢 Gönderen kuruma göre filtre, 4 farklı sıralama, sayfalama
- ⚠️ **Mükerrer kontrolü** — aynı dosya ya da aynı sayılı belge tekrar yüklenince uyarır
- 🗂️ **Kategoriler** — "Erasmus", "Senato Kararları" gibi klasörler; sol menüden gezinme, belgeleri toplu olarak kategoriye atama, kategori içinde tarihe göre otomatik sıralama
- 🏷️ **Anahtar kelimeler** — kategorilerle aynı biçimde seçilir, eklenir ve süzülür; aramada da bulunur
- ➕ Doğrulama ekranından ve belge sayfasından **yeni kategori / anahtar kelime** anında oluşturma
- 🔐 **Kullanıcı adı + şifre ile giriş**, iki rol:
  - **Yönetici:** belge yükler, düzenler, siler; kategorileri ve kullanıcıları yönetir
  - **Kullanıcı:** belgeleri yalnızca görüntüler, arar ve indirir
- 🔒 **Güvenli, süreli indirme bağlantıları** (HMAC imzalı, varsayılan 1 saat)
- 🧾 **İşlem kaydı** — kim, ne zaman, hangi belgeyi yükledi/düzenledi/sildi
- 💾 Tek komutla **yedekleme**

---

## Teknoloji

| Katman | Teknoloji |
|---|---|
| Uygulama | Next.js 15 (App Router, TypeScript) |
| Veritabanı | **SQLite** (better-sqlite3, WAL modu) — ayrı sunucu kurulumu gerekmez |
| Tam metin arama | SQLite **FTS5** + Türkçe karakter katlama |
| Dosya depolama | Yerel disk (`veri/dosyalar/YYYY/AA/…`) |
| Oturum | Kendi oturum sistemi (scrypt şifre, httpOnly çerez) |
| OCR | Tesseract.js + Türkçe dil paketi (sunucudan yerel olarak sunulur) |
| PDF | pdfjs-dist |
| Stil | Tailwind CSS |

**Neden SQLite?** Bir enstitünün belge hacmi (on binlerce belge) için fazlasıyla hızlıdır,
kurulum/bakım gerektirmez, kayıtların tamamı tek dosyadadır ve arşiv tek komutla yedeklenir.

---

## Kurulum

### Kolay kurulum (Windows)

1. https://nodejs.org adresinden **LTS** sürümünü indirip kurun (**22 veya üzeri** olmalı).
2. Bu sayfanın üstündeki yeşil **Code → Download ZIP** düğmesiyle programı indirin ve ZIP'i kalıcı bir
   klasöre çıkarın (ör. `C:\BelgeArsivi`). ZIP'in içinden doğrudan çalıştırmayın.
3. Klasördeki **`Baslat.bat`** dosyasına çift tıklayın. İlk açılışta gerekli dosyaları indirip programı
   hazırlar; internet gerekir ve birkaç dakika sürebilir. Bitince tarayıcı kendiliğinden açılır.
   Windows "bilgisayarınızı korudu" uyarısı verirse *Ek bilgi → Yine de çalıştır* deyin.
4. **İlk Kurulum** ekranında yönetici kullanıcı adınızı ve şifrenizi belirleyin (hazır bir hesap yoktur).

Sonraki günlerde `Baslat.bat` dosyasına çift tıklamanız yeterlidir. Açılan siyah pencere programın
kendisidir: kullanırken kapatmayın, küçültün. Masaüstüne koymak için dosyaya sağ tıklayıp
*Gönder → Masaüstü (kısayol oluştur)* deyin.

### Komutla kurulum

Komutları `cmd` (Komut İstemi) penceresinde çalıştırın; PowerShell bazı bilgisayarlarda `npm` komutunu engeller.

```bat
git clone https://github.com/KYPHUB/yok-belge-sistemi.git
cd yok-belge-sistemi
npm ci --ignore-scripts
npm run build
npm start
```

`--ignore-scripts` gereklidir: veritabanı kütüphanesi hazır gelir, bu seçenek olmadan npm onu gereksiz yere
derlemeye çalışır ve Python ile Visual Studio araçları ister.

Sonra tarayıcıda **http://localhost:3000** adresini açın. Sistemde hiç kullanıcı yoksa **İlk Kurulum**
ekranı gelir: burada ilk yöneticinin **kullanıcı adını ve şifresini** belirlersiniz
(hazır/varsayılan bir hesap yoktur).

> Geliştirme sırasında `npm run dev` kullanılabilir.

### Veritabanını nasıl bağlarım?

**Bağlamanız gerekmez.** Ayrı bir veritabanı programı, adres ya da şifre yoktur. Sistem ilk açılışta
`veri\belge-arsivi.db` dosyasını kendisi oluşturur ve onu kullanır. GitHub'dan indirilen kod boş bir
arşivle başlar; belgeler ve veritabanı güvenlik nedeniyle GitHub'a yüklenmez.

**Mevcut arşivi başka bilgisayara taşımak için:**

1. Eski bilgisayarda `npm run yedekle` çalıştırın.
2. `yedekler\` altında oluşan tarihli klasörün **içindekileri** (gizli `.gizli-anahtar` dosyası dahil)
   yeni bilgisayardaki projenin `veri\` klasörüne kopyalayın. Yeni bilgisayarda sistem kapalı olmalı ve
   `veri\` klasörü boş olmalıdır.
3. `npm start` ile başlatın; belgeler, kullanıcılar ve şifreler aynen gelir.

**Birden fazla kişi aynı arşivi kullanacaksa** sistemi tek bilgisayara kurun; diğerleri kurulum yapmadan
aşağıdaki gibi tarayıcıdan bağlanır. Her bilgisayara ayrı kurarsanız arşivler birbirinden bağımsız olur.

### Ağdaki diğer bilgisayarlardan erişim

`npm start` sistemi tüm ağ arayüzlerinde (port 3000) yayınlar. Diğer personel
`http://SUNUCU-BILGISAYAR-ADI:3000` veya `http://192.168.x.x:3000` adresinden girer.
Windows Güvenlik Duvarı'nda 3000 numaralı porta izin vermeniz gerekebilir.

### Ayarlar (isteğe bağlı)

`.env.example` dosyasını `.env.local` olarak kopyalayıp düzenleyin. Hiçbiri zorunlu değildir:

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `VERI_DIZINI` | `./veri` | Veritabanı ve belgelerin tutulduğu klasör |
| `GIZLI_ANAHTAR` | otomatik | İmzalı bağlantı anahtarı (yoksa üretilip veri klasörüne yazılır) |
| `GUVENLI_CEREZ` | `false` | HTTPS ile yayınlıyorsanız `true` |
| `INDIRME_BAGLANTI_SURESI_SN` | `3600` | İndirme bağlantısı süresi |
| `OTURUM_SURESI_GUN` | `7` | Oturum süresi |
| `MAKS_DOSYA_MB` | `50` | En büyük dosya boyutu |

---

## Hazır deneme hesapları

```powershell
npm run hazir-hesaplar
```

| Rol | Kullanıcı adı | Şifre |
|---|---|---|
| Yönetici | `admin` | `admin123` |
| Kullanıcı | `kullanici` | `kullanici123` |

> ⚠️ Bu şifreler herkesçe bilinir; gerçek belgelerle kullanmaya başlamadan önce *Hesabım*
> sayfasından değiştirin.

## Kullanıcı yönetimi

- **Yeni kullanıcı:** Yönetim → Ad Soyad, Kullanıcı Adı, Şifre ve Rol girin → *Kullanıcıyı Ekle*.
  Kullanıcı adını ve şifreyi kişiye iletin; kişi giriş yapıp şifresini *Hesabım* sayfasından değiştirebilir.
- **Şifre unutma:** Yönetim'de kullanıcının yanındaki 🔑 ile yeni şifre belirleyin.
- **İşten ayrılan personel:** 🚫 ile devre dışı bırakın (belgeleri ve kayıtları korunur).
- **Yönetici şifresini unuttuysa** (sunucu bilgisayarında):

  ```powershell
  npm run sifre-sifirla -- kullaniciadi YeniSifre123 --admin
  ```

## Kategoriler ve anahtar kelimeler

İkisi eş düzeydedir ve her ekranda aynı biçimde çalışır. Bir belgeye istenen sayıda
kategori ve anahtar kelime verilebilir.

1. **Oluşturma:** Üst menüden *Kategoriler* sayfasında ad, açıklama ve renk girip *Oluştur* deyin; ya da
   belge yükleme, düzenleme ve belge sayfalarındaki *+ Yeni kategori* / *+ Yeni anahtar kelime* ile
   ekrandan ayrılmadan ekleyin.
2. **Belgeye verme:**
   - **Yüklerken, düzenlerken veya belge sayfasında:** üzerine tıklayınca seçilir, tekrar tıklayınca kalkar.
     Adı belgenin metninde geçenler "Belgede geçiyor" diye önerilir.
     Yüklemedeki seçimler art arda yüklemelerde korunur.
   - **Toplu:** Belgeler listesinde kutucukları işaretleyin, üstteki çubuktan seçip *Ekle* deyin.
3. **Gezinme:** Belgeler sayfasının sol menüsünden seçince o belgeler belge tarihine göre
   (yeniden eskiye) listelenir; arama ve filtreler seçimin içinde de çalışır.
4. Silinen kategori ya da anahtar kelime belgeleri silmez.

---

## Yedekleme

```powershell
npm run yedekle
```

`yedekler\YYYY-AA-GG_SS-DD\` klasörüne veritabanının tutarlı bir kopyası ve tüm belge
dosyaları yazılır (sistem çalışırken de güvenlidir). Farklı bir diske almak için:

```powershell
npm run yedekle -- E:\ArsivYedek
```

**Otomatik gece yedeği:** Windows *Görev Zamanlayıcı* → Temel Görev Oluştur → Günlük →
Program: `npm.cmd`, Bağımsız değişkenler: `run yedekle -- E:\ArsivYedek`,
Başlangıç konumu: `D:\yok-belge-sistemi`.

**Geri yükleme:** Sistemi durdurun, yedek klasörünün içeriğini `veri\` klasörüne kopyalayın, yeniden başlatın.

---

## Belge yükleme akışı

```
1. Belge Yükle → dosyayı sürükleyin (JPG / PNG / PDF)
2. Dijital PDF ise metin doğrudan, taranmışsa Türkçe OCR ile okunur (bilgisayarınızda)
3. Sayı, Tarih, Konu, Gönderen, İlgi, Ekler, Dağıtım otomatik doldurulur
4. Önizlemeye bakarak kontrol edin, gerekirse düzeltin → Kaydet (Ctrl+S)
5. Dosya arşive, bilgiler veritabanına, metin arama indeksine yazılır
```

---

## Dizin yapısı

```
app/
  giris/, kurulum/                   → Giriş ve ilk kurulum
  belgeler/                          → Liste + arama
  belgeler/yukle/                    → Yükleme + OCR + önizlemeli kontrol ekranı
  belgeler/[id]/, [id]/duzenle/      → Detay ve düzenleme
  admin/                             → Kullanıcılar ve işlem kayıtları
  kategoriler/                       → Kategori yönetimi
  hesap/                             → Profil ve şifre değiştirme
  api/belgeler/                      → Yükleme ve indirme yönlendirmesi
  api/dosya/[id]/                    → İmzalı dosya sunumu
components/                          → Arayüz bileşenleri (BelgeOnizleme vb.)
lib/
  belgeParser.ts                     → Resmi yazıdan alan çıkarma
  metin.ts                           → Türkçe arama yardımcıları
  server/                            → Veritabanı, oturum, belge ve kullanıcı işlemleri
scripts/                             → Yedekleme, şifre sıfırlama, testler
veri/                                → (otomatik oluşur) veritabanı + yüklenen belgeler
```

## Test

```powershell
npm run test:ayristirici
```

Alan çıkarma ve arama yardımcılarının testlerini çalıştırır.
