# BiletBul — REST API Dokümantasyonu

Bu doküman, **BiletBul** projesinin `server.js` üzerinde tanımlanan tüm REST API endpoint'lerini, HTTP metotlarını, yetkilendirme gereksinimlerini, örnek istek gövdelerini ve olası durum kodlarını içerir.

- **Temel Adres (Base URL):** `http://localhost:3000`
- **Veri Formatı:** `application/json`
- **Oturum Mekanizması:** `express-session` (`httpOnly: true`, `sameSite: 'lax'`)

---

## 1. Oturum, Kayıt, Giriş ve Şifre Sıfırlama

### `GET /api/oturum-bilgisi`
Aktif oturumdaki kullanıcı bilgisini ve rolünü döndürür.
- **Yetki:** Herkese açık
- **Başarılı Yanıt (`200`):**
  ```json
  { "loggedIn": true, "rol": "YOLCU", "role": "YOLCU", "user": { ... } }
  ```
  Oturum yoksa: `{ "loggedIn": false }`

### `POST /api/register`
Yeni yolcu/üye kaydı oluşturur. Şifre `bcryptjs` ile hash'lenerek `Yolcu` tablosuna yazılır.
- **Yetki:** Herkese açık
- **Request Body:**
  ```json
  {
    "tc_no": "12345678901",
    "ad": "Elif",
    "soy_ad": "Yılmaz",
    "cinsiyet": "K",
    "telefon": "05551234567",
    "e_mail": "elif@ornek.com",
    "sifre": "gizlisifre"
  }
  ```
- **Durum Kodları:** `200` (Başarılı), `400` (Eksik alan veya mevcut TC/e-posta), `500` (Sunucu/DB hatası)

### `POST /api/login`
Rol bazlı giriş yapar ve sunucu tarafında oturum başlatır. `loginType` verilmezse e-posta `@biletbul.com` ile bitiyorsa `firma`, aksi halde `yolcu` olarak algılanır.
- **Yetki:** Herkese açık
- **Request Body:**
  ```json
  {
    "email": "ornek@biletbul.com",
    "password": "sifre",
    "loginType": "firma",
    "rememberMe": true
  }
  ```
- **Durum Kodları:** `200` (`rol` ve `redirect` alanlarıyla), `400` (Eksik alan veya `@biletbul.com` zorunluluğu), `401` (Hatalı e-posta/şifre), `500` (Sunucu hatası)

### `POST /api/sifre-sifirla-dogrula`
İki aşamalı şifre sıfırlamanın 1. adımıdır. Yolcu için `email`, `tcNo`, `telefon`; firma yetkilisi için `email` (`@biletbul.com`), `adSoyad`, `firmaAdi` bilgilerini doğrular ve 5 dakika geçerli 6 haneli kod üretir.
- **Durum Kodları:** `200` (`demoCode` ile), `400` (Eksik alan), `404` (Kayıt eşleşmedi), `500` (DB hatası)

### `POST /api/sifre-sifirla-tamamla`
İki aşamalı şifre sıfırlamanın 2. adımıdır. 6 haneli kodu doğrular ve yeni şifreyi `bcrypt` hash olarak günceller.
- **Request Body:** `{ "kod": "123456", "yeniSifre": "yeni1234" }`
- **Durum Kodları:** `200`, `400` (Oturum yok, süre doldu, hatalı kod veya kısa şifre), `500`

### `POST /api/logout`
Aktif oturumu `req.session.destroy()` ile sonlandırır.
- **Başarılı Yanıt (`200`):** `{ "success": true }`

---

## 2. Sefer, Koltuk, Kupon ve Bilet İşlemleri

### `GET /api/seferler`
`UygunSeferleriListele` saklı yordamını çağırarak uygun seferleri döndürür.
- **Query Parametreleri:** `kalkis`, `varis`, `tarih` (Örn: `/api/seferler?kalkis=Ankara&varis=İstanbul&tarih=2026-06-15`)
- **Durum Kodları:** `200`, `400` (Eksik parametre), `500`

### `GET /api/koltuklar/:seferId`
Seferin temel bilgilerini (firma, plaka, kapasite, fiyat) ve henüz iade edilmemiş dolu koltuk numaraları ile yolcu cinsiyetlerini döndürür.
- **Durum Kodları:** `200`, `400` (Geçersiz `seferId`), `404` (Sefer bulunamadı), `500`

### `POST /api/kupon-dogrula`
Kupon kodunun aktiflik, son kullanma tarihi, kullanım limiti, minimum tutar ve minimum koltuk kurallarını denetler.
- **Request Body:** `{ "kuponKodu": "HOSGELDIN50", "toplamTutar": 600, "koltukSayisi": 1 }`
- **Durum Kodları:** `200` (`indirim_tutari` ve `yeni_toplam` ile), `400` (Kural ihlali), `404` (Geçersiz kupon), `500`

### `POST /api/satin-al`
Üye TC ve şifre doğrulamasından sonra seçilen her koltuk için `SP_BiletSatinAl` prosedürünü çalıştırır. Kupon geçerliyse `kullanilan_adet` değerini artırır.
- **Request Body:**
  ```json
  {
    "tcNo": "12345678901",
    "ad": "Elif",
    "soyad": "Yılmaz",
    "sifre": "gizlisifre",
    "kartNo": "4543...",
    "skt": "12/29",
    "cvc": "123",
    "seferId": 501,
    "koltuklar": [{ "num": 4, "gender": "female" }],
    "kuponKodu": "HOSGELDIN50"
  }
  ```
- **Durum Kodları:** `200` (`pnrs` dizisi ile), `400` (Eksik veri), `401` (Hatalı TC/şifre), `404` (Sefer bulunamadı), `500`

### `GET /api/sorgula` ve `POST /api/sorgula`
PNR kodu ve iletişim bilgisi (telefon veya e-posta) ile bilet detayını getirir. Parametreler `req.query` veya `req.body` üzerinden gönderilebilir.
- **Parametreler:** `pnr` (veya `pnrKodu`/`bilet_id`), `iletisim` (veya `email`/`telefon`)
- **Durum Kodları:** `200`, `400`, `404` (Bilet bulunamadı), `500`

### `POST /api/biletlerim`
E-posta ve şifre doğrulaması ile üyenin geçmiş ve aktif biletlerini listeler.
- **Request Body:** `{ "email": "elif@ornek.com", "sifre": "gizlisifre" }`
- **Durum Kodları:** `200`, `400`, `401`, `500`

### `GET /api/biletlerim`
Aktif `YOLCU` oturumuna ait bilet geçmişini listeler.
- **Yetki:** `YOLCU` oturumu
- **Durum Kodları:** `200`, `401`, `500`

### `POST /api/iade-et`
`SP_BiletIade` saklı yordamını çalıştırarak bilet iadesini başlatır ve koltuğu boşa çıkarır.
- **Request Body:** `{ "bilet_id": 1001 }`
- **Durum Kodları:** `200`, `400`, `500`

---

## 3. Firma Yetkilisi Paneli (`/api/firma/...`)
*Tüm uçlar `firmaYetkilisiKontrol` middleware'i ile korunur. Yetkisiz istekler `403 Forbidden` döner.*

| Metot | Endpoint | Açıklama | Durum Kodları |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/firma/panel-verileri` | Giriş yapan firmanın otobüs, sefer ve satılan koltuk sayılarını getirir. | `200`, `403`, `500` |
| `POST` | `/api/firma/otobus-ekle` | Filoya yeni otobüs ekler (`plaka`, `kapasite`). | `200`, `400`, `403`, `500` |
| `DELETE` | `/api/firma/otobus/:otobusId` | Bağlı sefer yoksa otobüsü siler. | `200`, `400`, `403`, `404` |
| `POST` | `/api/firma/sefer-ekle` | Firmaya ait otobüs için yeni sefer oluşturur (`otobus_id`, `kalkis_sehri`, `varis_sehri`, `sefer_tarihi`, `kalkis_saati`, `varis_saati`, `fiyat`). | `200`, `400`, `403`, `500` |
| `DELETE` | `/api/firma/sefer/:seferId` | Satılmış bilet yoksa seferi siler. | `200`, `400`, `403`, `404` |
| `GET` | `/api/firma/sefer/:seferId/yolcular` | Belirli bir seferdeki yolcu, koltuk, PNR ve bilet durum listesini döndürür. | `200`, `403`, `500` |

---

## 4. Sistem Yöneticisi Paneli (`/api/admin/...`)
*Tüm uçlar `adminKontrol` middleware'i ile korunur. Yetkisiz istekler `403 Forbidden` döner.*

| Metot | Endpoint | Açıklama | Durum Kodları |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/veriler` | Firmalar, üyeler ve kuponların tam listesini getirir. | `200`, `403`, `500` |
| `POST` | `/api/admin/firma-ekle` | `sql.Transaction` içinde yeni firma ve `@biletbul.com` yetkili hesabı oluşturur. | `200`, `400`, `403`, `500` |
| `DELETE` | `/api/admin/firma/:firmaId` | `sql.Transaction` içinde firma yetkilisini ve firmayı siler (bağlı otobüs/sefer yoksa). | `200`, `400`, `403` |
| `POST` | `/api/admin/uye-ekle` | Yeni yolcu üyesi ekler (şifre `bcrypt` ile hash'lenir). | `200`, `400`, `403` |
| `DELETE` | `/api/admin/uye/:tcNo` | TC kimlik numarasına göre üyeyi siler (bilet kaydı yoksa). | `200`, `400`, `403` |
| `POST` | `/api/admin/kupon-ekle` | Yeni indirim kuponu yayınlar (`kupon_kodu`, `indirim_tipi`, `indirim_degeri`, `son_kullanma_tarihi` vb.). | `200`, `400`, `403` |
| `PATCH` | `/api/admin/kupon/:kuponId/durum` | Kuponun `aktif_mi` durumunu (`1` ↔ `0`) tersine çevirir. | `200`, `403`, `500` |
| `DELETE` | `/api/admin/kupon/:kuponId` | Kupon kaydını siler. | `200`, `403`, `500` |

---

## 5. Genel HTTP Durum Kodları

| Kod | Anlamı | Kullanım Yeri |
| :--- | :--- | :--- |
| `200` | OK | Başarılı sorgulama, ekleme, güncelleme ve silme işlemleri |
| `400` | Bad Request | Eksik/hatalı form alanı, geçersiz kupon, `@biletbul.com` kural ihlali veya bağlı kayıt nedeniyle silme engeli |
| `401` | Unauthorized | Hatalı şifre/TC/e-posta veya oturum açılmamış olması |
| `403` | Forbidden | Rol yetkisinin yetersiz olması (`firmaYetkilisiKontrol`, `adminKontrol`) |
| `404` | Not Found | Sefer, bilet, kupon, otobüs veya kullanıcı kaydının bulunamaması |
| `500` | Internal Server Error | Sunucu veya MSSQL veritabanı bağlantı/işlem hatası |