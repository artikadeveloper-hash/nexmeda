-- ============================================================================
-- PROYEK TERPADU SEMESTER 3: SiRaJa-RME (INTEROPERABEL SATUSEHAT)
-- Berkas : db/01_ddl.sql
-- DBMS   : PostgreSQL 15+
-- Mata Kuliah Terkait:
--   1. Sistem Basis Data (IS3A33)
--   2. Rekayasa Perangkat Lunak (IS3B33)
--   3. Interaksi Manusia dan Komputer (IS3D33)
-- Deskripsi: Skema fisik relasional (3NF) dengan constraint integritas,
--            pemetaan HL7 FHIR R4, serta indeks performa pelaporan.
-- ============================================================================

-- Bersihkan objek lama jika skrip dijalankan ulang
DROP VIEW IF EXISTS v_kunjungan_ringkas CASCADE;
DROP TABLE IF EXISTS detail_resep CASCADE;
DROP TABLE IF EXISTS resep CASCADE;
DROP TABLE IF EXISTS pemeriksaan CASCADE;
DROP TABLE IF EXISTS kunjungan CASCADE;
DROP TABLE IF EXISTS obat CASCADE;
DROP TABLE IF EXISTS referensi_loinc CASCADE;
DROP TABLE IF EXISTS referensi_icd10 CASCADE;
DROP TABLE IF EXISTS tenaga_kesehatan CASCADE;
DROP TABLE IF EXISTS poliklinik CASCADE;
DROP TABLE IF EXISTS pasien CASCADE;

-- ----------------------------------------------------------------------------
-- 1. TABEL MASTER POLIKLINIK
-- ----------------------------------------------------------------------------
CREATE TABLE poliklinik (
    kode_poli           VARCHAR(5) PRIMARY KEY,
    nama_poli           VARCHAR(100) NOT NULL,
    id_fhir_location    VARCHAR(50) NOT NULL UNIQUE,
    status_aktif        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_kode_poli CHECK (kode_poli IN ('UMU', 'GIG', 'KIA', 'LAN', 'GZI'))
);

-- ----------------------------------------------------------------------------
-- 2. TABEL MASTER TENAGA KESEHATAN (Dokter, Perawat, Nutrisionis)
-- ----------------------------------------------------------------------------
CREATE TABLE tenaga_kesehatan (
    kode_nakes              VARCHAR(20) PRIMARY KEY,
    nama_lengkap            VARCHAR(150) NOT NULL,
    peran                   VARCHAR(30) NOT NULL,
    spesialisasi            VARCHAR(100),
    kode_poli_utama         VARCHAR(5) REFERENCES poliklinik(kode_poli) ON UPDATE CASCADE ON DELETE SET NULL,
    id_fhir_practitioner    VARCHAR(50) NOT NULL UNIQUE,
    status_aktif            BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_peran_nakes CHECK (peran IN ('DOKTER', 'PERAWAT', 'NUTRISIONIS', 'FARMASI', 'PENDAFTARAN'))
);

-- ----------------------------------------------------------------------------
-- 3. TABEL MASTER PASIEN
-- Konvensi Dummy:
--   - no_rm   : diawali 'RM' (rawat jalan) atau 'RD' (observasi singkat) + 7 digit
--   - nik     : 16 digit diawali '9999'
--   - no_bpjs : 13 digit diawali '99990' (opsional untuk pasien Umum)
--   - id_fhir_patient : P-DUMMY-xx
-- ----------------------------------------------------------------------------
CREATE TABLE pasien (
    no_rm               VARCHAR(15) PRIMARY KEY,
    nik                 CHAR(16) NOT NULL UNIQUE,
    no_bpjs             CHAR(13) UNIQUE,
    nama_lengkap        VARCHAR(150) NOT NULL,
    jenis_kelamin       CHAR(1) NOT NULL,
    tgl_lahir           DATE NOT NULL,
    no_telepon          VARCHAR(20),
    alamat              TEXT NOT NULL,
    id_fhir_patient     VARCHAR(50) NOT NULL UNIQUE,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_format_no_rm CHECK (no_rm ~ '^(RM|RD)[0-9]{7}$'),
    CONSTRAINT chk_format_nik CHECK (nik ~ '^9999[0-9]{12}$'),
    CONSTRAINT chk_format_bpjs CHECK (no_bpjs IS NULL OR no_bpjs ~ '^99990[0-9]{8}$'),
    CONSTRAINT chk_jenis_kelamin CHECK (jenis_kelamin IN ('L', 'P'))
);

-- ----------------------------------------------------------------------------
-- 4. TABEL REFERENSI TERMINOLOGI KLINIS (ICD-10 & LOINC)
-- ----------------------------------------------------------------------------
CREATE TABLE referensi_icd10 (
    kode_icd10          VARCHAR(10) PRIMARY KEY,
    deskripsi_id        VARCHAR(255) NOT NULL,
    deskripsi_en        VARCHAR(255),
    kategori            VARCHAR(100)
);

CREATE TABLE referensi_loinc (
    kode_loinc          VARCHAR(20) PRIMARY KEY,
    nama_observasi      VARCHAR(150) NOT NULL,
    satuan_ucum         VARCHAR(30) NOT NULL,
    nilai_rujukan       VARCHAR(100)
);

-- ----------------------------------------------------------------------------
-- 5. TABEL MASTER OBAT
-- ----------------------------------------------------------------------------
CREATE TABLE obat (
    kode_obat           VARCHAR(15) PRIMARY KEY,
    nama_obat           VARCHAR(150) NOT NULL,
    bentuk_sediaan      VARCHAR(50) NOT NULL,
    satuan              VARCHAR(30) NOT NULL,
    stok                INTEGER NOT NULL DEFAULT 0,
    harga_satuan        NUMERIC(12, 2) NOT NULL DEFAULT 0,
    CONSTRAINT chk_stok_non_negatif CHECK (stok >= 0),
    CONSTRAINT chk_harga_non_negatif CHECK (harga_satuan >= 0)
);

-- ----------------------------------------------------------------------------
-- 6. TABEL TRANSAKSI KUNJUNGAN RAWAT JALAN (FHIR: Encounter)
-- ----------------------------------------------------------------------------
CREATE TABLE kunjungan (
    id_kunjungan        VARCHAR(20) PRIMARY KEY,
    no_rm               VARCHAR(15) NOT NULL REFERENCES pasien(no_rm) ON UPDATE CASCADE ON DELETE RESTRICT,
    kode_poli           VARCHAR(5) NOT NULL REFERENCES poliklinik(kode_poli) ON UPDATE CASCADE ON DELETE RESTRICT,
    kode_nakes          VARCHAR(20) NOT NULL REFERENCES tenaga_kesehatan(kode_nakes) ON UPDATE CASCADE ON DELETE RESTRICT,
    tgl_kunjungan       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nomor_antrean       VARCHAR(10) NOT NULL,
    cara_bayar          VARCHAR(20) NOT NULL,
    status_kunjungan    VARCHAR(20) NOT NULL DEFAULT 'MENUNGGU',
    id_fhir_encounter   VARCHAR(50) UNIQUE,
    status_sync_fhir    VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT chk_cara_bayar CHECK (cara_bayar IN ('BPJS', 'UMUM', 'ASURANSI')),
    CONSTRAINT chk_status_kunjungan CHECK (status_kunjungan IN ('MENUNGGU', 'DIPERIKSA', 'FARMASI', 'SELESAI', 'BATAL')),
    CONSTRAINT chk_status_sync CHECK (status_sync_fhir IN ('PENDING', 'TERKIRIM', 'GAGAL'))
);

-- ----------------------------------------------------------------------------
-- 7. TABEL PEMERIKSAAN KLINIS & ASESMEN SOAP (FHIR: Observation & Condition)
-- ----------------------------------------------------------------------------
CREATE TABLE pemeriksaan (
    id_pemeriksaan      SERIAL PRIMARY KEY,
    id_kunjungan        VARCHAR(20) NOT NULL UNIQUE REFERENCES kunjungan(id_kunjungan) ON UPDATE CASCADE ON DELETE CASCADE,
    kode_nakes          VARCHAR(20) NOT NULL REFERENCES tenaga_kesehatan(kode_nakes) ON UPDATE CASCADE ON DELETE RESTRICT,
    -- Tanda Vital (Terpetakan ke LOINC)
    td_sistolik         SMALLINT NOT NULL,      -- LOINC 8480-6 (mmHg)
    td_diastolik        SMALLINT NOT NULL,      -- LOINC 8462-4 (mmHg)
    denyut_nadi         SMALLINT NOT NULL,      -- LOINC 8867-4 (x/menit)
    suhu_tubuh          NUMERIC(4, 1) NOT NULL, -- LOINC 8310-5 (Celcius)
    berat_badan         NUMERIC(5, 2) NOT NULL, -- LOINC 29463-7 (kg)
    -- Catatan SOAP
    subjektif           TEXT NOT NULL,
    objektif            TEXT NOT NULL,
    kode_icd10_utama    VARCHAR(10) NOT NULL REFERENCES referensi_icd10(kode_icd10) ON UPDATE CASCADE ON DELETE RESTRICT,
    plan_terapi         TEXT NOT NULL,
    waktu_pemeriksaan   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_td_sistolik CHECK (td_sistolik BETWEEN 50 AND 300),
    CONSTRAINT chk_td_diastolik CHECK (td_diastolik BETWEEN 30 AND 200),
    CONSTRAINT chk_suhu_tubuh CHECK (suhu_tubuh BETWEEN 30.0 AND 45.0),
    CONSTRAINT chk_berat_badan CHECK (berat_badan > 0 AND berat_badan < 400)
);

-- ----------------------------------------------------------------------------
-- 8. TABEL RESEP & DETAIL RESEP ELEKTRONIK
-- Konvensi Nomor Resep: RSP-2026-xxxxx
-- ----------------------------------------------------------------------------
CREATE TABLE resep (
    no_resep            VARCHAR(20) PRIMARY KEY,
    id_kunjungan        VARCHAR(20) NOT NULL UNIQUE REFERENCES kunjungan(id_kunjungan) ON UPDATE CASCADE ON DELETE CASCADE,
    kode_dokter         VARCHAR(20) NOT NULL REFERENCES tenaga_kesehatan(kode_nakes) ON UPDATE CASCADE ON DELETE RESTRICT,
    tgl_resep           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status_resep        VARCHAR(20) NOT NULL DEFAULT 'MENUNGGU_OBAT',
    CONSTRAINT chk_format_no_resep CHECK (no_resep ~ '^RSP-2026-[0-9]{5}$'),
    CONSTRAINT chk_status_resep CHECK (status_resep IN ('MENUNGGU_OBAT', 'DISERAHKAN', 'BATAL'))
);

CREATE TABLE detail_resep (
    id_detail_resep     SERIAL PRIMARY KEY,
    no_resep            VARCHAR(20) NOT NULL REFERENCES resep(no_resep) ON UPDATE CASCADE ON DELETE CASCADE,
    kode_obat           VARCHAR(15) NOT NULL REFERENCES obat(kode_obat) ON UPDATE CASCADE ON DELETE RESTRICT,
    jumlah              INTEGER NOT NULL,
    aturan_pakai        VARCHAR(100) NOT NULL,
    catatan_farmasi     VARCHAR(200),
    CONSTRAINT chk_jumlah_obat CHECK (jumlah > 0),
    CONSTRAINT uq_resep_obat UNIQUE (no_resep, kode_obat)
);

-- ----------------------------------------------------------------------------
-- 9. INDEKS OPTIMASI KINERJA KUERI & PELAPORAN (Fase 3 SBD)
-- ----------------------------------------------------------------------------
CREATE INDEX idx_kunjungan_tgl ON kunjungan(tgl_kunjungan);
CREATE INDEX idx_kunjungan_poli_tgl ON kunjungan(kode_poli, tgl_kunjungan);
CREATE INDEX idx_kunjungan_no_rm ON kunjungan(no_rm);
CREATE INDEX idx_pemeriksaan_icd10 ON pemeriksaan(kode_icd10_utama);

-- ----------------------------------------------------------------------------
-- 10. VIEW PELAPORAN TERPADU UNTUK DASHBOARD KLINIK (Integrasi SBD - IMK)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_kunjungan_ringkas AS
SELECT
    k.id_kunjungan,
    DATE(k.tgl_kunjungan) AS tanggal,
    k.tgl_kunjungan,
    p.no_rm,
    p.nama_lengkap AS nama_pasien,
    p.jenis_kelamin,
    EXTRACT(YEAR FROM AGE(k.tgl_kunjungan, p.tgl_lahir))::INT AS usia_tahun,
    k.cara_bayar,
    pol.kode_poli,
    pol.nama_poli,
    n.nama_lengkap AS nama_nakes,
    pm.kode_icd10_utama,
    icd.deskripsi_id AS nama_diagnosis,
    pm.td_sistolik,
    pm.td_diastolik,
    pm.suhu_tubuh,
    r.no_resep,
    k.status_kunjungan,
    k.status_sync_fhir
FROM kunjungan k
JOIN pasien p ON k.no_rm = p.no_rm
JOIN poliklinik pol ON k.kode_poli = pol.kode_poli
JOIN tenaga_kesehatan n ON k.kode_nakes = n.kode_nakes
LEFT JOIN pemeriksaan pm ON k.id_kunjungan = pm.id_kunjungan
LEFT JOIN referensi_icd10 icd ON pm.kode_icd10_utama = icd.kode_icd10
LEFT JOIN resep r ON k.id_kunjungan = r.id_kunjungan;
