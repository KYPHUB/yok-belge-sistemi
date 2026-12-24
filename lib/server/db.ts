import 'server-only'
import Database from 'better-sqlite3'
import { VERITABANI_YOLU } from './ayarlar'

/**
 * Yerel SQLite veritabanı. Ayrı bir sunucu kurulumu gerektirmez; tüm veri
 * tek bir dosyada (veri/belge-arsivi.db) tutulur. WAL modu sayesinde aynı anda
 * birden çok personelin okuma/yazma yapması sorunsuzdur.
 *
 * Şema sürümü PRAGMA user_version ile takip edilir; yeni bir değişiklik
 * gerektiğinde GOCLER dizisine eklemek yeterlidir.
 */

const GOCLER: string[] = [
  // ── Sürüm 1: ilk şema ──────────────────────────────────────────
  `
  CREATE TABLE kullanicilar (
    id               INTEGER PRIMARY KEY,
    email            TEXT NOT NULL UNIQUE COLLATE NOCASE,
    ad_soyad         TEXT,
    rol              TEXT NOT NULL DEFAULT 'kullanici' CHECK (rol IN ('admin', 'kullanici')),
    sifre_hash       TEXT,
    aktif            INTEGER NOT NULL DEFAULT 1,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    son_giris        TEXT
  );

  CREATE TABLE oturumlar (
    token_hash       TEXT PRIMARY KEY,
    kullanici_id     INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    bitis            TEXT NOT NULL
  );
  CREATE INDEX oturumlar_kullanici_idx ON oturumlar (kullanici_id);

  -- Davet ve şifre sıfırlama bağlantıları
  CREATE TABLE davetler (
    token_hash       TEXT PRIMARY KEY,
    tur              TEXT NOT NULL CHECK (tur IN ('davet', 'sifre')),
    email            TEXT NOT NULL COLLATE NOCASE,
    rol              TEXT NOT NULL DEFAULT 'kullanici',
    kullanici_id     INTEGER REFERENCES kullanicilar(id) ON DELETE CASCADE,
    olusturan_id     INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    bitis            TEXT NOT NULL,
    kullanildi       INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE belgeler (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    sayi              TEXT,
    tarih             TEXT,            -- Belgenin kendi resmi tarihi (YYYY-AA-GG)
    konu              TEXT NOT NULL,
    gonderen          TEXT,
    dagitim           TEXT NOT NULL DEFAULT '[]',  -- JSON dizi
    ilgi              TEXT,
    ekler             TEXT,
    tam_metin         TEXT,            -- OCR / PDF'ten çıkarılan içerik
    dosya_yolu        TEXT,            -- veri/dosyalar altındaki göreli yol
    dosya_adi         TEXT,            -- Orijinal dosya adı
    dosya_turu        TEXT,
    dosya_boyutu      INTEGER,
    dosya_ozeti       TEXT,            -- SHA-256, mükerrer yükleme kontrolü için
    yukleme_tarihi    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    yukleyen_id       INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
    guncelleme_tarihi TEXT,
    guncelleyen_id    INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL
  );
  CREATE INDEX belgeler_tarih_idx   ON belgeler (tarih DESC);
  CREATE INDEX belgeler_yukleme_idx ON belgeler (yukleme_tarihi DESC);
  CREATE INDEX belgeler_ozet_idx    ON belgeler (dosya_ozeti);
  CREATE INDEX belgeler_sayi_idx    ON belgeler (sayi COLLATE NOCASE);

  -- Tam metin arama indeksi. İçerik Türkçe-katlanmış (ı→i, ş→s ...) olarak
  -- saklanır; rowid = belgeler.id
  CREATE VIRTUAL TABLE belgeler_fts USING fts5(
    konu, sayi, gonderen, dagitim, ilgi, ekler, tam_metin,
    tokenize = 'unicode61 remove_diacritics 2'
  );

  CREATE TABLE islem_kayitlari (
    id           INTEGER PRIMARY KEY,
    tarih        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    kullanici_id INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
    islem        TEXT NOT NULL,
    belge_id     INTEGER,
    aciklama     TEXT
  );
  CREATE INDEX islem_kayitlari_tarih_idx ON islem_kayitlari (tarih DESC);
  `,

  // ── Sürüm 2: e-posta yerine kullanıcı adı + manuel kategoriler ────
  `
  CREATE TABLE kullanicilar_yeni (
    id               INTEGER PRIMARY KEY,
    kullanici_adi    TEXT NOT NULL UNIQUE COLLATE NOCASE,
    ad_soyad         TEXT,
    rol              TEXT NOT NULL DEFAULT 'kullanici' CHECK (rol IN ('admin', 'kullanici')),
    sifre_hash       TEXT,
    aktif            INTEGER NOT NULL DEFAULT 1,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    son_giris        TEXT
  );
  -- Mevcut hesaplar: kullanıcı adı = e-postanın @ öncesi (çakışırsa sonuna id eklenir)
  INSERT INTO kullanicilar_yeni (id, kullanici_adi, ad_soyad, rol, sifre_hash, aktif, olusturma_tarihi, son_giris)
  SELECT k.id,
         CASE WHEN instr(k.email, '@') > 0 THEN substr(k.email, 1, instr(k.email, '@') - 1) ELSE k.email END
           || CASE WHEN EXISTS (
                SELECT 1 FROM kullanicilar k2
                 WHERE k2.id < k.id
                   AND lower(CASE WHEN instr(k2.email, '@') > 0 THEN substr(k2.email, 1, instr(k2.email, '@') - 1) ELSE k2.email END)
                     = lower(CASE WHEN instr(k.email, '@') > 0 THEN substr(k.email, 1, instr(k.email, '@') - 1) ELSE k.email END)
              ) THEN k.id ELSE '' END,
         k.ad_soyad, k.rol, k.sifre_hash, k.aktif, k.olusturma_tarihi, k.son_giris
    FROM kullanicilar k;
  DROP TABLE davetler;
  DROP TABLE kullanicilar;
  ALTER TABLE kullanicilar_yeni RENAME TO kullanicilar;

  CREATE TABLE kategoriler (
    id               INTEGER PRIMARY KEY,
    ad               TEXT NOT NULL UNIQUE COLLATE NOCASE,
    renk             TEXT NOT NULL DEFAULT 'mavi',
    aciklama         TEXT,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    olusturan_id     INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL
  );

  -- Bir belge birden fazla kategoride olabilir (ör. hem "Erasmus" hem "Senato")
  CREATE TABLE belge_kategorileri (
    belge_id     INTEGER NOT NULL REFERENCES belgeler(id) ON DELETE CASCADE,
    kategori_id  INTEGER NOT NULL REFERENCES kategoriler(id) ON DELETE CASCADE,
    ekleme_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (belge_id, kategori_id)
  );
  CREATE INDEX belge_kategorileri_kategori_idx ON belge_kategorileri (kategori_id);
  `,

  // ── Sürüm 3: anahtar kelimeler ────────────────────────────────────
  `
  CREATE TABLE anahtar_kelimeler (
    id               INTEGER PRIMARY KEY,
    ad               TEXT NOT NULL UNIQUE COLLATE NOCASE,
    olusturma_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    olusturan_id     INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL
  );

  CREATE TABLE belge_anahtar_kelimeleri (
    belge_id      INTEGER NOT NULL REFERENCES belgeler(id) ON DELETE CASCADE,
    kelime_id     INTEGER NOT NULL REFERENCES anahtar_kelimeler(id) ON DELETE CASCADE,
    ekleme_tarihi TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (belge_id, kelime_id)
  );
  CREATE INDEX belge_anahtar_kelimeleri_kelime_idx ON belge_anahtar_kelimeleri (kelime_id);

  -- Arama indeksine anahtar kelimeler sütunu eklenir (FTS5'te sütun eklenemediği
  -- için tablo yeniden kurulur; mevcut içerik aynen taşınır)
  CREATE VIRTUAL TABLE belgeler_fts_yeni USING fts5(
    konu, sayi, gonderen, dagitim, ilgi, ekler, tam_metin, anahtar,
    tokenize = 'unicode61 remove_diacritics 2'
  );
  INSERT INTO belgeler_fts_yeni (rowid, konu, sayi, gonderen, dagitim, ilgi, ekler, tam_metin, anahtar)
  SELECT rowid, konu, sayi, gonderen, dagitim, ilgi, ekler, tam_metin, '' FROM belgeler_fts;
  DROP TABLE belgeler_fts;
  ALTER TABLE belgeler_fts_yeni RENAME TO belgeler_fts;
  `,

  // ── Sürüm 4: anahtar kelimeler kategorilerle eş düzeyde (renk + açıklama) ──
  `
  ALTER TABLE anahtar_kelimeler ADD COLUMN renk TEXT NOT NULL DEFAULT 'mavi';
  ALTER TABLE anahtar_kelimeler ADD COLUMN aciklama TEXT;
  UPDATE anahtar_kelimeler SET renk = CASE (id - 1) % 8
    WHEN 0 THEN 'mavi' WHEN 1 THEN 'yesil' WHEN 2 THEN 'mor' WHEN 3 THEN 'turuncu'
    WHEN 4 THEN 'kirmizi' WHEN 5 THEN 'sari' WHEN 6 THEN 'turkuaz' ELSE 'gri' END;
  `,
]

function olustur(): Database.Database {
  const db = new Database(VERITABANI_YOLU)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.pragma('synchronous = NORMAL')

  // Göçler tablo yeniden oluşturabildiği için yabancı anahtar denetimi geçici
  // olarak kapatılır, sonunda bütünlük kontrolü yapılıp tekrar açılır.
  const surum = db.pragma('user_version', { simple: true }) as number
  if (surum < GOCLER.length) {
    db.pragma('foreign_keys = OFF')
    for (let i = surum; i < GOCLER.length; i++) {
      db.transaction(() => {
        db.exec(GOCLER[i])
        const hatalar = db.pragma('foreign_key_check') as unknown[]
        if (hatalar.length) throw new Error(`Veritabanı göçü ${i + 1} bütünlük hatası`)
        db.pragma(`user_version = ${i + 1}`)
      })()
    }
  }
  db.pragma('foreign_keys = ON')
  return db
}

// Geliştirme modunda sıcak yeniden yüklemede bağlantı çoğalmasın diye global'de tut
const g = globalThis as unknown as { __belgeDb?: Database.Database; __belgeDbSurum?: number }

export function db(): Database.Database {
  // Kod güncellenip yeni göç eklendiyse açık bağlantı yenilenir (geliştirme modu)
  if (!g.__belgeDb || (g.__belgeDbSurum ?? 0) < GOCLER.length) {
    g.__belgeDb = olustur()
    g.__belgeDbSurum = GOCLER.length
  }
  return g.__belgeDb
}

export function simdi(): string {
  return new Date().toISOString()
}

export function islemKaydet(
  kullaniciId: number | null,
  islem: string,
  belgeId: number | null = null,
  aciklama: string | null = null
) {
  db()
    .prepare(
      'INSERT INTO islem_kayitlari (kullanici_id, islem, belge_id, aciklama) VALUES (?, ?, ?, ?)'
    )
    .run(kullaniciId, islem, belgeId, aciklama)
}
