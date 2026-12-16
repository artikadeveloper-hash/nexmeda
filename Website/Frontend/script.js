
// =====================================
// DATA APLIKASI
// =====================================

let pasien = [];
let kunjungan = [];
let pemeriksaan = [];
let resep = [];
let diagnoses = [];
let medicines = [];
let polis = [];
let auditLogs = [];
let triageRecords = [];
let akunDokter = [];
let akunPengguna = [];
let dashboardSummary = null;
let managementReport = null;
let managementFinancialReport = null;
let managementFinancialReportError = "";
let reportRequestPending = false;
let medicineStockMovements = [];
let billingTariffs = [];
let billingTariffsError = "";
let billingWorkspace = { tariffs: [], unbilled_visits: [], invoices: [] };
let billingWorkspaceError = "";
let billingFinancialReport = null;
let billingFinancialReportError = "";
let billingFinancialRequestPending = false;
let konsultasiList = [];
let konsultasiAktifId = null;
let konsultasiMessages = [];
let konsultasiStatusPercakapan = "";
let sessionGeneration = 0;
let patientBillingHistory = [];
let patientBillingError = "";
let billingDraftItems = [];
let billingPaymentInvoiceId = null;
const konfigurasiSupabase = window.NEXMEDA_SUPABASE_CONFIG;
const rememberMe = document.getElementById("remember-me");
if (rememberMe) {
    rememberMe.checked = true;
}
const authStorage = {
    getItem: key => window.localStorage.getItem(key) || window.sessionStorage.getItem(key),
    setItem: (key, value) => {
        const primary = rememberMe && rememberMe.checked ? window.localStorage : window.sessionStorage;
        const secondary = primary === window.localStorage ? window.sessionStorage : window.localStorage;
        secondary.removeItem(key);
        primary.setItem(key, value);
    },
    removeItem: key => {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
    }
};
const supabaseClient = window.supabase && konfigurasiSupabase
    ? window.supabase.createClient(konfigurasiSupabase.url, konfigurasiSupabase.publishableKey, {
        auth: { storage: authStorage }
    })
    : null;
const snapshotData = {
    pasien: [],
    kunjungan: [],
    pemeriksaan: [],
    resep: []
};
let antreanSimpan = Promise.resolve();
const sedangEdit = {
    pasien: null,
    kunjungan: null,
    soap: null,
    resep: null,
    diagnosis: null,
    obat: null,
    tarif: null
};

const pemetaanTabel = {
    pasien: {
        namaTabel: "patients",
        keBaris: item => ({
            id: item.id,
            no_rm: item.noRM,
            nama: item.nama,
            nik: item.nik,
            tanggal_lahir: item.tanggalLahir,
            jenis_kelamin: item.jenisKelamin,
            alamat: item.alamat,
            tempat_lahir: item.tempatLahir || null,
            no_bpjs: item.noBpjs || null,
            jenis_pembayaran: item.jenisPembayaran || "Umum",
            no_telepon: item.noTelepon || null,
            tanggal_daftar: item.tanggalDaftar || new Date().toISOString().slice(0, 10),
            aktif: item.aktif !== false
        }),
        dariBaris: item => ({
            id: Number(item.id),
            noRM: item.no_rm,
            nama: item.nama,
            nik: item.nik,
            tanggalLahir: item.tanggal_lahir,
            jenisKelamin: item.jenis_kelamin,
            alamat: item.alamat,
            tempatLahir: item.tempat_lahir || "",
            noBpjs: item.no_bpjs || "",
            jenisPembayaran: item.jenis_pembayaran || "Umum",
            noTelepon: item.no_telepon || "",
            tanggalDaftar: item.tanggal_daftar || "",
            aktif: item.aktif !== false
        })
    },
    kunjungan: {
        namaTabel: "visits",
        keBaris: item => ({
            id: item.id,
            no_kunjungan: item.noKunjungan,
            pasien_id: item.pasienId,
            dokter_id: item.dokterId || null,
            nama_pasien: item.namaPasien,
            tanggal: item.tanggal,
            poli_id: item.poliId || null,
            nomor_antrean: item.nomorAntrean || null,
            status_antrean: item.statusAntrean || "Menunggu",
            status: item.status,
            keluhan_awal: item.keluhanAwal || null,
            jenis_pembayaran: item.jenisPembayaran || "Umum",
            waktu_pendaftaran: item.waktuPendaftaran || null
        }),
        dariBaris: item => ({
            id: Number(item.id),
            noKunjungan: item.no_kunjungan,
            pasienId: Number(item.pasien_id),
            dokterId: item.dokter_id,
            namaPasien: item.nama_pasien,
            tanggal: item.tanggal,
            poliId: item.poli_id === null ? null : Number(item.poli_id),
            nomorAntrean: item.nomor_antrean,
            statusAntrean: item.status_antrean === "Dibatalkan" ? "Batal" : (item.status_antrean || "Menunggu"),
            status: item.status,
            keluhanAwal: item.keluhan_awal || "",
            jenisPembayaran: item.jenis_pembayaran || "Umum",
            waktuPendaftaran: item.waktu_pendaftaran || null
        })
    },
    pemeriksaan: {
        namaTabel: "examinations",
        keBaris: item => ({
            id: item.id,
            pasien_id: item.pasienId,
            kunjungan_id: item.kunjunganId || null,
            nama_pasien: item.namaPasien,
            subjective: item.subjective,
            objective: item.objective,
            assessment: item.assessment,
            plan: item.plan,
            tanggal: item.tanggal,
            tekanan_sistolik: item.tekananSistolik || null,
            tekanan_diastolik: item.tekananDiastolik || null,
            suhu: item.suhu || null,
            berat_badan: item.beratBadan || null,
            tinggi_badan: item.tinggiBadan || null,
            keluhan_utama: item.keluhanUtama || null,
            riwayat_penyakit: item.riwayatPenyakit || null,
            pemeriksaan_fisik: item.pemeriksaanFisik || null,
            pemeriksa_id: item.pemeriksaId || null,
            nadi: item.nadi || null,
            frekuensi_napas: item.frekuensiNapas || null,
            spo2: item.spo2 === undefined || item.spo2 === null ? null : item.spo2,
            riwayat_alergi: item.riwayatAlergi || null,
            tindakan_medis: item.tindakanMedis || null,
            catatan_pemeriksaan: item.catatanPemeriksaan || null
        }),
        dariBaris: item => ({
            id: Number(item.id),
            pasienId: Number(item.pasien_id),
            kunjunganId: item.kunjungan_id === null ? null : Number(item.kunjungan_id),
            namaPasien: item.nama_pasien,
            subjective: item.subjective,
            objective: item.objective,
            assessment: item.assessment,
            plan: item.plan,
            tanggal: item.tanggal,
            tekananSistolik: item.tekanan_sistolik,
            tekananDiastolik: item.tekanan_diastolik,
            suhu: item.suhu,
            beratBadan: item.berat_badan,
            tinggiBadan: item.tinggi_badan,
            keluhanUtama: item.keluhan_utama,
            riwayatPenyakit: item.riwayat_penyakit,
            pemeriksaanFisik: item.pemeriksaan_fisik,
            pemeriksaId: item.pemeriksa_id,
            nadi: item.nadi,
            frekuensiNapas: item.frekuensi_napas,
            spo2: item.spo2,
            riwayatAlergi: item.riwayat_alergi,
            tindakanMedis: item.tindakan_medis,
            catatanPemeriksaan: item.catatan_pemeriksaan
        })
    },
    resep: {
        namaTabel: "prescriptions",
        keBaris: item => ({
            id: item.id,
            pasien_id: item.pasienId,
            kunjungan_id: item.kunjunganId || null,
            nama_pasien: item.namaPasien,
            nama_obat: item.namaObat,
            dosis: item.dosis,
            jumlah: item.jumlah,
            catatan_dokter: item.catatanDokter || null,
            aturan_pakai: item.aturanPakai || null,
            status: item.statusResep || "Menunggu",
            obat_id: item.obatId || null
        }),
        dariBaris: item => ({
            id: Number(item.id),
            pasienId: Number(item.pasien_id),
            kunjunganId: item.kunjungan_id === null ? null : Number(item.kunjungan_id),
            namaPasien: item.nama_pasien,
            namaObat: item.nama_obat,
            dosis: item.dosis,
            jumlah: Number(item.jumlah),
            catatanDokter: item.catatan_dokter || "",
            aturanPakai: item.aturan_pakai || "",
            statusResep: item.status || "Menunggu",
            obatId: item.obat_id
        })
    }
};

function cekHasilSupabase(hasil) {
    if (hasil.error) {
        throw hasil.error;
    }
    return hasil.data;
}

function emailBelumDikonfirmasi(kesalahan) {
    const pesan = String(kesalahan && kesalahan.message ? kesalahan.message : "").toLowerCase();
    return kesalahan?.code === "email_not_confirmed" || pesan.includes("email not confirmed");
}

function gagalKirimEmailKonfirmasi(kesalahan) {
    const pesan = String(kesalahan && kesalahan.message ? kesalahan.message : "").toLowerCase();
    return pesan.includes("error sending confirmation email") || pesan.includes("failed to send email");
}

function pesanKesalahanAuth(kesalahan) {
    const pesan = String(kesalahan && kesalahan.message ? kesalahan.message : "");
    const pesanKecil = pesan.toLowerCase();
    if (
        kesalahan instanceof TypeError ||
        pesanKecil.includes("failed to fetch") ||
        pesanKecil.includes("networkerror") ||
        pesanKecil.includes("network request")
    ) {
        return "Tidak dapat terhubung ke server autentikasi Supabase. Periksa koneksi internet, proteksi jaringan/antivirus, dan konfigurasi Supabase URL/key.";
    }
    if (emailBelumDikonfirmasi(kesalahan)) {
        return "Email belum dikonfirmasi. Buka tautan konfirmasi yang dikirim ke email Anda (periksa folder Spam), atau kirim ulang tautannya di sini.";
    }
    if (
        kesalahan.status === 429 ||
        kesalahan.code === "over_email_send_rate_limit" ||
        pesanKecil.includes("email rate limit") ||
        pesanKecil.includes("rate limit exceeded")
    ) {
        return "Pengiriman email konfirmasi terlalu sering. Tunggu sekitar 60 detik, lalu coba daftar lagi.";
    }
    if (gagalKirimEmailKonfirmasi(kesalahan)) {
        return "Supabase gagal mengirim email konfirmasi. Akun mungkin sudah tersimpan, jadi jangan daftar ulang. Periksa konfigurasi SMTP dan log Authentication di Supabase; setelah SMTP diperbaiki, kirim ulang tautan konfirmasi.";
    }
    if (pesanKecil.includes("database error saving new user")) {
        return "Database Supabase gagal menyimpan akun pasien. Jika pasien sudah didaftarkan petugas, isi No. RM yang cocok dengan NIK dan tanggal lahir. Jika pasien baru atau data sudah sesuai, minta administrator memeriksa Logs > Postgres Logs di Supabase untuk trigger pendaftaran.";
    }
    if (
        kesalahan.code === "invalid_credentials" ||
        pesanKecil.includes("invalid login credentials")
    ) {
        return "Email atau sandi salah, atau akun belum berhasil dibuat. Periksa Authentication > Users di Supabase. Jika akun belum ada, selesaikan masalah email konfirmasi lalu daftar kembali.";
    }
    return pesan || "Permintaan autentikasi gagal diproses.";
}

function simpanData() {
    if (!sesiAktif) {
        return Promise.resolve();
    }

    const peran = sesiAktif.role;
    const dataSaatSimpan = {
        pasien: JSON.parse(JSON.stringify(pasien)),
        pemeriksaan: JSON.parse(JSON.stringify(pemeriksaan)),
        resep: JSON.parse(JSON.stringify(resep))
    };
    const tugasSimpan = antreanSimpan.then(async function () {
        const daftar = [
            { kunci: "pasien", data: dataSaatSimpan.pasien, bolehSimpan: memilikiIzin("patients:manage") },
            { kunci: "pemeriksaan", data: dataSaatSimpan.pemeriksaan, bolehSimpan: memilikiIzin("examinations:write") },
            { kunci: "resep", data: dataSaatSimpan.resep, bolehSimpan: memilikiIzin("prescriptions:write") }
        ];

        for (const tabel of daftar) {
            if (!tabel.bolehSimpan) {
                continue;
            }

            const pemetaan = pemetaanTabel[tabel.kunci];
            const dataLama = snapshotData[tabel.kunci];
            const berubah = tabel.data.filter(item => {
                const lama = dataLama.find(baris => baris.id === item.id);
                return !lama || JSON.stringify(lama) !== JSON.stringify(item);
            });
            if (berubah.length) {
                cekHasilSupabase(await supabaseClient
                    .from(pemetaan.namaTabel)
                    .upsert(berubah.map(pemetaan.keBaris), { onConflict: "id" }));
            }
            snapshotData[tabel.kunci] = JSON.parse(JSON.stringify(tabel.data));
        }
    });
    antreanSimpan = tugasSimpan.catch(function (kesalahan) {
        console.error("Gagal menyimpan data ke Supabase:", kesalahan);
    });
    return tugasSimpan;
}

async function ambilSemuaBaris(namaTabel) {
    const hasil = [];
    const ukuranHalaman = 1000;
    for (let awal = 0; ; awal += ukuranHalaman) {
        const bagian = cekHasilSupabase(await supabaseClient
            .from(namaTabel)
            .select("*")
            .order("id")
            .range(awal, awal + ukuranHalaman - 1));
        hasil.push(...bagian);
        if (bagian.length < ukuranHalaman) {
            return hasil;
        }
    }
}

async function muatDataSupabase() {
    const tableAccess = {
        pasien: ["patients", "visits", "examinations", "prescriptions", "diagnoses", "triage_records"],
        administrator: ["audit_logs"],
        petugas_pendaftaran: ["patients", "visits", "polis"],
        perawat: ["patients", "visits", "triage_records", "polis"],
        dokter: ["patients", "visits", "examinations", "prescriptions", "diagnoses", "triage_records", "medicines", "polis"],
        apoteker: ["prescriptions", "medicines", "medicine_stock_movements"],
        kepala_klinik: []
    }[sesiAktif.role] || [];

    const tableAssign = {
        patients: data => { pasien = data.map(pemetaanTabel.pasien.dariBaris); },
        visits: data => { kunjungan = data.map(pemetaanTabel.kunjungan.dariBaris); },
        examinations: data => { pemeriksaan = data.map(pemetaanTabel.pemeriksaan.dariBaris); },
        prescriptions: data => { resep = data.map(pemetaanTabel.resep.dariBaris); },
        diagnoses: data => { diagnoses = data; },
        medicines: data => { medicines = data; },
        polis: data => { polis = data; },
        audit_logs: data => { auditLogs = data; },
        triage_records: data => { triageRecords = data; },
        medicine_stock_movements: data => { medicineStockMovements = data; }
    };
    const allTables = Object.keys(tableAssign);
    for (const tableName of allTables) {
        if (tableAccess.includes(tableName)) {
            const rows = tableName === "audit_logs"
                ? cekHasilSupabase(await supabaseClient
                    .from(tableName)
                    .select("id,user_name,action,table_name,record_id,created_at")
                    .order("created_at", { ascending: false })
                    .limit(10))
                : tableName === "medicine_stock_movements"
                    ? cekHasilSupabase(await supabaseClient
                        .from(tableName)
                        .select("id,medicine_id,jenis,jumlah,prescription_id,catatan,created_at")
                        .order("created_at", { ascending: false })
                        .limit(100))
                : await ambilSemuaBaris(tableName);
            tableAssign[tableName](rows);
        } else {
            tableAssign[tableName]([]);
        }
    }

    dashboardSummary = null;
    if (memilikiIzin("reports:summary")) {
        dashboardSummary = cekHasilSupabase(await supabaseClient.rpc("clinic_dashboard_summary"));
    }

    Object.keys(snapshotData).forEach(kunci => {
        snapshotData[kunci] = JSON.parse(JSON.stringify({
            pasien: pasien,
            kunjungan: kunjungan,
            pemeriksaan: pemeriksaan,
            resep: resep
        }[kunci]));
    });

    if (["petugas_pendaftaran", "perawat"].includes(sesiAktif.role)) {
        akunDokter = cekHasilSupabase(await supabaseClient
            .from("profiles")
            .select("id,nama,email")
            .eq("role", "dokter")
            .eq("aktif", true)
            .order("nama"));
    } else {
        akunDokter = [];
    }

    billingTariffs = [];
    billingTariffsError = "";
    billingWorkspace = { tariffs: [], unbilled_visits: [], invoices: [] };
    billingWorkspaceError = "";
    patientBillingHistory = [];
    patientBillingError = "";
    if (sesiAktif.role === "administrator") {
        try {
            billingTariffs = cekHasilSupabase(await supabaseClient
                .from("billing_tariffs").select("*").order("kategori").order("nama"));
        } catch (error) {
            billingTariffsError = error.message || "Daftar tarif gagal dimuat.";
        }
    }
    if (sesiAktif.role === "billing") {
        try {
            billingWorkspace = cekHasilSupabase(await supabaseClient.rpc("billing_workspace"));
        } catch (error) {
            billingWorkspaceError = error.message || "Workspace billing gagal dimuat.";
        }
    }
    if (sesiAktif.role === "pasien") {
        try {
            patientBillingHistory = cekHasilSupabase(await supabaseClient.rpc("patient_billing_history")) || [];
        } catch (error) {
            patientBillingError = error.message || "Riwayat tagihan gagal dimuat.";
        }
    }
}

function bacaDataLokal(kunci) {
    const isi = localStorage.getItem(kunci);
    const data = isi ? JSON.parse(isi) : [];
    if (!Array.isArray(data)) {
        throw new Error("Data lokal " + kunci + " tidak valid dan tidak dapat diimpor.");
    }
    return data;
}

async function imporDataLokalJikaKosong() {
    if (localStorage.getItem("nexmeda-local-import-complete") === "true") {
        return;
    }

    const lokal = {
        pasien: bacaDataLokal("pasien"),
        kunjungan: bacaDataLokal("kunjungan"),
        pemeriksaan: bacaDataLokal("pemeriksaan"),
        resep: bacaDataLokal("resep")
    };
    const jumlahLokal = Object.values(lokal).reduce((total, data) => total + data.length, 0);
    if (!jumlahLokal) {
        return;
    }
    if (lokal.pemeriksaan.length || lokal.resep.length) {
        alert("Impor otomatis oleh petugas tidak mencakup data SOAP atau resep. Minta administrator mengimpor data klinis dan menghubungkannya ke kunjungan yang benar.");
        return;
    }

    const jumlahCloud = pasien.length + kunjungan.length + pemeriksaan.length + resep.length;
    if (jumlahCloud) {
        if (localStorage.getItem("nexmeda-local-import-notified") !== "true") {
            alert("Data lokal ditemukan, tetapi database Supabase sudah berisi data. Impor otomatis dibatalkan agar data cloud tidak tertimpa.");
            localStorage.setItem("nexmeda-local-import-notified", "true");
        }
        return;
    }
    if (!confirm(
        "Database Supabase masih kosong. Impor data lokal dari browser ini?\n" +
        "Data akun lama tidak diimpor; akun perlu dibuat kembali melalui Supabase Authentication."
    )) {
        return;
    }

    cekHasilSupabase(await supabaseClient.rpc("import_local_snapshot", {
        p_patients: lokal.pasien.map(pemetaanTabel.pasien.keBaris),
        p_visits: lokal.kunjungan.map(pemetaanTabel.kunjungan.keBaris),
        p_examinations: lokal.pemeriksaan.map(pemetaanTabel.pemeriksaan.keBaris),
        p_prescriptions: lokal.resep.map(pemetaanTabel.resep.keBaris)
    }));
    localStorage.setItem("nexmeda-local-import-complete", "true");
    await muatDataSupabase();
    alert("Impor data lokal berhasil.");
}

function idBaru(data) {
    let id = Date.now();
    while (data.some(item => item.id === id)) {
        id += 1;
    }
    return id;
}

// =====================================
// NAVIGASI MENU
// =====================================

let sesiAktif = null;
const menuButtons = document.querySelectorAll(".nav-link");
const pages = document.querySelectorAll(".page");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");
const menuToggle = document.getElementById("menu-toggle");
const loginScreen = document.getElementById("login-screen");
const appContainer = document.getElementById("app-container");
const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginError = document.getElementById("login-error");

const namaHalaman = {
    dashboard: "Dashboard",
    konsultasi: "Konsultasi Pasien",
    pasien: "Data Pasien",
    pendaftaran: "Pendaftaran Pasien",
    "akun-pengguna": "Manajemen Pengguna",
    kunjungan: "Data Kunjungan",
    pemeriksaan: "Pemeriksaan SOAP",
    resep: "Resep Obat",
    diagnosis: "Diagnosis ICD-10",
    obat: "Manajemen Obat",
    billing: "Billing & Pembayaran",
    "laporan-keuangan": "Laporan Keuangan",
    tarif: "Tarif Layanan",
    tagihan: "Tagihan & Pembayaran Saya",
    laporan: "Laporan Pelayanan",
    satusehat: "Integrasi SATUSEHAT"
};

const konfigurasiPeran = Object.freeze({
    pasien: {
        label: "Pasien",
        pages: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "resep", "konsultasi", "tagihan"],
        permissions: ["records:self", "consultations:self"],
        stats: ["pasien", "kunjungan", "pemeriksaan", "resep"],
        showRecentVisits: true,
        dashboardTitle: nama => "Halo, " + nama,
        dashboardDescription: "Pantau kunjungan, catatan pemeriksaan, dan resep yang tercatat untuk akun Anda."
    },
    administrator: {
        label: "Administrator",
        pages: ["dashboard", "akun-pengguna", "tarif", "laporan", "satusehat", "konsultasi"],
        permissions: ["users:manage", "tariffs:manage", "reports:summary", "integration:overview", "consultations:metadata"],
        stats: ["pasien", "kunjungan", "pemeriksaan", "resep"],
        showRecentVisits: false,
        dashboardTitle: "Dashboard Administrator",
        dashboardDescription: "Kelola akun petugas, pantau aktivitas akun, dan lihat informasi integrasi klinik."
    },
    petugas_pendaftaran: {
        label: "Petugas Pendaftaran",
        pages: ["dashboard", "pasien", "pendaftaran", "kunjungan", "laporan"],
        permissions: ["patients:manage", "visits:manage", "visits:status", "reports:operational", "data:import", "workflow:overview"],
        stats: ["pasien", "kunjungan"],
        showRecentVisits: true,
        dashboardTitle: "Dashboard Pendaftaran",
        dashboardDescription: "Kelola identitas pasien, pendaftaran, dan antrean kunjungan."
    },
    perawat: {
        label: "Perawat",
        pages: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "konsultasi"],
        permissions: ["patients:active-read", "visits:active-read", "visits:status", "triage:write", "workflow:overview", "consultations:clinical"],
        stats: ["kunjungan", "pemeriksaan"],
        showRecentVisits: true,
        dashboardTitle: "Dashboard Perawat",
        dashboardDescription: "Tinjau antrean aktif dan catat pemeriksaan awal pasien."
    },
    dokter: {
        label: "Dokter",
        pages: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "diagnosis", "resep", "konsultasi"],
        permissions: [
            "patients:assigned-read", "visits:assigned-read", "visits:status",
            "examinations:write", "diagnoses:write", "prescriptions:write",
            "medicines:read", "consultations:clinical"
        ],
        stats: ["pasien", "kunjungan", "pemeriksaan", "resep"],
        showRecentVisits: true,
        dashboardTitle: "Dashboard Dokter",
        dashboardDescription: "Tinjau kunjungan yang ditugaskan dan dokumentasikan pelayanan klinis."
    },
    apoteker: {
        label: "Apoteker",
        pages: ["dashboard", "resep", "obat"],
        permissions: ["prescriptions:dispense", "medicines:manage", "medicines:read"],
        stats: ["resep"],
        showRecentVisits: false,
        dashboardTitle: "Dashboard Apotek",
        dashboardDescription: "Proses resep, catat penyerahan obat, dan pantau persediaan."
    },
    billing: {
        label: "Billing",
        pages: ["dashboard", "billing", "laporan-keuangan"],
        permissions: ["billing:manage", "reports:financial"],
        stats: [],
        showRecentVisits: false,
        dashboardTitle: "Dashboard Billing",
        dashboardDescription: "Buat tagihan untuk kunjungan selesai, catat penerimaan, dan terbitkan kuitansi."
    },
    kepala_klinik: {
        label: "Kepala Klinik",
        pages: ["dashboard", "laporan"],
        permissions: ["reports:summary"],
        stats: ["pasien", "kunjungan", "pemeriksaan", "resep"],
        showRecentVisits: false,
        dashboardTitle: "Dashboard Kepala Klinik",
        dashboardDescription: "Pantau tren pelayanan, kinerja poli, diagnosis, penggunaan obat, dan laporan klinik secara agregat."
    }
});

const izinKelola = {
    pasien: "patients:manage",
    kunjungan: "visits:manage",
    soap: "examinations:write",
    triage: "triage:write",
    resep: "prescriptions:write",
    diagnosis: "diagnoses:write",
    obat: "medicines:manage",
    tarif: "tariffs:manage",
    "status-antrean": "visits:status"
};

function peranTermasuk(...peran) {
    return !!sesiAktif && peran.includes(sesiAktif.role);
}

function memilikiIzin(izin) {
    return !!sesiAktif &&
        !!konfigurasiPeran[sesiAktif.role] &&
        konfigurasiPeran[sesiAktif.role].permissions.includes(izin);
}

function tampilkanFormAuth(formAktif) {
    const forms = {
        login: document.getElementById("login-form"),
        signup: document.getElementById("patient-signup-form"),
        forgot: document.getElementById("forgot-password-form"),
        recovery: document.getElementById("recovery-form")
    };
    const headings = {
        login: ["Selamat Datang di NEXMEDA", "Silakan masuk untuk melanjutkan."],
        signup: ["Daftar Akun Pasien", "Lengkapi data diri untuk membuat akun pasien."],
        forgot: ["Lupa Sandi?", "Kami akan mengirim tautan pemulihan ke email Anda."],
        recovery: ["Buat Sandi Baru", "Pilih sandi baru untuk mengamankan akun Anda."]
    };
    Object.keys(forms).forEach(key => { forms[key].hidden = key !== formAktif; });
    document.getElementById("auth-title").textContent = headings[formAktif][0];
    document.getElementById("auth-subtitle").textContent = headings[formAktif][1];
    document.getElementById("auth-panel").scrollTop = 0;
}

function aturHalamanAuth() {
    tampilkanFormAuth("login");
}

function tampilkanLoginError(pesan) {
    loginError.textContent = pesan;
    loginError.hidden = false;
}

function aturLoadingTombol(tombol, sedangMemuat, labelMemuat) {
    const teks = tombol.querySelector(".button-label");
    if (sedangMemuat) {
        if (teks) {
            tombol.dataset.labelIdle = teks.textContent;
            teks.textContent = labelMemuat;
        }
        tombol.classList.add("is-loading");
        tombol.disabled = true;
        tombol.setAttribute("aria-busy", "true");
        return;
    }
    if (teks && tombol.dataset.labelIdle) {
        teks.textContent = tombol.dataset.labelIdle;
    }
    tombol.classList.remove("is-loading");
    tombol.disabled = false;
    tombol.removeAttribute("aria-busy");
}

function transisiKeDashboard() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    appContainer.hidden = false;
    aturTampilanPeran();
    bukaHalaman("dashboard");
    if (reduceMotion) {
        loginScreen.hidden = true;
        return;
    }

    appContainer.classList.remove("dashboard-enter");
    loginScreen.classList.add("is-exiting");
    window.requestAnimationFrame(() => appContainer.classList.add("dashboard-enter"));
    window.setTimeout(() => {
        loginScreen.hidden = true;
        loginScreen.classList.remove("is-exiting");
        appContainer.classList.remove("dashboard-enter");
    }, 420);
}

document.getElementById("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    loginError.hidden = true;
    document.getElementById("login-status").hidden = true;
    document.getElementById("resend-confirmation").hidden = true;

    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    const email = loginEmail.value.trim().toLowerCase();
    const password = loginPassword.value;
    const tombolMasuk = this.querySelector('button[type="submit"]');
    aturLoadingTombol(tombolMasuk, true, "Memeriksa akun...");
    try {
        const hasil = cekHasilSupabase(await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        }));
        await mulaiSesi(hasil.user);
    } catch (kesalahan) {
        tampilkanLoginError(pesanKesalahanAuth(kesalahan));
        document.getElementById("resend-confirmation").hidden = !emailBelumDikonfirmasi(kesalahan);
    } finally {
        aturLoadingTombol(tombolMasuk, false);
    }
});

document.getElementById("login-email").addEventListener("input", function () {
    document.getElementById("resend-confirmation").hidden = true;
});

document.getElementById("resend-confirmation").addEventListener("click", async function () {
    const email = loginEmail.value.trim().toLowerCase();
    const loginStatus = document.getElementById("login-status");
    loginError.hidden = true;
    loginStatus.hidden = true;
    if (!loginEmail.checkValidity()) {
        tampilkanLoginError("Masukkan alamat email yang valid untuk mengirim ulang konfirmasi.");
        loginEmail.focus();
        return;
    }
    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    aturLoadingTombol(this, true, "Mengirim tautan...");
    try {
        cekHasilSupabase(await supabaseClient.auth.resend({ type: "signup", email }));
        loginStatus.textContent = "Jika akun ini belum dikonfirmasi, tautan konfirmasi telah dikirim. Periksa Inbox dan Spam.";
        loginStatus.hidden = false;
        this.hidden = true;
    } catch (kesalahan) {
        tampilkanLoginError(pesanKesalahanAuth(kesalahan));
    } finally {
        aturLoadingTombol(this, false);
    }
});

async function mulaiSesi(user) {
    const profil = cekHasilSupabase(await supabaseClient
        .from("profiles")
        .select("id,email,nama,role,patient_id,aktif")
        .eq("id", user.id)
        .single());
    if (!konfigurasiPeran[profil.role]) {
        throw new Error("Peran akun tidak valid. Hubungi pengelola Supabase.");
    }
    if (profil.aktif === false) {
        throw new Error("Akun ini sudah dinonaktifkan. Hubungi administrator klinik.");
    }
    if (profil.role === "pasien" && profil.patient_id === null) {
        throw new Error("Akun pasien belum terhubung ke data pasien. Hubungi petugas klinik.");
    }

    managementReport = null;
    managementFinancialReport = null;
    managementFinancialReportError = "";
    billingFinancialReport = null;
    billingFinancialReportError = "";
    sessionGeneration += 1;
    reportRequestPending = false;
    billingFinancialRequestPending = false;
    billingDraftItems = [];
    billingPaymentInvoiceId = null;
    document.querySelectorAll("#report-management-controls input, #report-management-controls select, #report-management-controls button, #billing-financial-controls input, #billing-financial-controls button")
        .forEach(control => { control.disabled = false; });
    document.getElementById("export-laporan-csv").disabled = true;

    sesiAktif = {
        id: user.id,
        email: profil.email,
        nama: profil.nama,
        role: profil.role,
        patientId: profil.patient_id === null ? null : Number(profil.patient_id)
    };

    await muatDataSupabase();
    if (memilikiIzin("data:import")) {
        try {
            await imporDataLokalJikaKosong();
        } catch (kesalahan) {
            console.error("Impor data lokal ke Supabase gagal:", kesalahan);
            alert("Impor data lokal gagal. Data lokal tetap tersimpan di browser ini.\n\n" +
                (kesalahan.message || "Kesalahan tidak diketahui."));
            await muatDataSupabase();
        }
    }

    document.getElementById("profile-name").textContent = sesiAktif.nama;
    document.getElementById("profile-role").textContent = konfigurasiPeran[sesiAktif.role].label;
    transisiKeDashboard();
}

async function pulihkanSesi() {
    aturHalamanAuth();
    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    try {
        const hasil = cekHasilSupabase(await supabaseClient.auth.getSession());
        if (hasil.session) {
            const type = new URLSearchParams(window.location.hash.slice(1)).get("type");
            if (type === "recovery") {
                tampilkanFormAuth("recovery");
            } else {
                await mulaiSesi(hasil.session.user);
            }
        }
    } catch (kesalahan) {
        tampilkanLoginError(kesalahan.message || "Sesi Supabase gagal dipulihkan.");
    }
}

async function keluarSesi() {
    if (supabaseClient) {
        const hasil = await supabaseClient.auth.signOut();
        if (hasil.error) {
            alert("Gagal keluar dari Supabase: " + hasil.error.message);
            return;
        }
    }
    sessionGeneration += 1;
    reportRequestPending = false;
    billingFinancialRequestPending = false;
    sesiAktif = null;
    pasien = [];
    kunjungan = [];
    pemeriksaan = [];
    resep = [];
    diagnoses = [];
    medicines = [];
    polis = [];
    auditLogs = [];
    triageRecords = [];
    akunDokter = [];
    konsultasiList = [];
    konsultasiAktifId = null;
    konsultasiMessages = [];
    konsultasiStatusPercakapan = "";
    Object.keys(snapshotData).forEach(kunci => { snapshotData[kunci] = []; });
    appContainer.hidden = true;
    loginScreen.hidden = false;
    document.getElementById("login-form").reset();
    document.getElementById("patient-signup-form").reset();
    document.getElementById("login-status").hidden = true;
    loginError.hidden = true;
    aturHalamanAuth();
}

document.getElementById("logout-btn").addEventListener("click", function () {
    keluarSesi();
});

document.getElementById("show-patient-signup").addEventListener("click", function () {
    document.getElementById("signup-error").hidden = true;
    tampilkanFormAuth("signup");
});

document.getElementById("back-to-login").addEventListener("click", function () {
    document.getElementById("patient-signup-form").reset();
    document.getElementById("signup-error").hidden = true;
    tampilkanFormAuth("login");
});

document.getElementById("show-forgot-password").addEventListener("click", function () {
    document.getElementById("forgot-error").hidden = true;
    document.getElementById("forgot-status").hidden = true;
    document.getElementById("forgot-email").value = loginEmail.value.trim();
    tampilkanFormAuth("forgot");
});

document.querySelectorAll("[data-back-to-login]").forEach(button => {
    button.addEventListener("click", () => tampilkanFormAuth("login"));
});

document.querySelectorAll("[data-password-toggle]").forEach(button => {
    button.addEventListener("click", function () {
        const input = document.getElementById(this.dataset.passwordToggle);
        const tampilkan = input.type === "password";
        input.type = tampilkan ? "text" : "password";
        this.setAttribute("aria-pressed", String(tampilkan));
        this.setAttribute("aria-label", tampilkan ? "Sembunyikan sandi" : "Tampilkan sandi");
    });
});

document.getElementById("forgot-password-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const error = document.getElementById("forgot-error");
    const status = document.getElementById("forgot-status");
    error.hidden = true;
    status.hidden = true;
    if (!supabaseClient) {
        error.textContent = "Konfigurasi Supabase belum tersedia.";
        error.hidden = false;
        return;
    }

    const submit = this.querySelector('button[type="submit"]');
    aturLoadingTombol(submit, true, "Mengirim tautan...");
    try {
        const redirectUrl = new URL(window.location.pathname, window.location.origin).toString();
        cekHasilSupabase(await supabaseClient.auth.resetPasswordForEmail(
            document.getElementById("forgot-email").value.trim().toLowerCase(),
            { redirectTo: redirectUrl }
        ));
        status.textContent = "Jika alamat email terdaftar, tautan pemulihan akan segera dikirim.";
        status.hidden = false;
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        aturLoadingTombol(submit, false);
    }
});

document.getElementById("recovery-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const error = document.getElementById("recovery-error");
    error.hidden = true;
    const password = document.getElementById("recovery-password").value;
    const confirmation = document.getElementById("recovery-password-confirm").value;
    if (password.length < 8 || password !== confirmation) {
        error.textContent = password !== confirmation
            ? "Sandi baru dan konfirmasi tidak sama."
            : "Sandi baru harus memiliki minimal 8 karakter.";
        error.hidden = false;
        return;
    }

    const submit = this.querySelector('button[type="submit"]');
    aturLoadingTombol(submit, true, "Menyimpan sandi...");
    try {
        cekHasilSupabase(await supabaseClient.auth.updateUser({ password: password }));
        const user = cekHasilSupabase(await supabaseClient.auth.getUser());
        cekHasilSupabase(await supabaseClient.auth.signOut());
        if (user.user && user.user.email) {
            loginEmail.value = user.user.email;
        }
        this.reset();
        window.history.replaceState({}, document.title, window.location.pathname);
        tampilkanFormAuth("login");
        document.getElementById("login-status").textContent = "Sandi berhasil diperbarui. Silakan masuk dengan sandi baru.";
        document.getElementById("login-status").hidden = false;
    } catch (kesalahan) {
        error.textContent = "Sandi belum dapat diperbarui: " + (kesalahan.message || "Kesalahan tidak diketahui.");
        error.hidden = false;
    } finally {
        aturLoadingTombol(submit, false);
    }
});

if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange(function (event) {
        if (event === "PASSWORD_RECOVERY") {
            window.setTimeout(function () {
                loginScreen.hidden = false;
                appContainer.hidden = true;
                tampilkanFormAuth("recovery");
            }, 0);
        }
    });
}

document.getElementById("patient-signup-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const error = document.getElementById("signup-error");
    const signupStatus = document.getElementById("signup-status");
    const resendButton = document.getElementById("signup-resend-confirmation");
    error.hidden = true;
    signupStatus.hidden = true;
    resendButton.hidden = true;

    const nama = document.getElementById("signup-nama").value.trim();
    const nik = document.getElementById("signup-nik").value.trim();
    const nomorRM = document.getElementById("signup-no-rm").value.trim().toUpperCase();
    const tanggalLahir = document.getElementById("signup-tanggal-lahir").value;
    const jenisKelamin = document.getElementById("signup-jenis-kelamin").value;
    const alamat = document.getElementById("signup-alamat").value.trim();
    const email = document.getElementById("signup-email").value.trim().toLowerCase();
    const sandi = document.getElementById("signup-password").value;
    const konfirmasi = document.getElementById("signup-password-confirm").value;

    if (!supabaseClient) {
        error.textContent = "Konfigurasi Supabase atau library Supabase belum tersedia.";
        error.hidden = false;
        return;
    }
    if (!/^\d{16}$/.test(nik)) {
        error.textContent = "NIK harus terdiri dari 16 digit angka.";
        error.hidden = false;
        return;
    }
    if (!nama || !alamat) {
        error.textContent = "Nama lengkap dan alamat wajib diisi.";
        error.hidden = false;
        return;
    }
    if (sandi.length < 8 || sandi !== konfirmasi) {
        error.textContent = sandi !== konfirmasi
            ? "Sandi dan konfirmasi sandi tidak sama."
            : "Sandi harus memiliki minimal 8 karakter.";
        error.hidden = false;
        return;
    }

    const tombolDaftar = this.querySelector('button[type="submit"]');
    aturLoadingTombol(tombolDaftar, true, "Membuat akun...");
    try {
        const hasil = cekHasilSupabase(await supabaseClient.auth.signUp({
            email: email,
            password: sandi,
            options: {
                emailRedirectTo: window.location.href,
                data: {
                    signup_type: "patient",
                    nama: nama,
                    patient: {
                        nik: nik,
                        no_rm: nomorRM,
                        tanggal_lahir: tanggalLahir,
                        jenis_kelamin: jenisKelamin,
                        alamat: alamat
                    }
                }
            }
        }));

        if (hasil.session) {
            await mulaiSesi(hasil.user);
        } else {
            this.reset();
            document.getElementById("login-email").value = email;
            tampilkanFormAuth("login");
            document.getElementById("login-status").textContent =
                "Pendaftaran berhasil. Konfirmasi email melalui tautan yang dikirim (periksa Spam), lalu masuk. Jika belum menerima tautan, kirim ulang dari halaman login.";
            document.getElementById("login-status").hidden = false;
        }
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
        resendButton.hidden = !gagalKirimEmailKonfirmasi(kesalahan);
    } finally {
        aturLoadingTombol(tombolDaftar, false);
    }
});

document.getElementById("signup-resend-confirmation").addEventListener("click", async function () {
    const email = document.getElementById("signup-email").value.trim().toLowerCase();
    const error = document.getElementById("signup-error");
    const signupStatus = document.getElementById("signup-status");
    error.hidden = true;
    signupStatus.hidden = true;

    if (!document.getElementById("signup-email").checkValidity()) {
        error.textContent = "Masukkan alamat email yang valid untuk mengirim ulang konfirmasi.";
        error.hidden = false;
        document.getElementById("signup-email").focus();
        return;
    }
    if (!supabaseClient) {
        error.textContent = "Konfigurasi Supabase atau library Supabase belum tersedia.";
        error.hidden = false;
        return;
    }

    aturLoadingTombol(this, true, "Mengirim tautan...");
    try {
        cekHasilSupabase(await supabaseClient.auth.resend({ type: "signup", email }));
        signupStatus.textContent = "Jika akun ini belum dikonfirmasi, tautan telah dikirim. Periksa Inbox dan Spam.";
        signupStatus.hidden = false;
        this.hidden = true;
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        aturLoadingTombol(this, false);
    }
});

const labelRole = {
    ...Object.fromEntries(Object.entries(konfigurasiPeran).map(([role, config]) => [role, config.label])),
    pasien: "Pasien"
};
let akunPenggunaEditId = null;

async function panggilManajemenPengguna(action, details = {}) {
    const hasil = await supabaseClient.functions.invoke("manage-staff-users", {
        body: { action, ...details }
    });
    if (hasil.error) throw hasil.error;
    if (hasil.data?.error) throw new Error(hasil.data.error);
    return hasil.data;
}

async function muatAkunPengguna() {
    if (!memilikiIzin("users:manage")) return;
    const status = document.getElementById("akun-pengguna-status");
    const tabel = document.getElementById("tabel-akun-pengguna");
    tabel.innerHTML = '<tr><td colspan="5">Memuat akun...</td></tr>';
    try {
        const hasil = await panggilManajemenPengguna("list");
        akunPengguna = hasil.users;
        tampilkanAkunPengguna();
        status.textContent = "";
    } catch (error) {
        tabel.innerHTML = '<tr><td colspan="5">Daftar akun gagal dimuat.</td></tr>';
        status.textContent = "Gagal memuat akun: " + (error.message || "Kesalahan tidak diketahui.");
    }
}

function tampilkanAkunPengguna() {
    const tabel = document.getElementById("tabel-akun-pengguna");
    if (!tabel) return;
    if (akunPengguna.length === 0) {
        tabel.innerHTML = '<tr><td colspan="5">Belum ada akun yang terdaftar.</td></tr>';
        return;
    }
    tabel.innerHTML = akunPengguna.map(user => {
        const isPatient = user.patientId !== null && user.patientId !== undefined;
        const isSelf = user.id === sesiAktif.id;
        const roleText = labelRole[user.role] || user.role;
        return `<tr>
            <td>${escapeHTML(user.name)}</td>
            <td>${escapeHTML(user.email)}</td>
            <td>${escapeHTML(roleText)}</td>
            <td><span class="dashboard-status">${user.active ? "Aktif" : "Nonaktif"}</span></td>
            <td><div class="row-actions">
                ${!isPatient && !isSelf
                    ? `<button type="button" class="btn-row btn-edit" data-user-action="edit" data-user-id="${escapeHTML(user.id)}">Ubah</button>`
                    : ""}
                ${!isPatient && !isSelf
                    ? `<button type="button" class="btn-row" data-user-action="toggle" data-user-id="${escapeHTML(user.id)}" data-active="${user.active ? "true" : "false"}">${user.active ? "Nonaktifkan" : "Aktifkan"}</button>`
                    : ""}
                ${isPatient ? '<span>Akun pasien dikelola melalui data pasien</span>' : isSelf ? '<span>Akun Anda</span>' : ""}
            </div></td>
        </tr>`;
    }).join("");
}

function batalkanEditAkunPengguna() {
    akunPenggunaEditId = null;
    const form = document.getElementById("form-akun-pengguna");
    form.reset();
    form.elements.email.disabled = false;
    form.elements.role.disabled = false;
    form.elements.email.required = true;
    document.getElementById("email-akun-pengguna").closest(".form-group").hidden = false;
    document.getElementById("undang-akun-pengguna").textContent = "Kirim Undangan";
    document.getElementById("batal-edit-akun-pengguna").hidden = true;
}

async function mulaiEditAkunPengguna(userId) {
    const user = akunPengguna.find(item => item.id === userId);
    if (!user || user.patientId !== null || user.id === sesiAktif.id) return;
    akunPenggunaEditId = user.id;
    const form = document.getElementById("form-akun-pengguna");
    form.elements.name.value = user.name;
    form.elements.email.value = user.email;
    form.elements.email.disabled = true;
    form.elements.email.required = false;
    form.elements.role.value = user.role;
    document.getElementById("email-akun-pengguna").closest(".form-group").hidden = true;
    document.getElementById("undang-akun-pengguna").textContent = "Simpan Perubahan";
    document.getElementById("batal-edit-akun-pengguna").hidden = false;
}

document.getElementById("form-akun-pengguna").addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!memilikiIzin("users:manage")) return;
    const form = event.currentTarget;
    const button = document.getElementById("undang-akun-pengguna");
    const status = document.getElementById("akun-pengguna-status");
    aturLoadingTombol(button, true, akunPenggunaEditId ? "Menyimpan..." : "Mengirim undangan...");
    try {
        if (akunPenggunaEditId) {
            await panggilManajemenPengguna("update_staff", {
                userId: akunPenggunaEditId,
                name: form.elements.name.value.trim(),
                role: form.elements.role.value
            });
            status.textContent = "Perubahan akun berhasil disimpan.";
            batalkanEditAkunPengguna();
        } else {
            await panggilManajemenPengguna("invite_staff", {
                name: form.elements.name.value.trim(),
                email: form.elements.email.value.trim(),
                role: form.elements.role.value
            });
            status.textContent = "Undangan dikirim. Pengguna membuat sandi melalui email.";
            form.reset();
        }
        await muatAkunPengguna();
    } catch (error) {
        status.textContent = "Aksi akun gagal: " + (error.message || "Kesalahan tidak diketahui.");
    } finally {
        aturLoadingTombol(button, false);
    }
});

document.getElementById("batal-edit-akun-pengguna").addEventListener("click", batalkanEditAkunPengguna);
document.getElementById("muat-ulang-akun-pengguna").addEventListener("click", muatAkunPengguna);
document.getElementById("tabel-akun-pengguna").addEventListener("click", async event => {
    const button = event.target.closest("button[data-user-action]");
    if (!button || !memilikiIzin("users:manage")) return;
    const user = akunPengguna.find(item => item.id === button.dataset.userId);
    if (!user) return;
    if (button.dataset.userAction === "edit") {
        mulaiEditAkunPengguna(user.id);
        return;
    }
    if (button.dataset.userAction === "toggle") {
        const nextActive = button.dataset.active !== "true";
        const confirmation = nextActive
            ? `Aktifkan kembali akun ${user.email}?`
            : `Nonaktifkan akun ${user.email}?`;
        if (!window.confirm(confirmation)) return;
        button.disabled = true;
        try {
            await panggilManajemenPengguna("set_active", { userId: user.id, active: nextActive });
            await muatAkunPengguna();
        } catch (error) {
            document.getElementById("akun-pengguna-status").textContent =
                "Perubahan status gagal: " + (error.message || "Kesalahan tidak diketahui.");
            button.disabled = false;
        }
    }
});

function halamanDiizinkan(halaman) {
    return !!sesiAktif &&
        !!konfigurasiPeran[sesiAktif.role] &&
        konfigurasiPeran[sesiAktif.role].pages.includes(halaman);
}

function aturTampilanPeran() {
    menuButtons.forEach(button => {
        button.hidden = !halamanDiizinkan(button.dataset.page);
    });

    const roleConfig = konfigurasiPeran[sesiAktif.role];
    document.getElementById("aksi-heading-pasien").hidden = !bolehKelola("pasien");
    document.getElementById("aksi-heading-kunjungan").hidden = !bolehKelola("kunjungan");
    document.getElementById("aksi-heading-soap").hidden = !bolehKelola("soap");
    document.getElementById("aksi-heading-resep").hidden =
        !bolehKelola("resep") && !memilikiIzin("prescriptions:dispense");
    document.getElementById("aksi-heading-diagnosis").hidden = !bolehKelola("diagnosis");
    document.getElementById("aksi-heading-obat").hidden = !bolehKelola("obat");
    document.getElementById("aksi-heading-tarif").hidden = !bolehKelola("tarif");

    document.getElementById("panel-form-pasien").hidden = !bolehKelola("pasien");
    document.getElementById("panel-form-kunjungan").hidden = !bolehKelola("kunjungan");
    document.getElementById("panel-form-soap").hidden = !bolehKelola("soap");
    document.getElementById("panel-form-triage").hidden = !bolehKelola("triage");
    document.getElementById("panel-form-resep").hidden = !bolehKelola("resep");
    document.getElementById("panel-form-diagnosis").hidden = !bolehKelola("diagnosis");
    document.getElementById("panel-form-obat").hidden = !bolehKelola("obat");
    document.getElementById("panel-stok-obat").hidden = !bolehKelola("obat");
    document.getElementById("panel-form-tarif").hidden = !bolehKelola("tarif");
    document.getElementById("panel-form-akun-pengguna").hidden = !memilikiIzin("users:manage");
    document.getElementById("konsultasi-panel-pasien").hidden = !memilikiIzin("consultations:self");
    document.getElementById("konsultasi-panel-klinis").hidden = !memilikiIzin("consultations:clinical");
    document.getElementById("konsultasi-panel-admin").hidden = !memilikiIzin("consultations:metadata");
    document.getElementById("panel-info-sistem").hidden = !memilikiIzin("workflow:overview");
    document.getElementById("panel-alur").hidden = !memilikiIzin("workflow:overview");
    document.getElementById("dashboard-table-panel").hidden = !roleConfig.showRecentVisits;
    ["pasien", "kunjungan", "pemeriksaan", "resep"].forEach(stat => {
        document.getElementById("stat-" + stat).hidden = !roleConfig.stats.includes(stat);
    });
    const judulDashboard = document.getElementById("dashboard-title");
    const deskripsiDashboard = document.getElementById("dashboard-description");
    if (sesiAktif.role === "pasien") {
        judulDashboard.textContent = roleConfig.dashboardTitle(sesiAktif.nama);
        deskripsiDashboard.textContent = roleConfig.dashboardDescription;
        document.querySelector("#pasien .section-heading p").textContent =
            "Informasi profil Anda yang terdaftar di klinik.";
        document.querySelector("#kunjungan .section-heading p").textContent =
            "Riwayat kunjungan rawat jalan Anda.";
        document.querySelector("#pemeriksaan .section-heading p").textContent =
            "Lihat catatan keluhan, hasil pemeriksaan, diagnosis, dan rencana tindakan Anda.";
        document.querySelector("#resep .section-heading p").textContent =
            "Lihat resep obat yang tercatat untuk akun Anda.";
    } else {
        judulDashboard.textContent = roleConfig.dashboardTitle;
        deskripsiDashboard.textContent = roleConfig.dashboardDescription;
    }
}

menuButtons.forEach(button => {
    button.addEventListener("click", function () {
        bukaHalaman(this.dataset.page);
    });
});

function bukaHalaman(halaman) {
    if (!halamanDiizinkan(halaman)) {
        return;
    }
    menuButtons.forEach(item => item.classList.remove("active"));
    pages.forEach(page => page.classList.remove("active", "page-enter"));

    document.querySelector(`.nav-link[data-page="${halaman}"]`).classList.add("active");
    const activePage = document.getElementById(halaman);
    activePage.classList.add("active");
    window.requestAnimationFrame(() => {
        if (activePage.classList.contains("active")) {
            activePage.classList.add("page-enter");
        }
    });
    document.getElementById("page-title").textContent = namaHalaman[halaman];
    tampilkanSemuaData();
    if (halaman === "laporan" && memilikiIzin("reports:summary")) {
        void muatLaporanManajemen();
    }
    if (halaman === "laporan-keuangan" && memilikiIzin("reports:financial")) {
        void muatLaporanKeuanganBilling();
    }
    if (halaman === "akun-pengguna") void muatAkunPengguna();
    if (halaman === "konsultasi") void muatKonsultasi();
    tutupMenuMobile();
}

document.getElementById("dashboard-role-panel").addEventListener("click", function (event) {
    const tombol = event.target.closest("button[data-go-page]");
    if (tombol) {
        bukaHalaman(tombol.dataset.goPage);
    }
});

function statusKonsultasi(pesan) {
    document.getElementById("konsultasi-status").textContent = pesan;
}

function waktuKonsultasi(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("id-ID");
}

function tampilkanPesanKonsultasi(elementId, messages) {
    const container = document.getElementById(elementId);
    container.innerHTML = messages.length
        ? messages.map(message => {
            const label = message.senderType === "assistant"
                ? "Asisten AI"
                : message.senderType === "clinician" ? "Dokter/Perawat" : "Pasien";
            return `<article class="consultation-message">
                <div class="consultation-message-meta"><strong>${label}</strong><time>${escapeHTML(waktuKonsultasi(message.createdAt))}</time></div>
                <p>${escapeHTML(message.body)}</p>
            </article>`;
        }).join("")
        : `<p class="consultation-empty">Belum ada pesan di percakapan ini.</p>`;
    container.scrollTop = container.scrollHeight;
}

function tampilkanDaftarKonsultasi() {
    if (memilikiIzin("consultations:clinical")) {
        const table = document.getElementById("tabel-antrean-konsultasi");
        table.innerHTML = konsultasiList.length
            ? konsultasiList.map(item => {
                const assignedToMe = item.assignedToMe === true;
                const action = assignedToMe
                    ? `<button type="button" class="btn-secondary" data-consultation-action="open" data-conversation-id="${escapeHTML(item.id)}">Buka</button>`
                    : `<button type="button" class="btn-primary" data-consultation-action="claim" data-conversation-id="${escapeHTML(item.id)}">Ambil</button>`;
                return `<tr>
                    <td>${escapeHTML(item.status === "needs_human" ? "Menunggu tenaga kesehatan" : "Ditangani Anda")}</td>
                    <td>${escapeHTML(waktuKonsultasi(item.createdAt))}</td>
                    <td>${escapeHTML(waktuKonsultasi(item.updatedAt))}</td>
                    <td>${action}</td>
                </tr>`;
            }).join("")
            : `<tr><td colspan="4">Belum ada konsultasi untuk ditindaklanjuti.</td></tr>`;
        const assigned = konsultasiList.find(item =>
            item.id === konsultasiAktifId && item.assignedToMe === true
        ) || konsultasiList.find(item => item.assignedToMe === true);
        konsultasiAktifId = assigned ? assigned.id : null;
        document.getElementById("konsultasi-chat-klinis").hidden = !assigned;
        if (assigned) {
            document.getElementById("konsultasi-id-klinis").textContent =
                "Referensi " + assigned.id.slice(0, 8);
            tampilkanPesanKonsultasi("konsultasi-pesan-klinis", konsultasiMessages);
        } else {
            konsultasiMessages = [];
            document.getElementById("konsultasi-pesan-klinis").replaceChildren();
        }
    } else if (memilikiIzin("consultations:metadata")) {
        const table = document.getElementById("tabel-metadata-konsultasi");
        table.innerHTML = konsultasiList.length
            ? konsultasiList.map(item => `<tr>
                <td>${escapeHTML(item.id.slice(0, 8))}</td>
                <td>${escapeHTML(item.status)}</td>
                <td>${escapeHTML(waktuKonsultasi(item.createdAt))}</td>
                <td>${escapeHTML(waktuKonsultasi(item.updatedAt))}</td>
            </tr>`).join("")
            : `<tr><td colspan="4">Belum ada metadata konsultasi.</td></tr>`;
    } else if (memilikiIzin("consultations:self")) {
        const open = konsultasiList.find(item => item.status !== "closed");
        konsultasiAktifId = open ? open.id : null;
        document.getElementById("konsultasi-persiapan").hidden = !!open;
        document.getElementById("konsultasi-chat-pasien").hidden = !open;
        if (open) {
            konsultasiStatusPercakapan = open.status;
            const statusText = open.status === "ai_active"
                ? "Asisten edukasi aktif. Minta tenaga kesehatan untuk mengalihkan percakapan ke dokter/perawat."
                : open.status === "needs_human"
                    ? "Permintaan Anda menunggu dokter/perawat. AI tidak lagi membalas."
                    : "Percakapan sedang ditangani dokter/perawat.";
            document.getElementById("konsultasi-status-percakapan").textContent = statusText;
            document.getElementById("pesan-pasien").disabled = open.status === "closed";
            document.querySelector("#form-pesan-pasien button[type='submit']").disabled = open.status === "closed";
            document.querySelector("#form-pesan-pasien [data-consultation-action='escalate']").hidden =
                open.status !== "ai_active";
            tampilkanPesanKonsultasi("konsultasi-pesan-pasien", konsultasiMessages);
        } else {
            konsultasiMessages = [];
            document.getElementById("konsultasi-pesan-pasien").replaceChildren();
        }
    }
}

async function muatKonsultasi() {
    if (!sesiAktif || !halamanDiizinkan("konsultasi")) return;
    const generation = sessionGeneration;
    statusKonsultasi("Memuat konsultasi...");
    try {
        konsultasiList = cekHasilSupabase(await supabaseClient.rpc("consultation_list"));
        if (generation !== sessionGeneration || !sesiAktif) return;
        if (!Array.isArray(konsultasiList)) {
            throw new Error("Format daftar konsultasi tidak valid.");
        }
        if (memilikiIzin("consultations:self")) {
            const open = konsultasiList.find(item => item.status !== "closed");
            konsultasiAktifId = open ? open.id : null;
            konsultasiMessages = open
                ? cekHasilSupabase(await supabaseClient.rpc("consultation_get_messages", {
                    p_conversation_id: open.id
                }))
                : [];
        } else if (memilikiIzin("consultations:clinical")) {
            const assigned = konsultasiList.find(item =>
                item.id === konsultasiAktifId && item.assignedToMe === true
            ) || konsultasiList.find(item => item.assignedToMe === true);
            konsultasiAktifId = assigned ? assigned.id : null;
            konsultasiMessages = assigned
                ? cekHasilSupabase(await supabaseClient.rpc("consultation_get_messages", {
                    p_conversation_id: assigned.id
                }))
                : [];
        }
        if (generation !== sessionGeneration || !sesiAktif) return;
        tampilkanDaftarKonsultasi();
        statusKonsultasi("");
    } catch (error) {
        if (generation !== sessionGeneration || !sesiAktif) return;
        console.error("Gagal memuat konsultasi:", error);
        statusKonsultasi("Konsultasi gagal dimuat: " + (error.message || "Kesalahan tidak diketahui."));
    }
}

document.getElementById("konsultasi-mulai").addEventListener("click", async function () {
    const consent = document.getElementById("konsultasi-persetujuan");
    if (!consent.checked) {
        statusKonsultasi("Centang persetujuan sebelum memulai konsultasi.");
        return;
    }
    this.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc("consultation_start", {
            p_consent: true
        }));
        consent.checked = false;
        await muatKonsultasi();
    } catch (error) {
        console.error("Gagal memulai konsultasi:", error);
        statusKonsultasi("Konsultasi gagal dimulai: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        this.disabled = false;
    }
});

document.getElementById("form-pesan-pasien").addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!konsultasiAktifId) return;
    const button = document.getElementById("kirim-pesan-pasien");
    const input = document.getElementById("pesan-pasien");
    const body = input.value.trim();
    if (!body) return;
    button.disabled = true;
    let messageSaved = false;
    let assistantUnavailable = false;
    try {
        const messageId = cekHasilSupabase(await supabaseClient.rpc("consultation_send_patient_message", {
            p_conversation_id: konsultasiAktifId,
            p_body: body
        }));
        messageSaved = true;
        input.value = "";
        if (konsultasiStatusPercakapan === "ai_active") {
            try {
                const result = await supabaseClient.functions.invoke("patient-assistant", {
                    body: { conversationId: konsultasiAktifId, messageId }
                });
                assistantUnavailable = !!result.error;
            } catch (error) {
                assistantUnavailable = true;
            }
        }
        await muatKonsultasi();
        if (assistantUnavailable) {
            statusKonsultasi("Pesan tersimpan, tetapi asisten AI privat tidak tersedia. Anda dapat meminta dokter/perawat menindaklanjuti.");
        }
    } catch (error) {
        console.error("Gagal mengirim pesan konsultasi:", error);
        statusKonsultasi(messageSaved
            ? "Pesan tersimpan, tetapi balasan gagal dimuat. Muat ulang atau minta dokter/perawat menindaklanjuti."
            : "Pesan gagal diproses: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        button.disabled = false;
    }
});

document.getElementById("form-pesan-klinis").addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!konsultasiAktifId) return;
    const button = document.getElementById("kirim-pesan-klinis");
    const input = document.getElementById("pesan-klinis");
    const body = input.value.trim();
    if (!body) return;
    button.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc("consultation_send_clinician_message", {
            p_conversation_id: konsultasiAktifId,
            p_body: body
        }));
        input.value = "";
        statusKonsultasi("Balasan tersimpan.");
        await muatKonsultasi();
    } catch (error) {
        console.error("Gagal mengirim balasan klinis:", error);
        statusKonsultasi("Balasan gagal disimpan: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        button.disabled = false;
    }
});

document.getElementById("konsultasi").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-consultation-action]");
    if (!button || !sesiAktif) return;
    const action = button.dataset.consultationAction;
    const conversationId = button.dataset.conversationId || konsultasiAktifId;
    if (action === "refresh") {
        await muatKonsultasi();
        return;
    }
    if (!conversationId) return;
    button.disabled = true;
    try {
        if (action === "claim") {
            cekHasilSupabase(await supabaseClient.rpc("consultation_claim", {
                p_conversation_id: conversationId
            }));
            konsultasiAktifId = conversationId;
        } else if (action === "open") {
            konsultasiAktifId = conversationId;
        } else if (action === "escalate") {
            cekHasilSupabase(await supabaseClient.rpc("consultation_escalate", {
                p_conversation_id: conversationId
            }));
            statusKonsultasi("Percakapan dialihkan ke antrean dokter/perawat. Asisten AI tidak akan membalas lagi.");
        } else if (action === "close") {
            if (!window.confirm("Tutup konsultasi ini?")) return;
            cekHasilSupabase(await supabaseClient.rpc("consultation_close", {
                p_conversation_id: conversationId
            }));
            konsultasiAktifId = null;
            konsultasiMessages = [];
            statusKonsultasi("Konsultasi ditutup.");
        } else {
            return;
        }
        await muatKonsultasi();
    } catch (error) {
        console.error("Gagal memproses aksi konsultasi:", error);
        statusKonsultasi("Aksi konsultasi gagal: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        button.disabled = false;
    }
});

function dataUntukSesi(data) {
    if (!sesiAktif || sesiAktif.role !== "pasien") {
        return data;
    }
    return data.filter(item => Number(item.pasienId || item.id) === Number(sesiAktif.patientId));
}

function bukaMenuMobile() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("open");
    menuToggle.setAttribute("aria-expanded", "true");
}

function tutupMenuMobile() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
}

menuToggle.addEventListener("click", bukaMenuMobile);
sidebarOverlay.addEventListener("click", tutupMenuMobile);

window.addEventListener("resize", function () {
    if (window.innerWidth > 650) {
        tutupMenuMobile();
    }
});

const konfigurasiEdit = {
    pasien: {
        form: "form-pasien",
        tombol: "submit-pasien",
        batal: "batal-edit-pasien",
        labelTambah: "Simpan Data Pasien",
        labelEdit: "Perbarui Data Pasien"
    },
    kunjungan: {
        form: "form-kunjungan",
        tombol: "submit-kunjungan",
        batal: "batal-edit-kunjungan",
        labelTambah: "Simpan Kunjungan",
        labelEdit: "Perbarui Kunjungan"
    },
    soap: {
        form: "form-soap",
        tombol: "submit-soap",
        batal: "batal-edit-soap",
        labelTambah: "Simpan Pemeriksaan",
        labelEdit: "Perbarui Pemeriksaan"
    },
    resep: {
        form: "form-resep",
        tombol: "submit-resep",
        batal: "batal-edit-resep",
        labelTambah: "Simpan Resep",
        labelEdit: "Perbarui Resep"
    },
    diagnosis: {
        form: "form-diagnosis",
        tombol: "submit-diagnosis",
        batal: "batal-edit-diagnosis",
        labelTambah: "Simpan Diagnosis",
        labelEdit: "Perbarui Diagnosis"
    },
    obat: {
        form: "form-obat",
        tombol: "submit-obat",
        batal: "batal-edit-obat",
        labelTambah: "Tambah Obat",
        labelEdit: "Perbarui Data Obat"
    },
    tarif: {
        form: "form-tarif",
        tombol: "submit-tarif",
        batal: "batal-edit-tarif",
        labelTambah: "Tambah Tarif",
        labelEdit: "Perbarui Tarif"
    }
};

function mulaiEdit(jenis, id) {
    sedangEdit[jenis] = id;
    const konfigurasi = konfigurasiEdit[jenis];
    document.getElementById(konfigurasi.tombol).textContent = konfigurasi.labelEdit;
    document.getElementById(konfigurasi.batal).hidden = false;
}

function batalEdit(jenis) {
    sedangEdit[jenis] = null;
    const konfigurasi = konfigurasiEdit[jenis];
    document.getElementById(konfigurasi.form).reset();
    document.getElementById(konfigurasi.tombol).textContent = konfigurasi.labelTambah;
    document.getElementById(konfigurasi.batal).hidden = true;
}

Object.keys(konfigurasiEdit).forEach(jenis => {
    document.getElementById(konfigurasiEdit[jenis].batal).addEventListener("click", function () {
        batalEdit(jenis);
    });
});

function bolehKelola(jenis) {
    const izin = izinKelola[jenis];
    return Boolean(izin && memilikiIzin(izin));
}

function kolomAksi(id, jenis) {
    return bolehKelola(jenis)
        ? `<td><div class="row-actions">${tombolAksi(id)}</div></td>`
        : "";
}

function tombolAksi(id) {
    const idAman = escapeHTML(id);
    return `<button type="button" class="btn-row btn-edit" data-action="edit" data-id="${idAman}">Edit</button>`;
}

function pasangAksiTabel(idTabel, jenis, edit) {
    document.getElementById(idTabel).addEventListener("click", function (event) {
        const tombol = event.target.closest("button[data-action]");
        if (!tombol || !bolehKelola(jenis)) {
            return;
        }

        if (tombol.dataset.action === "edit") {
            edit(Number(tombol.dataset.id));
        }
    });
}

pasangAksiTabel("tabel-pasien", "pasien", function (id) {
    const data = pasien.find(p => p.id === id);
    if (!data) return;

    bukaHalaman("pendaftaran");
    document.getElementById("nama").value = data.nama;
    document.getElementById("nik").value = data.nik;
    document.getElementById("tanggal-lahir").value = data.tanggalLahir;
    document.getElementById("jenis-kelamin").value = data.jenisKelamin;
    document.getElementById("alamat").value = data.alamat;
    document.getElementById("no-bpjs").value = data.noBpjs || "";
    document.getElementById("jenis-pembayaran").value = data.jenisPembayaran || "Umum";
    document.getElementById("no-telepon").value = data.noTelepon || "";
    mulaiEdit("pasien", id);
    document.getElementById("form-pasien").scrollIntoView({ behavior: "smooth" });
});

pasangAksiTabel("tabel-kunjungan", "kunjungan", function (id) {
    const data = kunjungan.find(item => item.id === id);
    if (!data) return;

    bukaHalaman("kunjungan");
    document.getElementById("pasien-kunjungan").value = String(data.pasienId);
    document.getElementById("dokter-kunjungan").value = data.dokterId || "";
    document.getElementById("tanggal-kunjungan").value = data.tanggal;
    document.getElementById("poli-kunjungan").value = data.poliId ? String(data.poliId) : "";
    document.getElementById("keluhan-awal-kunjungan").value = data.keluhanAwal || "";
    mulaiEdit("kunjungan", id);
    document.getElementById("form-kunjungan").scrollIntoView({ behavior: "smooth" });
});

pasangAksiTabel("tabel-soap", "soap", function (id) {
    const data = pemeriksaan.find(item => item.id === id);
    if (!data) return;

    mulaiEdit("soap", id);
    bukaHalaman("pemeriksaan");
    document.getElementById("kunjungan-soap").value = data.kunjunganId || "";
    document.getElementById("subjective").value = data.subjective;
    document.getElementById("objective").value = data.objective;
    document.getElementById("assessment").value = data.assessment;
    document.getElementById("plan").value = data.plan;
    document.getElementById("tekanan-sistolik").value = data.tekananSistolik || "";
    document.getElementById("tekanan-diastolik").value = data.tekananDiastolik || "";
    document.getElementById("suhu-tubuh").value = data.suhu || "";
    document.getElementById("nadi-pasien").value = data.nadi || "";
    document.getElementById("frekuensi-napas").value = data.frekuensiNapas || "";
    document.getElementById("spo2-pasien").value = data.spo2 || "";
    document.getElementById("berat-badan").value = data.beratBadan || "";
    document.getElementById("tinggi-badan").value = data.tinggiBadan || "";
    document.getElementById("riwayat-alergi").value = data.riwayatAlergi || "";
    document.getElementById("tindakan-medis").value = data.tindakanMedis || "";
    document.getElementById("catatan-pemeriksaan").value = data.catatanPemeriksaan || "";
    document.getElementById("keluhan-utama").value = data.keluhanUtama || "";
    document.getElementById("riwayat-penyakit").value = data.riwayatPenyakit || "";
    document.getElementById("form-soap").scrollIntoView({ behavior: "smooth" });
});

pasangAksiTabel("tabel-resep", "resep", function (id) {
    const data = resep.find(item => item.id === id);
    if (!data) return;

    mulaiEdit("resep", id);
    bukaHalaman("resep");
    document.getElementById("kunjungan-resep").value = data.kunjunganId || "";
    document.getElementById("nama-obat").value = data.obatId ? String(data.obatId) : "";
    document.getElementById("dosis").value = data.dosis;
    document.getElementById("jumlah-obat").value = data.jumlah;
    document.getElementById("catatan-dokter-resep").value = data.catatanDokter || "";
    document.getElementById("form-resep").scrollIntoView({ behavior: "smooth" });
});

// =====================================
// PENDAFTARAN PASIEN
// =====================================

document.getElementById("form-pasien").addEventListener("submit", async function(e) {
    e.preventDefault();
    if (!bolehKelola("pasien")) {
        return;
    }

    const nama = document.getElementById("nama").value.trim();
    const nik = document.getElementById("nik").value.trim();
    const tanggalLahir = document.getElementById("tanggal-lahir").value;
    const jenisKelamin = document.getElementById("jenis-kelamin").value;
    const alamat = document.getElementById("alamat").value.trim();
    const noBpjs = document.getElementById("no-bpjs").value.trim();
    const jenisPembayaran = document.getElementById("jenis-pembayaran").value;
    const noTelepon = document.getElementById("no-telepon").value.trim();

    if (!/^\d{16}$/.test(nik)) {
        alert("NIK tidak valid. Masukkan tepat 16 digit angka.");
        return;
    }

    if (pasien.some(p => p.nik === nik && p.id !== sedangEdit.pasien)) {
        alert("NIK tersebut sudah terdaftar dalam sistem.");
        return;
    }
    if (noBpjs && pasien.some(p => p.noBpjs === noBpjs && p.id !== sedangEdit.pasien)) {
        alert("Nomor BPJS tersebut sudah terdaftar pada pasien lain.");
        return;
    }

    const sedangMemperbarui = sedangEdit.pasien !== null;
    if (sedangMemperbarui) {
        const dataPasien = pasien.find(p => p.id === sedangEdit.pasien);
        if (!dataPasien) {
            alert("Data pasien yang akan diperbarui tidak ditemukan.");
            batalEdit("pasien");
            return;
        }

        dataPasien.nama = nama;
        dataPasien.nik = nik;
        dataPasien.tanggalLahir = tanggalLahir;
        dataPasien.jenisKelamin = jenisKelamin;
        dataPasien.alamat = alamat;
        dataPasien.noBpjs = noBpjs;
        dataPasien.jenisPembayaran = jenisPembayaran;
        dataPasien.noTelepon = noTelepon;
        kunjungan.forEach(item => {
            if (Number(item.pasienId) === dataPasien.id) item.namaPasien = nama;
        });
        pemeriksaan.forEach(item => {
            if (Number(item.pasienId) === dataPasien.id) item.namaPasien = nama;
        });
        resep.forEach(item => {
            if (Number(item.pasienId) === dataPasien.id) item.namaPasien = nama;
        });
    } else {
        const waktu = idBaru(pasien);
        pasien.push({
            id: waktu,
            noRM: "RM" + String(waktu).slice(-8),
            nama: nama,
            nik: nik,
            tanggalLahir: tanggalLahir,
            jenisKelamin: jenisKelamin,
            alamat: alamat,
            noBpjs: noBpjs,
            jenisPembayaran: jenisPembayaran,
            noTelepon: noTelepon
        });
    }

    try {
        await simpanData();
    } catch (kesalahan) {
        try {
            await muatDataSupabase();
            tampilkanSemuaData();
        } catch (muatError) {
            console.error("Pemulihan data pasien gagal:", muatError);
        }
        alert("Data pasien gagal disimpan: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        return;
    }

    if (sedangMemperbarui) {
        batalEdit("pasien");
        alert("Data pasien berhasil diperbarui.");
    } else {
        this.reset();
        alert("Data pasien berhasil disimpan. Nomor rekam medis telah dibuat.");
    }
    tampilkanSemuaData();
});

// =====================================
// MENAMPILKAN DATA PASIEN
// =====================================

function tampilkanPasien(data = pasien) {

    const tabel = document.getElementById("tabel-pasien");
    const dataTampil = dataUntukSesi(data);

    tabel.innerHTML = "";

    if (dataTampil.length === 0) {
        tabel.innerHTML = `
            <tr>
                <td colspan="${bolehKelola("pasien") ? 6 : 5}">Belum ada data pasien yang tersimpan.</td>
            </tr>
        `;
        return;
    }

    dataTampil.forEach(p => {

        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(p.noRM)}</td>
                <td>${escapeHTML(p.nama)}</td>
                <td>${escapeHTML(p.nik)}</td>
                <td>${escapeHTML(p.tanggalLahir)}</td>
                <td>${escapeHTML(p.jenisKelamin)}</td>
                ${kolomAksi(p.id, "pasien")}
            </tr>
        `;
    });
}

// =====================================
// PENCARIAN PASIEN
// =====================================

document.getElementById("cari-pasien").addEventListener("input", function() {

    const kataKunci = this.value.toLowerCase();

    const hasil = dataUntukSesi(pasien).filter(p =>
        p.nama.toLowerCase().includes(kataKunci) ||
        p.noRM.toLowerCase().includes(kataKunci) ||
        String(p.nik).includes(kataKunci) ||
        String(p.noBpjs || "").toLowerCase().includes(kataKunci) ||
        String(p.noTelepon || "").includes(kataKunci)
    );

    tampilkanPasien(hasil);
});

// =====================================
// PILIHAN PASIEN PADA FORM
// =====================================

function isiPilihanPasien() {
    const pilihanPasien = document.getElementById("pasien-kunjungan");
    pilihanPasien.innerHTML = '<option value="">Pilih pasien</option>';
    dataUntukSesi(pasien.filter(p => p.aktif !== false)).forEach(p => {
        pilihanPasien.innerHTML += `
            <option value="${p.id}">
                ${escapeHTML(p.noRM)} - ${escapeHTML(p.nama)}
            </option>
        `;
    });

    const pilihanDokter = document.getElementById("dokter-kunjungan");
    pilihanDokter.innerHTML = akunDokter.length
        ? '<option value="">Pilih dokter</option>'
        : '<option value="">Belum ada akun berperan dokter</option>';
    akunDokter.forEach(dokter => {
        pilihanDokter.innerHTML += `
            <option value="${escapeHTML(dokter.id)}">${escapeHTML(dokter.nama || dokter.email)}</option>
        `;
    });

    const pilihanPoli = document.getElementById("poli-kunjungan");
    const poliTerpilih = pilihanPoli.value;
    const poliAktif = polis.filter(poli => poli.aktif !== false);
    pilihanPoli.innerHTML = '<option value="">Pilih poli</option>';
    if (!poliAktif.length) {
        pilihanPoli.innerHTML += '<option value="" disabled>Belum ada poli aktif di database</option>';
    }
    poliAktif.forEach(poli => {
        pilihanPoli.innerHTML += `<option value="${Number(poli.id)}">${escapeHTML(poli.nama)}</option>`;
    });
    if (poliAktif.some(poli => String(poli.id) === poliTerpilih)) {
        pilihanPoli.value = poliTerpilih;
    }

    const pilihanObat = document.getElementById("nama-obat");
    if (pilihanObat) {
        const obatTerpilih = pilihanObat.value;
        const tanggalHariIni = formatTanggalInput(new Date());
        const obatTersedia = medicines.filter(obat =>
            Number(obat.stok) > 0 &&
            (!obat.tanggal_kedaluwarsa || obat.tanggal_kedaluwarsa >= tanggalHariIni)
        );
        pilihanObat.innerHTML = obatTersedia.length
            ? '<option value="">Pilih obat dari master obat</option>'
            : '<option value="">Belum ada obat dengan stok tersedia</option>';
        obatTersedia.forEach(obat => {
            const sediaan = [obat.bentuk_sediaan, obat.kekuatan].filter(Boolean).join(" ");
            pilihanObat.innerHTML += `<option value="${Number(obat.id)}">${escapeHTML(obat.nama_obat)}${sediaan ? ` - ${escapeHTML(sediaan)}` : ""} (${escapeHTML(obat.kode_obat)}; stok ${Number(obat.stok)} ${escapeHTML(obat.satuan)})</option>`;
        });
        if (obatTersedia.some(obat => String(obat.id) === obatTerpilih)) {
            pilihanObat.value = obatTerpilih;
        }
    }

    const pilihanMutasi = document.getElementById("obat-mutasi-stok");
    if (pilihanMutasi) {
        const obatTerpilih = pilihanMutasi.value;
        pilihanMutasi.innerHTML = medicines.length
            ? '<option value="">Pilih obat</option>'
            : '<option value="">Tambahkan data obat terlebih dahulu</option>';
        medicines.forEach(obat => {
            const sediaan = [obat.bentuk_sediaan, obat.kekuatan].filter(Boolean).join(" ");
            pilihanMutasi.innerHTML += `<option value="${Number(obat.id)}">${escapeHTML(obat.nama_obat)}${sediaan ? ` - ${escapeHTML(sediaan)}` : ""} (${escapeHTML(obat.kode_obat)}; stok ${Number(obat.stok)} ${escapeHTML(obat.satuan)})</option>`;
        });
        if (medicines.some(obat => String(obat.id) === obatTerpilih)) {
            pilihanMutasi.value = obatTerpilih;
        }
    }

    ["kunjungan-soap", "kunjungan-resep"].forEach(id => {
        const select = document.getElementById(id);
        select.innerHTML = '<option value="">Pilih kunjungan yang ditugaskan kepada Anda</option>';
        const idKunjunganEdit = id === "kunjungan-soap"
            ? pemeriksaan.find(item => item.id === sedangEdit.soap)?.kunjunganId
            : resep.find(item => item.id === sedangEdit.resep)?.kunjunganId;
        const kunjunganTersedia = dataUntukSesi(kunjungan).filter(item =>
            !["Selesai", "Batal"].includes(item.statusAntrean) || Number(item.id) === Number(idKunjunganEdit)
        );
        kunjunganTersedia.forEach(item => {
            const dataPasien = pasien.find(p => p.id === Number(item.pasienId));
            if (!dataPasien) {
                return;
            }
            select.innerHTML += `
                <option value="${item.id}">
                    ${escapeHTML(item.noKunjungan)} - ${escapeHTML(dataPasien.nama)} (${escapeHTML(item.tanggal)})
                </option>
            `;
        });
        if (kunjunganTersedia.length === 0) {
            select.innerHTML += '<option value="" disabled>Belum ada kunjungan aktif yang ditugaskan</option>';
        }
    });

    const pilihanTriase = document.getElementById("kunjungan-triage");
    if (pilihanTriase) {
        pilihanTriase.innerHTML = '<option value="">Pilih kunjungan antrean</option>';
        dataUntukSesi(kunjungan)
            .filter(item => !["Selesai","Batal"].includes(item.statusAntrean))
            .filter(item => {
                const record = triageRecords.find(row => Number(row.visit_id) === Number(item.id));
                return !record || record.nurse_id === sesiAktif.id;
            })
            .forEach(item => {
                const dataPasien = pasien.find(p => p.id === Number(item.pasienId));
                if (!dataPasien) return;
                pilihanTriase.innerHTML += `<option value="${Number(item.id)}">${escapeHTML(item.noKunjungan)} - ${escapeHTML(dataPasien.nama)}</option>`;
            });
        if (pilihanTriase.options.length === 1) {
            const triageOwnedByOtherNurse = dataUntukSesi(kunjungan).some(item => {
                if (["Selesai","Batal"].includes(item.statusAntrean)) return false;
                const record = triageRecords.find(row => Number(row.visit_id) === Number(item.id));
                return record && record.nurse_id !== sesiAktif.id;
            });
            pilihanTriase.innerHTML += `<option value="" disabled>${triageOwnedByOtherNurse
                ? "Triase antrean aktif sudah dicatat perawat lain"
                : "Belum ada antrean aktif"}</option>`;
        }
    }
}

// =====================================
// PENDAFTARAN KUNJUNGAN
// =====================================

document.getElementById("form-kunjungan").addEventListener("submit", async function(e) {
    e.preventDefault();
    if (!bolehKelola("kunjungan")) {
        return;
    }

    const pasienId = Number(
        document.getElementById("pasien-kunjungan").value
    );

    const tanggal = document.getElementById("tanggal-kunjungan").value;
    const dokterId = document.getElementById("dokter-kunjungan").value;
    const poliId = Number(document.getElementById("poli-kunjungan").value);
    const keluhanAwal = document.getElementById("keluhan-awal-kunjungan").value.trim();

    const data = pasien.find(p => p.id === pasienId);

    if (!data) {
        alert("Pilih pasien terlebih dahulu untuk melanjutkan.");
        return;
    }
    if (!akunDokter.some(dokter => dokter.id === dokterId)) {
        alert("Pilih dokter yang terdaftar sebelum menyimpan kunjungan.");
        return;
    }
    if (!poliId) {
        alert("Pilih poli sebelum menyimpan kunjungan.");
        return;
    }

    const tombolSimpan = document.getElementById("submit-kunjungan");
    const sedangMemperbarui = sedangEdit.kunjungan !== null;
    tombolSimpan.disabled = true;
    try {
        if (!supabaseClient) {
            throw new Error("Koneksi Supabase belum tersedia.");
        }

        if (sedangEdit.kunjungan !== null) {
            const dataKunjungan = kunjungan.find(item => item.id === sedangEdit.kunjungan);
            if (!dataKunjungan) {
                throw new Error("Catatan kunjungan yang akan diperbarui tidak ditemukan.");
            }
            cekHasilSupabase(await supabaseClient.rpc("update_visit_registration", {
                p_visit_id: dataKunjungan.id,
                p_patient_id: pasienId,
                p_doctor_id: dokterId,
                p_poli_id: poliId,
                p_visit_date: tanggal,
                p_initial_complaint: keluhanAwal || null
            }));
            batalEdit("kunjungan");
        } else {
            cekHasilSupabase(await supabaseClient.rpc("register_visit", {
                p_patient_id: pasienId,
                p_doctor_id: dokterId,
                p_poli_id: poliId,
                p_visit_date: tanggal,
                p_initial_complaint: keluhanAwal || null
            }));
            this.reset();
        }

    } catch (kesalahan) {
        console.error("Gagal menyimpan kunjungan:", kesalahan);
        alert("Kunjungan gagal disimpan: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        return;
    } finally {
        tombolSimpan.disabled = false;
    }

    try {
        await muatDataSupabase();
        tampilkanSemuaData();
        alert(!sedangMemperbarui
            ? "Kunjungan pasien berhasil didaftarkan dan nomor antrean dibuat oleh database."
            : "Kunjungan pasien berhasil diperbarui.");
    } catch (kesalahan) {
        console.error("Kunjungan tersimpan, tetapi daftar gagal dimuat ulang:", kesalahan);
        alert("Kunjungan sudah tersimpan, tetapi daftar terbaru gagal dimuat. Muat ulang halaman untuk melihat perubahan.");
    }
});

// =====================================
// MENAMPILKAN KUNJUNGAN
// =====================================

function tampilkanKunjungan() {

    const tabel = document.getElementById("tabel-kunjungan");
    const dataTampil = dataUntukSesi(kunjungan);

    tabel.innerHTML = "";

    if (dataTampil.length === 0) {
        tabel.innerHTML = `
            <tr><td colspan="${bolehKelola("kunjungan") ? 8 : 7}">Belum ada kunjungan yang tercatat.</td></tr>
        `;
        return;
    }

    dataTampil.forEach(k => {
        const statusAntrean = k.statusAntrean || "Menunggu";
        const bolehUbahStatus = memilikiIzin("visits:status");
        const statusRole = sesiAktif.role === "petugas_pendaftaran"
            ? ["Menunggu", "Dipanggil"].includes(statusAntrean)
                ? ["Menunggu", "Dipanggil", "Batal"]
                : [statusAntrean]
            : sesiAktif.role === "perawat"
                ? statusAntrean === "Menunggu"
                    ? ["Menunggu", "Dipanggil", "Sedang Dilayani"]
                    : statusAntrean === "Dipanggil"
                        ? ["Dipanggil", "Sedang Dilayani"]
                        : statusAntrean === "Sedang Dilayani" ? ["Sedang Dilayani"] : [statusAntrean]
                : sesiAktif.role === "dokter"
                    ? statusAntrean === "Sedang Dilayani"
                        ? ["Sedang Dilayani", "Selesai"]
                        : ["Menunggu", "Dipanggil"].includes(statusAntrean)
                            ? [statusAntrean, "Sedang Dilayani"]
                            : [statusAntrean]
                    : [statusAntrean];
        const statusOptions = [...new Set([statusAntrean, ...statusRole])];
        const statusTerminal = ["Selesai", "Batal"].includes(statusAntrean);
        const dapatUbahStatus = bolehUbahStatus && !statusTerminal && statusRole.length > 1;
        const dapatEditPendaftaran = bolehKelola("kunjungan") &&
            ["Menunggu", "Dipanggil"].includes(statusAntrean);
        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(k.noKunjungan)}</td>
                <td>${escapeHTML(k.namaPasien)}</td>
                <td>${escapeHTML(namaDokterKunjungan(k.dokterId))}</td>
                <td>${escapeHTML(k.tanggal)}</td>
                <td>${k.nomorAntrean === null || k.nomorAntrean === undefined ? "-" : escapeHTML(k.nomorAntrean)}</td>
                <td>${escapeHTML(k.status)}</td>
                <td>
                    <select class="visit-queue-status" data-visit-id="${Number(k.id)}"
                        aria-label="Status antrean ${escapeHTML(k.noKunjungan)}"
                        ${dapatUbahStatus ? "" : "disabled"}>
                        ${statusOptions.map(nilai =>
                            `<option value="${nilai}" ${statusAntrean === nilai ? "selected" : ""}>${nilai}</option>`
                        ).join("")}
                    </select>
                </td>
                ${dapatEditPendaftaran
                    ? `<td><div class="row-actions">${tombolAksi(k.id)}</div></td>`
                    : (bolehKelola("kunjungan") ? "<td>-</td>" : "")}
            </tr>
        `;
    });
}

document.getElementById("tabel-kunjungan").addEventListener("change", async function(event) {
    const pilihanStatus = event.target.closest("select.visit-queue-status");
    if (!pilihanStatus || !memilikiIzin("visits:status")) {
        if (pilihanStatus) {
            alert("Akun ini tidak memiliki izin untuk mengubah status antrean.");
            tampilkanKunjungan();
        }
        return;
    }

    pilihanStatus.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc("update_visit_queue_status", {
            p_visit_id: Number(pilihanStatus.dataset.visitId),
            p_status: pilihanStatus.value
        }));
    } catch (kesalahan) {
        console.error("Gagal memperbarui status antrean:", kesalahan);
        tampilkanKunjungan();
        alert("Status antrean gagal diperbarui: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        return;
    }
    try {
        await muatDataSupabase();
        tampilkanSemuaData();
    } catch (kesalahan) {
        console.error("Status tersimpan, tetapi daftar gagal dimuat ulang:", kesalahan);
        pilihanStatus.disabled = false;
        alert("Status antrean sudah tersimpan, tetapi daftar terbaru gagal dimuat. Muat ulang halaman untuk melihat perubahan.");
    }
});

function namaDokterKunjungan(dokterId) {
    if (["dokter","perawat","administrator"].includes(sesiAktif.role) && dokterId === sesiAktif.id) {
        return sesiAktif.nama;
    }
    const dokter = akunDokter.find(item => item.id === dokterId);
    return dokter ? dokter.nama : "Dokter ditugaskan";
}

const kolomFormTriase = {
    tekanan_sistolik: "triage-sistolik",
    tekanan_diastolik: "triage-diastolik",
    nadi: "triage-nadi",
    suhu: "triage-suhu",
    frekuensi_napas: "triage-napas",
    spo2: "triage-spo2",
    berat_badan: "triage-berat",
    tinggi_badan: "triage-tinggi",
    keluhan_utama: "triage-keluhan",
    riwayat_penyakit: "triage-riwayat",
    riwayat_alergi: "triage-alergi",
    pemeriksaan_awal: "triage-pemeriksaan"
};

document.getElementById("kunjungan-triage").addEventListener("change", function() {
    const visitId = Number(this.value);
    const record = triageRecords.find(item => Number(item.visit_id) === visitId);
    Object.keys(kolomFormTriase).forEach(kolom => {
        const field = document.getElementById(kolomFormTriase[kolom]);
        field.value = record && record[kolom] !== null ? record[kolom] : "";
    });
});

document.getElementById("form-triage").addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!sesiAktif || sesiAktif.role !== "perawat") return;

    const visitId = Number(document.getElementById("kunjungan-triage").value);
    const visit = kunjungan.find(item => item.id === visitId);
    const patient = visit && pasien.find(item => item.id === visit.pasienId);
    if (!visit || !patient || ["Selesai","Batal"].includes(visit.statusAntrean)) {
        alert("Pilih kunjungan aktif yang memiliki data pasien.");
        return;
    }

    const payload = {
        visit_id: visit.id,
        patient_id: patient.id,
        nurse_id: sesiAktif.id,
        updated_at: new Date().toISOString()
    };
    Object.keys(kolomFormTriase).forEach(kolom => {
        const nilai = document.getElementById(kolomFormTriase[kolom]).value.trim();
        payload[kolom] = ["tekanan_sistolik","tekanan_diastolik","nadi","suhu","frekuensi_napas","spo2","berat_badan","tinggi_badan"].includes(kolom)
            ? (nilai === "" ? null : Number(nilai))
            : (nilai || null);
    });

    const submit = document.getElementById("submit-triage");
    submit.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient
            .from("triage_records")
            .upsert(payload, { onConflict: "visit_id" }));
    } catch (kesalahan) {
        console.error("Gagal menyimpan pemeriksaan awal:", kesalahan);
        alert("Pemeriksaan awal gagal disimpan: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        submit.disabled = false;
        return;
    }
    submit.disabled = false;

    try {
        await muatDataSupabase();
        this.reset();
        tampilkanSemuaData();
        alert("Pemeriksaan awal berhasil disimpan.");
    } catch (kesalahan) {
        console.error("Pemeriksaan awal tersimpan, tetapi daftar gagal dimuat ulang:", kesalahan);
        alert("Pemeriksaan awal sudah tersimpan, tetapi daftar terbaru gagal dimuat. Muat ulang halaman untuk melihat perubahan.");
    }
});

function tampilkanTriage() {
    const tabel = document.getElementById("tabel-triage");
    if (!tabel) return;
    const rows = triageRecords.map(record => {
        const visit = kunjungan.find(item => item.id === Number(record.visit_id));
        const patient = pasien.find(item => item.id === Number(record.patient_id));
        if (!visit || !patient) return "";
        return `<tr>
            <td>${escapeHTML(visit.noKunjungan)}</td>
            <td>${escapeHTML(patient.nama)}</td>
            <td>${escapeHTML(record.tekanan_sistolik ?? "-")}/${escapeHTML(record.tekanan_diastolik ?? "-")}</td>
            <td>${escapeHTML(record.nadi ?? "-")}</td>
            <td>${escapeHTML(record.suhu ?? "-")}</td>
            <td>${escapeHTML(record.spo2 ?? "-")}</td>
            <td>${escapeHTML(record.keluhan_utama || "-")}</td>
        </tr>`;
    }).filter(Boolean);
    tabel.innerHTML = rows.length
        ? rows.join("")
        : '<tr><td colspan="7">Belum ada pemeriksaan awal yang tercatat.</td></tr>';
}

// =====================================
// PEMERIKSAAN SOAP
// =====================================

document.getElementById("form-soap").addEventListener("submit", async function(e) {

    e.preventDefault();
    if (!bolehKelola("soap")) {
        return;
    }

    const kunjunganId = Number(document.getElementById("kunjungan-soap").value);
    const dataKunjungan = kunjungan.find(item => item.id === kunjunganId);
    if (!dataKunjungan || (sesiAktif.role === "dokter" && dataKunjungan.dokterId !== sesiAktif.id) ||
        (sedangEdit.soap === null && ["Selesai","Batal"].includes(dataKunjungan.statusAntrean))) {
        alert("Pilih kunjungan aktif yang ditugaskan kepada akun dokter Anda.");
        return;
    }

    const pasienId = Number(dataKunjungan.pasienId);
    const dataPasien = pasien.find(p => p.id === pasienId);

    if (!dataPasien) {
        alert("Pilih pasien terlebih dahulu untuk melanjutkan.");
        return;
    }

    const dataSOAP = {
        kunjunganId: kunjunganId,
        pasienId: pasienId,
        namaPasien: dataPasien.nama,
        tanggal: dataKunjungan.tanggal,
        subjective: document.getElementById("subjective").value.trim(),
        objective: document.getElementById("objective").value.trim(),
        assessment: document.getElementById("assessment").value.trim(),
        plan: document.getElementById("plan").value.trim(),
        tekananSistolik: Number(document.getElementById("tekanan-sistolik").value) || null,
        tekananDiastolik: Number(document.getElementById("tekanan-diastolik").value) || null,
        suhu: Number(document.getElementById("suhu-tubuh").value) || null,
        beratBadan: Number(document.getElementById("berat-badan").value) || null,
        tinggiBadan: Number(document.getElementById("tinggi-badan").value) || null,
        keluhanUtama: document.getElementById("keluhan-utama").value.trim(),
        riwayatPenyakit: document.getElementById("riwayat-penyakit").value.trim(),
        pemeriksaanFisik: document.getElementById("objective").value.trim(),
        pemeriksaId: sesiAktif.id,
        nadi: Number(document.getElementById("nadi-pasien").value) || null,
        frekuensiNapas: Number(document.getElementById("frekuensi-napas").value) || null,
        spo2: document.getElementById("spo2-pasien").value === ""
            ? null
            : Number(document.getElementById("spo2-pasien").value),
        riwayatAlergi: document.getElementById("riwayat-alergi").value.trim(),
        tindakanMedis: document.getElementById("tindakan-medis").value.trim(),
        catatanPemeriksaan: document.getElementById("catatan-pemeriksaan").value.trim()
    };

    const sedangMemperbarui = sedangEdit.soap !== null;
    if (sedangMemperbarui) {
        const pemeriksaanLama = pemeriksaan.find(item => item.id === sedangEdit.soap);
        if (!pemeriksaanLama) {
            alert("Catatan pemeriksaan yang akan diperbarui tidak ditemukan.");
            batalEdit("soap");
            return;
        }
        Object.assign(pemeriksaanLama, dataSOAP);
    } else {
        pemeriksaan.push({
            id: idBaru(pemeriksaan),
            ...dataSOAP
        });
    }

    const tombolSimpan = document.getElementById("submit-soap");
    tombolSimpan.disabled = true;
    try {
        await simpanData();
    } catch (kesalahan) {
        try {
            await muatDataSupabase();
            tampilkanSemuaData();
        } catch (muatError) {
            console.error("Pemulihan pemeriksaan gagal:", muatError);
        }
        tombolSimpan.disabled = false;
        alert("Pemeriksaan SOAP gagal disimpan: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        return;
    }
    tombolSimpan.disabled = false;

    let kesalahanStatus = null;
    if (["Menunggu","Dipanggil"].includes(dataKunjungan.statusAntrean)) {
        try {
            cekHasilSupabase(await supabaseClient.rpc("update_visit_queue_status", {
                p_visit_id: dataKunjungan.id,
                p_status: "Sedang Dilayani"
            }));
        } catch (kesalahan) {
            kesalahanStatus = kesalahan;
            console.error("SOAP tersimpan tetapi status antrean gagal diperbarui:", kesalahan);
        }
    }

    if (sedangMemperbarui) {
        batalEdit("soap");
    } else {
        this.reset();
    }
    try {
        await muatDataSupabase();
        tampilkanSemuaData();
    } catch (kesalahan) {
        console.error("Pemeriksaan tersimpan, tetapi daftar gagal dimuat ulang:", kesalahan);
        alert("Pemeriksaan sudah tersimpan, tetapi daftar terbaru gagal dimuat. Muat ulang halaman untuk melihat perubahan.");
        return;
    }
    alert(kesalahanStatus
        ? "Pemeriksaan SOAP tersimpan, tetapi status antrean gagal diperbarui: " + kesalahanStatus.message
        : sedangMemperbarui
            ? "Pemeriksaan SOAP berhasil diperbarui."
            : "Pemeriksaan SOAP berhasil disimpan ke rekam medis.");
});

// =====================================
// MENAMPILKAN PEMERIKSAAN
// =====================================

function tampilkanSOAP() {

    const tabel = document.getElementById("tabel-soap");
    const dataTampil = dataUntukSesi(pemeriksaan);

    tabel.innerHTML = "";

    if (dataTampil.length === 0) {
        tabel.innerHTML = `
            <tr>
                <td colspan="${bolehKelola("soap") ? 5 : 4}">Belum ada pemeriksaan SOAP yang tercatat.</td>
            </tr>
        `;
        return;
    }

    dataTampil.forEach(s => {

        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(s.namaPasien)}</td>
                <td>${escapeHTML(s.subjective)}</td>
                <td>${escapeHTML(s.assessment)}</td>
                <td>${escapeHTML(s.plan)}</td>
                ${kolomAksi(s.id, "soap")}
            </tr>
        `;
    });
}

// =====================================
// RESEP OBAT
// =====================================

document.getElementById("form-resep").addEventListener("submit", async function(e) {
    e.preventDefault();
    if (!bolehKelola("resep")) {
        return;
    }

    const kunjunganId = Number(document.getElementById("kunjungan-resep").value);
    const dataKunjungan = kunjungan.find(item => item.id === kunjunganId);
    if (!dataKunjungan || dataKunjungan.dokterId !== sesiAktif.id ||
        (sedangEdit.resep === null && ["Selesai","Batal"].includes(dataKunjungan.statusAntrean)) ||
        (sedangEdit.resep !== null && dataKunjungan.statusAntrean === "Batal")) {
        alert("Pilih kunjungan yang ditugaskan kepada akun dokter Anda.");
        return;
    }

    const pasienId = Number(dataKunjungan.pasienId);
    const dataPasien = pasien.find(p => p.id === pasienId);

    if (!dataPasien) {
        alert("Pilih pasien terlebih dahulu untuk melanjutkan.");
        return;
    }

    const obatId = Number(document.getElementById("nama-obat").value);
    const dataObat = medicines.find(item => Number(item.id) === obatId);
    if (!dataObat) {
        alert("Pilih obat aktif dari master obat.");
        return;
    }

    const dataResep = {
        kunjunganId: kunjunganId,
        pasienId: pasienId,
        namaPasien: dataPasien.nama,
        namaObat: dataObat.nama_obat,
        obatId: Number(dataObat.id),
        dosis: document.getElementById("dosis").value.trim(),
        jumlah: Number(document.getElementById("jumlah-obat").value),
        catatanDokter: document.getElementById("catatan-dokter-resep").value.trim()
    };

    const sedangMemperbarui = sedangEdit.resep !== null;
    if (sedangMemperbarui) {
        const resepLama = resep.find(item => item.id === sedangEdit.resep);
        if (!resepLama) {
            alert("Catatan resep yang akan diperbarui tidak ditemukan.");
            batalEdit("resep");
            return;
        }
        Object.assign(resepLama, dataResep);
    } else {
        resep.push({ id: idBaru(resep), ...dataResep });
    }

    const tombolSimpan = document.getElementById("submit-resep");
    tombolSimpan.disabled = true;
    try {
        await simpanData();
    } catch (kesalahan) {
        try {
            await muatDataSupabase();
            tampilkanSemuaData();
        } catch (muatError) {
            console.error("Pemulihan resep gagal:", muatError);
        }
        tombolSimpan.disabled = false;
        alert("Resep gagal disimpan: " + (kesalahan.message || "Kesalahan tidak diketahui."));
        return;
    }

    tombolSimpan.disabled = false;
    if (sedangMemperbarui) {
        batalEdit("resep");
        alert("Resep obat berhasil diperbarui.");
    } else {
        this.reset();
        alert("Resep obat berhasil disimpan.");
    }
    tampilkanSemuaData();
});

// =====================================
// MENAMPILKAN RESEP
// =====================================

function tampilkanResep() {

    const tabel = document.getElementById("tabel-resep");
    const dataTampil = dataUntukSesi(resep);

    tabel.innerHTML = "";

    if (dataTampil.length === 0) {
        tabel.innerHTML = `
            <tr>
                <td colspan="${bolehKelola("resep") || memilikiIzin("prescriptions:dispense") ? 7 : 6}">Belum ada resep obat yang tercatat.</td>
            </tr>
        `;
        return;
    }

    dataTampil.forEach(r => {
        const dapatKelolaApotek = memilikiIzin("prescriptions:dispense");
        const kunjunganResep = kunjungan.find(item => Number(item.id) === Number(r.kunjunganId));
        const dapatEditDokter = bolehKelola("resep") && r.statusResep === "Menunggu" &&
            kunjunganResep && kunjunganResep.statusAntrean !== "Batal";
        const aksiApotek = dapatKelolaApotek && ["Menunggu", "Diproses"].includes(r.statusResep)
            ? `<div class="row-actions">
                ${r.statusResep === "Menunggu"
                    ? `<button type="button" class="btn-row" data-prescription-action="process" data-id="${Number(r.id)}">Proses</button>`
                    : ""}
                <button type="button" class="btn-row btn-edit" data-prescription-action="deliver" data-id="${Number(r.id)}">Serahkan</button>
            </div>`
            : "";
        const kolomTindakan = dapatKelolaApotek || bolehKelola("resep")
            ? `<td>${aksiApotek || (dapatEditDokter ? `<div class="row-actions">${tombolAksi(r.id)}</div>` : "-")}</td>`
            : "";

        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(r.namaPasien)}</td>
                <td>${escapeHTML(r.namaObat)}</td>
                <td>${escapeHTML(r.dosis)}</td>
                <td>${r.jumlah}</td>
                <td>${escapeHTML(r.catatanDokter || "-")}</td>
                <td>${escapeHTML(r.statusResep || "Menunggu")}</td>
                ${kolomTindakan}
            </tr>
        `;
    });
}

document.getElementById("tabel-resep").addEventListener("click", async event => {
    const button = event.target.closest("button[data-prescription-action]");
    if (!button || !memilikiIzin("prescriptions:dispense")) return;
    const action = button.dataset.prescriptionAction;
    const prescriptionId = Number(button.dataset.id);
    if (!Number.isInteger(prescriptionId) || !["process", "deliver"].includes(action)) return;
    if (action === "deliver" && !window.confirm("Konfirmasi obat pada resep ini telah diserahkan kepada pasien?")) return;

    button.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc(
            action === "process" ? "process_prescription" : "deliver_prescription",
            { p_prescription_id: prescriptionId }
        ));
        await muatDataSupabase();
        tampilkanSemuaData();
        alert(action === "process"
            ? "Resep berhasil ditandai sedang diproses."
            : "Penyerahan tercatat dan stok obat telah diperbarui.");
    } catch (error) {
        console.error("Aksi resep apotek gagal:", error);
        alert("Aksi resep gagal: " + (error.message || "Kesalahan tidak diketahui."));
        button.disabled = false;
    }
});

function tampilkanDiagnosis() {
    const tabel = document.getElementById("tabel-diagnosis");
    if (!tabel) return;
    const kata = document.getElementById("cari-diagnosis")?.value.toLowerCase().trim() || "";
    const data = diagnoses.filter(item =>
        !kata ||
        String(item.kode_icd10).toLowerCase().includes(kata) ||
        String(item.nama_diagnosis).toLowerCase().includes(kata)
    );
    if (!data.length) {
        tabel.innerHTML = `<tr><td colspan="${bolehKelola("diagnosis") ? 6 : 5}">Belum ada diagnosis ICD-10.</td></tr>`;
        return;
    }
    tabel.innerHTML = data.map(item => {
        const kunjunganData = kunjungan.find(k => k.id === Number(item.kunjungan_id));
        const pasienData = pasien.find(p => p.id === Number(item.pasien_id));
        return `<tr>
            <td>${escapeHTML(pasienData?.nama || kunjunganData?.namaPasien || "-")}</td>
            <td>${escapeHTML(item.kode_icd10)}</td>
            <td>${escapeHTML(item.nama_diagnosis)}</td>
            <td>${escapeHTML(item.kategori)}</td>
            <td>${escapeHTML(kunjunganData?.noKunjungan || "-")}</td>
            ${kolomAksi(item.id, "diagnosis")}
        </tr>`;
    }).join("");
}

function isiPilihanDiagnosis() {
    const select = document.getElementById("kunjungan-diagnosis");
    if (!select) return;
    select.innerHTML = '<option value="">Pilih kunjungan</option>';
    const diagnosisEdit = diagnoses.find(item => Number(item.id) === Number(sedangEdit.diagnosis));
    const kunjunganTersedia = dataUntukSesi(kunjungan).filter(item =>
        !["Selesai", "Batal"].includes(item.statusAntrean) ||
        Number(item.id) === Number(diagnosisEdit?.kunjungan_id)
    );
    kunjunganTersedia.forEach(item => {
        select.innerHTML += `<option value="${item.id}">${escapeHTML(item.noKunjungan)} - ${escapeHTML(item.namaPasien)} (${escapeHTML(item.tanggal)})</option>`;
    });
    if (kunjunganTersedia.length === 0) {
        select.innerHTML += '<option value="" disabled>Belum ada kunjungan aktif yang ditugaskan</option>';
    }
}

pasangAksiTabel("tabel-diagnosis", "diagnosis", function(id) {
    const data = diagnoses.find(item => Number(item.id) === id);
    if (!data) return;
    mulaiEdit("diagnosis", id);
    bukaHalaman("diagnosis");
    document.getElementById("kunjungan-diagnosis").value = String(data.kunjungan_id);
    document.getElementById("kode-icd10").value = data.kode_icd10;
    document.getElementById("nama-diagnosis").value = data.nama_diagnosis;
    document.getElementById("kategori-diagnosis").value = data.kategori || "Utama";
    document.getElementById("form-diagnosis").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("form-diagnosis")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!bolehKelola("diagnosis")) return;
    const kunjunganId = Number(document.getElementById("kunjungan-diagnosis").value);
    const kunjunganData = kunjungan.find(item => item.id === kunjunganId);
    if (!kunjunganData) {
        alert("Pilih kunjungan sebelum menyimpan diagnosis.");
        return;
    }
    const payload = {
        kunjungan_id: kunjunganId,
        pasien_id: Number(kunjunganData.pasienId),
        kode_icd10: document.getElementById("kode-icd10").value.trim().toUpperCase(),
        nama_diagnosis: document.getElementById("nama-diagnosis").value.trim(),
        kategori: document.getElementById("kategori-diagnosis").value
    };
    if (!payload.kode_icd10 || !payload.nama_diagnosis) return;
    const sedangMemperbarui = sedangEdit.diagnosis !== null;
    const button = document.getElementById("submit-diagnosis");
    button.disabled = true;
    try {
        const hasil = sedangMemperbarui
            ? await supabaseClient.from("diagnoses").update(payload).eq("id", sedangEdit.diagnosis).select().single()
            : await supabaseClient.from("diagnoses").insert(payload).select().single();
        const data = cekHasilSupabase(hasil);
        if (sedangMemperbarui) {
            const index = diagnoses.findIndex(item => Number(item.id) === Number(data.id));
            if (index >= 0) diagnoses[index] = data;
            batalEdit("diagnosis");
        } else {
            diagnoses.unshift(data);
            this.reset();
        }
        tampilkanDiagnosis();
        alert(sedangMemperbarui ? "Diagnosis berhasil diperbarui." : "Diagnosis berhasil disimpan.");
    } catch (kesalahan) {
        alert("Diagnosis gagal disimpan: " + (kesalahan.message || "Periksa akses kunjungan dan tabel Supabase."));
    } finally {
        button.disabled = false;
    }
});

document.getElementById("cari-diagnosis")?.addEventListener("input", tampilkanDiagnosis);

function tampilkanObat() {
    const tabel = document.getElementById("tabel-obat");
    if (!tabel) return;
    const kata = document.getElementById("cari-obat")?.value.toLowerCase().trim() || "";
    const data = medicines.filter(item =>
        !kata ||
        String(item.kode_obat).toLowerCase().includes(kata) ||
        String(item.nama_obat).toLowerCase().includes(kata) ||
        String(item.bentuk_sediaan || "").toLowerCase().includes(kata) ||
        String(item.kekuatan || "").toLowerCase().includes(kata) ||
        String(item.kelas_terapi || "").toLowerCase().includes(kata)
    );
    tabel.innerHTML = data.length ? data.map(item => {
        const tanggalHariIni = formatTanggalInput(new Date());
        const kedaluwarsa = Boolean(item.tanggal_kedaluwarsa && item.tanggal_kedaluwarsa < tanggalHariIni);
        const menipis = Number(item.stok) <= Number(item.stok_minimum);
        return `<tr>
            <td>${escapeHTML(item.kode_obat)}</td>
            <td>
                <strong>${escapeHTML(item.nama_obat)}</strong>
                ${item.bentuk_sediaan || item.kekuatan ? `<small class="medicine-meta">${escapeHTML([item.bentuk_sediaan, item.kekuatan].filter(Boolean).join(" - "))}</small>` : ""}
                ${item.kelas_terapi ? `<small class="medicine-meta">${escapeHTML(item.kelas_terapi)}${item.fornas_fkptp ? " - Fornas FKTP" : ""}</small>` : ""}
                ${item.restriksi_fornas ? `<small class="medicine-restriction">${escapeHTML(item.restriksi_fornas)}</small>` : ""}
            </td>
            <td>${escapeHTML(item.satuan)}</td>
            <td>${Number(item.stok)}</td>
            <td>${escapeHTML(item.tanggal_kedaluwarsa || "-")}</td>
            <td>${kedaluwarsa ? "Kedaluwarsa" : menipis ? "Stok menipis" : "Aman"}</td>
            ${kolomAksi(item.id, "obat")}
        </tr>`;
    }).join("") : `<tr><td colspan="${bolehKelola("obat") ? 7 : 6}">Belum ada data obat.</td></tr>`;
}

pasangAksiTabel("tabel-obat", "obat", function(id) {
    const data = medicines.find(item => Number(item.id) === id);
    if (!data) return;
    bukaHalaman("obat");
    document.getElementById("kode-obat").value = data.kode_obat;
    document.getElementById("nama-medicine").value = data.nama_obat;
    document.getElementById("bentuk-sediaan-obat").value = data.bentuk_sediaan || "";
    document.getElementById("kekuatan-obat").value = data.kekuatan || "";
    document.getElementById("kelas-terapi-obat").value = data.kelas_terapi || "";
    document.getElementById("fornas-fktp-obat").value = String(Boolean(data.fornas_fkptp));
    document.getElementById("restriksi-fornas-obat").value = data.restriksi_fornas || "";
    document.getElementById("satuan-obat").value = data.satuan;
    document.getElementById("stok-minimum").value = data.stok_minimum;
    document.getElementById("expired-obat").value = data.tanggal_kedaluwarsa || "";
    mulaiEdit("obat", id);
    document.getElementById("form-obat").scrollIntoView({ behavior: "smooth" });
});

function tampilkanMutasiStok() {
    const tabel = document.getElementById("tabel-mutasi-stok");
    if (!tabel) return;
    if (!medicineStockMovements.length) {
        tabel.innerHTML = '<tr><td colspan="5">Belum ada mutasi stok yang tercatat.</td></tr>';
        return;
    }
    tabel.innerHTML = medicineStockMovements.slice(0, 100).map(mutasi => {
        const obat = medicines.find(item => Number(item.id) === Number(mutasi.medicine_id));
        const jumlah = Number(mutasi.jumlah);
        const nilaiJumlah = mutasi.jenis === "Masuk" ? `+${jumlah}` : `-${jumlah}`;
        const waktu = mutasi.created_at ? new Date(mutasi.created_at).toLocaleString("id-ID") : "-";
        const jenis = mutasi.jenis === "Penyerahan Resep"
            ? "Obat diserahkan"
            : mutasi.jenis === "Keluar" ? "Stok keluar" : "Stok masuk";
        const catatan = mutasi.catatan || (mutasi.prescription_id ? "Penyerahan resep" : "-");
        return `<tr>
            <td>${escapeHTML(waktu)}</td>
            <td>${escapeHTML(obat ? `${obat.nama_obat} (${obat.kode_obat})` : "Obat tidak ditemukan")}</td>
            <td>${escapeHTML(jenis)}</td>
            <td>${escapeHTML(nilaiJumlah)} ${escapeHTML(obat ? obat.satuan : "")}</td>
            <td>${escapeHTML(catatan)}</td>
        </tr>`;
    }).join("");
}

document.getElementById("form-obat")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!bolehKelola("obat")) return;
    const payload = {
        kode_obat: document.getElementById("kode-obat").value.trim().toUpperCase(),
        nama_obat: document.getElementById("nama-medicine").value.trim(),
        bentuk_sediaan: document.getElementById("bentuk-sediaan-obat").value.trim() || null,
        kekuatan: document.getElementById("kekuatan-obat").value.trim() || null,
        kelas_terapi: document.getElementById("kelas-terapi-obat").value.trim() || null,
        fornas_fkptp: document.getElementById("fornas-fktp-obat").value === "true",
        restriksi_fornas: document.getElementById("restriksi-fornas-obat").value.trim() || null,
        satuan: document.getElementById("satuan-obat").value.trim(),
        stok_minimum: Number(document.getElementById("stok-minimum").value),
        tanggal_kedaluwarsa: document.getElementById("expired-obat").value || null
    };
    const sedangMemperbarui = sedangEdit.obat !== null;
    try {
        if (sedangMemperbarui) {
            cekHasilSupabase(await supabaseClient.from("medicines").update(payload)
                .eq("id", sedangEdit.obat).select().single());
            batalEdit("obat");
        } else {
            cekHasilSupabase(await supabaseClient.from("medicines").insert(payload).select().single());
            this.reset();
        }
        await muatDataSupabase();
        tampilkanSemuaData();
        alert(sedangMemperbarui ? "Data obat berhasil diperbarui." : "Data obat berhasil disimpan.");
    } catch (kesalahan) {
        alert("Data obat gagal disimpan: " + (kesalahan.message || "Periksa tabel Supabase."));
    }
});

document.getElementById("form-stok-obat")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!bolehKelola("obat")) return;
    const medicineId = Number(document.getElementById("obat-mutasi-stok").value);
    const jenis = document.getElementById("jenis-mutasi-stok").value;
    const jumlah = Number(document.getElementById("jumlah-mutasi-stok").value);
    const medicine = medicines.find(item => Number(item.id) === medicineId);
    if (!medicine || !Number.isInteger(jumlah) || jumlah <= 0) {
        alert("Pilih obat dan masukkan jumlah stok berupa bilangan bulat lebih besar dari nol.");
        return;
    }

    const button = document.getElementById("submit-mutasi-stok");
    aturLoadingTombol(button, true, "Menyimpan mutasi...");
    try {
        cekHasilSupabase(await supabaseClient.rpc("adjust_medicine_stock", {
            p_medicine_id: medicineId,
            p_jenis: jenis,
            p_jumlah: jumlah,
            p_catatan: document.getElementById("catatan-mutasi-stok").value.trim() || null
        }));
        this.reset();
        await muatDataSupabase();
        tampilkanSemuaData();
        alert(jenis === "Masuk"
            ? "Stok masuk berhasil dicatat."
            : "Stok keluar berhasil dicatat.");
    } catch (error) {
        console.error("Mutasi stok obat gagal:", error);
        alert("Mutasi stok gagal: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        aturLoadingTombol(button, false);
    }
});

document.getElementById("cari-obat")?.addEventListener("input", tampilkanObat);

// =====================================
// TARIF, BILLING, DAN RIWAYAT TAGIHAN
// =====================================

function formatRupiah(nilai) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 2
    }).format(Number(nilai) || 0);
}

function tampilkanTarif() {
    const tabel = document.getElementById("tabel-tarif");
    if (!tabel) return;
    if (billingTariffsError) {
        tabel.innerHTML = `<tr><td colspan="6">Tarif belum dapat dimuat. Terapkan nexmeda-billing-migration.sql. ${escapeHTML(billingTariffsError)}</td></tr>`;
        return;
    }
    if (!billingTariffs.length) {
        tabel.innerHTML = `<tr><td colspan="6">Belum ada tarif. Tambahkan tarif untuk membuat tagihan.</td></tr>`;
        return;
    }
    tabel.innerHTML = billingTariffs.map(tarif => `
        <tr>
            <td>${escapeHTML(tarif.kode)}</td>
            <td>${escapeHTML(tarif.nama)}</td>
            <td>${escapeHTML(tarif.kategori)}</td>
            <td>${escapeHTML(formatRupiah(tarif.harga))}</td>
            <td>${tarif.aktif ? "Aktif" : "Nonaktif"}</td>
            ${kolomAksi(tarif.id, "tarif")}
        </tr>
    `).join("");
}

pasangAksiTabel("tabel-tarif", "tarif", function(id) {
    const tarif = billingTariffs.find(item => Number(item.id) === id);
    if (!tarif) return;
    document.getElementById("tarif-kode").value = tarif.kode;
    document.getElementById("tarif-nama").value = tarif.nama;
    document.getElementById("tarif-kategori").value = tarif.kategori;
    document.getElementById("tarif-harga").value = tarif.harga;
    document.getElementById("tarif-aktif").checked = tarif.aktif;
    mulaiEdit("tarif", id);
    bukaHalaman("tarif");
    document.getElementById("form-tarif").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("form-tarif")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!bolehKelola("tarif")) return;
    const payload = {
        kode: document.getElementById("tarif-kode").value.trim().toUpperCase(),
        nama: document.getElementById("tarif-nama").value.trim(),
        kategori: document.getElementById("tarif-kategori").value,
        harga: Number(document.getElementById("tarif-harga").value),
        aktif: document.getElementById("tarif-aktif").checked,
        updated_at: new Date().toISOString()
    };
    const sedangMemperbarui = sedangEdit.tarif !== null;
    const feedback = document.getElementById("tarif-feedback");
    try {
        const hasil = sedangMemperbarui
            ? await supabaseClient.from("billing_tariffs").update(payload).eq("id", sedangEdit.tarif).select().single()
            : await supabaseClient.from("billing_tariffs").insert(payload).select().single();
        cekHasilSupabase(hasil);
        if (sedangMemperbarui) batalEdit("tarif");
        else this.reset();
        await muatDataSupabase();
        tampilkanSemuaData();
        feedback.textContent = sedangMemperbarui ? "Tarif berhasil diperbarui." : "Tarif berhasil ditambahkan.";
    } catch (error) {
        feedback.textContent = "Tarif gagal disimpan: " + (error.message || "Kesalahan tidak diketahui.");
    }
});

function tampilkanDraftTagihan() {
    const tabel = document.getElementById("tabel-billing-draft-items");
    const total = document.getElementById("billing-draft-total");
    if (!tabel || !total) return;
    if (!billingDraftItems.length) {
        tabel.innerHTML = '<tr><td colspan="5">Tambahkan item tarif untuk menghitung total.</td></tr>';
    } else {
        tabel.innerHTML = billingDraftItems.map((item, index) => `
            <tr>
                <td>${escapeHTML(item.nama)}<small>${escapeHTML(item.kategori)}</small></td>
                <td>${Number(item.jumlah)}</td>
                <td>${escapeHTML(formatRupiah(item.harga))}</td>
                <td>${escapeHTML(formatRupiah(item.harga * item.jumlah))}</td>
                <td><button type="button" class="btn-row" data-draft-remove="${index}">Hapus</button></td>
            </tr>
        `).join("");
    }
    total.textContent = "Total: " + formatRupiah(
        billingDraftItems.reduce((jumlah, item) => jumlah + Number(item.harga) * Number(item.jumlah), 0)
    );
}

function tampilkanBilling() {
    const tabelVisits = document.getElementById("tabel-billing-visits");
    if (!tabelVisits) return;
    const feedback = document.getElementById("billing-workspace-feedback");
    const pilihKunjungan = document.getElementById("billing-visit-select");
    const pilihTarif = document.getElementById("billing-tariff-select");
    const tambahItem = document.getElementById("add-billing-item");
    const visits = billingWorkspace.unbilled_visits || [];
    const tariffs = billingWorkspace.tariffs || [];
    const selectedVisit = pilihKunjungan.value;
    const selectedTariff = pilihTarif.value;

    if (billingWorkspaceError) {
        feedback.textContent = "Workspace gagal dimuat: " + billingWorkspaceError + ". Terapkan nexmeda-billing-migration.sql.";
    } else if (!tariffs.length) {
        feedback.textContent = "Belum ada tarif aktif. Login sebagai administrator, buka halaman Tarif Layanan, lalu tambahkan atau aktifkan tarif.";
    } else {
        feedback.textContent = "Pembayaran BPJS dicatat sebagai penerimaan penjamin; pembayaran umum memakai metode pembayaran pasien.";
    }

    tabelVisits.innerHTML = visits.length ? visits.map(item => `
        <tr>
            <td>${escapeHTML(item.no_kunjungan)}</td>
            <td>${escapeHTML(item.nama_pasien)}<small>${escapeHTML(item.no_rm)}</small></td>
            <td>${escapeHTML(item.nama_poli)}</td>
            <td>${escapeHTML(item.tanggal)}</td>
            <td>${escapeHTML(item.jenis_pembayaran)}</td>
            <td><button type="button" class="btn-row" data-billing-action="create" data-visit-id="${Number(item.visit_id)}">Buat Tagihan</button></td>
        </tr>
    `).join("") : '<tr><td colspan="6">Tidak ada kunjungan selesai yang menunggu tagihan.</td></tr>';

    pilihKunjungan.replaceChildren(new Option("Pilih kunjungan selesai", ""));
    visits.forEach(item => pilihKunjungan.add(new Option(
        `${item.no_kunjungan} · ${item.nama_pasien} · ${item.jenis_pembayaran}`,
        String(item.visit_id)
    )));
    if ([...pilihKunjungan.options].some(option => option.value === selectedVisit)) {
        pilihKunjungan.value = selectedVisit;
    }

    pilihTarif.replaceChildren(new Option(tariffs.length ? "Pilih tarif aktif" : "Belum ada tarif aktif", ""));
    pilihTarif.disabled = !tariffs.length;
    if (tambahItem) tambahItem.disabled = !tariffs.length;
    tariffs.forEach(item => pilihTarif.add(new Option(
        `${item.kode} · ${item.nama} · ${formatRupiah(item.harga)}`,
        String(item.id)
    )));
    if ([...pilihTarif.options].some(option => option.value === selectedTariff)) {
        pilihTarif.value = selectedTariff;
    }

    const tabelInvoices = document.getElementById("tabel-billing-invoices");
    const invoices = billingWorkspace.invoices || [];
    tabelInvoices.innerHTML = invoices.length ? invoices.map(invoice => {
        const items = Array.isArray(invoice.items) ? invoice.items : [];
        const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
        const rincian = `<details><summary>${items.length} item · ${payments.length} kuitansi</summary><ul>${items.map(item =>
            `<li>${escapeHTML(item.nama)} × ${Number(item.jumlah)} — ${escapeHTML(formatRupiah(item.subtotal))}</li>`
        ).join("")}</ul>${payments.map(payment => `
            <p>${escapeHTML(payment.no_kuitansi || "Kuitansi")} · ${escapeHTML(formatRupiah(payment.jumlah))} · ${escapeHTML(payment.metode)}
            <button type="button" class="btn-row" data-billing-action="receipt" data-invoice-id="${Number(invoice.invoice_id)}" data-payment-id="${Number(payment.id)}">Cetak</button></p>
        `).join("")}</details>`;
        return `<tr>
            <td>${escapeHTML(invoice.no_tagihan)}</td>
            <td>${escapeHTML(invoice.nama_pasien)}<small>${escapeHTML(invoice.no_rm)}</small></td>
            <td>${escapeHTML(invoice.no_kunjungan)} · ${escapeHTML(invoice.tanggal)}</td>
            <td>${escapeHTML(invoice.jenis_pembayaran)}</td>
            <td>${escapeHTML(formatRupiah(invoice.total))}</td>
            <td>${escapeHTML(formatRupiah(invoice.dibayar))}</td>
            <td>${escapeHTML(formatRupiah(invoice.sisa))}</td>
            <td>${escapeHTML(invoice.status)}${invoice.status === "Dibatalkan" && invoice.alasan_batal ? `<small>${escapeHTML(invoice.alasan_batal)}</small>` : ""}</td>
            <td>${rincian}</td>
            <td>${["Belum Dibayar", "Sebagian"].includes(invoice.status)
                ? `<button type="button" class="btn-row" data-billing-action="pay" data-invoice-id="${Number(invoice.invoice_id)}">Bayar</button>`
                : "-"}
                ${invoice.status === "Belum Dibayar"
                    ? `<button type="button" class="btn-row" data-billing-action="void" data-invoice-id="${Number(invoice.invoice_id)}">Batalkan</button>`
                    : ""}</td>
        </tr>`;
    }).join("") : '<tr><td colspan="10">Belum ada tagihan.</td></tr>';
    tampilkanDraftTagihan();
}

function mulaiPembayaran(invoiceId) {
    const invoice = (billingWorkspace.invoices || []).find(item => Number(item.invoice_id) === Number(invoiceId));
    if (!invoice) return;
    billingPaymentInvoiceId = Number(invoice.invoice_id);
    document.getElementById("billing-payment-invoice-label").textContent =
        `${invoice.no_tagihan} · ${invoice.nama_pasien} · Sisa ${formatRupiah(invoice.sisa)}`;
    document.getElementById("billing-payment-amount").value = Number(invoice.sisa);
    document.getElementById("billing-payment-reference").value = "";
    document.getElementById("billing-payment-note").value = "";
    const method = document.getElementById("billing-payment-method");
    method.replaceChildren(...(invoice.jenis_pembayaran === "BPJS"
        ? [new Option("Pembayaran Penjamin", "Penjamin")]
        : ["Tunai", "Transfer", "Kartu", "Lainnya"].map(item => new Option(item, item))));
    document.getElementById("panel-billing-payment").hidden = false;
    document.getElementById("panel-billing-payment").scrollIntoView({ behavior: "smooth" });
}

function cetakKuitansi(invoice, payment) {
    if (!invoice || !payment) return;
    const jendela = window.open("", "_blank", "width=640,height=760");
    if (!jendela) {
        alert("Izinkan pop-up untuk mencetak kuitansi.");
        return;
    }
    const itemRows = (Array.isArray(invoice.items) ? invoice.items : []).map(item => `
        <tr><td>${escapeHTML(item.nama)}</td><td>${Number(item.jumlah)}</td><td>${escapeHTML(formatRupiah(item.subtotal))}</td></tr>
    `).join("");
    jendela.document.write(`<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Kuitansi ${escapeHTML(payment.no_kuitansi || "")}</title>
    <style>
        body{font:16px Arial,sans-serif;color:#182536;max-width:680px;margin:40px auto;padding:24px}
        h1{text-align:center}hr{border:0;border-top:1px solid #ccd4dc;margin:24px 0}
        .row{display:flex;justify-content:space-between;gap:20px;padding:8px 0}
        table{width:100%;border-collapse:collapse;margin:20px 0}
        th,td{text-align:left;border-bottom:1px solid #ccd4dc;padding:8px}
        th:last-child,td:last-child{text-align:right}.total{font-size:1.25rem;font-weight:bold}
    </style>
</head>
<body>
    <h1>Kuitansi Pembayaran</h1>
    <p style="text-align:center">NEXMEDA</p>
    <hr>
    <div class="row"><span>No. Kuitansi</span><strong>${escapeHTML(payment.no_kuitansi || "-")}</strong></div>
    <div class="row"><span>No. Tagihan</span><strong>${escapeHTML(invoice.no_tagihan || "-")}</strong></div>
    <div class="row"><span>Pasien</span><strong>${escapeHTML(invoice.nama_pasien || (sesiAktif && sesiAktif.nama) || "-")}</strong></div>
    <div class="row"><span>No. Kunjungan</span><strong>${escapeHTML(invoice.no_kunjungan || "-")}</strong></div>
    <div class="row"><span>Tanggal</span><strong>${escapeHTML(payment.diterima_at ? new Date(payment.diterima_at).toLocaleString("id-ID") : "-")}</strong></div>
    <div class="row"><span>Metode</span><strong>${escapeHTML(payment.metode || "-")}</strong></div>
    ${itemRows ? `<table><thead><tr><th>Item</th><th>Jumlah</th><th>Subtotal</th></tr></thead><tbody>${itemRows}</tbody></table>` : ""}
    <div class="row"><span>Total tagihan</span><strong>${escapeHTML(formatRupiah(invoice.total))}</strong></div>
    <hr>
    <div class="row total"><span>Diterima</span><strong>${escapeHTML(formatRupiah(payment.jumlah))}</strong></div>
    <p>Terima kasih.</p>
</body>
</html>`);
    jendela.document.close();
    window.setTimeout(() => {
        if (!jendela.closed) jendela.print();
    }, 250);
}

document.getElementById("tabel-billing-visits")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-billing-action='create']");
    if (!button || !memilikiIzin("billing:manage")) return;
    document.getElementById("billing-visit-select").value = button.dataset.visitId;
    billingDraftItems = [];
    tampilkanDraftTagihan();
    document.getElementById("form-billing-invoice").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("add-billing-item")?.addEventListener("click", function() {
    if (!memilikiIzin("billing:manage")) return;
    const tariff = (billingWorkspace.tariffs || []).find(item => Number(item.id) === Number(document.getElementById("billing-tariff-select").value));
    const quantity = Number(document.getElementById("billing-item-quantity").value);
    if (!tariff || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
        alert("Pilih tarif aktif dan jumlah bilangan bulat antara 1 dan 9999.");
        return;
    }
    billingDraftItems.push({ tariff_id: Number(tariff.id), nama: tariff.nama, kategori: tariff.kategori, harga: Number(tariff.harga), jumlah: quantity });
    document.getElementById("billing-item-quantity").value = "1";
    tampilkanDraftTagihan();
});

document.getElementById("tabel-billing-draft-items")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-draft-remove]");
    if (!button) return;
    billingDraftItems.splice(Number(button.dataset.draftRemove), 1);
    tampilkanDraftTagihan();
});

document.getElementById("form-billing-invoice")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!memilikiIzin("billing:manage")) return;
    const visitId = Number(document.getElementById("billing-visit-select").value);
    if (!visitId || !billingDraftItems.length) {
        alert("Pilih kunjungan dan tambahkan minimal satu item tagihan.");
        return;
    }
    const button = document.getElementById("submit-billing-invoice");
    button.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc("create_billing_invoice", {
            p_visit_id: visitId,
            p_items: billingDraftItems.map(item => ({ tariff_id: item.tariff_id, jumlah: item.jumlah }))
        }));
        billingDraftItems = [];
        await muatDataSupabase();
        tampilkanSemuaData();
        alert("Tagihan berhasil dibuat.");
    } catch (error) {
        alert("Tagihan gagal dibuat: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        button.disabled = false;
    }
});

document.getElementById("tabel-billing-invoices")?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-billing-action]");
    if (!button || !memilikiIzin("billing:manage")) return;
    const invoice = (billingWorkspace.invoices || []).find(item => Number(item.invoice_id) === Number(button.dataset.invoiceId));
    if (!invoice) return;
    if (button.dataset.billingAction === "pay") {
        mulaiPembayaran(invoice.invoice_id);
        return;
    }
    if (button.dataset.billingAction === "receipt") {
        const payment = (invoice.payments || []).find(item => Number(item.id) === Number(button.dataset.paymentId));
        cetakKuitansi(invoice, payment);
        return;
    }
    if (button.dataset.billingAction === "void") {
        if (!window.confirm(`Batalkan tagihan ${invoice.no_tagihan}? Tagihan dengan pembayaran tidak dapat dibatalkan.`)) return;
        const reason = window.prompt("Alasan pembatalan tagihan:");
        if (!reason || !reason.trim()) return;
        try {
            cekHasilSupabase(await supabaseClient.rpc("void_billing_invoice", {
                p_invoice_id: invoice.invoice_id,
                p_alasan: reason.trim()
            }));
            await muatDataSupabase();
            tampilkanSemuaData();
        } catch (error) {
            alert("Tagihan gagal dibatalkan: " + (error.message || "Kesalahan tidak diketahui."));
        }
    }
});

document.getElementById("form-billing-payment")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!memilikiIzin("billing:manage") || !billingPaymentInvoiceId) return;
    const button = document.getElementById("submit-billing-payment");
    button.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.rpc("record_billing_payment", {
            p_invoice_id: billingPaymentInvoiceId,
            p_jumlah: Number(document.getElementById("billing-payment-amount").value),
            p_metode: document.getElementById("billing-payment-method").value,
            p_referensi: document.getElementById("billing-payment-reference").value.trim() || null,
            p_catatan: document.getElementById("billing-payment-note").value.trim() || null
        }));
        this.reset();
        billingPaymentInvoiceId = null;
        document.getElementById("panel-billing-payment").hidden = true;
        await muatDataSupabase();
        tampilkanSemuaData();
        alert("Pembayaran tersimpan dan kuitansi berhasil diterbitkan.");
    } catch (error) {
        alert("Pembayaran gagal dicatat: " + (error.message || "Kesalahan tidak diketahui."));
    } finally {
        button.disabled = false;
    }
});

document.getElementById("cancel-billing-payment")?.addEventListener("click", function() {
    billingPaymentInvoiceId = null;
    document.getElementById("panel-billing-payment").hidden = true;
    document.getElementById("form-billing-payment").reset();
});

function tampilkanRiwayatTagihanPasien() {
    const tabel = document.getElementById("tabel-patient-billing");
    if (!tabel) return;
    const feedback = document.getElementById("patient-billing-feedback");
    if (patientBillingError) {
        feedback.textContent = "Riwayat tagihan belum dapat dimuat: " + patientBillingError + ".";
        tabel.innerHTML = '<tr><td colspan="9">Tagihan pasien belum tersedia.</td></tr>';
        return;
    }
    feedback.textContent = "Tagihan dan kuitansi yang tercatat untuk akun Anda.";
    tabel.innerHTML = patientBillingHistory.length ? patientBillingHistory.map(invoice => `
        <tr>
            <td>${escapeHTML(invoice.no_tagihan)}</td>
            <td>${escapeHTML(invoice.no_kunjungan)}</td>
            <td>${escapeHTML(invoice.tanggal)}</td>
            <td><details><summary>${(invoice.items || []).length} item</summary><ul>${(invoice.items || []).map(item => `<li>${escapeHTML(item.nama)} × ${Number(item.jumlah)} — ${escapeHTML(formatRupiah(item.subtotal))}</li>`).join("")}</ul></details></td>
            <td>${escapeHTML(formatRupiah(invoice.total))}</td>
            <td>${escapeHTML(formatRupiah(invoice.dibayar))}</td>
            <td>${escapeHTML(formatRupiah(invoice.sisa))}</td>
            <td>${escapeHTML(invoice.status)}</td>
            <td>${(invoice.payments || []).map(payment => `<div>${escapeHTML(payment.no_kuitansi)}<br>${escapeHTML(formatRupiah(payment.jumlah))}<br><button type="button" class="btn-row" data-patient-receipt="${escapeHTML(payment.no_kuitansi)}" data-invoice-index="${patientBillingHistory.indexOf(invoice)}" data-payment-id="${Number(payment.id)}">Cetak</button></div>`).join("") || "-"}</td>
        </tr>
    `).join("") : '<tr><td colspan="9">Belum ada tagihan.</td></tr>';
}

document.getElementById("tabel-patient-billing")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-patient-receipt]");
    if (!button) return;
    const invoice = patientBillingHistory[Number(button.dataset.invoiceIndex)];
    const payment = (invoice && invoice.payments || []).find(item => Number(item.id) === Number(button.dataset.paymentId));
    cetakKuitansi(invoice, payment);
});

// =====================================
// DASHBOARD
// =====================================

function renderBarChart(rows, emptyMessage) {
    if (!Array.isArray(rows) || rows.length === 0) {
        return `<p class="report-empty">${escapeHTML(emptyMessage)}</p>`;
    }

    const largestValue = Math.max(1, ...rows.map(item => Number(item.jumlah) || 0));
    return `<ul class="report-bars-list">${rows.map(item => {
        const jumlah = Math.max(0, Number(item.jumlah) || 0);
        const lebar = Math.round((jumlah / largestValue) * 100);
        return `
            <li class="report-bar-item">
                <div class="report-bar-label">
                    <span>${escapeHTML(item.label || "Tidak diketahui")}</span>
                    <strong>${new Intl.NumberFormat("id-ID").format(jumlah)}</strong>
                </div>
                <div class="report-bar-track" aria-hidden="true">
                    <span style="width:${lebar}%"></span>
                </div>
            </li>
        `;
    }).join("")}</ul>`;
}

function tampilkanDashboard() {
    if (!sesiAktif) {
        return;
    }

    const pasienTampil = dataUntukSesi(pasien);
    const kunjunganTampil = dataUntukSesi(kunjungan);
    const pemeriksaanTampil = dataUntukSesi(pemeriksaan);
    const resepTampil = dataUntukSesi(resep);
    const pasienRole = sesiAktif.role === "pasien";
    const summary = dashboardSummary || {};
    const activeQueue = kunjunganTampil.filter(item =>
        ["Menunggu", "Dipanggil", "Sedang Dilayani"].includes(item.statusAntrean) ||
        item.status === "Terdaftar"
    );
    const pendingPrescriptions = resepTampil.filter(item =>
        ["Menunggu", "Diproses"].includes(item.statusResep)
    );
    const summaryRole = memilikiIzin("reports:summary");
    const labels = {
        pasien: pasienRole ? "Profil Saya" : "Pasien Terdaftar",
        kunjungan: summaryRole ? "Kunjungan Hari Ini" :
            (sesiAktif.role === "pasien" ? "Kunjungan Saya" :
                (sesiAktif.role === "petugas_pendaftaran" ? "Total Kunjungan" :
                    (sesiAktif.role === "perawat" ? "Antrean Aktif" : "Kunjungan Ditugaskan"))),
        pemeriksaan: sesiAktif.role === "perawat" ? "Pemeriksaan Awal" : "Pemeriksaan Tercatat",
        resep: sesiAktif.role === "apoteker" ? "Resep Menunggu" : "Resep Tercatat"
    };
    const values = {
        pasien: summaryRole ? Number(summary.total_patients || 0) : pasienTampil.length,
        kunjungan: summaryRole ? Number(summary.visits_today || 0) :
            (sesiAktif.role === "perawat" ? activeQueue.length : kunjunganTampil.length),
        pemeriksaan: sesiAktif.role === "perawat" ? triageRecords.length :
            (summaryRole ? Number(summary.completed_examinations || 0) : pemeriksaanTampil.length),
        resep: sesiAktif.role === "apoteker" ? pendingPrescriptions.length :
            (summaryRole ? Number(summary.total_prescriptions || 0) : resepTampil.length)
    };
    const details = {
        pasien: "Jumlah data pasien",
        kunjungan: summaryRole
            ? `${Number(summary.visits_this_month || 0)} kunjungan bulan ini`
            : "Data sesuai kewenangan role",
        pemeriksaan: sesiAktif.role === "perawat"
            ? "Catatan triase yang dapat diakses"
            : "Jumlah catatan pemeriksaan",
        resep: sesiAktif.role === "apoteker"
            ? "Status Menunggu atau Diproses"
            : "Jumlah resep tercatat"
    };
    ["pasien", "kunjungan", "pemeriksaan", "resep"].forEach(key => {
        document.getElementById("label-total-" + key).textContent = labels[key];
        document.getElementById("detail-total-" + key).textContent = details[key];
        document.getElementById("total-" + key).textContent = values[key];
    });

    const panel = document.getElementById("dashboard-role-panel");
    const dashboardTablePanel = document.getElementById("dashboard-table-panel");
    const roleConfig = konfigurasiPeran[sesiAktif.role];
    dashboardTablePanel.hidden = !roleConfig.showRecentVisits;

    if (pasienRole) {
        const profil = pasienTampil[0];
        const kunjunganTerbaru = kunjunganTampil.slice().sort((a, b) =>
            String(b.tanggal).localeCompare(String(a.tanggal))
        )[0];
        const pemeriksaanTerbaru = pemeriksaanTampil[pemeriksaanTampil.length - 1];
        const resepTerbaru = resepTampil[resepTampil.length - 1];
        panel.innerHTML = `
            <h3>Ringkasan Rekam Medis Saya</h3>
            <p>Nomor rekam medis: <strong>${escapeHTML(profil ? profil.noRM : "-")}</strong></p>
            <p>Kunjungan terbaru: <strong>${kunjunganTerbaru ? escapeHTML(kunjunganTerbaru.tanggal) : "Belum ada kunjungan"}</strong></p>
            <p>Diagnosis terakhir: <strong>${pemeriksaanTerbaru ? escapeHTML(pemeriksaanTerbaru.assessment) : "Belum ada catatan pemeriksaan"}</strong></p>
            <p>Resep terbaru: <strong>${resepTerbaru ? escapeHTML(resepTerbaru.namaObat) : "Belum ada resep"}</strong></p>
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="kunjungan">Lihat Kunjungan</button>
                <button type="button" class="btn-secondary" data-go-page="pemeriksaan">Lihat Pemeriksaan</button>
                <button type="button" class="btn-secondary" data-go-page="resep">Lihat Resep</button>
                <button type="button" class="btn-secondary" data-go-page="tagihan">Lihat Tagihan</button>
            </div>
        `;
    } else if (summaryRole) {
        const recentActivity = memilikiIzin("users:manage")
            ? auditLogs.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5)
            : [];
        panel.innerHTML = `
            <h3>Ringkasan Layanan Hari Ini</h3>
            <p>${Number(summary.waiting_visits || 0)} kunjungan menunggu atau dipanggil, ${Number(summary.active_services || 0)} sedang dilayani, dan ${Number(summary.completed_visits || 0)} selesai hari ini.</p>
            <p>Ringkasan ini berisi statistik agregat dan tidak menampilkan identitas pasien.</p>
            <div class="management-dashboard-grid">
                <section>
                    <h4>Tren kunjungan 12 bulan terakhir</h4>
                    ${renderBarChart(summary.visits_by_month, "Belum ada data kunjungan per bulan.")}
                </section>
                <section>
                    <h4>Kunjungan berdasarkan poli</h4>
                    ${renderBarChart(summary.visits_by_poli, "Belum ada data kunjungan per poli.")}
                </section>
                <section>
                    <h4>Diagnosis terbanyak</h4>
                    ${renderBarChart(summary.top_diagnoses, "Belum ada diagnosis yang tercatat.")}
                </section>
                <section>
                    <h4>Obat paling banyak diserahkan</h4>
                    ${renderBarChart(summary.medicines_dispensed, "Belum ada obat yang diserahkan.")}
                </section>
            </div>
            ${memilikiIzin("users:manage") ? `
                <h4>Aktivitas Akun Terbaru</h4>
                ${recentActivity.length
                    ? `<ul class="dashboard-list">${recentActivity.map(item => `<li><strong>${escapeHTML(item.action)}</strong><span>${escapeHTML(item.user_name || "-")} · ${escapeHTML(new Date(item.created_at).toLocaleString("id-ID"))}</span></li>`).join("")}</ul>`
                    : "<p>Belum ada aktivitas yang tercatat.</p>"}
            ` : ""}
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="laporan">Buka Laporan</button>
                ${memilikiIzin("users:manage")
                    ? '<button type="button" class="btn-secondary" data-go-page="akun-pengguna">Kelola Akun</button>'
                    : ""}
                ${memilikiIzin("tariffs:manage")
                    ? '<button type="button" class="btn-secondary" data-go-page="tarif">Atur Tarif</button>'
                    : ""}
            </div>
        `;
    } else if (sesiAktif.role === "apoteker") {
        const lowStock = medicines.filter(item => Number(item.stok) <= Number(item.stok_minimum));
        panel.innerHTML = `
            <h3>Ringkasan Apotek</h3>
            <p>${pendingPrescriptions.length} resep menunggu proses atau penyerahan.</p>
            <p>${lowStock.length} obat berada pada atau di bawah batas stok minimum.</p>
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="resep">Proses Resep</button>
                <button type="button" class="btn-secondary" data-go-page="obat">Kelola Stok</button>
            </div>
        `;
    } else if (sesiAktif.role === "billing") {
        const unpaidInvoices = (billingWorkspace.invoices || []).filter(item =>
            ["Belum Dibayar", "Sebagian"].includes(item.status)
        );
        const outstanding = unpaidInvoices.reduce((total, item) => total + Number(item.sisa || 0), 0);
        panel.innerHTML = `
            <h3>Ringkasan Billing</h3>
            ${billingWorkspaceError
                ? `<p role="status">Billing belum dapat dimuat: ${escapeHTML(billingWorkspaceError)}. Terapkan nexmeda-billing-migration.sql.</p>`
                : `<p>${(billingWorkspace.unbilled_visits || []).length} kunjungan selesai menunggu tagihan.</p>
                   <p>${unpaidInvoices.length} tagihan belum lunas dengan sisa ${formatRupiah(outstanding)}.</p>`}
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="billing">Buka Billing</button>
            </div>
        `;
    } else if (sesiAktif.role === "dokter" || sesiAktif.role === "perawat") {
        const antrean = activeQueue.slice(0, 5);
        panel.innerHTML = `
            <h3>Antrean Kunjungan</h3>
            ${antrean.length ? `
                <ul class="dashboard-list">
                    ${antrean.map(item => `<li><strong>${escapeHTML(item.namaPasien)}</strong><span>${escapeHTML(item.statusAntrean || item.status)}</span></li>`).join("")}
                </ul>
            ` : "<p>Tidak ada kunjungan yang menunggu pemeriksaan.</p>"}
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="kunjungan">Buka Kunjungan</button>
                <button type="button" class="btn-secondary" data-go-page="pemeriksaan">${sesiAktif.role === "perawat" ? "Catat Triase" : "Catat Pemeriksaan"}</button>
            </div>
        `;
    } else {
        panel.innerHTML = `
            <h3>Ringkasan Operasional</h3>
            <p>${pasienTampil.length} pasien dan ${activeQueue.length} antrean aktif tersedia untuk ditangani.</p>
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="pendaftaran">Daftarkan Pasien</button>
                <button type="button" class="btn-secondary" data-go-page="kunjungan">Kelola Kunjungan</button>
            </div>
        `;
    }

    const tabelDashboard = document.getElementById("tabel-dashboard-kunjungan");
    const kunjunganDashboard = kunjunganTampil.slice()
        .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)))
        .slice(0, 6);

    if (kunjunganDashboard.length === 0) {
        tabelDashboard.innerHTML = `
            <tr>
                <td colspan="4" class="dashboard-empty">Belum ada kunjungan yang tercatat.</td>
            </tr>
        `;
        return;
    }

    tabelDashboard.innerHTML = kunjunganDashboard.map(item => `
        <tr>
            <td>${escapeHTML(item.noKunjungan)}</td>
            <td>${escapeHTML(item.namaPasien)}</td>
            <td>${escapeHTML(item.tanggal)}</td>
            <td><span class="dashboard-status">${escapeHTML(item.status)}</span></td>
        </tr>
    `).join("");
}

// =====================================
// LAPORAN
// =====================================

document.getElementById("cetak-laporan").addEventListener("click", function () {
    window.print();
});

function formatTanggalInput(tanggal) {
    return [
        tanggal.getFullYear(),
        String(tanggal.getMonth() + 1).padStart(2, "0"),
        String(tanggal.getDate()).padStart(2, "0")
    ].join("-");
}

function siapkanFilterLaporan() {
    const tanggalAkhir = new Date();
    const tanggalAwal = new Date(tanggalAkhir.getFullYear(), tanggalAkhir.getMonth(), 1);
    const inputAwal = document.getElementById("report-start-date");
    const inputAkhir = document.getElementById("report-end-date");
    if (!inputAwal.value) inputAwal.value = formatTanggalInput(tanggalAwal);
    if (!inputAkhir.value) inputAkhir.value = formatTanggalInput(tanggalAkhir);
}

function isiOpsiFilterLaporan(id, items, labelAwal) {
    const select = document.getElementById(id);
    const pilihanSaatIni = select.value;
    select.replaceChildren(new Option(labelAwal, ""));
    (Array.isArray(items) ? items : []).forEach(item => {
        select.add(new Option(item.nama, String(item.id)));
    });
    if ([...select.options].some(option => option.value === pilihanSaatIni)) {
        select.value = pilihanSaatIni;
    }
}

async function muatLaporanManajemen() {
    if (!memilikiIzin("reports:summary") || reportRequestPending) return;
    const requestGeneration = sessionGeneration;
    siapkanFilterLaporan();

    const tombol = document.getElementById("apply-report-filter");
    const feedback = document.getElementById("report-feedback");
    const filterControls = [...document.querySelectorAll("#report-management-controls input, #report-management-controls select, #report-management-controls button")];
    reportRequestPending = true;
    filterControls.forEach(control => { control.disabled = true; });
    document.getElementById("export-laporan-csv").disabled = true;
    tombol.disabled = true;
    feedback.textContent = "Memuat laporan dari database...";
    try {
        const hasil = cekHasilSupabase(await supabaseClient.rpc("clinic_management_report", {
            p_start_date: document.getElementById("report-start-date").value || null,
            p_end_date: document.getElementById("report-end-date").value || null,
            p_poli_id: document.getElementById("report-poli").value || null,
            p_doctor_id: document.getElementById("report-doctor").value || null
        }));
        if (!Object.prototype.hasOwnProperty.call(hasil, "completion_rate")) {
            throw new Error("Skema laporan belum diperbarui. Terapkan nexmeda-clinic-management-report-migration.sql.");
        }
        if (requestGeneration !== sessionGeneration) return;
        managementReport = hasil;
        isiOpsiFilterLaporan("report-poli", hasil.filters && hasil.filters.polis, "Semua poli");
        isiOpsiFilterLaporan("report-doctor", hasil.filters && hasil.filters.doctors, "Semua dokter");
        feedback.textContent = "Laporan berhasil diperbarui dari data Supabase.";
    } catch (kesalahan) {
        if (requestGeneration !== sessionGeneration) return;
        console.error("Laporan manajemen gagal dimuat:", kesalahan);
        managementReport = null;
        feedback.textContent = `Laporan gagal dimuat: ${kesalahan.message || "Kesalahan tidak diketahui."} Pastikan nexmeda-clinic-management-report-migration.sql sudah diterapkan setelah migrasi RBAC.`;
    }

    try {
        const laporanKeuangan = cekHasilSupabase(await supabaseClient.rpc("billing_financial_report", {
            p_start_date: document.getElementById("report-start-date").value || null,
            p_end_date: document.getElementById("report-end-date").value || null,
            p_poli_id: document.getElementById("report-poli").value || null,
            p_doctor_id: document.getElementById("report-doctor").value || null
        }));
        if (!Object.prototype.hasOwnProperty.call(laporanKeuangan, "invoiced_amount")) {
            throw new Error("Skema laporan keuangan belum tersedia.");
        }
        if (requestGeneration !== sessionGeneration) return;
        managementFinancialReport = laporanKeuangan;
        managementFinancialReportError = "";
    } catch (kesalahan) {
        if (requestGeneration !== sessionGeneration) return;
        console.error("Laporan keuangan gagal dimuat:", kesalahan);
        managementFinancialReport = null;
        managementFinancialReportError = `${kesalahan.message || "Kesalahan tidak diketahui."} Terapkan nexmeda-billing-migration.sql setelah nexmeda-role-access-alignment-migration.sql.`;
    }

    if (requestGeneration !== sessionGeneration) return;
    try {
        tampilkanLaporan();
    } finally {
        filterControls.forEach(control => { control.disabled = false; });
        reportRequestPending = false;
    }
}

function siapkanFilterLaporanKeuanganBilling() {
    const hariIni = new Date();
    const awalBulan = new Date(hariIni.getFullYear(), hariIni.getMonth(), 1);
    const awal = document.getElementById("billing-report-start");
    const akhir = document.getElementById("billing-report-end");
    if (!awal.value) awal.value = formatTanggalInput(awalBulan);
    if (!akhir.value) akhir.value = formatTanggalInput(hariIni);
}

function tampilkanLaporanKeuanganBilling() {
    if (!memilikiIzin("reports:financial")) return;
    const report = billingFinancialReport;
    const feedback = document.getElementById("billing-report-feedback");
    const metrics = document.getElementById("billing-report-metrics");
    const exportButton = document.getElementById("billing-report-export");
    siapkanFilterLaporanKeuanganBilling();
    feedback.textContent = billingFinancialReportError ||
        (report ? "Laporan keuangan diperbarui dari data tagihan dan pembayaran." : "Terapkan filter untuk memuat laporan.");
    exportButton.disabled = !report;

    const indicators = report ? [
        { label: "Jumlah tagihan", value: new Intl.NumberFormat("id-ID").format(Number(report.invoice_count) || 0) },
        { label: "Nilai tagihan", value: formatRupiah(report.invoiced_amount) },
        { label: "Sisa tagihan", value: formatRupiah(report.outstanding_amount) },
        { label: "Penerimaan periode", value: formatRupiah(report.collected_amount) }
    ] : [];
    metrics.innerHTML = indicators.map(item => `
        <div class="report-metric"><span>${escapeHTML(item.label)}</span><strong>${escapeHTML(item.value)}</strong></div>
    `).join("");

    const payers = report && Array.isArray(report.invoices_by_payer) ? report.invoices_by_payer : [];
    document.getElementById("billing-report-invoices-by-payer").innerHTML = payers.length
        ? payers.map(item => `
            <tr><td>${escapeHTML(item.label)}</td><td>${new Intl.NumberFormat("id-ID").format(Number(item.jumlah) || 0)}</td>
            <td>${escapeHTML(formatRupiah(item.ditagihkan))}</td><td>${escapeHTML(formatRupiah(item.terbayar))}</td></tr>
        `).join("")
        : `<tr><td colspan="4" class="report-empty">${billingFinancialReportError ? "Laporan belum tersedia." : "Belum ada tagihan pada periode ini."}</td></tr>`;

    const methods = report && Array.isArray(report.collections_by_method) ? report.collections_by_method : [];
    document.getElementById("billing-report-collections-by-method").innerHTML = methods.length
        ? methods.map(item => `
            <tr><td>${escapeHTML(item.label)}</td><td>${new Intl.NumberFormat("id-ID").format(Number(item.jumlah) || 0)}</td>
            <td>${escapeHTML(formatRupiah(item.total))}</td></tr>
        `).join("")
        : `<tr><td colspan="3" class="report-empty">${billingFinancialReportError ? "Laporan belum tersedia." : "Belum ada penerimaan pada periode ini."}</td></tr>`;
}

async function muatLaporanKeuanganBilling() {
    if (!memilikiIzin("reports:financial") || billingFinancialRequestPending) return;
    const requestGeneration = sessionGeneration;
    siapkanFilterLaporanKeuanganBilling();
    const awal = document.getElementById("billing-report-start").value;
    const akhir = document.getElementById("billing-report-end").value;
    const feedback = document.getElementById("billing-report-feedback");
    if (awal && akhir && awal > akhir) {
        billingFinancialReport = null;
        billingFinancialReportError = "Tanggal mulai tidak boleh melewati tanggal akhir.";
        feedback.textContent = "Tanggal mulai tidak boleh melewati tanggal akhir.";
        tampilkanLaporanKeuanganBilling();
        return;
    }

    const controls = [...document.querySelectorAll("#billing-financial-controls input, #billing-financial-controls button")];
    billingFinancialRequestPending = true;
    controls.forEach(control => { control.disabled = true; });
    feedback.textContent = "Memuat laporan keuangan...";
    try {
        const report = cekHasilSupabase(await supabaseClient.rpc("billing_financial_report", {
            p_start_date: awal || null,
            p_end_date: akhir || null,
            p_poli_id: null,
            p_doctor_id: null
        }));
        if (!Object.prototype.hasOwnProperty.call(report, "invoiced_amount")) {
            throw new Error("Struktur laporan keuangan belum tersedia.");
        }
        if (requestGeneration !== sessionGeneration) return;
        billingFinancialReport = report;
        billingFinancialReportError = "";
    } catch (error) {
        if (requestGeneration !== sessionGeneration) return;
        console.error("Laporan keuangan billing gagal dimuat:", error);
        billingFinancialReport = null;
        billingFinancialReportError = `${error.message || "Kesalahan tidak diketahui."} Pastikan nexmeda-billing-migration.sql sudah diterapkan.`;
    } finally {
        if (requestGeneration === sessionGeneration) {
            billingFinancialRequestPending = false;
            controls.forEach(control => { control.disabled = false; });
            tampilkanLaporanKeuanganBilling();
        }
    }
}

document.getElementById("billing-report-apply")?.addEventListener("click", () => {
    void muatLaporanKeuanganBilling();
});

document.getElementById("billing-report-reset")?.addEventListener("click", () => {
    const hariIni = new Date();
    document.getElementById("billing-report-start").value = formatTanggalInput(new Date(hariIni.getFullYear(), hariIni.getMonth(), 1));
    document.getElementById("billing-report-end").value = formatTanggalInput(hariIni);
    void muatLaporanKeuanganBilling();
});

document.getElementById("billing-report-export")?.addEventListener("click", () => {
    if (!billingFinancialReport) return;
    const report = billingFinancialReport;
    const rows = [
        ["Laporan Keuangan NEXMEDA"],
        ["Periode", document.getElementById("billing-report-start").value, "sampai", document.getElementById("billing-report-end").value],
        ["Jumlah tagihan", report.invoice_count],
        ["Nilai tagihan", report.invoiced_amount],
        ["Sisa tagihan", report.outstanding_amount],
        ["Penerimaan periode", report.collected_amount],
        [], ["Tagihan berdasarkan penjamin"], ["Penjamin", "Jumlah tagihan", "Ditagihkan", "Dibayar"]
    ];
    (Array.isArray(report.invoices_by_payer) ? report.invoices_by_payer : []).forEach(item => {
        rows.push([item.label, item.jumlah, item.ditagihkan, item.terbayar]);
    });
    rows.push([], ["Penerimaan berdasarkan metode"], ["Metode", "Transaksi", "Total"]);
    (Array.isArray(report.collections_by_method) ? report.collections_by_method : []).forEach(item => {
        rows.push([item.label, item.jumlah, item.total]);
    });
    const csv = "\uFEFF" + rows.map(row => row.map(escapeCsvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `nexmeda-laporan-keuangan-${document.getElementById("billing-report-start").value}-sampai-${document.getElementById("billing-report-end").value}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.getElementById("apply-report-filter").addEventListener("click", function () {
    const awal = document.getElementById("report-start-date").value;
    const akhir = document.getElementById("report-end-date").value;
    if (awal && akhir && awal > akhir) {
        document.getElementById("report-feedback").textContent =
            "Tanggal mulai tidak boleh melewati tanggal akhir.";
        managementReport = null;
        managementFinancialReport = null;
        managementFinancialReportError = "Tanggal mulai tidak boleh melewati tanggal akhir.";
        tampilkanLaporan();
        return;
    }
    void muatLaporanManajemen();
});

document.getElementById("reset-report-filter").addEventListener("click", function () {
    const hariIni = new Date();
    const awalBulan = new Date(hariIni.getFullYear(), hariIni.getMonth(), 1);
    document.getElementById("report-start-date").value = formatTanggalInput(awalBulan);
    document.getElementById("report-end-date").value = formatTanggalInput(hariIni);
    document.getElementById("report-poli").value = "";
    document.getElementById("report-doctor").value = "";
    document.getElementById("report-feedback").textContent = "";
    void muatLaporanManajemen();
});

function escapeCsvValue(value) {
    let text = String(value === null || value === undefined ? "" : value);
    if (/^[\t\r ]*[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
}

document.getElementById("export-laporan-csv").addEventListener("click", function () {
    if (!managementReport) return;
    const report = managementReport;
    const rows = [
        ["Laporan manajemen NEXMEDA"],
        ["Periode", document.getElementById("report-period").textContent],
        ["Poli", document.getElementById("report-poli").selectedOptions[0]?.textContent || "Semua poli"],
        ["Dokter", document.getElementById("report-doctor").selectedOptions[0]?.textContent || "Semua dokter"],
        ["Pasien dengan kunjungan", report.total_patients],
        ["Jumlah kunjungan", report.total_visits],
        ["Kunjungan selesai", report.completed_visits],
        ["Tingkat penyelesaian", `${Number(report.completion_rate || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`],
        ["Kunjungan batal", report.cancelled_visits],
        ["Pemeriksaan tercatat", report.completed_examinations],
        ["Resep tercatat", report.total_prescriptions],
        ["Unit obat diserahkan", report.dispensed_quantity],
        [],
        ["Status kunjungan"],
        ["Status", "Jumlah"]
    ];
    const tambahBagian = (judul, items) => {
        rows.push([], [judul], ["Kategori", "Jumlah"]);
        (Array.isArray(items) ? items : []).forEach(item => {
            rows.push([item.label, item.jumlah]);
        });
    };
    (Array.isArray(report.visit_status) ? report.visit_status : []).forEach(item => {
        rows.push([item.label, item.jumlah]);
    });
    tambahBagian("Kunjungan berdasarkan poli", report.visits_by_poli);
    tambahBagian("Kunjungan berdasarkan dokter", report.visits_by_doctor);
    tambahBagian("Jenis pembayaran", report.payment_types);
    tambahBagian("Sepuluh diagnosis terbanyak", report.top_diagnoses);
    tambahBagian("Obat yang telah diserahkan (unit)", report.medicines_dispensed);
    tambahBagian("Tren kunjungan per bulan", report.visits_by_month);

    if (managementFinancialReport) {
        const finance = managementFinancialReport;
        rows.push(
            [],
            ["Ringkasan keuangan"],
            ["Jumlah tagihan", finance.invoice_count],
            ["Nilai tagihan", finance.invoiced_amount],
            ["Sisa tagihan", finance.outstanding_amount],
            ["Penerimaan pada periode", finance.collected_amount],
            [],
            ["Tagihan berdasarkan penjamin"],
            ["Penjamin", "Jumlah tagihan", "Ditagihkan", "Dibayar"]
        );
        (Array.isArray(finance.invoices_by_payer) ? finance.invoices_by_payer : []).forEach(item => {
            rows.push([item.label, item.jumlah, item.ditagihkan, item.terbayar]);
        });
        rows.push([], ["Pembayaran berdasarkan metode"], ["Metode", "Transaksi", "Total"]);
        (Array.isArray(finance.collections_by_method) ? finance.collections_by_method : []).forEach(item => {
            rows.push([item.label, item.jumlah, item.total]);
        });
    }

    const csv = "\uFEFF" + rows.map(row => row.map(escapeCsvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    const awal = document.getElementById("report-start-date").value || "semua-tanggal";
    const akhir = document.getElementById("report-end-date").value || "semua-tanggal";
    link.download = `nexmeda-laporan-${awal}-sampai-${akhir}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

function tampilkanBarisLaporan(id, items, emptyMessage) {
    const tbody = document.getElementById(id);
    if (!Array.isArray(items) || items.length === 0) {
        tbody.innerHTML = `<tr><td colspan="2" class="report-empty">${escapeHTML(emptyMessage)}</td></tr>`;
        return;
    }
    tbody.innerHTML = items.map(item => `
        <tr>
            <td>${escapeHTML(item.label || "Tidak diketahui")}</td>
            <td>${new Intl.NumberFormat("id-ID").format(Number(item.jumlah) || 0)}</td>
        </tr>
    `).join("");
}

function tampilkanLaporan() {
    const laporan = document.getElementById("isi-laporan");
    const aggregateAccess = memilikiIzin("reports:summary");
    const report = aggregateAccess ? managementReport : null;
    const controls = document.getElementById("report-management-controls");
    const managementSections = document.getElementById("report-management-sections");
    const exportButton = document.getElementById("export-laporan-csv");
    controls.hidden = !aggregateAccess;
    managementSections.hidden = !aggregateAccess;
    exportButton.hidden = !aggregateAccess;
    exportButton.disabled = !report;
    if (aggregateAccess) siapkanFilterLaporan();

    const statusRows = report && Array.isArray(report.visit_status)
        ? report.visit_status.map(item => [item.label, Number(item.jumlah)])
        : Object.entries(kunjungan.reduce((rekap, item) => {
            const status = String(item.statusAntrean || item.status || "Belum ditentukan").trim() || "Belum ditentukan";
            rekap[status] = (rekap[status] || 0) + 1;
            return rekap;
        }, {}));
    const jumlahPasien = report ? Number(report.total_patients || 0) : (aggregateAccess ? null : pasien.length);
    const jumlahKunjungan = report ? Number(report.total_visits || 0) : (aggregateAccess ? null : kunjungan.length);
    const formatJumlah = jumlah => new Intl.NumberFormat("id-ID").format(jumlah);
    const tanggalTerbit = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());

    document.getElementById("report-date").textContent = tanggalTerbit;
    document.getElementById("report-author").textContent =
        sesiAktif ? sesiAktif.nama : "Petugas NEXMEDA";
    document.getElementById("report-period").textContent = aggregateAccess
        ? `${document.getElementById("report-start-date").value || "Semua tanggal"} – ${document.getElementById("report-end-date").value || "Semua tanggal"}`
        : "Seluruh periode";

    const indikator = [
        { label: aggregateAccess ? "Pasien berkunjung" : "Pasien terdaftar", jumlah: jumlahPasien, detail: aggregateAccess ? "Pasien unik dengan kunjungan selain batal" : "Total data pasien" },
        { label: "Kunjungan", jumlah: jumlahKunjungan, detail: aggregateAccess ? "Sesuai filter laporan" : "Seluruh status layanan" },
        ...(aggregateAccess ? [
            { label: "Kunjungan selesai", jumlah: report ? Number(report.completed_visits || 0) : null, detail: "Status selesai pada periode terpilih" },
            { label: "Tingkat penyelesaian", jumlah: report ? Number(report.completion_rate || 0) : null, format: "percent", detail: "Kunjungan selesai dari seluruh kunjungan" },
            { label: "Kunjungan batal", jumlah: report ? Number(report.cancelled_visits || 0) : null, detail: "Status batal pada periode terpilih" },
            { label: "Pemeriksaan", jumlah: report ? Number(report.completed_examinations || 0) : null, detail: "Catatan pemeriksaan pada kunjungan terpilih" },
            { label: "Resep", jumlah: report ? Number(report.total_prescriptions || 0) : null, detail: aggregateAccess ? `${formatJumlah(report ? Number(report.dispensed_quantity || 0) : 0)} unit obat diserahkan` : "Resep tercatat" }
        ] : []),
    ];

    laporan.innerHTML = indikator.map(item => `
        <div class="report-metric">
            <span>${escapeHTML(item.label)}</span>
            <strong>${item.jumlah === null ? "–" : item.format === "percent"
                ? `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(item.jumlah)}%`
                : formatJumlah(item.jumlah)}</strong>
            <small>${escapeHTML(item.detail)}</small>
        </div>
    `).join("");

    const tabelStatus = document.getElementById("report-visit-status");
    const daftarStatus = statusRows
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"));

    if (daftarStatus.length === 0) {
        tabelStatus.innerHTML = `
            <tr>
                <td colspan="3" class="report-empty">${aggregateAccess && !report ? "Terapkan filter untuk memuat laporan." : "Belum ada data kunjungan."}</td>
            </tr>
        `;
    } else {
        tabelStatus.innerHTML = daftarStatus.map(([status, jumlah]) => {
            const proporsi = jumlahKunjungan
                ? Math.round((jumlah / jumlahKunjungan) * 100)
                : 0;
            return `
                <tr>
                    <td>${escapeHTML(status)}</td>
                    <td>${formatJumlah(jumlah)}</td>
                    <td>${proporsi}%</td>
                </tr>
            `;
        }).join("");
    }

    if (aggregateAccess) {
        tampilkanBarChartReport("report-month-chart", report && report.visits_by_month);
        tampilkanBarChartReport("report-poli-chart", report && report.visits_by_poli);
        tampilkanBarisLaporan("report-visits-by-doctor", report && report.visits_by_doctor, "Belum ada data dokter.");
        tampilkanBarisLaporan("report-payment-types", report && report.payment_types, "Belum ada data pembayaran.");
        tampilkanBarisLaporan("report-top-diagnoses", report && report.top_diagnoses, "Belum ada diagnosis pada periode ini.");
        tampilkanBarisLaporan("report-medicines-dispensed", report && report.medicines_dispensed, "Belum ada obat yang diserahkan pada periode ini.");

        const financeFeedback = document.getElementById("report-financial-feedback");
        const financeMetrics = document.getElementById("report-financial-metrics");
        const financialReport = managementFinancialReport;
        financeFeedback.textContent = managementFinancialReportError ||
            (financialReport ? "Ringkasan keuangan diperbarui dari data tagihan dan pembayaran." : "Terapkan filter untuk memuat ringkasan keuangan.");
        const financialIndicators = financialReport ? [
            { label: "Jumlah tagihan", value: new Intl.NumberFormat("id-ID").format(Number(financialReport.invoice_count) || 0) },
            { label: "Nilai tagihan", value: formatRupiah(financialReport.invoiced_amount) },
            { label: "Sisa tagihan", value: formatRupiah(financialReport.outstanding_amount) },
            { label: "Penerimaan periode", value: formatRupiah(financialReport.collected_amount) }
        ] : [];
        financeMetrics.innerHTML = financialIndicators.map(item => `
            <div class="report-metric"><span>${escapeHTML(item.label)}</span><strong>${escapeHTML(item.value)}</strong></div>
        `).join("");

        const payerRows = document.getElementById("report-invoices-by-payer");
        const payers = financialReport && Array.isArray(financialReport.invoices_by_payer)
            ? financialReport.invoices_by_payer : [];
        payerRows.innerHTML = payers.length ? payers.map(item => `
            <tr><td>${escapeHTML(item.label)}</td><td>${new Intl.NumberFormat("id-ID").format(Number(item.jumlah) || 0)}</td>
            <td>${escapeHTML(formatRupiah(item.ditagihkan))}</td><td>${escapeHTML(formatRupiah(item.terbayar))}</td></tr>
        `).join("") : `<tr><td colspan="4" class="report-empty">${managementFinancialReportError ? "Laporan keuangan belum tersedia." : "Belum ada tagihan pada periode ini."}</td></tr>`;

        const methodRows = document.getElementById("report-collections-by-method");
        const methods = financialReport && Array.isArray(financialReport.collections_by_method)
            ? financialReport.collections_by_method : [];
        methodRows.innerHTML = methods.length ? methods.map(item => `
            <tr><td>${escapeHTML(item.label)}</td><td>${new Intl.NumberFormat("id-ID").format(Number(item.jumlah) || 0)}</td>
            <td>${escapeHTML(formatRupiah(item.total))}</td></tr>
        `).join("") : `<tr><td colspan="3" class="report-empty">${managementFinancialReportError ? "Laporan keuangan belum tersedia." : "Belum ada penerimaan pada periode ini."}</td></tr>`;
    }
}

function tampilkanBarChartReport(id, items) {
    const container = document.getElementById(id);
    container.innerHTML = renderBarChart(items, "Belum ada data untuk filter ini.");
}

// =====================================
// FUNGSI KEAMANAN TAMPILAN TEKS
// =====================================

function escapeHTML(teks) {
    return String(teks).replace(/[&<>"']/g, karakter => {
        const pengganti = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return pengganti[karakter];
    });
}

// =====================================
// MENAMPILKAN SEMUA DATA
// =====================================

function tampilkanSemuaData() {

    tampilkanPasien();
    isiPilihanPasien();
    isiPilihanDiagnosis();
    tampilkanKunjungan();
    tampilkanSOAP();
    tampilkanResep();
    tampilkanDiagnosis();
    tampilkanObat();
    tampilkanMutasiStok();
    tampilkanTriage();
    tampilkanTarif();
    tampilkanBilling();
    tampilkanRiwayatTagihanPasien();
    tampilkanLaporanKeuanganBilling();
    tampilkanDashboard();
    tampilkanLaporan();
    tampilkanAkunPengguna();
}

// =====================================
// JALANKAN APLIKASI
// =====================================

pulihkanSesi();

if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function (error) {
            console.error("Service worker NEXMEDA gagal didaftarkan:", error);
        });
    });
}
