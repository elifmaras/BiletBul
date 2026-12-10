const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const session = require('express-session');

const app = express();
app.use(cors());
app.use(express.json());

// OTURUM (SESSION) YAPILANDIRMASI
app.use(session({
    secret: 'biletbul-secret-key-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 3
    }
}));

// YETKİLENDİRME (AUTHORIZATION) MIDDLEWARE'LERİ
function girisZorunlu(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: "Önce giriş yapmalısınız." });
    }
    next();
}

function firmaYetkilisiZorunlu(req, res, next) {
    if (!req.session.user || req.session.user.rol !== 'FIRMA_SAHIBI') {
        return res.status(403).json({ success: false, message: "Bu alana sadece firma yetkilileri erişebilir." });
    }
    next();
}

// 1. STATİK DOSYALARI AÇ
app.use(express.static(path.join(__dirname, 'public')));

// 2. VERİTABANI BAĞLANTISI
const dbConfig = {
    user: 'sa',
    password: 'BiletBul2026',
    server: 'localhost',
    database: 'Otobus-Bilet',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

// 3. ANA SAYFAYI GÖSTERME
app.get('/', (req, res) => {
    const indexPath = path.join(__dirname, 'public', 'index.html');

    if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
    } else {
        res.status(404).send(`
            <h2>Hata: index.html bulunamadı!</h2>
            <p>Node.js şu an bu klasöre bakıyor: <b>${__dirname}</b></p>
            <p>Lütfen ana sayfa dosyanın adının tam olarak <b>index.html</b> olduğundan emin ol.</p>
        `);
    }
});

// 4. SEFER ARAMA API
app.get('/api/seferler', async (req, res) => {
    try {
        const { kalkis, varis, tarih } = req.query;
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('p_kalkis', sql.VarChar(50), kalkis)
            .input('p_varis', sql.VarChar(50), varis)
            .input('p_tarih', sql.Date, tarih)
            .execute('UygunSeferleriListele');
        res.json(result.recordset);
    } catch (err) {
        console.error("SQL Hatası (Seferler):", err);
        res.status(500).json({ error: err.message });
    }
});

// 5. KOLTUK VE SEFER DETAY BİLGİSİ API (FİYAT VE PLAKA DAHİL)
app.get('/api/koltuklar/:seferId', async (req, res) => {
    try {
        const pool = await sql.connect(dbConfig);

        const seferRes = await pool.request()
            .input('seferId', sql.Int, req.params.seferId)
            .query(`
                SELECT S.*, O.plaka, O.total_koltuk_sayisi 
                FROM Sefer S 
                JOIN Otobus O ON S.sefer_otobus_id = O.otobus_id 
                WHERE S.sefer_id = @seferId
            `);

        const doluRes = await pool.request()
            .input('seferId', sql.Int, req.params.seferId)
            .query(`
                SELECT K.koltuk_no, Y.cinsiyet 
                FROM Koltuk K
                LEFT JOIN Bilet B ON K.bilet_id = B.bilet_id
                LEFT JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                LEFT JOIN Yolcu Y ON SA.tc_no = Y.tc_no
                WHERE K.sefer_id = @seferId AND K.bilet_id IS NOT NULL
            `);

        res.json({
            sefer: seferRes.recordset[0],
            doluKoltuklar: doluRes.recordset
        });
    } catch (err) {
        console.error("SQL Hatası (Koltuklar):", err);
        res.status(500).json({ error: err.message });
    }
});

// BİLET SATIN ALMA (ÖDEME) API'Sİ - SEFERİN GERÇEK FİYATINI KULLANIR
app.post('/api/satin-al', async (req, res) => {
    try {
        const { tcNo, ad, soyad, sifre, kartNo, skt, cvc, seferId, koltuklar } = req.body;
        const pool = await sql.connect(dbConfig);

        const yolcuCheck = await pool.request()
            .input('tc_no', sql.Char(11), tcNo)
            .query('SELECT sifre FROM Yolcu WHERE tc_no = @tc_no');

        if (yolcuCheck.recordset.length === 0) {
            return res.status(400).json({ success: false, error: 'Sisteme kayıtlı böyle bir TC Kimlik Numarası bulunamadı!' });
        }

        if (yolcuCheck.recordset[0].sifre !== sifre) {
            return res.status(400).json({ success: false, error: 'Girdiğiniz üyelik şifresi hatalı! Lütfen tekrar deneyin.' });
        }

        const seferFiyatRes = await pool.request()
            .input('sefer_id', sql.Int, parseInt(seferId))
            .query('SELECT fiyat FROM Sefer WHERE sefer_id = @sefer_id');

        if (seferFiyatRes.recordset.length === 0 || seferFiyatRes.recordset[0].fiyat == null) {
            return res.status(400).json({ success: false, error: 'Seferin bilet fiyatı bilgisi bulunamadı!' });
        }

        const biletFiyati = Number(seferFiyatRes.recordset[0].fiyat);

        for (let koltuk of koltuklar) {
            let cinsiyet = koltuk.gender === 'female' ? 'K' : 'E';

            await pool.request()
                .input('p_tc_no', sql.Char(11), tcNo)
                .input('p_ad', sql.VarChar(50), ad)
                .input('p_soy_ad', sql.VarChar(50), soyad)
                .input('p_cinsiyet', sql.Char(1), cinsiyet)
                .input('p_kart_no', sql.VarChar(16), kartNo)
                .input('p_skt', sql.VarChar(5), skt)
                .input('p_cvc', sql.Char(3), cvc)
                .input('p_sefer_id', sql.Int, parseInt(seferId))
                .input('p_koltuk_no', sql.Int, koltuk.num)
                .input('p_fiyat', sql.Decimal(10, 2), biletFiyati)
                .execute('SP_BiletSatinAl');
        }

        const pnrResult = await pool.request()
            .input('tc', sql.Char(11), tcNo)
            .input('sefer', sql.Int, parseInt(seferId))
            .query(`
                SELECT TOP ${koltuklar.length} B.bilet_id 
                FROM Bilet B
                JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                WHERE SA.tc_no = @tc AND B.sefer_id = @sefer
                ORDER BY B.bilet_id DESC
            `);

        const pnrListesi = pnrResult.recordset.map(r => r.bilet_id).reverse();

        res.json({ success: true, message: "Biletler başarıyla oluşturuldu!", pnrs: pnrListesi });
    } catch (err) {
        console.error("Satın Alma Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ROL BAZLI GİRİŞ API'Sİ (YOLCU + FİRMA YETKİLİSİ)
app.post('/api/login', async (req, res) => {
    try {
        const { email, password, loginType } = req.body;
        const pool = await sql.connect(dbConfig);

        if (loginType === 'firma') {
            if (!email || !email.toLowerCase().endsWith('@biletbul.com')) {
                return res.status(400).json({
                    success: false,
                    message: "Firma yetkilisi girişi için @biletbul.com uzantılı kurumsal e-posta adresi zorunludur!"
                });
            }

            const result = await pool.request()
                .input('email', sql.VarChar(100), email)
                .input('sifre', sql.VarChar(100), password)
                .query(`
                    SELECT FY.yetkili_id, FY.ad, FY.soy_ad, FY.e_mail, FY.firma_id, F.firma_adi
                    FROM Firma_Yetkilisi FY
                    INNER JOIN Firma F ON FY.firma_id = F.firma_id
                    WHERE FY.e_mail = @email AND FY.sifre = @sifre
                `);

            if (result.recordset.length > 0) {
                const yetkili = result.recordset[0];
                req.session.user = {
                    id: yetkili.yetkili_id,
                    ad: yetkili.ad,
                    soy_ad: yetkili.soy_ad,
                    email: yetkili.e_mail,
                    firma_id: yetkili.firma_id,
                    firma_adi: yetkili.firma_adi,
                    rol: 'FIRMA_SAHIBI'
                };
                return res.json({
                    success: true,
                    message: "Firma yetkilisi girişi başarılı",
                    rol: 'FIRMA_SAHIBI',
                    redirect: 'firma-panel.html',
                    user: req.session.user
                });
            } else {
                return res.json({ success: false, message: "Hatalı firma yetkilisi e-postası veya şifresi!" });
            }
        }

        const result = await pool.request()
            .input('email', sql.VarChar(100), email)
            .input('sifre', sql.VarChar(100), password)
            .query(`
                SELECT tc_no, ad, soy_ad, e_mail
                FROM Yolcu 
                WHERE e_mail = @email AND sifre = @sifre
            `);

        if (result.recordset.length > 0) {
            const user = result.recordset[0];
            req.session.user = {
                id: user.tc_no,
                tc_no: user.tc_no,
                ad: user.ad,
                soy_ad: user.soy_ad,
                email: user.e_mail,
                rol: 'YOLCU'
            };
            res.json({
                success: true,
                message: "Giriş başarılı",
                rol: 'YOLCU',
                redirect: 'index.html',
                user: req.session.user
            });
        } else {
            res.json({ success: false, message: "Hatalı e-posta veya şifre girdiniz!" });
        }
    } catch (err) {
        console.error("Giriş Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ KAYIT API'Sİ (@biletbul.com ZORUNLU)
app.post('/api/firma/register', async (req, res) => {
    try {
        const { ad, soyad, email, sifre, firma_id } = req.body;

        if (!email || !email.toLowerCase().endsWith('@biletbul.com')) {
            return res.status(400).json({
                success: false,
                message: "Firma yetkilisi kaydı için @biletbul.com uzantılı e-posta adresi zorunludur!"
            });
        }

        const pool = await sql.connect(dbConfig);

        const checkResult = await pool.request()
            .input('email', sql.VarChar(100), email)
            .query(`SELECT yetkili_id FROM Firma_Yetkilisi WHERE e_mail = @email`);

        if (checkResult.recordset.length > 0) {
            return res.json({ success: false, message: "Bu kurumsal e-posta adresi zaten kayıtlı!" });
        }

        await pool.request()
            .input('ad', sql.VarChar(50), ad)
            .input('soyad', sql.VarChar(50), soyad)
            .input('email', sql.VarChar(100), email)
            .input('sifre', sql.VarChar(100), sifre)
            .input('firma_id', sql.Int, parseInt(firma_id))
            .query(`
                INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
                VALUES (@ad, @soyad, @email, @sifre, @firma_id)
            `);

        res.json({ success: true, message: "Firma yetkilisi kaydı başarıyla oluşturuldu." });
    } catch (err) {
        console.error("Firma Yetkilisi Kayıt Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// AKTİF OTURUM BİLGİSİ KONTROLÜ
app.get('/api/me', (req, res) => {
    if (!req.session.user) {
        return res.json({ loggedIn: false });
    }
    res.json({ loggedIn: true, user: req.session.user });
});

// ÇIKIŞ YAPMA API'Sİ
app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true, message: "Çıkış yapıldı." });
    });
});

// FİRMA YETKİLİSİ: KENDİ OTOBÜS VE SEFERLERİNİ GETİRME
app.get('/api/firma/panel-verileri', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const pool = await sql.connect(dbConfig);

        const otobusler = await pool.request()
            .input('firmaId', sql.Int, firmaId)
            .query(`
                SELECT 
                    O.otobus_id, 
                    O.plaka,
                    O.total_koltuk_sayisi,
                    COUNT(S.sefer_id) AS sefer_sayisi
                FROM Otobus O
                LEFT JOIN Sefer S ON O.otobus_id = S.sefer_otobus_id
                WHERE O.ot_firma_id = @firmaId
                GROUP BY O.otobus_id, O.plaka, O.total_koltuk_sayisi
                ORDER BY O.otobus_id ASC
            `);

        const seferler = await pool.request()
            .input('firmaId', sql.Int, firmaId)
            .query(`
                SELECT 
                    S.sefer_id, S.sefer_tarihi, S.kalkis_saati, S.varis_saati,
                    S.kalkis_sehri, S.varis_sehri, S.peron, S.fiyat,
                    O.otobus_id, O.plaka, O.total_koltuk_sayisi,
                    COUNT(K.bilet_id) AS satilan_koltuk
                FROM Sefer S
                INNER JOIN Otobus O ON S.sefer_otobus_id = O.otobus_id
                LEFT JOIN Koltuk K ON S.sefer_id = K.sefer_id AND K.bilet_id IS NOT NULL
                WHERE O.ot_firma_id = @firmaId
                GROUP BY S.sefer_id, S.sefer_tarihi, S.kalkis_saati, S.varis_saati,
                         S.kalkis_sehri, S.varis_sehri, S.peron, S.fiyat, O.otobus_id, O.plaka, O.total_koltuk_sayisi
                ORDER BY S.sefer_tarihi DESC, S.kalkis_saati ASC
            `);

        res.json({
            success: true,
            yetkili: req.session.user,
            otobusler: otobusler.recordset,
            seferler: seferler.recordset
        });
    } catch (err) {
        console.error("Firma Panel Verileri Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ: YENİ OTOBÜS EKLEME (PLAKA + KAPASİTE)
app.post('/api/firma/otobus-ekle', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const temizPlaka = (req.body.plaka || '').trim().toUpperCase().replace(/\s+/g, ' ');
        const koltukSayisi = parseInt(req.body.total_koltuk_sayisi);

        if (!temizPlaka || temizPlaka.length < 5) {
            return res.status(400).json({ success: false, message: "Lütfen geçerli bir otobüs plakası giriniz (Örn: 46 MR 202)!" });
        }

        if (!koltukSayisi || koltukSayisi < 10 || koltukSayisi > 65) {
            return res.status(400).json({ success: false, message: "Koltuk sayısı 10 ile 65 arasında olmalıdır!" });
        }

        const pool = await sql.connect(dbConfig);

        const plakaKontrol = await pool.request()
            .input('plaka', sql.VarChar(20), temizPlaka)
            .query(`SELECT otobus_id FROM Otobus WHERE plaka = @plaka`);

        if (plakaKontrol.recordset.length > 0) {
            return res.status(400).json({ success: false, message: `${temizPlaka} plakalı otobüs sistemde zaten kayıtlı!` });
        }

        const maxIdRes = await pool.request().query(`SELECT ISNULL(MAX(otobus_id), 100) + 1 AS yeni_id FROM Otobus`);
        const yeniOtobusId = maxIdRes.recordset[0].yeni_id;

        await pool.request()
            .input('otobus_id', sql.Int, yeniOtobusId)
            .input('plaka', sql.VarChar(20), temizPlaka)
            .input('koltuk', sql.Int, koltukSayisi)
            .input('firma_id', sql.Int, firmaId)
            .query(`
                INSERT INTO Otobus (otobus_id, plaka, total_koltuk_sayisi, ot_firma_id)
                VALUES (@otobus_id, @plaka, @koltuk, @firma_id)
            `);

        res.json({ success: true, message: `Otobüs #${yeniOtobusId} (${temizPlaka}) filonuza eklendi!`, otobus_id: yeniOtobusId });
    } catch (err) {
        console.error("Otobüs Ekleme Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ: OTOBÜS ÇIKARMA (SİLME)
app.delete('/api/firma/otobus/:otobusId', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const otobusId = parseInt(req.params.otobusId);
        const pool = await sql.connect(dbConfig);

        const sahipKontrol = await pool.request()
            .input('otobusId', sql.Int, otobusId)
            .input('firmaId', sql.Int, firmaId)
            .query(`SELECT otobus_id, plaka FROM Otobus WHERE otobus_id = @otobusId AND ot_firma_id = @firmaId`);

        if (sahipKontrol.recordset.length === 0) {
            return res.status(403).json({ success: false, message: "Bu otobüs firmanıza ait değil!" });
        }

        const plaka = sahipKontrol.recordset[0].plaka;

        const seferKontrol = await pool.request()
            .input('otobusId', sql.Int, otobusId)
            .query(`SELECT COUNT(*) AS adet FROM Sefer WHERE sefer_otobus_id = @otobusId`);

        if (seferKontrol.recordset[0].adet > 0) {
            return res.status(400).json({
                success: false,
                message: `Otobüs #${otobusId} (${plaka}) üzerine tanımlı ${seferKontrol.recordset[0].adet} adet sefer bulunuyor. Önce ilgili seferleri silmelisiniz!`
            });
        }

        await pool.request()
            .input('otobusId', sql.Int, otobusId)
            .input('firmaId', sql.Int, firmaId)
            .query(`DELETE FROM Otobus WHERE otobus_id = @otobusId AND ot_firma_id = @firmaId`);

        res.json({ success: true, message: `Otobüs #${otobusId} (${plaka}) filodan çıkarıldı.` });
    } catch (err) {
        console.error("Otobüs Silme Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ: KENDİ FİRMASINA YENİ SEFER EKLEME (DİNAMİK FİYAT ZORUNLU)
app.post('/api/firma/sefer-ekle', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const { sefer_tarihi, kalkis_saati, varis_saati, kalkis_sehri, varis_sehri, peron, otobus_id, fiyat } = req.body;
        const parsedFiyat = parseFloat(fiyat);

        if (!parsedFiyat || parsedFiyat <= 0) {
            return res.status(400).json({ success: false, message: "Lütfen 0'dan büyük geçerli bir bilet fiyatı giriniz!" });
        }

        const pool = await sql.connect(dbConfig);

        const otobusKontrol = await pool.request()
            .input('otobusId', sql.Int, parseInt(otobus_id))
            .input('firmaId', sql.Int, firmaId)
            .query(`SELECT otobus_id FROM Otobus WHERE otobus_id = @otobusId AND ot_firma_id = @firmaId`);

        if (otobusKontrol.recordset.length === 0) {
            return res.status(403).json({ success: false, message: "Bu otobüs firmanıza ait değil!" });
        }

        const maxId = await pool.request().query(`SELECT ISNULL(MAX(sefer_id), 500) + 1 AS yeni_id FROM Sefer`);
        const yeniSeferId = maxId.recordset[0].yeni_id;

        await pool.request()
            .input('sefer_id', sql.Int, yeniSeferId)
            .input('sefer_tarihi', sql.Date, sefer_tarihi)
            .input('kalkis_saati', sql.VarChar(8), kalkis_saati.length === 5 ? kalkis_saati + ':00' : kalkis_saati)
            .input('varis_saati', sql.VarChar(8), varis_saati.length === 5 ? varis_saati + ':00' : varis_saati)
            .input('kalkis_sehri', sql.VarChar(50), kalkis_sehri)
            .input('varis_sehri', sql.VarChar(50), varis_sehri)
            .input('peron', sql.Int, parseInt(peron))
            .input('otobus_id', sql.Int, parseInt(otobus_id))
            .input('fiyat', sql.Decimal(10, 2), parsedFiyat)
            .query(`
                INSERT INTO Sefer (sefer_id, sefer_tarihi, kalkis_saati, varis_saati, kalkis_sehri, varis_sehri, peron, sefer_otobus_id, fiyat)
                VALUES (@sefer_id, @sefer_tarihi, @kalkis_saati, @varis_saati, @kalkis_sehri, @varis_sehri, @peron, @otobus_id, @fiyat)
            `);

        res.json({ success: true, message: `Sefer #${yeniSeferId} (${parsedFiyat} ₺) başarıyla yayınlandı!`, sefer_id: yeniSeferId });
    } catch (err) {
        console.error("Sefer Ekleme Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ: SEFER ÇIKARMA (SİLME)
app.delete('/api/firma/sefer/:seferId', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const seferId = parseInt(req.params.seferId);
        const pool = await sql.connect(dbConfig);

        const seferKontrol = await pool.request()
            .input('seferId', sql.Int, seferId)
            .input('firmaId', sql.Int, firmaId)
            .query(`
                SELECT S.sefer_id 
                FROM Sefer S
                INNER JOIN Otobus O ON S.sefer_otobus_id = O.otobus_id
                WHERE S.sefer_id = @seferId AND O.ot_firma_id = @firmaId
            `);

        if (seferKontrol.recordset.length === 0) {
            return res.status(403).json({ success: false, message: "Bu sefer firmanıza ait değil veya bulunamadı!" });
        }

        const biletKontrol = await pool.request()
            .input('seferId', sql.Int, seferId)
            .query(`SELECT COUNT(*) AS adet FROM Bilet WHERE sefer_id = @seferId`);

        if (biletKontrol.recordset[0].adet > 0) {
            return res.status(400).json({
                success: false,
                message: `Sefer #${seferId} için kayıtlı ${biletKontrol.recordset[0].adet} adet bilet bulunduğu için sefer silinemez!`
            });
        }

        await pool.request()
            .input('seferId', sql.Int, seferId)
            .query(`
                DELETE FROM Koltuk WHERE sefer_id = @seferId;
                DELETE FROM Sefer WHERE sefer_id = @seferId;
            `);

        res.json({ success: true, message: `Sefer #${seferId} başarıyla kaldırıldı.` });
    } catch (err) {
        console.error("Sefer Silme Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// FİRMA YETKİLİSİ: KENDİ SEFERİNDEKİ YOLCULARI LİSTELEME
app.get('/api/firma/sefer/:seferId/yolcular', firmaYetkilisiZorunlu, async (req, res) => {
    try {
        const firmaId = req.session.user.firma_id;
        const pool = await sql.connect(dbConfig);

        const result = await pool.request()
            .input('seferId', sql.Int, parseInt(req.params.seferId))
            .input('firmaId', sql.Int, firmaId)
            .query(`
                SELECT K.koltuk_no, B.bilet_id AS pnr, Y.ad + ' ' + Y.soy_ad AS yolcu, Y.cinsiyet, Y.telefon
                FROM Koltuk K
                INNER JOIN Sefer S ON K.sefer_id = S.sefer_id
                INNER JOIN Otobus OB ON S.sefer_otobus_id = OB.otobus_id
                INNER JOIN Bilet B ON K.bilet_id = B.bilet_id
                INNER JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                INNER JOIN Yolcu Y ON SA.tc_no = Y.tc_no
                WHERE K.sefer_id = @seferId AND OB.ot_firma_id = @firmaId AND K.bilet_id IS NOT NULL
                ORDER BY K.koltuk_no ASC
            `);

        res.json({ success: true, yolcular: result.recordset });
    } catch (err) {
        console.error("Yolcu Listesi Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ÜYE KAYIT API'Sİ
app.post('/api/register', async (req, res) => {
    try {
        const { tcNo, ad, soyad, cinsiyet, telefon, email, sifre } = req.body;
        const pool = await sql.connect(dbConfig);

        const checkResult = await pool.request()
            .input('tc', sql.Char(11), tcNo)
            .input('email', sql.VarChar(100), email)
            .query(`SELECT tc_no FROM Yolcu WHERE tc_no = @tc OR e_mail = @email`);

        if (checkResult.recordset.length > 0) {
            return res.json({ success: false, message: "Bu TC Kimlik Numarası veya E-Posta adresi zaten sistemde kayıtlı!" });
        }

        await pool.request()
            .input('tc', sql.Char(11), tcNo)
            .input('ad', sql.VarChar(50), ad)
            .input('soyad', sql.VarChar(50), soyad)
            .input('cinsiyet', sql.Char(1), cinsiyet)
            .input('telefon', sql.VarChar(15), telefon)
            .input('email', sql.VarChar(100), email)
            .input('sifre', sql.VarChar(100), sifre)
            .query(`
                INSERT INTO Yolcu (tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre)
                VALUES (@tc, @ad, @soyad, @cinsiyet, @telefon, @email, @sifre)
            `);

        res.json({ success: true, message: "Kayıt başarıyla oluşturuldu." });
    } catch (err) {
        console.error("Kayıt Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// BİLET (PNR) SORGULAMA API'Sİ
app.post('/api/sorgula', async (req, res) => {
    try {
        const { pnr, iletisim } = req.body;
        const pool = await sql.connect(dbConfig);

        const result = await pool.request()
            .input('pnr', sql.Int, parseInt(pnr))
            .input('iletisim', sql.VarChar(100), iletisim)
            .query(`
                SELECT 
                    B.bilet_id,
                    Y.ad + ' ' + Y.soy_ad AS yolcu,
                    F.firma_adi,
                    S.kalkis_sehri + ' ➔ ' + S.varis_sehri AS guzergah,
                    S.sefer_tarihi,
                    S.kalkis_saati,
                    K.koltuk_no,
                    O.odeme_durumu
                FROM Bilet B
                INNER JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                INNER JOIN Yolcu Y ON SA.tc_no = Y.tc_no
                INNER JOIN Sefer S ON B.sefer_id = S.sefer_id
                INNER JOIN Otobus OB ON S.sefer_otobus_id = OB.otobus_id
                INNER JOIN Firma F ON OB.ot_firma_id = F.firma_id
                INNER JOIN Koltuk K ON B.bilet_id = K.bilet_id
                INNER JOIN Odeme O ON SA.odeme_id = O.odeme_id
                WHERE B.bilet_id = @pnr AND (Y.e_mail = @iletisim OR Y.telefon = @iletisim)
            `);

        if (result.recordset.length > 0) {
            res.json({ success: true, bilet: result.recordset[0] });
        } else {
            res.json({ success: false, message: "Bilet bulunamadı. Lütfen PNR numaranızı ve iletişim bilginizi kontrol edin." });
        }
    } catch (err) {
        console.error("Sorgulama Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// KULLANICININ TÜM BİLETLERİNİ GETİRME API'Sİ
app.post('/api/biletlerim', async (req, res) => {
    try {
        const { email, sifre } = req.body;
        const pool = await sql.connect(dbConfig);

        const authResult = await pool.request()
            .input('email', sql.VarChar(100), email)
            .input('sifre', sql.VarChar(100), sifre)
            .query(`SELECT tc_no, ad, soy_ad FROM Yolcu WHERE e_mail = @email AND sifre = @sifre`);

        if (authResult.recordset.length === 0) {
            return res.json({ success: false, message: "E-Posta veya Şifre hatalı!" });
        }

        const tcNo = authResult.recordset[0].tc_no;

        const biletResult = await pool.request()
            .input('tc_no', sql.Char(11), tcNo)
            .query(`
                SELECT 
                    B.bilet_id,
                    F.firma_adi,
                    S.kalkis_sehri + ' ➔ ' + S.varis_sehri AS guzergah,
                    S.sefer_tarihi,
                    S.kalkis_saati,
                    K.koltuk_no,
                    B.fiyat
                FROM Bilet B
                INNER JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                INNER JOIN Sefer S ON B.sefer_id = S.sefer_id
                INNER JOIN Otobus OB ON S.sefer_otobus_id = OB.otobus_id
                INNER JOIN Firma F ON OB.ot_firma_id = F.firma_id
                INNER JOIN Koltuk K ON B.bilet_id = K.bilet_id
                WHERE SA.tc_no = @tc_no
                ORDER BY S.sefer_tarihi DESC, S.kalkis_saati DESC
            `);

        res.json({ success: true, biletler: biletResult.recordset });

    } catch (err) {
        console.error("Biletleri Getirme Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// İADE EKRANI İÇİN BİLET DETAYINI GETİR
app.get('/api/bilet-detay/:pnr', async (req, res) => {
    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request()
            .input('pnr', sql.Int, req.params.pnr)
            .query(`
                SELECT B.bilet_id, Y.ad + ' ' + Y.soy_ad AS yolcu, B.fiyat, 
                       S.kalkis_sehri + ' ➔ ' + S.varis_sehri AS guzergah, S.sefer_tarihi 
                FROM Bilet B
                JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
                JOIN Yolcu Y ON SA.tc_no = Y.tc_no
                JOIN Sefer S ON B.sefer_id = S.sefer_id
                WHERE B.bilet_id = @pnr
            `);

        if (result.recordset.length > 0) res.json({ success: true, bilet: result.recordset[0] });
        else res.json({ success: false, message: "Bilet bulunamadı." });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// BİLET İPTAL ETME (İADE) API'Sİ
app.post('/api/iade-et', async (req, res) => {
    try {
        const { pnr } = req.body;
        const pool = await sql.connect(dbConfig);
        await pool.request()
            .input('p_bilet_id', sql.Int, parseInt(pnr))
            .execute('SP_BiletIade');

        res.json({ success: true, message: "İade başarılı." });
    } catch (err) {
        console.error("İade Hatası:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.post('/api/uye-sifre-dogrula', async (req, res) => {
    try {
        const { email, sifre } = req.body;
        const pool = await sql.connect(dbConfig);

        const result = await pool.request()
            .input('email', sql.VarChar, email)
            .input('sifre', sql.VarChar, sifre)
            .query("SELECT * FROM Kullanici WHERE email = @email AND sifre = @sifre");

        if (result.recordset.length > 0) {
            res.json({ success: true });
        } else {
            res.json({ success: false, message: "Üye şifreniz hatalı!" });
        }
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Sistem Yayında: http://localhost:${PORT}`);
});