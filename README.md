# 🚌 BiletBul — Şehirlerarası Otobüs Bilet Rezervasyon ve Yönetim Sistemi

**BiletBul**, Node.js (Express), Microsoft SQL Server (MSSQL) ve modern web teknolojileri kullanılarak geliştirilmiş tam kapsamlı (full-stack) bir şehirlerarası otobüs bilet satış, koltuk seçimi, PNR sorgulama, kupon uygulama ve rol tabanlı yönetim sistemidir.

---

## 🎯 Projenin Amacı ve Kullanıcı Rolleri

Sistem, üç farklı kullanıcı rolüne göre tasarlanmıştır:

1. **Yolcu (Üye):** Sefer arama, 2+1 / 2+2 koltuk düzeninde cinsiyete duyarlı koltuk seçimi, indirim kuponu kullanma, bilet satın alma, PNR ile bilet sorgulama, bilet geçmişini görüntüleme ve bilet iadesi yapma.
2. **Firma Yetkilisi (`@biletbul.com`):** Kendi firmasına ait otobüs filosunu yönetme (ekleme/silme), yeni sefer tanımlama, sefer silme ve sefer bazlı yolcu/koltuk/PNR listesini görüntüleme.
3. **Sistem Yöneticisi (Admin):** Tüm firmaları ve `@biletbul.com` uzantılı yetkili hesaplarını oluşturma/silme, yolcu üyelerini yönetme ve indirim kuponlarını tanımlayıp aktif/pasif durumunu değiştirme.

---

## 🛠️ Kullanılan Teknolojiler

* **Backend:** Node.js, Express.js, `express-session`, `bcryptjs`, `mssql`
* **Veritabanı:** Microsoft SQL Server (MSSQL) — `Otobus-Bilet` veritabanı
* **Frontend:** HTML5, CSS3, JavaScript (ES6+), Bootstrap
* **Güvenlik:** bcrypt şifre hash'leme, rol tabanlı yetkilendirme middleware'leri, parametreli SQL sorguları (SQL Injection koruması), `httpOnly` oturum çerezleri

---

## 🗄️ Veritabanı Mimarisi (`Otobus-Bilet`)

Proje veritabanında ilişkisel modelleme, normalizasyon, Transaction yönetimi, Stored Procedure, View ve Trigger yapıları kullanılmıştır:

* **Temel Tablolar:** `Yolcu`, `Firma`, `Firma_Yetkilisi`, `Sistem_Yoneticisi`, `Otobus`, `Sefer`, `Koltuk`, `Bilet`, `Odeme`, `Kart_Bilgileri`, `Iade`, `Satin_Alir`, `Kupon`, `Bilet_Log`
* **Stored Procedures:**
  * `UygunSeferleriListele`: Kalkış, varış ve tarihe göre uygun seferleri listeler.
  * `SP_BiletSatinAl`: Ödeme, bilet, koltuk ve satın alma kayıtlarını güvenli biçimde oluşturur.
  * `SP_BiletIade`: Bilet iptali ve ücret iade sürecini başlatır.
* **Views:** `Bilet_Detay_Sade_View`
* **Triggers:** `TRG_OdemeIadeKoltukAc` (iade sonrası koltuğu boşa çıkarır), `TRG_BiletSatisLog` (satışları `Bilet_Log` tablosuna kaydeder)

---

## 🔌 API Endpoint Özeti

### Oturum, Kayıt ve Şifre Sıfırlama
| Metot | Endpoint | Açıklama |
| :--- | :--- | :--- |
| `GET` | `/api/oturum-bilgisi` | Aktif oturum kullanıcısını ve rolünü döndürür. |
| `POST` | `/api/register` | Yeni yolcu kaydı oluşturur (bcrypt hash). |
| `POST` | `/api/login` | Yolcu, Firma Yetkilisi veya Admin girişi yapar. |
| `POST` | `/api/logout` | Oturumu sonlandırır. |
| `POST` | `/api/sifre-sifirla-dogrula` | Kimlik doğrulayıp 5 dk geçerli 6 haneli kod üretir. |
| `POST` | `/api/sifre-sifirla-tamamla` | Doğrulama koduyla şifreyi günceller. |

### Sefer, Koltuk, Kupon ve Bilet İşlemleri
| Metot | Endpoint | Açıklama |
| :--- | :--- | :--- |
| `GET` | `/api/seferler` | Kalkış, varış ve tarihe göre sefer arar (`UygunSeferleriListele`). |
| `GET` | `/api/koltuklar/:seferId` | Sefer bilgisi ve dolu koltukları cinsiyetleriyle getirir. |
| `POST` | `/api/kupon-dogrula` | Kupon koşullarını kontrol edip indirimi hesaplar. |
| `POST` | `/api/satin-al` | Seçilen koltuklar için `SP_BiletSatinAl` çalıştırır. |
| `GET/POST` | `/api/sorgula` | PNR ve telefon/e-posta ile bilet sorgular. |
| `GET/POST` | `/api/biletlerim` | Üyenin bilet geçmişini listeler. |
| `POST` | `/api/iade-et` | `SP_BiletIade` ile bilet iadesi yapar. |

### Firma Yetkilisi Paneli (`/api/firma/...`)
| Metot | Endpoint | Açıklama |
| :--- | :--- | :--- |
| `GET` | `/api/firma/panel-verileri` | Firmanın otobüs ve seferlerini getirir. |
| `POST` | `/api/firma/otobus-ekle` | Filoya yeni otobüs ekler. |
| `DELETE` | `/api/firma/otobus/:otobusId` | Bağlı sefer yoksa otobüsü siler. |
| `POST` | `/api/firma/sefer-ekle` | Yeni sefer oluşturur. |
| `DELETE` | `/api/firma/sefer/:seferId` | Satılmış bilet yoksa seferi siler. |
| `GET` | `/api/firma/sefer/:seferId/yolcular` | Seferdeki yolcu ve koltuk listesini getirir. |

### Sistem Yöneticisi Paneli (`/api/admin/...`)
| Metot | Endpoint | Açıklama |
| :--- | :--- | :--- |
| `GET` | `/api/admin/veriler` | Firmalar, üyeler ve kuponları getirir. |
| `POST` | `/api/admin/firma-ekle` | Transaction ile yeni firma ve yetkili hesabı ekler. |
| `DELETE` | `/api/admin/firma/:firmaId` | Transaction ile firma ve yetkili kaydını siler. |
| `POST` | `/api/admin/uye-ekle` | Yeni yolcu üyesi ekler. |
| `DELETE` | `/api/admin/uye/:tcNo` | Üye kaydını siler. |
| `POST` | `/api/admin/kupon-ekle` | Yeni indirim kuponu yayınlar. |
| `PATCH` | `/api/admin/kupon/:kuponId/durum` | Kuponun aktif/pasif durumunu değiştirir. |
| `DELETE` | `/api/admin/kupon/:kuponId` | Kuponu siler. |

---

## 🔒 Güvenlik Önlemleri

* Tüm kullanıcı şifreleri (`Yolcu`, `Firma_Yetkilisi`, `Sistem_Yoneticisi`) **bcryptjs** (`SALT_ROUNDS = 10`) ile hash'lenerek saklanır. Sunucu başlarken düz metin şifre varsa otomatik olarak hash'e dönüştürülür.
* Tüm SQL sorgularında parametreli `.input(...)` kullanımı ile **SQL Injection** engellenmiştir.
* `firmaYetkilisiKontrol` ve `adminKontrol` middleware'leri ile rol bazlı erişim kontrolü sağlanır.
* Oturum çerezleri `httpOnly: true` ve `sameSite: 'lax'` olarak yapılandırılmıştır.

---

## 🚀 Kurulum ve Çalıştırma

1. **Veritabanını hazırlayın:**
   * SQL Server Management Studio (SSMS) üzerinden proje SQL dosyasını çalıştırarak `Otobus-Bilet` veritabanını, tabloları, prosedürleri ve trigger'ları oluşturun.
2. **Bağlantı ayarlarını kontrol edin:**
   * `server.js` dosyasındaki `dbConfig` alanını kendi SQL Server kullanıcı/şifre bilgilerinize göre güncelleyin.
3. **Bağımlılıkları yükleyin ve sunucuyu başlatın:**
   ```bash
   npm install
   node server.js
