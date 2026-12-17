const express = require('express');
const sql = require('mssql');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;
const SALT_ROUNDS = 10;

// MIDDLEWARE AYARLARI
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: 'biletbul-super-gizli-anahtar-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 3 * 60 * 60 * 1000 // Varsayılan 3 saat
    }
}));

// MSSQL VERİTABANI BAĞLANTI AYARLARI
const dbConfig = {
    user: 'sa',
    password: 'BiletBul2026',
    server: 'localhost',
    database: 'Otobus-Bilet',
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// BCRYPT HASH KONTROL & OTOMATİK GEÇİŞ YARDIMCILARI
function isBcryptHash(str) {
    return typeof str === 'string' && /^\$2[aby]\$\d{2}\$.{53}$/.test(str);
}

async function sifreDogrulaVeGuncelle(pool, tablo, idKolon, idDeger, girilenSifre, kayitliSifre) {
    if (!kayitliSifre) return false;

    if (isBcryptHash(kayitliSifre)) {
        return await bcrypt.compare(girilenSifre, kayitliSifre);
    }

    if (girilenSifre === kayitliSifre) {
        const yeniHash = await bcrypt.hash(girilenSifre, SALT_ROUNDS);
        await pool.request()
            .input('id', idDeger)
            .input('hash', sql.VarChar(255), yeniHash)
            .query(`UPDATE ${tablo} SET sifre = @hash WHERE ${idKolon} = @id`);
        return true;
    }

    return false;
}

// SUNUCU BAŞLARKEN MEVCUT DÜZ METİN ŞİFRELERİ BCRYPT İLE HASH'LE
async function mevcutSifreleriHashle() {
    try {
        const pool = await sql.connect(dbConfig);

        const tablolar = [
            { tablo: 'Yolcu', idKolon: 'tc_no' },
            { tablo: 'Firma_Yetkilisi', idKolon: 'yetkili_id' },
            { tablo: 'Sistem_Yoneticisi', idKolon: 'admin_id' }
        ];

        for (const t of tablolar) {
            try {
                await pool.request().query(`ALTER TABLE ${t.tablo} ALTER COLUMN sifre VARCHAR(255) NOT NULL`);
            } catch (_) {}

            const kayitlar = await pool.request().query(`SELECT ${t.idKolon} AS id, sifre FROM ${t.tablo}`);
            for (const row of kayitlar.recordset) {
                if (row.sifre && !isBcryptHash(row.sifre)) {
                    const hashed = await bcrypt.hash(row.sifre, SALT_ROUNDS);
                    await pool.request()
                        .input('id', row.id)
                        .input('hash', sql.VarChar(255), hashed)
                        .query(`UPDATE ${t.tablo} SET sifre = @hash WHERE ${t.idKolon} = @id`);
                }
            }
        }
        console.log('🔐 Veritabanındaki tüm kullanıcı şifreleri bcrypt ile koruma altına alındı.');
    } catch (err) {
        console.error('Şifre hash geçiş uyarısı:', err.message);
    }
}

// ROL BAZLI YETKİLENDİRME MIDDLEWARE'LERİ
function firmaYetkilisiKontrol(req, res, next) {
    if (
        req.session &&
        req.session.user &&
        (req.session.user.rol === 'FIRMA_SAHIBI' || req.session.user.rol === 'FIRMA_YETKILISI')
    ) {
        return next();
    }
    return res.status(403).json({ success: false, message: 'Bu işlem için Firma Yetkilisi girişi gereklidir.' });
}

function adminKontrol(req, res, next) {
    if (req.session && req.session.user && req.session.user.rol === 'SISTEM_YONETICISI') {
        return next();
    }
    return res.status(403).json({ success: false, message: 'Bu işlem için Sistem Yöneticisi girişi gereklidir.' });
}

// ============================================================================
// 1. OTURUM, KAYIT, GİRİŞ VE İKİ AŞAMALI ŞİFRE YENİLEME İŞLEMLERİ
// ============================================================================

app.get('/api/oturum-bilgisi', (req, res) => {
    if (req.session && req.session.user) {
        return res.json({
            loggedIn: true,
            rol: req.session.user.rol,
            role: req.session.user.rol,
            user: req.session.user,
            yetkili: req.session.user.rol === 'FIRMA_SAHIBI' ? req.session.user : undefined
        });
    }
    return res.json({ loggedIn: false });
});

app.post('/api/register', async (req, res) => {
    const { tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre } = req.body;

    if (!tc_no || !ad || !soy_ad || !cinsiyet || !telefon || !e_mail || !sifre) {
        return res.status(400).json({ success: false, message: 'Lütfen tüm alanları doldurunuz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);

        const mevcut = await pool.request()
            .input('tc_no', sql.Char(11), tc_no.trim())
            .input('e_mail', sql.VarChar, e_mail.trim())
            .query('SELECT tc_no FROM Yolcu WHERE tc_no = @tc_no OR e_mail = @e_mail');

        if (mevcut.recordset.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Bu TC Kimlik Numarası veya E-Posta adresi ile kayıtlı bir üye zaten mevcut.'
            });
        }

        const hashedSifre = await bcrypt.hash(sifre, SALT_ROUNDS);

        await pool.request()
            .input('tc_no', sql.Char(11), tc_no.trim())
            .input('ad', sql.NVarChar, ad.trim())
            .input('soy_ad', sql.NVarChar, soy_ad.trim())
            .input('cinsiyet', sql.Char(1), cinsiyet)
            .input('telefon', sql.VarChar, telefon.trim())
            .input('e_mail', sql.VarChar, e_mail.trim())
            .input('sifre', sql.VarChar(255), hashedSifre)
            .query(`
                INSERT INTO Yolcu (tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre)
                VALUES (@tc_no, @ad, @soy_ad, @cinsiyet, @telefon, @e_mail, @sifre)
            `);

        res.json({ success: true, message: 'Üyeliğiniz başarıyla oluşturuldu!' });
    } catch (err) {
        console.error('Kayıt hatası:', err);
        res.status(500).json({ success: false, message: 'Kayıt sırasında veritabanı hatası oluştu.' });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password, loginType, rememberMe } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'E-posta ve şifre zorunludur.' });
    }

    const temizEmail = email.trim();
    // loginType gönderilmediyse e-posta uzantısından rolü otomatik algıla
    const hedefRol = loginType || (temizEmail.toLowerCase().endsWith('@biletbul.com') ? 'firma' : 'yolcu');

    try {
        const pool = await sql.connect(dbConfig);

        // 1) FİRMA YETKİLİSİ GİRİŞİ
        if (hedefRol === 'firma') {
            if (!temizEmail.toLowerCase().endsWith('@biletbul.com')) {
                return res.status(400).json({
                    success: false,
                    message: 'Firma yetkilisi girişi için @biletbul.com uzantılı e-posta zorunludur.'
                });
            }

            const result = await pool.request()
                .input('email', sql.VarChar, temizEmail)
                .query(`
                    SELECT fy.yetkili_id, fy.ad, fy.soy_ad, fy.e_mail, fy.sifre, fy.firma_id, f.firma_adi
                    FROM Firma_Yetkilisi fy
                    INNER JOIN Firma f ON fy.firma_id = f.firma_id
                    WHERE LOWER(fy.e_mail) = LOWER(@email)
                `);

            if (result.recordset.length === 0) {
                return res.status(401).json({ success: false, message: 'Firma yetkilisi e-postası veya şifre hatalı!' });
            }

            const yetkili = result.recordset[0];
            const sifreGecerli = await sifreDogrulaVeGuncelle(
                pool, 'Firma_Yetkilisi', 'yetkili_id', yetkili.yetkili_id, password, yetkili.sifre
            );

            if (!sifreGecerli) {
                return res.status(401).json({ success: false, message: 'Firma yetkilisi e-postası veya şifre hatalı!' });
            }

            req.session.user = {
                rol: 'FIRMA_SAHIBI',
                yetkili_id: yetkili.yetkili_id,
                firma_id: yetkili.firma_id,
                firma_adi: yetkili.firma_adi,
                ad: yetkili.ad,
                soy_ad: yetkili.soy_ad,
                e_mail: yetkili.e_mail
            };

            if (rememberMe) {
                req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
            }

            return req.session.save((err) => {
                if (err) {
                    console.error('Oturum kaydetme hatası:', err);
                    return res.status(500).json({ success: false, message: 'Oturum başlatılamadı.' });
                }
                return res.json({
                    success: true,
                    rol: 'FIRMA_SAHIBI',
                    role: 'FIRMA_SAHIBI',
                    user: req.session.user,
                    redirect: 'firma-panel.html'
                });
            });
        }

        // 2) SİSTEM YÖNETİCİSİ GİRİŞİ
        if (hedefRol === 'admin') {
            const result = await pool.request()
                .input('email', sql.VarChar, temizEmail)
                .query(`
                    SELECT admin_id, ad, soy_ad, e_mail, sifre
                    FROM Sistem_Yoneticisi
                    WHERE LOWER(e_mail) = LOWER(@email)
                `);

            if (result.recordset.length === 0) {
                return res.status(401).json({ success: false, message: 'Sistem yöneticisi bilgileri hatalı!' });
            }

            const admin = result.recordset[0];
            const sifreGecerli = await sifreDogrulaVeGuncelle(
                pool, 'Sistem_Yoneticisi', 'admin_id', admin.admin_id, password, admin.sifre
            );

            if (!sifreGecerli) {
                return res.status(401).json({ success: false, message: 'Sistem yöneticisi bilgileri hatalı!' });
            }

            req.session.user = {
                rol: 'SISTEM_YONETICISI',
                admin_id: admin.admin_id,
                ad: admin.ad,
                soy_ad: admin.soy_ad,
                e_mail: admin.e_mail
            };

            if (rememberMe) {
                req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
            }

            return req.session.save((err) => {
                if (err) {
                    return res.status(500).json({ success: false, message: 'Oturum başlatılamadı.' });
                }
                return res.json({
                    success: true,
                    rol: 'SISTEM_YONETICISI',
                    role: 'SISTEM_YONETICISI',
                    user: req.session.user,
                    redirect: 'admin-panel.html'
                });
            });
        }

        // 3) YOLCU (ÜYE) GİRİŞİ
        const result = await pool.request()
            .input('email', sql.VarChar, temizEmail)
            .query(`
                SELECT tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre
                FROM Yolcu
                WHERE LOWER(e_mail) = LOWER(@email)
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'E-posta adresi veya şifre hatalı!' });
        }

        const yolcu = result.recordset[0];
        const sifreGecerli = await sifreDogrulaVeGuncelle(
            pool, 'Yolcu', 'tc_no', yolcu.tc_no, password, yolcu.sifre
        );

        if (!sifreGecerli) {
            return res.status(401).json({ success: false, message: 'E-posta adresi veya şifre hatalı!' });
        }

        req.session.user = {
            rol: 'YOLCU',
            tc_no: yolcu.tc_no,
            ad: yolcu.ad,
            soy_ad: yolcu.soy_ad,
            cinsiyet: yolcu.cinsiyet,
            telefon: yolcu.telefon,
            e_mail: yolcu.e_mail
        };

        if (rememberMe) {
            req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
        }

        return req.session.save((err) => {
            if (err) {
                return res.status(500).json({ success: false, message: 'Oturum başlatılamadı.' });
            }
            return res.json({
                success: true,
                rol: 'YOLCU',
                role: 'YOLCU',
                user: req.session.user,
                redirect: 'index.html'
            });
        });
    } catch (err) {
        console.error('Giriş hatası:', err);
        res.status(500).json({ success: false, message: 'Sunucu veya veritabanı bağlantı hatası.' });
    }
});

// Şifremi Unuttum - 1. Adım
app.post('/api/sifre-sifirla-dogrula', async (req, res) => {
    const { email, tcNo, telefon, adSoyad, firmaAdi } = req.body;

    if (!email) {
        return res.status(400).json({ success: false, message: 'Lütfen kayıtlı e-posta adresinizi giriniz.' });
    }

    const temizEmail = email.trim();
    const isFirma = temizEmail.toLowerCase().endsWith('@biletbul.com');

    try {
        const pool = await sql.connect(dbConfig);

        if (isFirma) {
            if (!adSoyad || !firmaAdi) {
                return res.status(400).json({
                    success: false,
                    message: 'Kurumsal doğrulama için Ad Soyad ve Firma Adı alanlarını eksiksiz doldurunuz.'
                });
            }

            const firmaSorgu = await pool.request()
                .input('email', sql.VarChar, temizEmail)
                .input('ad_soyad', sql.NVarChar, adSoyad.trim())
                .input('firma_adi', sql.NVarChar, firmaAdi.trim())
                .query(`
                    SELECT fy.e_mail
                    FROM Firma_Yetkilisi fy
                    INNER JOIN Firma f ON fy.firma_id = f.firma_id
                    WHERE LOWER(fy.e_mail) = LOWER(@email)
                      AND LTRIM(RTRIM(fy.ad + ' ' + fy.soy_ad)) = @ad_soyad
                      AND LTRIM(RTRIM(f.firma_adi)) = @firma_adi
                `);

            if (firmaSorgu.recordset.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Girilen kurumsal e-posta, ad soyad veya firma adı sistemdeki kayıtlarla eşleşmedi.'
                });
            }
        } else {
            if (!tcNo || !telefon) {
                return res.status(400).json({
                    success: false,
                    message: 'Kimlik doğrulama için TC Kimlik No ve Telefon Numarası alanlarını doldurunuz.'
                });
            }

            const yolcuSorgu = await pool.request()
                .input('email', sql.VarChar, temizEmail)
                .input('tc_no', sql.Char(11), tcNo.trim())
                .input('telefon', sql.VarChar, telefon.replace(/\s+/g, ''))
                .query(`
                    SELECT e_mail
                    FROM Yolcu
                    WHERE LOWER(e_mail) = LOWER(@email)
                      AND tc_no = @tc_no
                      AND REPLACE(telefon, ' ', '') = @telefon
                `);

            if (yolcuSorgu.recordset.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Girilen e-posta, TC Kimlik No veya telefon numarası sistemdeki kayıtlarla eşleşmedi.'
                });
            }
        }

        const dogrulamaKodu = Math.floor(100000 + Math.random() * 900000).toString();
        req.session.passwordReset = {
            email: temizEmail,
            tablo: isFirma ? 'Firma_Yetkilisi' : 'Yolcu',
            rol: isFirma ? 'firma' : 'yolcu',
            code: dogrulamaKodu,
            expiresAt: Date.now() + 5 * 60 * 1000
        };

        res.json({
            success: true,
            demoCode: dogrulamaKodu,
            message: `${temizEmail} adresine 6 haneli doğrulama kodu gönderildi.`
        });
    } catch (err) {
        console.error('Kimlik doğrulama hatası:', err);
        res.status(500).json({
            success: false,
            message: 'Doğrulama sırasında veritabanı hatası: ' + (err.originalError?.info?.message || err.message)
        });
    }
});

// Şifremi Unuttum - 2. Adım
app.post('/api/sifre-sifirla-tamamla', async (req, res) => {
    const { kod, yeniSifre } = req.body;
    const resetData = req.session.passwordReset;

    if (!resetData) {
        return res.status(400).json({
            success: false,
            message: 'Doğrulama oturumu bulunamadı veya süresi doldu. Lütfen baştan deneyiniz.'
        });
    }

    if (Date.now() > resetData.expiresAt) {
        delete req.session.passwordReset;
        return res.status(400).json({
            success: false,
            message: 'Doğrulama kodunun süresi doldu (5 dk). Lütfen yeni kod isteyiniz.'
        });
    }

    if (!kod || kod.trim() !== resetData.code) {
        return res.status(400).json({
            success: false,
            message: 'Girdiğiniz 6 haneli doğrulama kodu hatalı!'
        });
    }

    if (!yeniSifre || yeniSifre.length < 4) {
        return res.status(400).json({
            success: false,
            message: 'Yeni şifre en az 4 karakter olmalıdır.'
        });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const hashedYeniSifre = await bcrypt.hash(yeniSifre, SALT_ROUNDS);

        await pool.request()
            .input('email', sql.VarChar, resetData.email)
            .input('yeniSifre', sql.VarChar(255), hashedYeniSifre)
            .query(`UPDATE ${resetData.tablo} SET sifre = @yeniSifre WHERE LOWER(e_mail) = LOWER(@email)`);

        const guncellenenEmail = resetData.email;
        const rol = resetData.rol;
        delete req.session.passwordReset;

        res.json({
            success: true,
            email: guncellenenEmail,
            rol: rol,
            message: 'Şifreniz başarıyla güncellendi! Yeni şifrenizle giriş yapabilirsiniz.'
        });
    } catch (err) {
        console.error('Şifre güncelleme hatası:', err);
        res.status(500).json({
            success: false,
            message: 'Şifre güncellenirken veritabanı hatası: ' + (err.originalError?.info?.message || err.message)
        });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true });
    });
});

// ============================================================================
// 2. SEFER ARAMA, KOLTUK DURUMU, KUPON DOĞRULAMA VE BİLET SATIN ALMA
// ============================================================================

app.get('/api/seferler', async (req, res) => {
    const { kalkis, varis, tarih } = req.query;

    if (!kalkis || !varis || !tarih) {
        return res.status(400).json({ error: 'Kalkış, varış ve tarih parametreleri gereklidir.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('p_kalkis', sql.NVarChar, kalkis)
            .input('p_varis', sql.NVarChar, varis)
            .input('p_tarih', sql.Date, tarih)
            .execute('UygunSeferleriListele');

        res.json(result.recordset);
    } catch (err) {
        console.error('Sefer arama hatası:', err);
        res.status(500).json({ error: 'Seferler getirilirken hata oluştu.' });
    }
});

app.get('/api/koltuklar/:seferId', async (req, res) => {
    const seferId = parseInt(req.params.seferId, 10);

    if (isNaN(seferId)) {
        return res.status(400).json({ error: 'Geçersiz sefer numarası.' });
    }

    try {
        const pool = await sql.connect(dbConfig);

        const seferResult = await pool.request()
            .input('sefer_id', sql.Int, seferId)
            .query(`
                SELECT s.*, f.firma_adi, o.plaka, o.total_koltuk_sayisi, o.total_koltuk_sayisi AS kapasite
                FROM Sefer s
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                INNER JOIN Firma f ON o.ot_firma_id = f.firma_id
                WHERE s.sefer_id = @sefer_id
            `);

        if (seferResult.recordset.length === 0) {
            return res.status(404).json({ error: 'Sefer bulunamadı.' });
        }

        const doluKoltukResult = await pool.request()
            .input('sefer_id', sql.Int, seferId)
            .query(`
                SELECT k.koltuk_no, y.cinsiyet
                FROM Koltuk k
                INNER JOIN Bilet b ON k.bilet_id = b.bilet_id
                INNER JOIN Satin_Alir sa ON b.bilet_id = sa.bilet_id
                INNER JOIN Yolcu y ON sa.tc_no = y.tc_no
                LEFT JOIN Odeme od ON sa.odeme_id = od.odeme_id
                WHERE k.sefer_id = @sefer_id
                  AND k.bilet_id IS NOT NULL
                  AND (od.odeme_durumu IS NULL OR od.odeme_durumu <> 'İade Edildi')
            `);

        res.json({
            sefer: seferResult.recordset[0],
            doluKoltuklar: doluKoltukResult.recordset
        });
    } catch (err) {
        console.error('Koltuk bilgisi hatası:', err);
        res.status(500).json({ error: 'Koltuk bilgileri alınamadı: ' + (err.originalError?.info?.message || err.message) });
    }
});

app.post('/api/kupon-dogrula', async (req, res) => {
    const { kuponKodu, toplamTutar, koltukSayisi } = req.body;

    if (!kuponKodu) {
        return res.status(400).json({ success: false, message: 'Kupon kodu giriniz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('kod', sql.VarChar, kuponKodu.trim().toUpperCase())
            .query('SELECT * FROM Kupon WHERE kupon_kodu = @kod');

        if (result.recordset.length === 0) {
            return res.status(404).json({ success: false, message: 'Geçersiz kupon kodu.' });
        }

        const kupon = result.recordset[0];
        const bugun = new Date();
        bugun.setHours(0, 0, 0, 0);
        const sonTarih = new Date(kupon.son_kullanma_tarihi);
        sonTarih.setHours(23, 59, 59, 999);

        if (!kupon.aktif_mi) {
            return res.status(400).json({ success: false, message: 'Bu kupon şu anda aktif değil.' });
        }
        if (sonTarih < bugun) {
            return res.status(400).json({ success: false, message: 'Bu kuponun kullanım süresi dolmuş.' });
        }
        if (kupon.kullanilan_adet >= kupon.kullanim_limiti) {
            return res.status(400).json({ success: false, message: 'Bu kuponun kullanım limiti dolmuş.' });
        }
        if (Number(toplamTutar) < Number(kupon.min_tutar)) {
            return res.status(400).json({
                success: false,
                message: `Bu kupon en az ${kupon.min_tutar} ₺ tutarındaki alışverişlerde geçerlidir.`
            });
        }
        if (Number(koltukSayisi) < Number(kupon.min_koltuk)) {
            return res.status(400).json({
                success: false,
                message: `Bu kupon en az ${kupon.min_koltuk} koltuk alımlarında geçerlidir.`
            });
        }

        let indirimTutari = 0;
        if (kupon.indirim_tipi === 'YUZDE') {
            indirimTutari = (Number(toplamTutar) * Number(kupon.indirim_degeri)) / 100;
        } else {
            indirimTutari = Number(kupon.indirim_degeri);
        }

        if (indirimTutari > Number(toplamTutar)) {
            indirimTutari = Number(toplamTutar);
        }

        const yeniToplam = Number(toplamTutar) - indirimTutari;

        res.json({
            success: true,
            kupon_kodu: kupon.kupon_kodu,
            aciklama: kupon.aciklama,
            indirim_tutari: Number(indirimTutari.toFixed(2)),
            yeni_toplam: Number(yeniToplam.toFixed(2))
        });
    } catch (err) {
        console.error('Kupon doğrulama hatası:', err);
        res.status(500).json({ success: false, message: 'Kupon kontrol edilirken sunucu hatası oluştu.' });
    }
});

app.post('/api/satin-al', async (req, res) => {
    const { tcNo, ad, soyad, sifre, kartNo, skt, cvc, seferId, koltuklar, kuponKodu } = req.body;

    if (!tcNo || !ad || !soyad || !sifre || !seferId || !Array.isArray(koltuklar) || koltuklar.length === 0) {
        return res.status(400).json({ success: false, error: 'Eksik yolcu veya koltuk bilgisi.' });
    }

    try {
        const pool = await sql.connect(dbConfig);

        const yolcuKontrol = await pool.request()
            .input('tc_no', sql.Char(11), tcNo.trim())
            .query('SELECT tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre FROM Yolcu WHERE tc_no = @tc_no');

        if (yolcuKontrol.recordset.length === 0) {
            return res.status(401).json({
                success: false,
                error: 'TC Kimlik Numarası veya Üye Şifresi hatalı! Lütfen kayıtlı bilgilerinizle deneyiniz.'
            });
        }

        const kayitliYolcu = yolcuKontrol.recordset[0];
        const sifreGecerli = await sifreDogrulaVeGuncelle(
            pool, 'Yolcu', 'tc_no', kayitliYolcu.tc_no, sifre, kayitliYolcu.sifre
        );

        if (!sifreGecerli) {
            return res.status(401).json({
                success: false,
                error: 'TC Kimlik Numarası veya Üye Şifresi hatalı! Lütfen kayıtlı bilgilerinizle deneyiniz.'
            });
        }

        const seferRes = await pool.request()
            .input('sefer_id', sql.Int, parseInt(seferId, 10))
            .query('SELECT fiyat FROM Sefer WHERE sefer_id = @sefer_id');

        if (seferRes.recordset.length === 0) {
            return res.status(404).json({ success: false, error: 'Sefer bulunamadı.' });
        }

        const birimFiyat = Number(seferRes.recordset[0].fiyat);
        const brutToplam = birimFiyat * koltuklar.length;
        let toplamIndirim = 0;
        let gecerliKuponId = null;

        if (kuponKodu) {
            const kuponRes = await pool.request()
                .input('kod', sql.VarChar, kuponKodu.trim().toUpperCase())
                .query('SELECT * FROM Kupon WHERE kupon_kodu = @kod AND aktif_mi = 1');

            if (kuponRes.recordset.length > 0) {
                const k = kuponRes.recordset[0];
                const bugun = new Date();
                bugun.setHours(0, 0, 0, 0);
                const sonTarih = new Date(k.son_kullanma_tarihi);
                sonTarih.setHours(23, 59, 59, 999);

                if (
                    sonTarih >= bugun &&
                    k.kullanilan_adet < k.kullanim_limiti &&
                    brutToplam >= Number(k.min_tutar) &&
                    koltuklar.length >= Number(k.min_koltuk)
                ) {
                    gecerliKuponId = k.kupon_id;
                    toplamIndirim = k.indirim_tipi === 'YUZDE'
                        ? (brutToplam * Number(k.indirim_degeri)) / 100
                        : Number(k.indirim_degeri);

                    if (toplamIndirim > brutToplam) toplamIndirim = brutToplam;
                }
            }
        }

        const koltukBasiIndirim = koltuklar.length > 0 ? toplamIndirim / koltuklar.length : 0;
        const pnrListesi = [];

        for (const koltuk of koltuklar) {
            const cinsiyetChar = koltuk.gender === 'female' ? 'K' : 'E';
            const odenecekKoltukFiyati = Number(Math.max(0, birimFiyat - koltukBasiIndirim).toFixed(2));

            await pool.request()
                .input('p_tc_no', sql.Char(11), tcNo.trim())
                .input('p_ad', sql.NVarChar, ad.trim())
                .input('p_soy_ad', sql.NVarChar, soyad.trim())
                .input('p_cinsiyet', sql.Char(1), cinsiyetChar)
                .input('p_kart_no', sql.VarChar, kartNo)
                .input('p_skt', sql.VarChar, skt)
                .input('p_cvc', sql.VarChar, cvc)
                .input('p_sefer_id', sql.Int, parseInt(seferId, 10))
                .input('p_koltuk_no', sql.Int, parseInt(koltuk.num, 10))
                .input('p_fiyat', sql.Decimal(10, 2), odenecekKoltukFiyati)
                .execute('SP_BiletSatinAl');

            const pnrSorgu = await pool.request()
                .input('sefer_id', sql.Int, parseInt(seferId, 10))
                .input('koltuk_no', sql.Int, parseInt(koltuk.num, 10))
                .query(`
                    SELECT TOP 1 k.bilet_id
                    FROM Koltuk k
                    WHERE k.sefer_id = @sefer_id AND k.koltuk_no = @koltuk_no AND k.bilet_id IS NOT NULL
                    ORDER BY k.bilet_id DESC
                `);

            if (pnrSorgu.recordset.length > 0) {
                pnrListesi.push(String(pnrSorgu.recordset[0].bilet_id));
            }
        }

        if (gecerliKuponId) {
            await pool.request()
                .input('kupon_id', sql.Int, gecerliKuponId)
                .query('UPDATE Kupon SET kullanilan_adet = kullanilan_adet + 1 WHERE kupon_id = @kupon_id');
        }

        if (!req.session.user) {
            req.session.user = {
                rol: 'YOLCU',
                tc_no: kayitliYolcu.tc_no,
                ad: kayitliYolcu.ad,
                soy_ad: kayitliYolcu.soy_ad,
                cinsiyet: kayitliYolcu.cinsiyet,
                telefon: kayitliYolcu.telefon,
                e_mail: kayitliYolcu.e_mail
            };
        }

        res.json({ success: true, pnrs: pnrListesi });
    } catch (err) {
        console.error('Satın alma hatası:', err);
        res.status(500).json({
            success: false,
            error: err.message || 'Bilet satın alma işlemi sırasında veritabanı hatası oluştu.'
        });
    }
});

// ============================================================================
// 3. BİLET SORGULAMA (GET + POST) VE ÜYE BİLET GEÇMİŞİ (GET + POST) & İADE
// ============================================================================

async function biletSorgulaHandler(req, res) {
    const pnr = req.body?.pnr || req.body?.pnrKodu || req.body?.bilet_id ||
                req.query?.pnr || req.query?.pnrKodu || req.query?.bilet_id;
    const iletisim = req.body?.iletisim || req.body?.contact || req.body?.email || req.body?.telefon ||
                     req.query?.iletisim || req.query?.contact || req.query?.email || req.query?.telefon;

    if (!pnr || !iletisim) {
        return res.status(400).json({ success: false, message: 'PNR kodu ve iletişim bilgisi (telefon veya e-posta) gereklidir.' });
    }

    const biletId = parseInt(String(pnr).trim().replace(/\D/g, ''), 10);
    if (isNaN(biletId)) {
        return res.status(400).json({ success: false, message: 'Geçerli bir PNR (Bilet Numarası) giriniz.' });
    }

    const temizIletisim = String(iletisim).trim();

    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('bilet_id', sql.Int, biletId)
            .input('iletisim', sql.VarChar, temizIletisim)
            .query(`
                SELECT
                    b.bilet_id,
                    CAST(b.bilet_id AS VARCHAR(20)) AS pnr_kodu,
                    ISNULL(od.odeme_durumu, 'AKTIF') AS bilet_durumu,
                    b.fiyat AS odenen_tutar,
                    b.fiyat,
                    k.koltuk_no,
                    y.tc_no, y.ad, y.soy_ad, y.cinsiyet, y.telefon, y.e_mail,
                    s.sefer_id, s.kalkis_sehri, s.varis_sehri, s.sefer_tarihi,
                    CONVERT(VARCHAR(5), s.kalkis_saati, 108) AS kalkis_saati,
                    CONVERT(VARCHAR(5), s.varis_saati, 108) AS varis_saati,
                    f.firma_adi,
                    o.plaka
                FROM Bilet b
                INNER JOIN Koltuk k ON b.bilet_id = k.bilet_id
                INNER JOIN Satin_Alir sa ON b.bilet_id = sa.bilet_id
                INNER JOIN Yolcu y ON sa.tc_no = y.tc_no
                INNER JOIN Sefer s ON k.sefer_id = s.sefer_id
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                INNER JOIN Firma f ON o.ot_firma_id = f.firma_id
                LEFT JOIN Odeme od ON sa.odeme_id = od.odeme_id
                WHERE b.bilet_id = @bilet_id
                  AND (
                      REPLACE(y.telefon, ' ', '') = REPLACE(@iletisim, ' ', '')
                      OR LOWER(LTRIM(RTRIM(y.e_mail))) = LOWER(@iletisim)
                  )
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({ success: false, message: 'Girilen PNR ve iletişim bilgisine ait bilet bulunamadı.' });
        }

        const bilet = result.recordset[0];
        return res.json({
            success: true,
            bilet: bilet,
            biletler: result.recordset
        });
    } catch (err) {
        console.error('Bilet sorgulama hatası:', err);
        return res.status(500).json({ success: false, message: 'Bilet sorgulanırken sunucu hatası oluştu.' });
    }
}

app.get('/api/sorgula', biletSorgulaHandler);
app.post('/api/sorgula', biletSorgulaHandler);

// Üye Biletleri: POST (E-posta + Şifre ile sorgulama)
app.post('/api/biletlerim', async (req, res) => {
    const email = req.body?.email || req.body?.e_mail;
    const sifre = req.body?.sifre || req.body?.password;

    if (!email || !sifre) {
        return res.status(400).json({ success: false, message: 'Lütfen kayıtlı e-posta adresinizi ve şifrenizi giriniz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const yolcuRes = await pool.request()
            .input('email', sql.VarChar, email.trim())
            .query('SELECT tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre FROM Yolcu WHERE LOWER(e_mail) = LOWER(@email)');

        if (yolcuRes.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Bu e-posta adresine kayıtlı üye bulunamadı.' });
        }

        const yolcu = yolcuRes.recordset[0];
        const sifreGecerli = await sifreDogrulaVeGuncelle(
            pool, 'Yolcu', 'tc_no', yolcu.tc_no, sifre, yolcu.sifre
        );

        if (!sifreGecerli) {
            return res.status(401).json({ success: false, message: 'Girdiğiniz şifre hatalı!' });
        }

        const result = await pool.request()
            .input('tc_no', sql.Char(11), yolcu.tc_no)
            .query(`
                SELECT
                    b.bilet_id,
                    CAST(b.bilet_id AS VARCHAR(20)) AS pnr_kodu,
                    ISNULL(od.odeme_durumu, 'AKTIF') AS bilet_durumu,
                    b.fiyat AS odenen_tutar,
                    b.fiyat,
                    k.koltuk_no,
                    y.ad, y.soy_ad, y.cinsiyet,
                    s.kalkis_sehri, s.varis_sehri, s.sefer_tarihi,
                    CONVERT(VARCHAR(5), s.kalkis_saati, 108) AS kalkis_saati,
                    CONVERT(VARCHAR(5), s.varis_saati, 108) AS varis_saati,
                    f.firma_adi,
                    o.plaka
                FROM Bilet b
                INNER JOIN Koltuk k ON b.bilet_id = k.bilet_id
                INNER JOIN Satin_Alir sa ON b.bilet_id = sa.bilet_id
                INNER JOIN Yolcu y ON sa.tc_no = y.tc_no
                INNER JOIN Sefer s ON k.sefer_id = s.sefer_id
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                INNER JOIN Firma f ON o.ot_firma_id = f.firma_id
                LEFT JOIN Odeme od ON sa.odeme_id = od.odeme_id
                WHERE sa.tc_no = @tc_no
                ORDER BY s.sefer_tarihi DESC, b.bilet_id DESC
            `);

        return res.json({
            success: true,
            yolcu: { ad: yolcu.ad, soy_ad: yolcu.soy_ad, tc_no: yolcu.tc_no, e_mail: yolcu.e_mail },
            biletler: result.recordset
        });
    } catch (err) {
        console.error('Üye biletleri sorgulama hatası:', err);
        return res.status(500).json({ success: false, message: 'Bilet geçmişi getirilirken hata oluştu.' });
    }
});

// Üye Biletleri: GET (Aktif oturum üzerinden)
app.get('/api/biletlerim', async (req, res) => {
    if (!req.session || !req.session.user || req.session.user.rol !== 'YOLCU') {
        return res.status(401).json({ success: false, message: 'Oturum açmanız gerekiyor.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('tc_no', sql.Char(11), req.session.user.tc_no)
            .query(`
                SELECT
                    b.bilet_id,
                    CAST(b.bilet_id AS VARCHAR(20)) AS pnr_kodu,
                    ISNULL(od.odeme_durumu, 'AKTIF') AS bilet_durumu,
                    b.fiyat AS odenen_tutar,
                    b.fiyat,
                    k.koltuk_no,
                    y.ad, y.soy_ad, y.cinsiyet,
                    s.kalkis_sehri, s.varis_sehri, s.sefer_tarihi,
                    CONVERT(VARCHAR(5), s.kalkis_saati, 108) AS kalkis_saati,
                    CONVERT(VARCHAR(5), s.varis_saati, 108) AS varis_saati,
                    f.firma_adi,
                    o.plaka
                FROM Bilet b
                INNER JOIN Koltuk k ON b.bilet_id = k.bilet_id
                INNER JOIN Satin_Alir sa ON b.bilet_id = sa.bilet_id
                INNER JOIN Yolcu y ON sa.tc_no = y.tc_no
                INNER JOIN Sefer s ON k.sefer_id = s.sefer_id
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                INNER JOIN Firma f ON o.ot_firma_id = f.firma_id
                LEFT JOIN Odeme od ON sa.odeme_id = od.odeme_id
                WHERE sa.tc_no = @tc_no
                ORDER BY s.sefer_tarihi DESC, b.bilet_id DESC
            `);

        res.json({ success: true, biletler: result.recordset });
    } catch (err) {
        console.error('Biletlerim listeleme hatası:', err);
        res.status(500).json({ success: false, message: 'Bilet geçmişi getirilemedi.' });
    }
});

app.post('/api/iade-et', async (req, res) => {
    const { bilet_id } = req.body;

    if (!bilet_id) {
        return res.status(400).json({ success: false, message: 'Bilet ID gereklidir.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('p_bilet_id', sql.Int, parseInt(bilet_id, 10))
            .execute('SP_BiletIade');

        res.json({ success: true, message: 'Biletiniz başarıyla iptal edildi ve ücret iadesi başlatıldı.' });
    } catch (err) {
        console.error('Bilet iade hatası:', err);
        res.status(500).json({
            success: false,
            message: err.message || 'Bilet iade işlemi sırasında hata oluştu.'
        });
    }
});

// ============================================================================
// 4. FİRMA YETKİLİSİ PANELİ API ROTALARI (/api/firma/...)
// ============================================================================

app.get('/api/firma/panel-verileri', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;

    try {
        const pool = await sql.connect(dbConfig);

        const otobusler = await pool.request()
            .input('firma_id', sql.Int, firmaId)
            .query(`
                SELECT o.otobus_id, o.plaka, o.total_koltuk_sayisi AS kapasite,
                       (SELECT COUNT(*) FROM Sefer s WHERE s.sefer_otobus_id = o.otobus_id) AS sefer_sayisi
                FROM Otobus o
                WHERE o.ot_firma_id = @firma_id
                ORDER BY o.otobus_id DESC
            `);

        const seferler = await pool.request()
            .input('firma_id', sql.Int, firmaId)
            .query(`
                SELECT s.sefer_id, s.kalkis_sehri, s.varis_sehri, s.sefer_tarihi,
                       CONVERT(VARCHAR(5), s.kalkis_saati, 108) AS kalkis_saati,
                       CONVERT(VARCHAR(5), s.varis_saati, 108) AS varis_saati,
                       s.fiyat,
                       o.otobus_id, o.plaka, o.total_koltuk_sayisi AS kapasite,
                       (
                           SELECT COUNT(*)
                           FROM Koltuk k
                           WHERE k.sefer_id = s.sefer_id AND k.bilet_id IS NOT NULL
                       ) AS satilan_koltuk
                FROM Sefer s
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                WHERE o.ot_firma_id = @firma_id
                ORDER BY s.sefer_tarihi DESC, s.kalkis_saati DESC
            `);

        res.json({
            success: true,
            yetkili: req.session.user,
            otobusler: otobusler.recordset,
            seferler: seferler.recordset
        });
    } catch (err) {
        console.error('Firma panel verileri hatası:', err);
        res.status(500).json({ success: false, message: 'Firma verileri yüklenemedi.' });
    }
});

app.post('/api/firma/otobus-ekle', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;
    const { plaka, kapasite } = req.body;

    if (!plaka || !kapasite) {
        return res.status(400).json({ success: false, message: 'Plaka ve kapasite zorunludur.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('firma_id', sql.Int, firmaId)
            .input('plaka', sql.VarChar, plaka.trim().toUpperCase())
            .input('kapasite', sql.Int, parseInt(kapasite, 10))
            .query(`
                INSERT INTO Otobus (ot_firma_id, plaka, total_koltuk_sayisi)
                VALUES (@firma_id, @plaka, @kapasite)
            `);

        res.json({ success: true, message: 'Otobüs filonuza başarıyla eklendi!' });
    } catch (err) {
        console.error('Otobüs ekleme hatası:', err);
        res.status(500).json({ success: false, message: 'Otobüs eklenemedi (plaka kayıtlı olabilir).' });
    }
});

app.delete('/api/firma/otobus/:otobusId', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;
    const otobusId = parseInt(req.params.otobusId, 10);

    try {
        const pool = await sql.connect(dbConfig);
        const del = await pool.request()
            .input('otobus_id', sql.Int, otobusId)
            .input('firma_id', sql.Int, firmaId)
            .query('DELETE FROM Otobus WHERE otobus_id = @otobus_id AND ot_firma_id = @firma_id');

        if (del.rowsAffected[0] === 0) {
            return res.status(404).json({ success: false, message: 'Otobüs bulunamadı veya yetkiniz yok.' });
        }

        res.json({ success: true, message: 'Otobüs kaydı silindi.' });
    } catch (err) {
        console.error('Otobüs silme hatası:', err);
        res.status(400).json({ success: false, message: 'Bu otobüse tanımlı seferler olduğu için silinemiyor.' });
    }
});

app.post('/api/firma/sefer-ekle', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;
    const { otobus_id, kalkis_sehri, varis_sehri, sefer_tarihi, kalkis_saati, varis_saati, fiyat } = req.body;

    if (!otobus_id || !kalkis_sehri || !varis_sehri || !sefer_tarihi || !kalkis_saati || !varis_saati || !fiyat) {
        return res.status(400).json({ success: false, message: 'Lütfen tüm sefer alanlarını doldurunuz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);

        const otobusKontrol = await pool.request()
            .input('otobus_id', sql.Int, parseInt(otobus_id, 10))
            .input('firma_id', sql.Int, firmaId)
            .query('SELECT otobus_id FROM Otobus WHERE otobus_id = @otobus_id AND ot_firma_id = @firma_id');

        if (otobusKontrol.recordset.length === 0) {
            return res.status(403).json({ success: false, message: 'Seçilen otobüs firmanıza ait değil.' });
        }

        await pool.request()
            .input('otobus_id', sql.Int, parseInt(otobus_id, 10))
            .input('kalkis_sehri', sql.NVarChar, kalkis_sehri.trim())
            .input('varis_sehri', sql.NVarChar, varis_sehri.trim())
            .input('sefer_tarihi', sql.Date, sefer_tarihi)
            .input('kalkis_saati', sql.VarChar, kalkis_saati)
            .input('varis_saati', sql.VarChar, varis_saati)
            .input('fiyat', sql.Decimal(10, 2), parseFloat(fiyat))
            .query(`
                INSERT INTO Sefer (sefer_otobus_id, kalkis_sehri, varis_sehri, sefer_tarihi, kalkis_saati, varis_saati, fiyat)
                VALUES (@otobus_id, @kalkis_sehri, @varis_sehri, @sefer_tarihi, @kalkis_saati, @varis_saati, @fiyat)
            `);

        res.json({ success: true, message: 'Yeni sefer başarıyla oluşturuldu!' });
    } catch (err) {
        console.error('Sefer ekleme hatası:', err);
        res.status(500).json({ success: false, message: err.message || 'Sefer eklenirken hata oluştu.' });
    }
});

app.delete('/api/firma/sefer/:seferId', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;
    const seferId = parseInt(req.params.seferId, 10);

    try {
        const pool = await sql.connect(dbConfig);
        const del = await pool.request()
            .input('sefer_id', sql.Int, seferId)
            .input('firma_id', sql.Int, firmaId)
            .query(`
                DELETE s
                FROM Sefer s
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                WHERE s.sefer_id = @sefer_id AND o.ot_firma_id = @firma_id
            `);

        if (del.rowsAffected[0] === 0) {
            return res.status(404).json({ success: false, message: 'Sefer bulunamadı veya yetkiniz yok.' });
        }

        res.json({ success: true, message: 'Sefer başarıyla silindi.' });
    } catch (err) {
        console.error('Sefer silme hatası:', err);
        res.status(400).json({ success: false, message: 'Bu sefere satılmış biletler olduğu için silinemiyor.' });
    }
});

app.get('/api/firma/sefer/:seferId/yolcular', firmaYetkilisiKontrol, async (req, res) => {
    const firmaId = req.session.user.firma_id;
    const seferId = parseInt(req.params.seferId, 10);

    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('sefer_id', sql.Int, seferId)
            .input('firma_id', sql.Int, firmaId)
            .query(`
                SELECT k.koltuk_no, y.tc_no, y.ad, y.soy_ad, y.cinsiyet,
                       y.telefon, CAST(b.bilet_id AS VARCHAR(20)) AS pnr_kodu,
                       ISNULL(od.odeme_durumu, 'AKTIF') AS bilet_durumu
                FROM Koltuk k
                INNER JOIN Bilet b ON k.bilet_id = b.bilet_id
                INNER JOIN Satin_Alir sa ON b.bilet_id = sa.bilet_id
                INNER JOIN Yolcu y ON sa.tc_no = y.tc_no
                LEFT JOIN Odeme od ON sa.odeme_id = od.odeme_id
                INNER JOIN Sefer s ON k.sefer_id = s.sefer_id
                INNER JOIN Otobus o ON s.sefer_otobus_id = o.otobus_id
                WHERE k.sefer_id = @sefer_id AND o.ot_firma_id = @firma_id
                ORDER BY k.koltuk_no ASC
            `);

        res.json({ success: true, yolcular: result.recordset });
    } catch (err) {
        console.error('Yolcu listesi hatası:', err);
        res.status(500).json({ success: false, message: 'Yolcu listesi getirilemedi.' });
    }
});

// ============================================================================
// 5. SİSTEM YÖNETİCİSİ PANELİ API ROTALARI (/api/admin/...)
// ============================================================================

app.get('/api/admin/veriler', adminKontrol, async (req, res) => {
    try {
        const pool = await sql.connect(dbConfig);

        const firmalar = await pool.request().query(`
            SELECT
                f.firma_id, f.firma_adi, f.firma_tel, f.firma_e_mail,
                fy.ad AS yetkili_ad, fy.soy_ad AS yetkili_soyad, fy.e_mail AS yetkili_email,
                (SELECT COUNT(*) FROM Otobus o WHERE o.ot_firma_id = f.firma_id) AS otobus_sayisi
            FROM Firma f
            LEFT JOIN Firma_Yetkilisi fy ON f.firma_id = fy.firma_id
            ORDER BY f.firma_id DESC
        `);

        const uyeler = await pool.request().query(`
            SELECT
                y.tc_no, y.ad, y.soy_ad, y.cinsiyet, y.telefon, y.e_mail,
                (SELECT COUNT(*) FROM Satin_Alir sa WHERE sa.tc_no = y.tc_no) AS bilet_sayisi
            FROM Yolcu y
            ORDER BY y.ad ASC
        `);

        const kuponlar = await pool.request().query(`
            SELECT * FROM Kupon ORDER BY kupon_id DESC
        `);

        res.json({
            success: true,
            admin: req.session.user,
            firmalar: firmalar.recordset,
            uyeler: uyeler.recordset,
            kuponlar: kuponlar.recordset
        });
    } catch (err) {
        console.error('Admin verileri hatası:', err);
        res.status(500).json({ success: false, message: 'Yönetici verileri yüklenemedi.' });
    }
});

app.post('/api/admin/firma-ekle', adminKontrol, async (req, res) => {
    const { firma_adi, firma_tel, firma_e_mail, yetkili_ad, yetkili_soyad, yetkili_email, yetkili_sifre } = req.body;

    if (!firma_adi || !yetkili_ad || !yetkili_soyad || !yetkili_email || !yetkili_sifre) {
        return res.status(400).json({ success: false, message: 'Lütfen tüm zorunlu alanları doldurunuz.' });
    }

    if (!yetkili_email.toLowerCase().endsWith('@biletbul.com')) {
        return res.status(400).json({ success: false, message: 'Yetkili e-postası @biletbul.com uzantılı olmalıdır!' });
    }

    const pool = await sql.connect(dbConfig);
    const transaction = new sql.Transaction(pool);

    try {
        await transaction.begin();

        const firmaInsert = await new sql.Request(transaction)
            .input('firma_adi', sql.NVarChar, firma_adi.trim())
            .input('firma_tel', sql.VarChar, firma_tel ? firma_tel.trim() : null)
            .input('firma_e_mail', sql.VarChar, firma_e_mail ? firma_e_mail.trim() : null)
            .query(`
                INSERT INTO Firma (firma_adi, firma_tel, firma_e_mail)
                OUTPUT INSERTED.firma_id
                VALUES (@firma_adi, @firma_tel, @firma_e_mail)
            `);

        const yeniFirmaId = firmaInsert.recordset[0].firma_id;
        const hashedYetkiliSifre = await bcrypt.hash(yetkili_sifre, SALT_ROUNDS);

        await new sql.Request(transaction)
            .input('firma_id', sql.Int, yeniFirmaId)
            .input('ad', sql.NVarChar, yetkili_ad.trim())
            .input('soy_ad', sql.NVarChar, yetkili_soyad.trim())
            .input('e_mail', sql.VarChar, yetkili_email.trim())
            .input('sifre', sql.VarChar(255), hashedYetkiliSifre)
            .query(`
                INSERT INTO Firma_Yetkilisi (firma_id, ad, soy_ad, e_mail, sifre)
                VALUES (@firma_id, @ad, @soy_ad, @e_mail, @sifre)
            `);

        await transaction.commit();
        res.json({ success: true, message: `"${firma_adi}" firması ve yetkili hesabı başarıyla oluşturuldu!` });
    } catch (err) {
        await transaction.rollback();
        console.error('Firma ekleme hatası:', err);
        res.status(500).json({ success: false, message: 'Firma eklenemedi (e-posta veya firma adı kayıtlı olabilir).' });
    }
});

app.delete('/api/admin/firma/:firmaId', adminKontrol, async (req, res) => {
    const firmaId = parseInt(req.params.firmaId, 10);
    const pool = await sql.connect(dbConfig);
    const transaction = new sql.Transaction(pool);

    try {
        await transaction.begin();

        await new sql.Request(transaction)
            .input('firma_id', sql.Int, firmaId)
            .query('DELETE FROM Firma_Yetkilisi WHERE firma_id = @firma_id');

        await new sql.Request(transaction)
            .input('firma_id', sql.Int, firmaId)
            .query('DELETE FROM Firma WHERE firma_id = @firma_id');

        await transaction.commit();
        res.json({ success: true, message: 'Firma ve yetkili kaydı silindi.' });
    } catch (err) {
        await transaction.rollback();
        console.error('Firma silme hatası:', err);
        res.status(400).json({ success: false, message: 'Bu firmaya bağlı otobüs/sefer kayıtları bulunduğu için silinemiyor.' });
    }
});

app.post('/api/admin/uye-ekle', adminKontrol, async (req, res) => {
    const { tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre } = req.body;

    if (!tc_no || !ad || !soy_ad || !cinsiyet || !telefon || !e_mail || !sifre) {
        return res.status(400).json({ success: false, message: 'Tüm üye bilgilerini doldurunuz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        const hashedSifre = await bcrypt.hash(sifre, SALT_ROUNDS);

        await pool.request()
            .input('tc_no', sql.Char(11), tc_no.trim())
            .input('ad', sql.NVarChar, ad.trim())
            .input('soy_ad', sql.NVarChar, soy_ad.trim())
            .input('cinsiyet', sql.Char(1), cinsiyet)
            .input('telefon', sql.VarChar, telefon.trim())
            .input('e_mail', sql.VarChar, e_mail.trim())
            .input('sifre', sql.VarChar(255), hashedSifre)
            .query(`
                INSERT INTO Yolcu (tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre)
                VALUES (@tc_no, @ad, @soy_ad, @cinsiyet, @telefon, @e_mail, @sifre)
            `);

        res.json({ success: true, message: 'Yeni yolcu üyesi başarıyla eklendi!' });
    } catch (err) {
        console.error('Admin üye ekleme hatası:', err);
        res.status(400).json({ success: false, message: 'Üye eklenemedi (TC No veya E-Posta zaten kayıtlı).' });
    }
});

app.delete('/api/admin/uye/:tcNo', adminKontrol, async (req, res) => {
    const tcNo = req.params.tcNo;

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('tc_no', sql.Char(11), tcNo)
            .query('DELETE FROM Yolcu WHERE tc_no = @tc_no');

        res.json({ success: true, message: 'Üye kaydı başarıyla silindi.' });
    } catch (err) {
        console.error('Üye silme hatası:', err);
        res.status(400).json({ success: false, message: 'Bu üyeye ait bilet kayıtları bulunduğu için silinemiyor.' });
    }
});

app.post('/api/admin/kupon-ekle', adminKontrol, async (req, res) => {
    const {
        kupon_kodu,
        indirim_tipi,
        indirim_degeri,
        min_tutar,
        min_koltuk,
        kullanim_limiti,
        son_kullanma_tarihi,
        aciklama
    } = req.body;

    if (!kupon_kodu || !indirim_tipi || !indirim_degeri || !son_kullanma_tarihi) {
        return res.status(400).json({ success: false, message: 'Lütfen zorunlu kupon alanlarını doldurunuz.' });
    }

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('kupon_kodu', sql.VarChar, kupon_kodu.trim().toUpperCase())
            .input('indirim_tipi', sql.VarChar, indirim_tipi)
            .input('indirim_degeri', sql.Decimal(10, 2), parseFloat(indirim_degeri))
            .input('min_tutar', sql.Decimal(10, 2), parseFloat(min_tutar || 0))
            .input('min_koltuk', sql.Int, parseInt(min_koltuk || 1, 10))
            .input('kullanim_limiti', sql.Int, parseInt(kullanim_limiti || 50, 10))
            .input('son_kullanma_tarihi', sql.Date, son_kullanma_tarihi)
            .input('aciklama', sql.NVarChar, aciklama ? aciklama.trim() : null)
            .query(`
                INSERT INTO Kupon (kupon_kodu, indirim_tipi, indirim_degeri, min_tutar, min_koltuk, kullanim_limiti, son_kullanma_tarihi, aciklama, aktif_mi)
                VALUES (@kupon_kodu, @indirim_tipi, @indirim_degeri, @min_tutar, @min_koltuk, @kullanim_limiti, @son_kullanma_tarihi, @aciklama, 1)
            `);

        res.json({ success: true, message: `"${kupon_kodu.toUpperCase()}" kuponu yayınlandı!` });
    } catch (err) {
        console.error('Kupon ekleme hatası:', err);
        res.status(400).json({ success: false, message: 'Kupon eklenemedi (kupon kodu zaten tanımlı olabilir).' });
    }
});

app.patch('/api/admin/kupon/:kuponId/durum', adminKontrol, async (req, res) => {
    const kuponId = parseInt(req.params.kuponId, 10);

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('kupon_id', sql.Int, kuponId)
            .query('UPDATE Kupon SET aktif_mi = CASE WHEN aktif_mi = 1 THEN 0 ELSE 1 END WHERE kupon_id = @kupon_id');

        res.json({ success: true });
    } catch (err) {
        console.error('Kupon durum güncelleme hatası:', err);
        res.status(500).json({ success: false, message: 'Kupon durumu değiştirilemedi.' });
    }
});

app.delete('/api/admin/kupon/:kuponId', adminKontrol, async (req, res) => {
    const kuponId = parseInt(req.params.kuponId, 10);

    try {
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('kupon_id', sql.Int, kuponId)
            .query('DELETE FROM Kupon WHERE kupon_id = @kupon_id');

        res.json({ success: true, message: 'Kupon başarıyla silindi.' });
    } catch (err) {
        console.error('Kupon silme hatası:', err);
        res.status(500).json({ success: false, message: 'Kupon silinirken hata oluştu.' });
    }
});

// SUNUCUYU BAŞLAT
app.listen(PORT, async () => {
    console.log(`🚀 BiletBul Sunucusu http://localhost:${PORT} adresinde çalışıyor!`);
    await mevcutSifreleriHashle();
});