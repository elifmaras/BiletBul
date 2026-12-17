USE [Otobus-Bilet];
GO

-- ==========================================
-- 1. TABLO OLU�TURMA (SCHEMA)
-- ==========================================
CREATE TABLE Firma (
    firma_id INT PRIMARY KEY,
    firma_adi VARCHAR(100),
    firma_tel VARCHAR(15),
    firma_e_mail VARCHAR(100)
);

CREATE TABLE Otobus (
    otobus_id INT PRIMARY KEY,
    total_koltuk_sayisi INT,
    ot_firma_id INT,
    FOREIGN KEY (ot_firma_id) REFERENCES Firma(firma_id)
);

CREATE TABLE Sefer (
    sefer_id INT PRIMARY KEY,
    sefer_tarihi DATE,
    kalkis_saati TIME(0), -- Saat format� g�ncellendi
    varis_saati TIME(0),  -- Saat format� g�ncellendi
    kalkis_sehri VARCHAR(50), 
    varis_sehri VARCHAR(50),  
    peron INT,
    sefer_otobus_id INT,
    FOREIGN KEY (sefer_otobus_id) REFERENCES Otobus(otobus_id)
);

CREATE TABLE Bilet (
    bilet_id INT PRIMARY KEY,
    sefer_id INT,
    fiyat DECIMAL(10,2),
    satis_tarihi DATETIME,
    FOREIGN KEY (sefer_id) REFERENCES Sefer(sefer_id)
);

CREATE TABLE Koltuk (
    sefer_id INT,
    koltuk_no INT,
    bilet_id INT,
    PRIMARY KEY (sefer_id, koltuk_no),
    FOREIGN KEY (sefer_id) REFERENCES Sefer(sefer_id),
    FOREIGN KEY (bilet_id) REFERENCES Bilet(bilet_id)
);

CREATE TABLE Yolcu (
    tc_no CHAR(11) PRIMARY KEY,
    ad VARCHAR(50),
    soy_ad VARCHAR(50),
    cinsiyet CHAR(1),
    telefon VARCHAR(15),
    e_mail VARCHAR(100),
    sifre VARCHAR(100)
);

CREATE TABLE Kart_Bilgileri (
    kart_id INT PRIMARY KEY,
    kart_no VARCHAR(16),
    son_kullanim VARCHAR(5),
    cvc CHAR(3)
);

CREATE TABLE Odeme (
    odeme_id INT PRIMARY KEY,
    odeme_durumu VARCHAR(20),
    tutar DECIMAL(10,2),
    kart_id INT,
    FOREIGN KEY (kart_id) REFERENCES Kart_Bilgileri(kart_id)
);

CREATE TABLE Iade (
    iade_id INT PRIMARY KEY,
    iade_tutari DECIMAL(10,2),
    iade_tarihi DATETIME,
    odeme_id INT,
    FOREIGN KEY (odeme_id) REFERENCES Odeme(odeme_id)
);

CREATE TABLE Satin_Alir (
    tc_no CHAR(11),
    bilet_id INT,
    odeme_id INT,
    PRIMARY KEY (tc_no, bilet_id, odeme_id),
    FOREIGN KEY (tc_no) REFERENCES Yolcu(tc_no),
    FOREIGN KEY (bilet_id) REFERENCES Bilet(bilet_id),
    FOREIGN KEY (odeme_id) REFERENCES Odeme(odeme_id)
);
GO

-- ==========================================
-- 2. VER� G�R��LER� (D�ZENL� VE GRUPLU)
-- ==========================================

-- FIRMA KAYITLARI
INSERT INTO Firma (firma_id, firma_adi, firma_tel, firma_e_mail) VALUES 
(1, 'Do�a Karadeniz Turizm', '04642223344', 'iletisim@dogakaradeniz.com'),
(2, 'Ye�il Rize Ekspres', '04645556677', 'destek@yesilrize.com'),
(3, 'F�rt�na Tur', '04648889900', 'info@firtinatur.com'),
(4, 'Y�ld�z Turizm', '04662121010', 'info@Yildiz.com'),
(5, 'Y�ld�r�m Turizm', '03462221122', 'iletisim@Yildirim.com'),
(6, 'Mara� Turizm', '03441112233', 'info@maras.com'),
(7, '�nce Turizm', '03125554433', 'info@ince.com');

-- OTOB�S KAYITLARI
INSERT INTO Otobus (otobus_id, total_koltuk_sayisi, ot_firma_id) VALUES 
(101, 40, 1),
(102, 30, 2),
(103, 46, 3),
(104, 38, 4),
(105, 54, 5),
(106, 40, 6), 
(107, 30, 7);

-- SEFER KAYITLARI
INSERT INTO Sefer (sefer_id, sefer_tarihi, kalkis_saati, varis_saati, kalkis_sehri, varis_sehri, peron, sefer_otobus_id) VALUES 
(501, '2026-05-15', '08:00:00', '11:00:00', 'Rize', 'Trabzon', 1, 101),
(507, '2026-05-15', '10:30:00', '13:30:00', 'Rize', 'Trabzon', 3, 106),
(508, '2026-05-15', '18:00:00', '21:00:00', 'Rize', 'Trabzon', 6, 107),
(502, '2026-05-15', '14:00:00', '18:30:00', 'Trabzon', 'Artvin', 3, 102),
(503, '2026-05-16', '09:00:00', '12:00:00', 'Artvin', 'Rize', 2, 103),
(504, '2026-05-20', '22:00:00', '06:00:00', 'Rize', 'Ankara', 5, 101),
(505, '2026-05-25', '20:00:00', '04:30:00', 'Artvin', 'Sivas', 4, 104),
(506, '2026-05-26', '10:00:00', '18:00:00', 'Sivas', 'Rize', 2, 105);

 UPDATE Sefer SET sefer_otobus_id = 106 WHERE sefer_id = 507;
 UPDATE Sefer SET sefer_otobus_id = 107 WHERE sefer_id = 508;

-- YOLCU KAYITLARI
INSERT INTO Yolcu (tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre) VALUES 
('11122233344', 'Ali', '�ay', 'E', '05321112233', 'ali@email.com', 'sifre123'),
('55566677788', 'Ay�e', 'F�nd�k', 'K', '05445556677', 'ayse@email.com', 'ayse456'),
('99900011122', 'Zeynep', 'Dere', 'K', '05051112299', 'zeynep@email.com', 'zeynep789'),
('22233344455', 'Murat', 'Y�lmaz', 'E', '05332223344', 'murat@email.com', 'sifre123'),
('33344455566', 'Elif', 'Kaya', 'K', '05443334455', 'elif@email.com', 'elif456'),
('44455566677', 'Burak', 'Demir', 'E', '05054445566', 'burak@email.com', 'burak789'),
('55511122233', 'Selin', 'Y�lmaz', 'K', '05331112233', 'selin@email.com', '123'),
('66622233344', 'Ahmet', 'Kaya', 'E', '05442223344', 'ahmet@email.com', '123'),
('77733344455', 'Merve', 'Demir', 'K', '05053334455', 'merve@email.com', '123'),
('88844455566', 'Can', 'Y�ld�z', 'E', '05554445566', 'can@email.com', '123');

-- KART B�LG�LER� KAYITLARI
INSERT INTO Kart_Bilgileri (kart_id, kart_no, son_kullanim, cvc) VALUES 
(201, '1234567812345678', '05/29', '123'),
(202, '8765432187654321', '12/27', '456'),
(203, '1111222233334444', '08/30', '999'),
(204, '5555666677778888', '11/28', '777');

-- �DEME KAYITLARI
INSERT INTO Odeme (odeme_id, odeme_durumu, tutar, kart_id) VALUES 
(3001, 'Onayland�', 250.00, 201),
(3002, 'Onayland�', 850.00, 202),
(4001, 'Onayland�', 300.00, 203),
(4002, 'Onayland�', 300.00, 204);

-- B�LET KAYITLARI
INSERT INTO Bilet (bilet_id, sefer_id, fiyat, satis_tarihi) VALUES 
(1001, 501, 250.00, '2026-04-10 10:30:00'),
(1002, 501, 250.00, '2026-04-10 11:15:00'),
(1003, 504, 850.00, '2026-04-12 15:00:00'),
(9999, 501, 500.00, GETDATE()),
(2026, 502, 300.00, GETDATE()),
(3001, 507, 300.00, GETDATE()),
(3002, 507, 300.00, GETDATE()),
(3004, 508, 300.00, GETDATE()),
(3005, 508, 300.00, GETDATE()),
(5001, 507, 300.00, GETDATE()),
(5002, 507, 300.00, GETDATE()),
(5003, 507, 300.00, GETDATE()),
(5004, 507, 300.00, GETDATE()),
(6001, 508, 300.00, GETDATE()),
(6002, 508, 300.00, GETDATE()),
(6003, 508, 300.00, GETDATE());

-- KOLTUK KAYITLARI (Bilet E�le�meleri)
INSERT INTO Koltuk (sefer_id, koltuk_no, bilet_id) VALUES 
(501, 1, 1001),
(501, 2, 1002),
(501, 50, 9999),
(502, 1, NULL),
(504, 15, 1003),
(507, 1, 3001),
(507, 2, 3002),
(507, 7, 5001),
(507, 12, 5002),
(507, 18, 5003),
(507, 25, 5004),
(508, 3, 6001),
(508, 5, 3004),
(508, 6, 3005),
(508, 14, 6002),
(508, 22, 6003);

-- SATIN ALMA �L��K�S� 
INSERT INTO Satin_Alir (tc_no, bilet_id, odeme_id) VALUES 
('11122233344', 1001, 3001),
('11122233344', 9999, 3001),
('55566677788', 1003, 3002),
('22233344455', 3001, 4001), -- Murat (Erkek)
('55566677788', 3002, 4001), -- Ay�e (Kad�n)
('33344455566', 3004, 4002), -- Elif (Kad�n)
('55511122233', 5001, 4001), -- Selin (Kad�n)
('66622233344', 5002, 4001), -- Ahmet (Erkek)
('77733344455', 5003, 4002); -- Merve (Kad�n)
GO

-- ==========================================
-- 3. PROCEDURE, TRIGGER VE VIEW'LAR
-- ==========================================

-- Sefer Arama Procedure
CREATE PROCEDURE UygunSeferleriListele
    @p_kalkis VARCHAR(50), 
    @p_varis VARCHAR(50), 
    @p_tarih DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        S.sefer_id AS [Sefer No], 
        F.firma_adi AS [Firma Ad�], 
        S.kalkis_saati AS [Kalk��], 
        S.varis_saati AS [Var��], 
        S.peron AS [Peron],
        O.total_koltuk_sayisi AS [Kapasite]
    FROM Sefer S
    INNER JOIN Otobus O ON S.sefer_otobus_id = O.otobus_id
    INNER JOIN Firma F ON O.ot_firma_id = F.firma_id
    WHERE S.kalkis_sehri = @p_kalkis 
      AND S.varis_sehri = @p_varis 
      AND S.sefer_tarihi = @p_tarih;
END;
GO

-- Koltuk G�ncelleme Trigger
CREATE TRIGGER KoltukDurumGuncelle
ON Bilet
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE K
    SET K.bilet_id = i.bilet_id
    FROM Koltuk K
    INNER JOIN inserted i ON K.sefer_id = i.sefer_id
    WHERE K.koltuk_no = (
        SELECT TOP 1 koltuk_no 
        FROM Koltuk 
        WHERE sefer_id = i.sefer_id AND bilet_id IS NULL
        ORDER BY koltuk_no ASC
    );
END;
GO

-- Bilet Detay View
CREATE VIEW Bilet_Detay_Sade_View AS
SELECT 
    (Y.ad + ' ' + Y.soy_ad) AS Yolcu,
    F.firma_adi            AS Firma,
    S.kalkis_sehri + '-' + S.varis_sehri AS Rota,
    S.sefer_tarihi         AS Tarih,
    S.kalkis_saati         AS Saat,
    K.koltuk_no            AS Koltuk,
    B.fiyat                AS Tutar
FROM Yolcu Y, Satin_Alir SA, Bilet B, Sefer S, Otobus O, Firma F, Koltuk K
WHERE Y.tc_no = SA.tc_no 
  AND SA.bilet_id = B.bilet_id 
  AND B.sefer_id = S.sefer_id 
  AND S.sefer_otobus_id = O.otobus_id 
  AND O.ot_firma_id = F.firma_id 
  AND B.bilet_id = K.bilet_id;
GO



USE [Otobus-Bilet];
GO

CREATE PROCEDURE SP_BiletSatinAl
    @p_tc_no CHAR(11),
    @p_ad VARCHAR(50),
    @p_soy_ad VARCHAR(50),
    @p_cinsiyet CHAR(1),
    @p_kart_no VARCHAR(16),
    @p_skt VARCHAR(5),
    @p_cvc CHAR(3),
    @p_sefer_id INT,
    @p_koltuk_no INT,
    @p_fiyat DECIMAL(10,2)
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. YOLCU KONTROL� (E�er sisteme ilk kez giriyorsa kaydet)
        IF NOT EXISTS (SELECT 1 FROM Yolcu WHERE tc_no = @p_tc_no)
        BEGIN
            INSERT INTO Yolcu (tc_no, ad, soy_ad, cinsiyet, telefon, e_mail, sifre)
            VALUES (@p_tc_no, @p_ad, @p_soy_ad, @p_cinsiyet, 'Belirtilmedi', @p_tc_no+'@biletbul.com', '1234');
        END

        -- 2. KART KONTROL� (Daha �nce yoksa kaydet)
        DECLARE @v_kart_id INT;
        SELECT @v_kart_id = kart_id FROM Kart_Bilgileri WHERE kart_no = @p_kart_no;

        IF @v_kart_id IS NULL
        BEGIN
            SELECT @v_kart_id = ISNULL(MAX(kart_id), 200) + 1 FROM Kart_Bilgileri;
            INSERT INTO Kart_Bilgileri (kart_id, kart_no, son_kullanim, cvc)
            VALUES (@v_kart_id, @p_kart_no, @p_skt, @p_cvc);
        END

        -- 3. �DEMEY� AL
        DECLARE @v_odeme_id INT;
        SELECT @v_odeme_id = ISNULL(MAX(odeme_id), 4000) + 1 FROM Odeme;
        INSERT INTO Odeme (odeme_id, odeme_durumu, tutar, kart_id)
        VALUES (@v_odeme_id, 'Onayland�', @p_fiyat, @v_kart_id);

        -- 4. B�LET� KES
        DECLARE @v_bilet_id INT;
        SELECT @v_bilet_id = ISNULL(MAX(bilet_id), 7000) + 1 FROM Bilet;
        INSERT INTO Bilet (bilet_id, sefer_id, fiyat, satis_tarihi)
        VALUES (@v_bilet_id, @p_sefer_id, @p_fiyat, GETDATE());

        -- 5. KOLTU�U REZERVE ET
        INSERT INTO Koltuk (sefer_id, koltuk_no, bilet_id)
        VALUES (@p_sefer_id, @p_koltuk_no, @v_bilet_id);

        -- 6. SATIN ALMA �L��K�S�N� KUR (Bileti, Yolcuya ve �demeye Ba�la)
        INSERT INTO Satin_Alir (tc_no, bilet_id, odeme_id)
        VALUES (@p_tc_no, @v_bilet_id, @v_odeme_id);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        DECLARE @ErrorMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMsg, 16, 1);
    END CATCH
END;
GO

-- KULLANICIN �YE G�R��� YOKSA HATA MESAJI FIRLATMASI ���N ALTER PROCEDURE
USE [Otobus-Bilet];
GO

ALTER PROCEDURE SP_BiletSatinAl
    @p_tc_no CHAR(11),
    @p_ad VARCHAR(50),
    @p_soy_ad VARCHAR(50),
    @p_cinsiyet CHAR(1),
    @p_kart_no VARCHAR(16),
    @p_skt VARCHAR(5),
    @p_cvc CHAR(3),
    @p_sefer_id INT,
    @p_koltuk_no INT,
    @p_fiyat DECIMAL(10,2)
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. G�VENL�K KONTROL� (Sadece kay�tl� �yeler bilet alabilir!)
        IF NOT EXISTS (SELECT 1 FROM Yolcu WHERE tc_no = @p_tc_no)
        BEGIN
            -- E�er TC veritaban�nda (Yolcu tablosunda) yoksa, �zel bir hata f�rlat ve i�lemi durdur.
            RAISERROR('Sadece sisteme kay�tl� �yeler bilet alabilir! L�tfen ge�erli bir TC Kimlik No giriniz.', 16, 1);
        END

        -- 2. KART KONTROL� (Yeni kartla �deme yapabilirler, kart� sisteme kaydederiz)
        DECLARE @v_kart_id INT;
        SELECT @v_kart_id = kart_id FROM Kart_Bilgileri WHERE kart_no = @p_kart_no;

        IF @v_kart_id IS NULL
        BEGIN
            SELECT @v_kart_id = ISNULL(MAX(kart_id), 200) + 1 FROM Kart_Bilgileri;
            INSERT INTO Kart_Bilgileri (kart_id, kart_no, son_kullanim, cvc)
            VALUES (@v_kart_id, @p_kart_no, @p_skt, @p_cvc);
        END

        -- 3. �DEMEY� AL
        DECLARE @v_odeme_id INT;
        SELECT @v_odeme_id = ISNULL(MAX(odeme_id), 4000) + 1 FROM Odeme;
        INSERT INTO Odeme (odeme_id, odeme_durumu, tutar, kart_id)
        VALUES (@v_odeme_id, 'Onayland�', @p_fiyat, @v_kart_id);

        -- 4. B�LET� KES
        DECLARE @v_bilet_id INT;
        SELECT @v_bilet_id = ISNULL(MAX(bilet_id), 7000) + 1 FROM Bilet;
        INSERT INTO Bilet (bilet_id, sefer_id, fiyat, satis_tarihi)
        VALUES (@v_bilet_id, @p_sefer_id, @p_fiyat, GETDATE());

        -- 5. KOLTU�U REZERVE ET
        INSERT INTO Koltuk (sefer_id, koltuk_no, bilet_id)
        VALUES (@p_sefer_id, @p_koltuk_no, @v_bilet_id);

        -- 6. SATIN ALMA �L��K�S�N� KUR
        INSERT INTO Satin_Alir (tc_no, bilet_id, odeme_id)
        VALUES (@p_tc_no, @v_bilet_id, @v_odeme_id);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION; -- Hata olursa hi�bir �eyi kaydetme, geri al!
        
        DECLARE @ErrorMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMsg, 16, 1);
    END CATCH
END;
GO


--�ADE KODLARI
USE [Otobus-Bilet];
GO

CREATE PROCEDURE SP_BiletIade
    @p_bilet_id INT
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;
        
        DECLARE @v_odeme_id INT;
        SELECT @v_odeme_id = odeme_id FROM Satin_Alir WHERE bilet_id = @p_bilet_id;

        -- 1. �demeyi "�ade Edildi" olarak g�ncelle ki muhasebe kayd�m�z dursun
        UPDATE Odeme SET odeme_durumu = '�ade Edildi' WHERE odeme_id = @v_odeme_id;

        -- 2. Koltu�u bo�a ��kar (Ba�ka m��teri alabilsin diye)
        DELETE FROM Koltuk WHERE bilet_id = @p_bilet_id;

        -- 3. Sat�n alma ili�kisini kopar ve bileti sil
        DELETE FROM Satin_Alir WHERE bilet_id = @p_bilet_id;
        DELETE FROM Bilet WHERE bilet_id = @p_bilet_id;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        DECLARE @ErrorMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMsg, 16, 1);
    END CATCH
END;
GO

--�ADE TABLOSU OLU�MASI ���N TRANSACT�ON g�ncellenmi�
USE [Otobus-Bilet];
GO

ALTER PROCEDURE SP_BiletIade
    @p_bilet_id INT
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;
        
        DECLARE @v_odeme_id INT;
        DECLARE @v_tutar DECIMAL(10,2);

        -- 1. �ade edilecek biletin �deme ID'sini ve �denen tutar� bulal�m
        SELECT @v_odeme_id = odeme_id FROM Satin_Alir WHERE bilet_id = @p_bilet_id;
        SELECT @v_tutar = tutar FROM Odeme WHERE odeme_id = @v_odeme_id;

        -- 2. �ADE tablosuna kayd�m�z� ekleyelim (Eksik olan ve tablonun bo� kalmas�na sebep olan k�s�m)
        DECLARE @v_iade_id INT;
        SELECT @v_iade_id = ISNULL(MAX(iade_id), 8000) + 1 FROM Iade; -- ID'yi otomatik art�r

        INSERT INTO Iade (iade_id, iade_tutari, iade_tarihi, odeme_id)
        VALUES (@v_iade_id, @v_tutar, GETDATE(), @v_odeme_id);

        -- 3. �demeyi "�ade Edildi" olarak g�ncelle ki muhasebe kayd�m�z dursun
        UPDATE Odeme SET odeme_durumu = '�ade Edildi' WHERE odeme_id = @v_odeme_id;

        -- 4. Koltu�u bo�a ��kar (Ba�ka m��teri alabilsin diye bilet_id'yi NULL yap�yoruz)
        -- D�KKAT: Delete yerine Update yap�yoruz ki koltuk numaram�z sistemde fiziksel olarak kalmaya devam etsin, sadece bo�als�n.
        UPDATE Koltuk SET bilet_id = NULL WHERE bilet_id = @p_bilet_id;

        -- D�KKAT: Bilet ve Satin_Alir tablolar�ndan DELETE yapm�yoruz!
        -- Bilet sistemde duracak, sadece �deme durumu "�ade Edildi" oldu�u i�in iade edildi�ini anlayaca��z.

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        DECLARE @ErrorMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMsg, 16, 1);
    END CATCH
END;
GO



--G�NCEL �YELER�N AD SOYAD TC MA�L S�FRE B�LG�LER�
USE [Otobus-Bilet];
GO

SELECT 
    ad AS [Ad], 
    soy_ad AS [Soyad], 
    tc_no AS [TC No], 
    e_mail AS [E-Posta], 
    sifre AS [�ifre]
FROM Yolcu;





--�ADE ED�LEN B�LETLER
SELECT 
    I.iade_id AS [�ade ��lem No],
    I.iade_tutari AS [�ade Tutar�],
    I.iade_tarihi AS [�ade Tarihi],
    Y.ad + ' ' + Y.soy_ad AS [Yolcu Ad� Soyad�],
    Y.tc_no AS [TC Kimlik],
    B.bilet_id AS [�ptal Edilen PNR],
    O.odeme_durumu AS [�deme Son Durum]
FROM Iade I
JOIN Odeme O ON I.odeme_id = O.odeme_id
JOIN Satin_Alir SA ON O.odeme_id = SA.odeme_id
JOIN Yolcu Y ON SA.tc_no = Y.tc_no
JOIN Bilet B ON SA.bilet_id = B.bilet_id
ORDER BY I.iade_tarihi DESC;





--K�M HANG� B�LET� ALMI� SORGUSU
USE [Otobus-Bilet];
GO

SELECT 
    B.bilet_id AS [PNR Kodu],
    Y.ad + ' ' + Y.soy_ad AS [Yolcu Ad�],
    Y.e_mail AS [E-Posta],
    F.firma_adi AS [Firma],
    S.kalkis_sehri + ' - ' + S.varis_sehri AS [G�zergah],
    S.sefer_tarihi AS [Tarih],
    S.kalkis_saati AS [Saat],
    K.koltuk_no AS [Koltuk No],
    B.fiyat AS [�denen Tutar]
FROM Bilet B
INNER JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
INNER JOIN Yolcu Y ON SA.tc_no = Y.tc_no
INNER JOIN Koltuk K ON B.bilet_id = K.bilet_id
INNER JOIN Sefer S ON B.sefer_id = S.sefer_id
INNER JOIN Otobus OB ON S.sefer_otobus_id = OB.otobus_id
INNER JOIN Firma F ON OB.ot_firma_id = F.firma_id
ORDER BY B.bilet_id DESC;




--PNR KODLARI VE E�LE�T�KLER� E-POSTALAR SORGUSU
USE [Otobus-Bilet];
GO
SELECT TOP 5 B.bilet_id AS [B�LET�N PNR KODU], Y.e_mail AS [E�LE�EN E-POSTA]
FROM Bilet B
JOIN Satin_Alir SA ON B.bilet_id = SA.bilet_id
JOIN Yolcu Y ON SA.tc_no = Y.tc_no
ORDER BY B.satis_tarihi DESC;





-- EN SON SATILANDAN �LK SATILANA DO�RU B�LETLER�N TEST KODU
USE [Otobus-Bilet];
GO

SELECT TOP 5
    Y.ad AS [Yolcu Ad�], 
    Y.soy_ad AS [Soyad�], 
    Y.tc_no AS [TC Kimlik], 
    Y.cinsiyet AS [Cinsiyet],
    K.koltuk_no AS [Koltuk No],
    O.tutar AS [�denen Tutar], 
    KB.kart_no AS [Kullan�lan Kart]
FROM Satin_Alir SA
JOIN Yolcu Y ON SA.tc_no = Y.tc_no
JOIN Bilet B ON SA.bilet_id = B.bilet_id
JOIN Koltuk K ON B.bilet_id = K.bilet_id
JOIN Odeme O ON SA.odeme_id = O.odeme_id
JOIN Kart_Bilgileri KB ON O.kart_id = KB.kart_id
ORDER BY B.satis_tarihi DESC;

USE [Otobus-Bilet];
GO

-- FİRMA YETKİLİSİ TABLOSU (@biletbul.com ZORUNLULUĞU İLE)
CREATE TABLE Firma_Yetkilisi (
    yetkili_id INT IDENTITY(1,1) PRIMARY KEY,
    ad VARCHAR(50) NOT NULL,
    soy_ad VARCHAR(50) NOT NULL,
    e_mail VARCHAR(100) UNIQUE NOT NULL,
    sifre VARCHAR(100) NOT NULL,
    firma_id INT NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'FIRMA_SAHIBI',
    CONSTRAINT FK_FirmaYetkilisi_Firma FOREIGN KEY (firma_id) REFERENCES Firma(firma_id),
    CONSTRAINT CK_FirmaYetkilisi_Email CHECK (e_mail LIKE '%_@biletbul.com')
);
GO

-- ÖRNEK FİRMA YETKİLİLERİ
INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id) VALUES
('Elif', 'Maraş', 'elif.maras@biletbul.com', 'maras123', 6),
('Hidayet', 'Takcı', 'hidayet.takci@biletbul.com', 'hidayet123', 7),
('Ahmet', 'Karadeniz', 'ahmet.karadeniz@biletbul.com', 'doga123', 1);
GO

USE [Otobus-Bilet];
GO

-- =========================================================
--  OTOBÜS PLAKA VE SEFER FİYAT GÜNCELLEMELERİ (VARSAYILANSIZ)
-- =========================================================
USE [Otobus-Bilet];
GO

-- 1. Otobüs tablosuna zorunlu ve benzersiz plaka sütunu
IF COL_LENGTH('Otobus', 'plaka') IS NULL
BEGIN
    ALTER TABLE Otobus ADD plaka VARCHAR(20) NULL;
END
GO

UPDATE Otobus SET plaka = '61 DK 101' WHERE otobus_id = 101 AND plaka IS NULL;
UPDATE Otobus SET plaka = '53 YR 102' WHERE otobus_id = 102 AND plaka IS NULL;
UPDATE Otobus SET plaka = '53 FT 103' WHERE otobus_id = 103 AND plaka IS NULL;
UPDATE Otobus SET plaka = '34 YL 104' WHERE otobus_id = 104 AND plaka IS NULL;
UPDATE Otobus SET plaka = '06 YD 105' WHERE otobus_id = 105 AND plaka IS NULL;
UPDATE Otobus SET plaka = '46 MR 106' WHERE otobus_id = 106 AND plaka IS NULL;
UPDATE Otobus SET plaka = '58 IN 107' WHERE otobus_id = 107 AND plaka IS NULL;
UPDATE Otobus SET plaka = '34 BB ' + CAST(otobus_id AS VARCHAR(10)) WHERE plaka IS NULL;
GO

ALTER TABLE Otobus ALTER COLUMN plaka VARCHAR(20) NOT NULL;
IF OBJECT_ID('UQ_Otobus_Plaka', 'UQ') IS NULL
BEGIN
    ALTER TABLE Otobus ADD CONSTRAINT UQ_Otobus_Plaka UNIQUE (plaka);
END
GO

-- 2. Sefer tablosuna varsayılansız (DEFAULT olmadan) fiyat sütunu
IF COL_LENGTH('Sefer', 'fiyat') IS NULL
BEGIN
    ALTER TABLE Sefer ADD fiyat DECIMAL(10,2) NULL;
END
GO

DECLARE @ConstraintName NVARCHAR(200);
SELECT @ConstraintName = dc.name
FROM sys.default_constraints dc
JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
WHERE dc.parent_object_id = OBJECT_ID('Sefer') AND c.name = 'fiyat';

IF @ConstraintName IS NOT NULL
    EXEC('ALTER TABLE Sefer DROP CONSTRAINT [' + @ConstraintName + ']');
GO

UPDATE Sefer SET fiyat = 350.00 WHERE fiyat IS NULL;
GO

ALTER TABLE Sefer ALTER COLUMN fiyat DECIMAL(10,2) NOT NULL;
IF OBJECT_ID('CK_Sefer_Fiyat', 'C') IS NULL
BEGIN
    ALTER TABLE Sefer ADD CONSTRAINT CK_Sefer_Fiyat CHECK (fiyat > 0);
END
GO

-- 3. Sefer Arama Procedure (S.fiyat dahil güncel hali)
ALTER PROCEDURE [dbo].[UygunSeferleriListele]
    @p_kalkis VARCHAR(50),
    @p_varis VARCHAR(50),
    @p_tarih DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        S.sefer_id AS [Sefer No],
        F.firma_adi AS [Firma Adı],
        S.kalkis_saati AS [Kalkış],
        S.varis_saati AS [Varış],
        S.peron AS [Peron],
        O.total_koltuk_sayisi AS [Kapasite],
        S.fiyat AS [Fiyat]
    FROM Sefer S
    INNER JOIN Otobus O ON S.sefer_otobus_id = O.otobus_id
    INNER JOIN Firma F ON O.ot_firma_id = F.firma_id
    WHERE S.kalkis_sehri = @p_kalkis
      AND S.varis_sehri = @p_varis
      AND S.sefer_tarihi = @p_tarih;
END;
GO



-- =========================================================
-- 5. FİRMA VE FİRMA YETKİLİLERİ DÜZENLEMESİ (8 FİRMA - 8 YETKİLİ)
-- =========================================================
USE [Otobus-Bilet];
GO

-- 1. 8 numaralı Hidayet Takçı Turizm firmasını ekle / iletişim bilgilerini güncelle
IF NOT EXISTS (SELECT 1 FROM Firma WHERE firma_id = 8)
BEGIN
    IF COLUMNPROPERTY(OBJECT_ID('Firma'), 'firma_id', 'IsIdentity') = 1
        INSERT INTO Firma (firma_adi, firma_tel, firma_e_mail)
        VALUES ('Hidayet Takçı Turizm', '03465858585', 'info@hidayettakci.com');
    ELSE
        INSERT INTO Firma (firma_id, firma_adi, firma_tel, firma_e_mail)
        VALUES (8, 'Hidayet Takçı Turizm', '03465858585', 'info@hidayettakci.com');
END
ELSE
BEGIN
    UPDATE Firma
    SET firma_adi = 'Hidayet Takçı Turizm',
        firma_tel = '03465858585',
        firma_e_mail = 'info@hidayettakci.com'
    WHERE firma_id = 8;
END
GO

-- 2. Mükerrer / yanlış firmaya bağlı eski Hidayet Takçı kaydını temizle
DELETE FROM Firma_Yetkilisi
WHERE e_mail = 'hidayet.takci@biletbul.com';
GO

-- 3. Tüm 8 firma için kurumsal (@biletbul.com) firma yetkililerini tanımla
IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 1)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Ahmet', 'Karadeniz', 'ahmet.karadeniz@biletbul.com', 'doga123', 1);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 2)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Mustafa', 'Rize', 'mustafa.rize@biletbul.com', 'rize123', 2);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 3)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Kemal', 'Fırtına', 'kemal.firtina@biletbul.com', 'firtina123', 3);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 4)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Zeynep', 'Yıldız', 'zeynep.yildiz@biletbul.com', 'yildiz123', 4);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 5)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Burak', 'Yıldırım', 'burak.yildirim@biletbul.com', 'yildirim123', 5);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 6)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Elif', 'Maraş', 'elif.maras@biletbul.com', 'maras123', 6);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 7)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Gülseren', 'İnce', 'gulseren.ince@biletbul.com', 'ince123', 7);

IF NOT EXISTS (SELECT 1 FROM Firma_Yetkilisi WHERE firma_id = 8)
    INSERT INTO Firma_Yetkilisi (ad, soy_ad, e_mail, sifre, firma_id)
    VALUES ('Hidayet', 'Takçı', 'hidayet@biletbul.com', '123456', 8);
GO



-- =========================================================
-- 6. SİSTEM YÖNETİCİSİ VE KUPON YÖNETİMİ TABLOLARI
-- =========================================================
USE [Otobus-Bilet];
GO

-- 1. Sistem Yöneticisi Tablosu
IF OBJECT_ID('Sistem_Yoneticisi', 'U') IS NULL
BEGIN
    CREATE TABLE Sistem_Yoneticisi (
        admin_id INT IDENTITY(1,1) PRIMARY KEY,
        ad VARCHAR(50) NOT NULL,
        soy_ad VARCHAR(50) NOT NULL,
        e_mail VARCHAR(100) UNIQUE NOT NULL,
        sifre VARCHAR(100) NOT NULL
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM Sistem_Yoneticisi WHERE e_mail = 'admin@biletbul.com')
BEGIN
    INSERT INTO Sistem_Yoneticisi (ad, soy_ad, e_mail, sifre)
    VALUES ('Sistem', 'Yöneticisi', 'admin@biletbul.com', 'admin123');
END
GO

-- 2. Kupon Tablosu (Şartlı İndirim Kampanyaları)
IF OBJECT_ID('Kupon', 'U') IS NULL
BEGIN
    CREATE TABLE Kupon (
        kupon_id INT IDENTITY(1,1) PRIMARY KEY,
        kupon_kodu VARCHAR(30) UNIQUE NOT NULL,
        indirim_tipi VARCHAR(15) NOT NULL CHECK (indirim_tipi IN ('TUTAR', 'YUZDE')),
        indirim_degeri DECIMAL(10, 2) NOT NULL CHECK (indirim_degeri > 0),
        min_tutar DECIMAL(10, 2) NOT NULL DEFAULT 0,
        min_koltuk INT NOT NULL DEFAULT 1,
        kullanim_limiti INT NOT NULL DEFAULT 100,
        kullanilan_adet INT NOT NULL DEFAULT 0,
        son_kullanma_tarihi DATE NOT NULL,
        aktif_mi BIT NOT NULL DEFAULT 1,
        aciklama VARCHAR(200) NULL
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM Kupon WHERE kupon_kodu = 'HOSGELDIN50')
BEGIN
    INSERT INTO Kupon (kupon_kodu, indirim_tipi, indirim_degeri, min_tutar, min_koltuk, kullanim_limiti, son_kullanma_tarihi, aktif_mi, aciklama)
    VALUES ('HOSGELDIN50', 'TUTAR', 50.00, 250.00, 1, 100, '2027-12-31', 1, '250 TL ve üzeri bilet alımlarında 50 TL indirim');
END
GO



-- ============================================================================
-- BCRYPT ŞİFRE HASH UYUMLULUĞU İÇİN SÜTUN GÜNCELLEMELERİ (60 KARAKTER HASH)
-- ============================================================================
IF OBJECT_ID('Yolcu', 'U') IS NOT NULL
    ALTER TABLE Yolcu ALTER COLUMN sifre VARCHAR(255) NOT NULL;
GO

IF OBJECT_ID('Firma_Yetkilisi', 'U') IS NOT NULL
    ALTER TABLE Firma_Yetkilisi ALTER COLUMN sifre VARCHAR(255) NOT NULL;
GO

IF OBJECT_ID('Sistem_Yoneticisi', 'U') IS NOT NULL
    ALTER TABLE Sistem_Yoneticisi ALTER COLUMN sifre VARCHAR(255) NOT NULL;
GO



-- ============================================================
-- 1) Otobus.otobus_id ve Sefer.sefer_id otomatik artış (SEQUENCE + DEFAULT)
--    ("Cannot insert the value NULL into column 'otobus_id'" hatası için)
-- ============================================================
USE [Otobus-Bilet];
GO

IF EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID('dbo.Otobus')
      AND name = 'otobus_id'
      AND is_identity = 0
)
BEGIN
    IF OBJECT_ID('dbo.Seq_OtobusId', 'SO') IS NULL
    BEGIN
        DECLARE @nextOtobusId INT;
        SELECT @nextOtobusId = ISNULL(MAX(otobus_id), 0) + 1 FROM dbo.Otobus;
        DECLARE @sqlOtobus NVARCHAR(MAX) =
            N'CREATE SEQUENCE dbo.Seq_OtobusId AS INT START WITH '
            + CAST(@nextOtobusId AS NVARCHAR(20))
            + N' INCREMENT BY 1 NO CACHE;';
        EXEC(@sqlOtobus);
    END

    IF NOT EXISTS (
        SELECT 1
        FROM sys.default_constraints dc
        INNER JOIN sys.columns c
            ON dc.parent_object_id = c.object_id
           AND dc.parent_column_id = c.column_id
        WHERE dc.parent_object_id = OBJECT_ID('dbo.Otobus')
          AND c.name = 'otobus_id'
    )
    BEGIN
        EXEC(N'ALTER TABLE dbo.Otobus ADD CONSTRAINT DF_Otobus_otobus_id DEFAULT (NEXT VALUE FOR dbo.Seq_OtobusId) FOR otobus_id;');
    END
END
GO

IF EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID('dbo.Sefer')
      AND name = 'sefer_id'
      AND is_identity = 0
)
BEGIN
    IF OBJECT_ID('dbo.Seq_SeferId', 'SO') IS NULL
    BEGIN
        DECLARE @nextSeferId INT;
        SELECT @nextSeferId = ISNULL(MAX(sefer_id), 0) + 1 FROM dbo.Sefer;
        DECLARE @sqlSefer NVARCHAR(MAX) =
            N'CREATE SEQUENCE dbo.Seq_SeferId AS INT START WITH '
            + CAST(@nextSeferId AS NVARCHAR(20))
            + N' INCREMENT BY 1 NO CACHE;';
        EXEC(@sqlSefer);
    END

    IF NOT EXISTS (
        SELECT 1
        FROM sys.default_constraints dc
        INNER JOIN sys.columns c
            ON dc.parent_object_id = c.object_id
           AND dc.parent_column_id = c.column_id
        WHERE dc.parent_object_id = OBJECT_ID('dbo.Sefer')
          AND c.name = 'sefer_id'
    )
    BEGIN
        EXEC(N'ALTER TABLE dbo.Sefer ADD CONSTRAINT DF_Sefer_sefer_id DEFAULT (NEXT VALUE FOR dbo.Seq_SeferId) FOR sefer_id;');
    END
END
GO

-- ============================================================
-- 2) Eski KoltukDurumGuncelle trigger'ını devre dışı bırak (çakışmayı önler)
-- ============================================================
IF OBJECT_ID('dbo.KoltukDurumGuncelle', 'TR') IS NOT NULL
BEGIN
    DISABLE TRIGGER dbo.KoltukDurumGuncelle ON dbo.Bilet;
END
GO

-- ============================================================
-- 3) SP_BiletSatinAl: İade edilip boşta bekleyen koltuk satırı varsa UPDATE,
--    yoksa INSERT (Primary Key çakışmasını çözer)
-- ============================================================
ALTER PROCEDURE dbo.SP_BiletSatinAl
    @p_tc_no CHAR(11),
    @p_ad VARCHAR(50),
    @p_soy_ad VARCHAR(50),
    @p_cinsiyet CHAR(1),
    @p_kart_no VARCHAR(16),
    @p_skt VARCHAR(5),
    @p_cvc CHAR(3),
    @p_sefer_id INT,
    @p_koltuk_no INT,
    @p_fiyat DECIMAL(10,2)
AS
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. GÜVENLİK KONTROLÜ (Sadece kayıtlı üyeler bilet alabilir!)
        IF NOT EXISTS (SELECT 1 FROM Yolcu WHERE tc_no = @p_tc_no)
        BEGIN
            RAISERROR('Sadece sisteme kayıtlı üyeler bilet alabilir! Lütfen geçerli bir TC Kimlik No giriniz.', 16, 1);
        END

        -- 2. KART KONTROLÜ
        DECLARE @v_kart_id INT;
        SELECT @v_kart_id = kart_id FROM Kart_Bilgileri WHERE kart_no = @p_kart_no;

        IF @v_kart_id IS NULL
        BEGIN
            SELECT @v_kart_id = ISNULL(MAX(kart_id), 200) + 1 FROM Kart_Bilgileri;
            INSERT INTO Kart_Bilgileri (kart_id, kart_no, son_kullanim, cvc)
            VALUES (@v_kart_id, @p_kart_no, @p_skt, @p_cvc);
        END

        -- 3. ÖDEMEYİ AL
        DECLARE @v_odeme_id INT;
        SELECT @v_odeme_id = ISNULL(MAX(odeme_id), 4000) + 1 FROM Odeme;
        INSERT INTO Odeme (odeme_id, odeme_durumu, tutar, kart_id)
        VALUES (@v_odeme_id, 'Onaylandı', @p_fiyat, @v_kart_id);

        -- 4. BİLETİ KES
        DECLARE @v_bilet_id INT;
        SELECT @v_bilet_id = ISNULL(MAX(bilet_id), 7000) + 1 FROM Bilet;
        INSERT INTO Bilet (bilet_id, sefer_id, fiyat, satis_tarihi)
        VALUES (@v_bilet_id, @p_sefer_id, @p_fiyat, GETDATE());

        -- 5. KOLTUĞU REZERVE ET (iade edilip boşta bekleyen satır varsa UPDATE, yoksa INSERT)
        IF EXISTS (
            SELECT 1
            FROM dbo.Koltuk
            WHERE sefer_id = @p_sefer_id AND koltuk_no = @p_koltuk_no
        )
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM dbo.Koltuk
                WHERE sefer_id = @p_sefer_id
                  AND koltuk_no = @p_koltuk_no
                  AND bilet_id IS NOT NULL
            )
            BEGIN
                RAISERROR('Seçtiğiniz koltuk az önce başka biri tarafından satın alındı.', 16, 1);
            END

            UPDATE dbo.Koltuk
            SET bilet_id = @v_bilet_id
            WHERE sefer_id = @p_sefer_id AND koltuk_no = @p_koltuk_no;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.Koltuk (sefer_id, koltuk_no, bilet_id)
            VALUES (@p_sefer_id, @p_koltuk_no, @v_bilet_id);
        END

        -- 6. SATIN ALMA İLİŞKİSİNİ KUR
        INSERT INTO Satin_Alir (tc_no, bilet_id, odeme_id)
        VALUES (@p_tc_no, @v_bilet_id, @v_odeme_id);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrorMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMsg, 16, 1);
    END CATCH
END;
GO

-- ============================================================
-- 4) Bilet satış geçmişi için ayrı log tablosu (Bilet_Log)
-- ============================================================
IF OBJECT_ID('dbo.Bilet_Log', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Bilet_Log (
        log_id INT IDENTITY(1,1) PRIMARY KEY,
        bilet_id INT NOT NULL,
        sefer_id INT NOT NULL,
        islem_tipi NVARCHAR(30) NOT NULL,
        tutar DECIMAL(10,2) NULL,
        aciklama NVARCHAR(200) NULL,
        islem_tarihi DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

-- ============================================================
-- 5) Aktif Trigger 1: Ödeme iade/iptal edilince koltuğu otomatik boşa çıkar
-- ============================================================
IF OBJECT_ID('dbo.TRG_OdemeIadeKoltukAc', 'TR') IS NOT NULL
    DROP TRIGGER dbo.TRG_OdemeIadeKoltukAc;
GO

CREATE TRIGGER dbo.TRG_OdemeIadeKoltukAc
ON dbo.Odeme
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT UPDATE(odeme_durumu)
        RETURN;

    UPDATE K
    SET K.bilet_id = NULL
    FROM dbo.Koltuk K
    INNER JOIN dbo.Satin_Alir SA ON SA.bilet_id = K.bilet_id
    INNER JOIN inserted i ON i.odeme_id = SA.odeme_id
    INNER JOIN deleted d ON d.odeme_id = i.odeme_id
    WHERE i.odeme_durumu IN (N'İade Edildi', N'Iade Edildi', N'İptal Edildi')
      AND ISNULL(d.odeme_durumu, N'') <> i.odeme_durumu;
END;
GO

-- ============================================================
-- 6) Aktif Trigger 2: Her yeni bilet kesildiğinde Bilet_Log'a otomatik kayıt düş
-- ============================================================
IF OBJECT_ID('dbo.TRG_BiletSatisLog', 'TR') IS NOT NULL
    DROP TRIGGER dbo.TRG_BiletSatisLog;
GO

CREATE TRIGGER dbo.TRG_BiletSatisLog
ON dbo.Bilet
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.Bilet_Log (bilet_id, sefer_id, islem_tipi, tutar, aciklama, islem_tarihi)
    SELECT
        i.bilet_id,
        i.sefer_id,
        N'SATIS',
        i.fiyat,
        N'Yeni bilet satışı otomatik loglandı.',
        GETDATE()
    FROM inserted i;
END;
GO