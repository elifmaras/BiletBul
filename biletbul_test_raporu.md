# BiletBul — Test ve Hata Yönetimi Raporu

Bu doküman, **BiletBul** projesinde gerçekleştirilen temel fonksiyonel testleri, form/input doğrulamalarını, API durum kodu kontrollerini ve hatalı durum (error handling) senaryolarını özetler.

---

## 1. Fonksiyonel ve Uçtan Uca Test Senaryoları

| Test ID | Modül | Test Senaryosu | Beklenen Sonuç | Durum |
| :--- | :--- | :--- | :--- | :--- |
| **T-01** | Sefer Arama | Geçerli kalkış, varış ve tarih ile arama (`GET /api/seferler`) | `UygunSeferleriListele` prosedürü çalışır, uygun seferler JSON olarak döner ve ekranda listelenir. | Başarılı |
| **T-02** | Koltuk Durumu | `GET /api/koltuklar/501` isteği | Sefer bilgisi ve iade edilmemiş dolu koltuklar/cinsiyetleri `200 OK` ile döner. | Başarılı |
| **T-03** | Üye Kayıt | Yeni TC, e-posta ve şifre ile kayıt (`POST /api/register`) | Şifre `bcryptjs` ile hash'lenerek `Yolcu` tablosuna kaydedilir (`200 OK`). | Başarılı |
| **T-04** | Giriş (RBAC) | Yolcu, Firma Yetkilisi (`@biletbul.com`) ve Admin girişi (`POST /api/login`) | Role göre oturum açılır ve ilgili panele yönlendirilir (`index.html`, `firma-panel.html`, `admin-panel.html`). | Başarılı |
| **T-05** | Kupon Doğrulama | Aktif, tarihi geçerli ve şartı sağlayan kupon (`HOSGELDIN50`) | İndirim tutarı ve yeni toplam doğru hesaplanarak `200 OK` döner. | Başarılı |
| **T-06** | Bilet Satın Alma | Kayıtlı üye ve boş koltuk ile satın alma (`POST /api/satin-al`) | `SP_BiletSatinAl` transaction ile bilet/ödeme/koltuk/Satin_Alir kayıtlarını oluşturur; `TRG_BiletSatisLog` `Bilet_Log` tablosuna kayıt düşer. | Başarılı |
| **T-07** | Bilet Sorgulama | PNR + e-posta/telefon ile sorgulama (`GET/POST /api/sorgula`) | Eşleşen bilet detayları ekranda gösterilir. | Başarılı |
| **T-08** | Bilet İadesi | Aktif bilet için iade talebi (`POST /api/iade-et`) | `SP_BiletIade` çalışır; `Iade` tablosuna kayıt eklenir, `Odeme.odeme_durumu` = `'İade Edildi'` olur ve `Koltuk.bilet_id` = `NULL` yapılarak koltuk boşa çıkar. | Başarılı |
| **T-09** | Firma Paneli | Otobüs ekleme, sefer ekleme ve yolcu listesi görüntüleme | `firmaYetkilisiKontrol` doğrulamasından geçer ve yalnızca ilgili firmanın kayıtları listelenir/güncellenir. | Başarılı |
| **T-10** | Admin Paneli | Kupon ekleme, `PATCH` ile aktif/pasif yapma, firma/üye yönetimi | `adminKontrol` doğrulamasından geçer; tüm CRUD işlemleri veritabanına yansır. | Başarılı |

---

## 2. Negatif Testler, Input Validation ve Hata Yönetimi

| Test ID | Senaryo | Uygulanan Kontrol / Mekanizma | Alınan Yanıt / Sonuç | Durum |
| :--- | :--- | :--- | :--- | :--- |
| **N-01** | Boş PNR veya iletişim bilgisi gönderimi | HTML5 `required` + JS `if (!pnr || !iletisim)` | İstek sunucuya gitmeden istemci uyarısı gösterilir. | Başarılı |
| **N-02** | Hatalı şifre veya olmayan e-posta ile giriş | `bcryptjs.compare` doğrulaması | `401 Unauthorized` — *"E-posta adresi veya şifre hatalı!"* | Başarılı |
| **N-03** | Yetkisiz kullanıcının `/api/firma/...` veya `/api/admin/...` isteği | `firmaYetkilisiKontrol` / `adminKontrol` middleware | `403 Forbidden` — erişim engellenir. | Başarılı |
| **N-04** | Kayıtlı olmayan TC ile bilet satın alma | Backend kontrolü + `SP_BiletSatinAl` `RAISERROR` | `401` / `ROLLBACK` — yarım kayıt oluşmaz. | Başarılı |
| **N-05** | Aynı koltuğun iki kez alınmaya çalışılması | `SP_BiletSatinAl` `bilet_id IS NOT NULL` kontrolü | Hata fırlatılır ve `ROLLBACK TRANSACTION` çalışır. | Başarılı |
| **N-06** | Süresi dolmuş, pasif veya limiti bitmiş kupon | `/api/kupon-dogrula` iş kuralları | `400 Bad Request` — açıklayıcı hata mesajı döner. | Başarılı |
| **N-07** | Bağlı seferi/bileti olan otobüs, sefer veya firmanın silinmesi | Foreign Key kısıtları + backend `try/catch` | `400 Bad Request` — *"bağlı kayıtlar olduğu için silinemiyor"* | Başarılı |
| **N-08** | Olmayan PNR ile bilet sorgulama | `/api/sorgula` kayıt kontrolü | `404 Not Found` — *"Girilen PNR ve iletişim bilgisine ait bilet bulunamadı."* | Başarılı |
| **N-09** | `@biletbul.com` dışı e-posta ile firma yetkilisi girişi | Backend kontrolü + `CK_FirmaYetkilisi_Email` kısıtı | `400 Bad Request` — işlem reddedilir. | Başarılı |

---

## 3. Veritabanı Doğrulama Sorguları (SSMS)

Test sonuçları MSSQL üzerinde proje `.sql` dosyasının sonundaki hazır `7.1`–`7.13` sorgularıyla doğrulanmaktadır:

* **Yolcular ve bcrypt hash kontrolü:** Sorgu `7.1`
* **Seferler ve fiyat kontrolü:** Sorgu `7.6`
* **Koltuk doluluk / iade sonrası boşalma kontrolü:** Sorgu `7.7`
* **Bilet ve ödeme durumları:** Sorgu `7.8`
* **İade kayıtları:** Sorgu `7.10`
* **Trigger satış logları (`Bilet_Log`):** Sorgu `7.13`