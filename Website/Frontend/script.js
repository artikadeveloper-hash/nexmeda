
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
const konfigurasiSupabase = window.NEXMEDA_SUPABASE_CONFIG;
const kunciIngatSesi = "nexmeda-remember-session";
if (window.localStorage.getItem(kunciIngatSesi) === null) {
    window.localStorage.setItem(kunciIngatSesi, "true");
}
const penyimpananSesiSupabase = {
    getItem: async function(kunci) {
        const utama = window.localStorage.getItem(kunciIngatSesi) === "true"
            ? window.localStorage
            : window.sessionStorage;
        const cadangan = utama === window.localStorage ? window.sessionStorage : window.localStorage;
        const nilaiUtama = utama.getItem(kunci);
        const nilai = nilaiUtama === null ? cadangan.getItem(kunci) : nilaiUtama;
        if (nilai !== null) {
            utama.setItem(kunci, nilai);
            cadangan.removeItem(kunci);
        }
        return nilai;
    },
    setItem: async function(kunci, nilai) {
        const utama = window.localStorage.getItem(kunciIngatSesi) === "true"
            ? window.localStorage
            : window.sessionStorage;
        const cadangan = utama === window.localStorage ? window.sessionStorage : window.localStorage;
        utama.setItem(kunci, nilai);
        cadangan.removeItem(kunci);
    },
    removeItem: async function(kunci) {
        window.localStorage.removeItem(kunci);
        window.sessionStorage.removeItem(kunci);
    }
};
const supabaseClient = window.supabase && konfigurasiSupabase
    ? window.supabase.createClient(konfigurasiSupabase.url, konfigurasiSupabase.publishableKey, {
        auth: { storage: penyimpananSesiSupabase }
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
    resep: null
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
    if (
        kesalahan.status === 429 ||
        kesalahan.code === "over_email_send_rate_limit" ||
        pesanKecil.includes("email rate limit") ||
        pesanKecil.includes("rate limit exceeded")
    ) {
        return "Pengiriman email konfirmasi terlalu sering. Tunggu sekitar 60 detik, lalu coba daftar lagi.";
    }
    if (pesanKecil.includes("error sending confirmation email")) {
        return "Supabase gagal mengirim email konfirmasi. Periksa Authentication > Logs di Supabase. Jika email akun sudah tercatat, jangan daftar ulang; periksa pengaturan SMTP atau kirim ulang konfirmasi dari Supabase.";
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
        kunjungan: JSON.parse(JSON.stringify(kunjungan)),
        pemeriksaan: JSON.parse(JSON.stringify(pemeriksaan)),
        resep: JSON.parse(JSON.stringify(resep))
    };
    const tugasSimpan = antreanSimpan.then(async function () {
        const daftar = [
            { kunci: "pasien", data: dataSaatSimpan.pasien, bolehSimpan: ["petugas","petugas_pendaftaran","administrator"].includes(peran) },
            { kunci: "kunjungan", data: dataSaatSimpan.kunjungan, bolehSimpan: ["petugas","petugas_pendaftaran","administrator","perawat"].includes(peran) },
            { kunci: "pemeriksaan", data: dataSaatSimpan.pemeriksaan, bolehSimpan: peran === "dokter" },
            { kunci: "resep", data: dataSaatSimpan.resep, bolehSimpan: peran === "dokter" }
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
    const [barisPasien, barisKunjungan, barisPemeriksaan, barisResep] = await Promise.all([
        ambilSemuaBaris("patients"),
        ambilSemuaBaris("visits"),
        ambilSemuaBaris("examinations"),
        ambilSemuaBaris("prescriptions")
    ]);

    pasien = barisPasien.map(pemetaanTabel.pasien.dariBaris);
    kunjungan = barisKunjungan.map(pemetaanTabel.kunjungan.dariBaris);
    pemeriksaan = barisPemeriksaan.map(pemetaanTabel.pemeriksaan.dariBaris);
    resep = barisResep.map(pemetaanTabel.resep.dariBaris);

    for (const tabel of [
        { nama: "diagnoses", assign: data => { diagnoses = data; } },
        { nama: "medicines", assign: data => { medicines = data; } },
        { nama: "polis", assign: data => { polis = data; } },
        { nama: "audit_logs", assign: data => { auditLogs = data; } },
        { nama: "triage_records", assign: data => { triageRecords = data; } }
    ]) {
        if (tabel.nama === "audit_logs" && !["administrator","kepala_klinik"].includes(sesiAktif.role)) {
            auditLogs = [];
            continue;
        }
        if (tabel.nama === "triage_records" &&
            !["administrator","perawat","dokter","kepala_klinik","pasien"].includes(sesiAktif.role)) {
            triageRecords = [];
            continue;
        }
        try {
            tabel.assign(await ambilSemuaBaris(tabel.nama));
        } catch (kesalahan) {
            console.warn("Tabel pendukung belum tersedia:", tabel.nama, kesalahan.message);
        }
    }

    Object.keys(snapshotData).forEach(kunci => {
        snapshotData[kunci] = JSON.parse(JSON.stringify({
            pasien: pasien,
            kunjungan: kunjungan,
            pemeriksaan: pemeriksaan,
            resep: resep
        }[kunci]));
    });

    if (["petugas","petugas_pendaftaran","perawat","administrator","kepala_klinik"].includes(sesiAktif.role)) {
        akunDokter = cekHasilSupabase(await supabaseClient
            .from("profiles")
            .select("id,nama,email")
            .eq("role", "dokter")
            .order("nama"));
    } else {
        akunDokter = [];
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
const loginForm = document.getElementById("login-form");
const patientSignupForm = document.getElementById("patient-signup-form");
const passwordResetForm = document.getElementById("password-reset-form");
const loginStatus = document.getElementById("login-status");
const rememberSession = document.getElementById("remember-session");
const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");
let authFormMode = "login";
let authSwitchTimer = null;
let sedangPulihkanKataSandi =
    new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";

rememberSession.checked = window.localStorage.getItem(kunciIngatSesi) === "true";

const namaHalaman = {
    dashboard: "Dashboard",
    pasien: "Data Pasien",
    pendaftaran: "Pendaftaran Pasien",
    "akun-dokter": "Akun Dokter",
    kunjungan: "Data Kunjungan",
    pemeriksaan: "Pemeriksaan SOAP",
    resep: "Resep Obat",
    diagnosis: "Diagnosis ICD-10",
    obat: "Manajemen Obat",
    laporan: "Laporan Pelayanan",
    satusehat: "Integrasi SATUSEHAT"
};

const namaPeran = {
    pasien: "Pasien",
    administrator: "Administrator",
    petugas_pendaftaran: "Petugas Pendaftaran",
    perawat: "Perawat",
    dokter: "Dokter",
    apoteker: "Apoteker",
    kepala_klinik: "Kepala Klinik",
    petugas: "Petugas (Lama)"
};

const halamanPeran = {
    pasien: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "resep"],
    administrator: ["dashboard", "pasien", "pendaftaran", "akun-dokter", "kunjungan", "pemeriksaan", "diagnosis", "resep", "obat", "laporan", "satusehat"],
    petugas_pendaftaran: ["dashboard", "pasien", "pendaftaran", "kunjungan", "laporan"],
    perawat: ["dashboard", "pasien", "kunjungan", "pemeriksaan"],
    dokter: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "diagnosis", "resep"],
    apoteker: ["dashboard", "resep", "obat"],
    kepala_klinik: ["dashboard", "pasien", "kunjungan", "pemeriksaan", "diagnosis", "resep", "obat", "laporan", "satusehat"],
    petugas: ["dashboard", "pasien", "pendaftaran", "akun-dokter", "kunjungan", "laporan", "satusehat"]
};

function peranTermasuk(...peran) {
    return !!sesiAktif && peran.includes(sesiAktif.role);
}

function aturHalamanAuth() {
    gantiFormAuth("login", true);
}

function gantiFormAuth(mode, langsung) {
    const formAuth = {
        login: loginForm,
        signup: patientSignupForm,
        reset: passwordResetForm
    };
    const formMasukTujuan = formAuth[mode];
    if (!formMasukTujuan) {
        throw new Error("Mode autentikasi tidak dikenal: " + mode);
    }
    const formKeluar = formAuth[authFormMode];
    const formMasuk = mode === "login";
    if (authFormMode === mode && !formMasukTujuan.hidden) return;

    if (mode === "login") {
        window.scrollTo(0, 0);
    }
    window.clearTimeout(authSwitchTimer);
    authFormMode = mode;
    authTitle.textContent = mode === "login"
        ? "Selamat Datang di NEXMEDA"
        : mode === "signup" ? "Daftar Akun Pasien" : "Atur Ulang Kata Sandi";
    authSubtitle.textContent = mode === "login"
        ? "Silakan masuk untuk melanjutkan."
        : mode === "signup"
            ? "Isi data diri untuk membuat akun dan membuka dashboard pasien."
            : "Buat kata sandi baru untuk akun Anda.";

    if (langsung || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        formKeluar.hidden = true;
        formKeluar.classList.remove("auth-form-exiting");
        formMasukTujuan.hidden = false;
        formMasukTujuan.classList.remove("auth-form-entering");
        return;
    }

    formKeluar.classList.add("auth-form-exiting");
    authSwitchTimer = window.setTimeout(function() {
        formKeluar.hidden = true;
        formKeluar.classList.remove("auth-form-exiting");
        formMasukTujuan.hidden = false;
        formMasukTujuan.classList.add("auth-form-entering");
        void formMasukTujuan.offsetWidth;
        window.requestAnimationFrame(function() {
            formMasukTujuan.classList.remove("auth-form-entering");
        });
    }, 180);
}

function tampilkanLoginError(pesan) {
    loginError.textContent = pesan;
    loginError.hidden = false;
}

document.getElementById("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    loginError.hidden = true;
    loginStatus.hidden = true;

    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    const email = loginEmail.value.trim().toLowerCase();
    const password = loginPassword.value;
    const tombolMasuk = this.querySelector('button[type="submit"]');
    const ingatSesi = rememberSession.checked;
    tombolMasuk.disabled = true;
    tombolMasuk.setAttribute("aria-busy", "true");
    rememberSession.disabled = true;
    try {
        window.localStorage.setItem(kunciIngatSesi, ingatSesi ? "true" : "false");
        const hasil = cekHasilSupabase(await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        }));
        await mulaiSesi(hasil.user);
    } catch (kesalahan) {
        tampilkanLoginError(pesanKesalahanAuth(kesalahan));
    } finally {
        tombolMasuk.disabled = false;
        tombolMasuk.setAttribute("aria-busy", "false");
        rememberSession.disabled = false;
    }
});

rememberSession.addEventListener("change", function() {
    window.localStorage.setItem(kunciIngatSesi, this.checked ? "true" : "false");
});

document.getElementById("toggle-login-password").addEventListener("click", function() {
    const tampilkan = loginPassword.type === "password";
    loginPassword.type = tampilkan ? "text" : "password";
    this.setAttribute("aria-pressed", tampilkan ? "true" : "false");
    this.setAttribute("aria-label", tampilkan ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
});

document.getElementById("forgot-password").addEventListener("click", async function() {
    loginError.hidden = true;
    loginStatus.hidden = true;
    const email = loginEmail.value.trim().toLowerCase();
    if (!email || !loginEmail.checkValidity()) {
        tampilkanLoginError("Masukkan alamat email yang valid untuk menerima tautan reset kata sandi.");
        loginEmail.focus({ preventScroll: true });
        return;
    }
    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    this.disabled = true;
    try {
        cekHasilSupabase(await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.href
        }));
        loginStatus.textContent = "Jika email tersebut terdaftar, tautan reset kata sandi akan dikirim.";
        loginStatus.hidden = false;
    } catch (kesalahan) {
        tampilkanLoginError(pesanKesalahanAuth(kesalahan));
    } finally {
        this.disabled = false;
    }
});

if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange(function(event) {
        if (event === "PASSWORD_RECOVERY") {
            sedangPulihkanKataSandi = true;
            sesiAktif = null;
            appContainer.hidden = true;
            loginScreen.hidden = false;
            loginStatus.hidden = true;
            gantiFormAuth("reset", true);
        }
    });
}

async function mulaiSesi(user) {
    const profil = cekHasilSupabase(await supabaseClient
        .from("profiles")
        .select("id,email,nama,role,patient_id")
        .eq("id", user.id)
        .single());
    if (sedangPulihkanKataSandi) {
        return;
    }
    if (!halamanPeran[profil.role]) {
        throw new Error("Peran akun tidak valid. Hubungi pengelola Supabase.");
    }
    if (profil.role === "pasien" && profil.patient_id === null) {
        throw new Error("Akun pasien belum terhubung ke data pasien. Hubungi petugas klinik.");
    }

    sesiAktif = {
        id: user.id,
        email: profil.email,
        nama: profil.nama,
        role: profil.role,
        patientId: profil.patient_id === null ? null : Number(profil.patient_id)
    };

    await muatDataSupabase();
    if (sedangPulihkanKataSandi) {
        return;
    }
    if (["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role)) {
        try {
            await imporDataLokalJikaKosong();
        } catch (kesalahan) {
            console.error("Impor data lokal ke Supabase gagal:", kesalahan);
            alert("Impor data lokal gagal. Data lokal tetap tersimpan di browser ini.\n\n" +
                (kesalahan.message || "Kesalahan tidak diketahui."));
            await muatDataSupabase();
        }
    }

    appContainer.hidden = false;
    document.getElementById("profile-name").textContent = sesiAktif.nama;
    document.getElementById("profile-role").textContent = namaPeran[sesiAktif.role];
    aturTampilanPeran();
    bukaHalaman("dashboard");
    transisiKeDashboard();
}

function transisiKeDashboard() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    loginScreen.hidden = false;
    loginScreen.classList.add("is-leaving");
    appContainer.classList.remove("is-entering");
    void appContainer.offsetWidth;
    appContainer.classList.add("is-entering");

    window.setTimeout(function() {
        loginScreen.hidden = true;
        loginScreen.classList.remove("is-leaving");
    }, reducedMotion ? 0 : 360);
    window.setTimeout(function() {
        appContainer.classList.remove("is-entering");
    }, reducedMotion ? 0 : 560);
}

async function pulihkanSesi() {
    if (sedangPulihkanKataSandi) {
        gantiFormAuth("reset", true);
        return;
    }
    aturHalamanAuth();
    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    try {
        const hasil = cekHasilSupabase(await supabaseClient.auth.getSession());
        if (sedangPulihkanKataSandi) {
            gantiFormAuth("reset", true);
            return;
        }
        if (hasil.session) {
            await mulaiSesi(hasil.session.user);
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
    Object.keys(snapshotData).forEach(kunci => { snapshotData[kunci] = []; });
    appContainer.hidden = true;
    loginScreen.hidden = false;
    document.getElementById("login-form").reset();
    document.getElementById("patient-signup-form").reset();
    document.getElementById("patient-signup-form").hidden = true;
    document.getElementById("login-form").hidden = false;
    document.getElementById("login-status").hidden = true;
    loginError.hidden = true;
    aturHalamanAuth();
}

document.getElementById("logout-btn").addEventListener("click", function () {
    keluarSesi();
});

document.getElementById("show-patient-signup").addEventListener("click", function () {
    loginError.hidden = true;
    loginStatus.hidden = true;
    document.getElementById("signup-error").hidden = true;
    gantiFormAuth("signup", false);
});

document.getElementById("back-to-login").addEventListener("click", function () {
    patientSignupForm.reset();
    document.getElementById("signup-error").hidden = true;
    gantiFormAuth("login", false);
});

document.getElementById("back-from-password-reset").addEventListener("click", async function() {
    const error = document.getElementById("password-reset-error");
    error.hidden = true;
    this.disabled = true;
    try {
        if (supabaseClient) {
            const hasilKeluar = await supabaseClient.auth.signOut();
            if (hasilKeluar.error) {
                throw hasilKeluar.error;
            }
        }
        sedangPulihkanKataSandi = false;
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        passwordResetForm.reset();
        gantiFormAuth("login", false);
    } catch (kesalahan) {
        error.textContent = "Sesi pemulihan belum dapat ditutup: " + pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        this.disabled = false;
    }
});

passwordResetForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const error = document.getElementById("password-reset-error");
    const sandi = document.getElementById("reset-password").value;
    const konfirmasi = document.getElementById("reset-password-confirm").value;
    error.hidden = true;

    if (sandi.length < 8 || sandi !== konfirmasi) {
        error.textContent = sandi !== konfirmasi
            ? "Kata sandi dan konfirmasi kata sandi tidak sama."
            : "Kata sandi harus memiliki minimal 8 karakter.";
        error.hidden = false;
        return;
    }
    if (!supabaseClient) {
        error.textContent = "Konfigurasi Supabase atau library Supabase belum tersedia.";
        error.hidden = false;
        return;
    }

    const tombolSimpan = this.querySelector('button[type="submit"]');
    tombolSimpan.disabled = true;
    tombolSimpan.setAttribute("aria-busy", "true");
    try {
        cekHasilSupabase(await supabaseClient.auth.updateUser({ password: sandi }));
        sedangPulihkanKataSandi = false;
        const hasilKeluar = await supabaseClient.auth.signOut();
        if (hasilKeluar.error) {
            error.textContent = "Kata sandi berhasil diperbarui, tetapi sesi pemulihan belum dapat ditutup. Muat ulang halaman sebelum masuk.";
            error.hidden = false;
            return;
        }
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        this.reset();
        gantiFormAuth("login", false);
        loginStatus.textContent = "Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.";
        loginStatus.hidden = false;
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        tombolSimpan.disabled = false;
        tombolSimpan.setAttribute("aria-busy", "false");
    }
});

document.getElementById("patient-signup-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const error = document.getElementById("signup-error");
    error.hidden = true;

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
    if (sandi.length < 8 || sandi !== konfirmasi) {
        error.textContent = sandi !== konfirmasi
            ? "Sandi dan konfirmasi sandi tidak sama."
            : "Sandi harus memiliki minimal 8 karakter.";
        error.hidden = false;
        return;
    }

    const tombolDaftar = this.querySelector('button[type="submit"]');
    tombolDaftar.disabled = true;
    tombolDaftar.setAttribute("aria-busy", "true");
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
            gantiFormAuth("login", false);
            loginStatus.textContent =
                "Pendaftaran berhasil. Konfirmasi email Anda, lalu masuk dengan akun tersebut.";
            loginStatus.hidden = false;
        }
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        tombolDaftar.disabled = false;
        tombolDaftar.setAttribute("aria-busy", "false");
    }
});

function tampilkanAkunDokter() {
    const tabel = document.getElementById("tabel-akun-dokter");
    if (!tabel) {
        return;
    }

    if (akunDokter.length === 0) {
        tabel.innerHTML = '<tr><td colspan="2">Belum ada akun dengan peran dokter. Periksa peran profil di Supabase.</td></tr>';
        return;
    }

    tabel.innerHTML = akunDokter.map(item => `
        <tr>
            <td>${escapeHTML(item.nama || item.email)}</td>
            <td>${escapeHTML(item.email)}</td>
        </tr>
    `).join("");
}

function halamanDiizinkan(halaman) {
    return sesiAktif && halamanPeran[sesiAktif.role].includes(halaman);
}

function aturTampilanPeran() {
    menuButtons.forEach(button => {
        button.hidden = !halamanDiizinkan(button.dataset.page);
    });

    document.getElementById("aksi-heading-pasien").hidden = !bolehKelola("pasien");
    document.getElementById("aksi-heading-kunjungan").hidden = !bolehKelola("kunjungan");
    document.getElementById("aksi-heading-soap").hidden = !bolehKelola("soap");
    document.getElementById("aksi-heading-resep").hidden = !bolehKelola("resep");

    document.getElementById("panel-form-pasien").hidden =
        !["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-form-kunjungan").hidden =
        !["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-form-soap").hidden =
        sesiAktif.role !== "dokter";
    document.getElementById("panel-form-triage").hidden =
        !["perawat","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-form-resep").hidden =
        sesiAktif.role !== "dokter";
    document.getElementById("panel-form-diagnosis").hidden =
        !["dokter","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-form-obat").hidden =
        !["apoteker","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-info-sistem").hidden =
        !["petugas","petugas_pendaftaran","administrator","kepala_klinik"].includes(sesiAktif.role);
    document.getElementById("panel-alur").hidden =
        !["petugas","petugas_pendaftaran","administrator","kepala_klinik"].includes(sesiAktif.role);
    document.getElementById("stat-pemeriksaan").hidden =
        ["petugas","petugas_pendaftaran","apoteker"].includes(sesiAktif.role);
    document.getElementById("stat-resep").hidden =
        ["petugas","petugas_pendaftaran"].includes(sesiAktif.role);
    const judulDashboard = document.getElementById("dashboard-title");
    const deskripsiDashboard = document.getElementById("dashboard-description");
    if (sesiAktif.role === "pasien") {
        judulDashboard.textContent = "Halo, " + sesiAktif.nama;
        deskripsiDashboard.textContent = "Pantau kunjungan, catatan pemeriksaan, dan resep yang tercatat untuk akun Anda.";
        document.querySelector("#pasien .section-heading p").textContent =
            "Informasi profil Anda yang terdaftar di klinik.";
        document.querySelector("#kunjungan .section-heading p").textContent =
            "Riwayat kunjungan rawat jalan Anda.";
        document.querySelector("#pemeriksaan .section-heading p").textContent =
            "Lihat catatan keluhan, hasil pemeriksaan, diagnosis, dan rencana tindakan Anda.";
        document.querySelector("#resep .section-heading p").textContent =
            "Lihat resep obat yang tercatat untuk akun Anda.";
    } else if (["dokter","perawat","apoteker"].includes(sesiAktif.role)) {
        judulDashboard.textContent = "Dashboard Dokter";
        deskripsiDashboard.textContent = "Tinjau kunjungan pasien, dokumentasikan pemeriksaan, dan kelola resep.";
        document.querySelector("#pasien .section-heading p").textContent =
            "Informasi pasien untuk mendukung pelayanan klinis.";
        document.querySelector("#kunjungan .section-heading p").textContent =
            "Daftar kunjungan pasien yang perlu ditinjau.";
    } else {
        judulDashboard.textContent = "Dashboard Petugas";
        deskripsiDashboard.textContent = "Kelola pendaftaran pasien, pencatatan kunjungan, dan administrasi layanan klinik.";
        document.querySelector("#pasien .section-heading p").textContent =
            "Kelola identitas dan informasi dasar seluruh pasien klinik.";
        document.querySelector("#kunjungan .section-heading p").textContent =
            "Dokumentasikan kunjungan pasien dan pantau status pelayanannya.";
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
    pages.forEach(page => page.classList.remove("active"));

    document.querySelector(`.nav-link[data-page="${halaman}"]`).classList.add("active");
    document.getElementById(halaman).classList.add("active");
    document.getElementById("page-title").textContent = namaHalaman[halaman];
    tampilkanSemuaData();
    tutupMenuMobile();
}

document.getElementById("dashboard-role-panel").addEventListener("click", function (event) {
    const tombol = event.target.closest("button[data-go-page]");
    if (tombol) {
        bukaHalaman(tombol.dataset.goPage);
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
    if (!sesiAktif) {
        return false;
    }
    if (jenis === "kunjungan") {
        return ["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role);
    }
    if (jenis === "pasien") {
        return ["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role);
    }
    if (jenis === "soap") {
        return sesiAktif.role === "dokter";
    }
    if (jenis === "resep") {
        return sesiAktif.role === "dokter";
    }
    if (jenis === "diagnosis") {
        return ["dokter","administrator"].includes(sesiAktif.role);
    }
    return ["dokter","perawat","administrator","apoteker"].includes(sesiAktif.role);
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
    mulaiEdit("soap", id);
    document.getElementById("form-soap").scrollIntoView({ behavior: "smooth" });
});

pasangAksiTabel("tabel-resep", "resep", function (id) {
    const data = resep.find(item => item.id === id);
    if (!data) return;

    bukaHalaman("resep");
    document.getElementById("kunjungan-resep").value = data.kunjunganId || "";
    document.getElementById("nama-obat").value = data.namaObat;
    document.getElementById("dosis").value = data.dosis;
    document.getElementById("jumlah-obat").value = data.jumlah;
    mulaiEdit("resep", id);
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

    ["kunjungan-soap", "kunjungan-resep"].forEach(id => {
        const select = document.getElementById(id);
        select.innerHTML = '<option value="">Pilih kunjungan yang ditugaskan kepada Anda</option>';
        dataUntukSesi(kunjungan).forEach(item => {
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
    });

    const pilihanTriase = document.getElementById("kunjungan-triage");
    if (pilihanTriase) {
        pilihanTriase.innerHTML = '<option value="">Pilih kunjungan antrean</option>';
        dataUntukSesi(kunjungan)
            .filter(item => !["Selesai","Batal"].includes(item.statusAntrean))
            .forEach(item => {
                const dataPasien = pasien.find(p => p.id === Number(item.pasienId));
                if (!dataPasien) return;
                pilihanTriase.innerHTML += `<option value="${Number(item.id)}">${escapeHTML(item.noKunjungan)} - ${escapeHTML(dataPasien.nama)}</option>`;
            });
        if (pilihanTriase.options.length === 1) {
            pilihanTriase.innerHTML += '<option value="" disabled>Belum ada antrean aktif</option>';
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
        const bolehUbahStatus = ["administrator","petugas_pendaftaran","petugas","perawat","dokter"].includes(sesiAktif.role);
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
                        aria-label="Status antrean ${escapeHTML(k.noKunjungan)}" ${bolehUbahStatus ? "" : "disabled"}>
                        ${["Menunggu","Dipanggil","Sedang Dilayani","Selesai","Batal"].map(nilai =>
                            `<option value="${nilai}" ${statusAntrean === nilai ? "selected" : ""}>${nilai}</option>`
                        ).join("")}
                    </select>
                </td>
                ${kolomAksi(k.id, "kunjungan")}
            </tr>
        `;
    });
}

document.getElementById("tabel-kunjungan").addEventListener("change", async function(event) {
    const pilihanStatus = event.target.closest("select.visit-queue-status");
    if (!pilihanStatus || !bolehKelola("kunjungan") &&
        !["perawat","dokter"].includes(sesiAktif.role)) {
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
    if (!["perawat","administrator"].includes(sesiAktif.role)) return;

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
    if (!dataKunjungan || (sesiAktif.role === "dokter" && dataKunjungan.dokterId !== sesiAktif.id)) {
        alert("Pilih kunjungan yang ditugaskan kepada akun dokter Anda.");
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
        ["Selesai","Batal"].includes(dataKunjungan.statusAntrean)) {
        alert("Pilih kunjungan yang ditugaskan kepada akun dokter Anda.");
        return;
    }

    const pasienId = Number(dataKunjungan.pasienId);
    const dataPasien = pasien.find(p => p.id === pasienId);

    if (!dataPasien) {
        alert("Pilih pasien terlebih dahulu untuk melanjutkan.");
        return;
    }

    const dataResep = {
        kunjunganId: kunjunganId,
        pasienId: pasienId,
        namaPasien: dataPasien.nama,
        namaObat: document.getElementById("nama-obat").value.trim(),
        dosis: document.getElementById("dosis").value.trim(),
        jumlah: Number(document.getElementById("jumlah-obat").value)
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
                <td colspan="${bolehKelola("resep") ? 6 : 5}">Belum ada resep obat yang tercatat.</td>
            </tr>
        `;
        return;
    }

    dataTampil.forEach(r => {

        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(r.namaPasien)}</td>
                <td>${escapeHTML(r.namaObat)}</td>
                <td>${escapeHTML(r.dosis)}</td>
                <td>${r.jumlah}</td>
                <td>${escapeHTML(r.statusResep || "Menunggu")}</td>
                ${kolomAksi(r.id, "resep")}
            </tr>
        `;
    });
}

function tampilkanDiagnosis() {
    const tabel = document.getElementById("tabel-diagnosis");
    if (!tabel) return;
    const kata = document.getElementById("cari-diagnosis")?.value.toLowerCase().trim() || "";
    const data = diagnoses.filter(item =>
        !kata ||
        String(item.kode_icd10).toLowerCase().includes(kata) ||
        String(item.nama_diagnosis).toLowerCase().includes(kata)
    );
    tabel.innerHTML = data.length ? data.map(item => {
        const kunjunganData = kunjungan.find(k => k.id === Number(item.kunjungan_id));
        const pasienData = pasien.find(p => p.id === Number(item.pasien_id));
        return `<tr>
            <td>${escapeHTML(pasienData?.nama || kunjunganData?.namaPasien || "-")}</td>
            <td>${escapeHTML(item.kode_icd10)}</td>
            <td>${escapeHTML(item.nama_diagnosis)}</td>
            <td>${escapeHTML(item.kategori)}</td>
            <td>${escapeHTML(kunjunganData?.noKunjungan || "-")}</td>
        </tr>`;
    }).join("") : '<tr><td colspan="5">Belum ada diagnosis ICD-10.</td></tr>';
}

function isiPilihanDiagnosis() {
    const select = document.getElementById("kunjungan-diagnosis");
    if (!select) return;
    select.innerHTML = '<option value="">Pilih kunjungan</option>';
    dataUntukSesi(kunjungan).forEach(item => {
        select.innerHTML += `<option value="${item.id}">${escapeHTML(item.noKunjungan)} - ${escapeHTML(item.namaPasien)} (${escapeHTML(item.tanggal)})</option>`;
    });
}

document.getElementById("form-diagnosis")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!["dokter","administrator"].includes(sesiAktif?.role)) return;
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
    try {
        const data = cekHasilSupabase(await supabaseClient.from("diagnoses").insert(payload).select().single());
        diagnoses.unshift(data);
        this.reset();
        tampilkanDiagnosis();
        alert("Diagnosis berhasil disimpan.");
    } catch (kesalahan) {
        alert("Diagnosis gagal disimpan: " + (kesalahan.message || "Periksa tabel Supabase."));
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
        String(item.nama_obat).toLowerCase().includes(kata)
    );
    tabel.innerHTML = data.length ? data.map(item => {
        const expired = item.tanggal_kedaluwarsa ? new Date(item.tanggal_kedaluwarsa + "T00:00:00") : null;
        const kedaluwarsa = expired && expired < new Date();
        const menipis = Number(item.stok) <= Number(item.stok_minimum);
        return `<tr>
            <td>${escapeHTML(item.kode_obat)}</td>
            <td>${escapeHTML(item.nama_obat)}</td>
            <td>${escapeHTML(item.satuan)}</td>
            <td>${Number(item.stok)}</td>
            <td>${escapeHTML(item.tanggal_kedaluwarsa || "-")}</td>
            <td>${kedaluwarsa ? "Kedaluwarsa" : menipis ? "Stok menipis" : "Aman"}</td>
        </tr>`;
    }).join("") : '<tr><td colspan="6">Belum ada data obat.</td></tr>';
}

document.getElementById("form-obat")?.addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!["apoteker","administrator"].includes(sesiAktif?.role)) return;
    const payload = {
        kode_obat: document.getElementById("kode-obat").value.trim().toUpperCase(),
        nama_obat: document.getElementById("nama-medicine").value.trim(),
        satuan: document.getElementById("satuan-obat").value.trim(),
        stok: Number(document.getElementById("stok-obat").value),
        stok_minimum: Number(document.getElementById("stok-minimum").value),
        tanggal_kedaluwarsa: document.getElementById("expired-obat").value || null
    };
    try {
        const data = cekHasilSupabase(await supabaseClient.from("medicines").insert(payload).select().single());
        medicines.unshift(data);
        this.reset();
        tampilkanObat();
        alert("Data obat berhasil disimpan.");
    } catch (kesalahan) {
        alert("Data obat gagal disimpan: " + (kesalahan.message || "Periksa tabel Supabase."));
    }
});

document.getElementById("cari-obat")?.addEventListener("input", tampilkanObat);

// =====================================
// DASHBOARD
// =====================================

function tampilkanDashboard() {
    if (!sesiAktif) {
        return;
    }

    const pasienTampil = dataUntukSesi(pasien);
    const kunjunganTampil = dataUntukSesi(kunjungan);
    const pemeriksaanTampil = dataUntukSesi(pemeriksaan);
    const resepTampil = dataUntukSesi(resep);
    const pasienRole = sesiAktif.role === "pasien";
    const kunjunganTerdaftar = kunjunganTampil.filter(item => item.status === "Terdaftar");

    document.getElementById("label-total-pasien").textContent =
        pasienRole ? "Profil Saya" : "Total Pasien";
    document.getElementById("label-total-kunjungan").textContent =
        pasienRole ? "Kunjungan Saya" : (["dokter","perawat"].includes(sesiAktif.role) ? "Menunggu Pemeriksaan" : "Total Kunjungan");
    document.getElementById("label-total-pemeriksaan").textContent =
        pasienRole ? "Pemeriksaan Saya" : "Total Pemeriksaan";
    document.getElementById("label-total-resep").textContent =
        pasienRole ? "Resep Saya" : "Total Resep";
    document.getElementById("detail-total-pasien").textContent =
        pasienRole ? "Profil yang terdaftar" : "Pasien klinik";
    document.getElementById("detail-total-kunjungan").textContent =
        pasienRole ? "Kunjungan tercatat" : (["dokter","perawat"].includes(sesiAktif.role) ? "Perlu ditinjau" : "Kunjungan tercatat");
    document.getElementById("detail-total-pemeriksaan").textContent =
        pasienRole ? "Catatan pada rekam medis" : "Catatan terdokumentasi";
    document.getElementById("detail-total-resep").textContent =
        pasienRole ? "Resep pada rekam medis" : "Resep tercatat";

    document.getElementById("total-pasien").textContent = pasienTampil.length;
    document.getElementById("total-kunjungan").textContent =
        ["dokter","perawat"].includes(sesiAktif.role) ? kunjunganTerdaftar.length : kunjunganTampil.length;
    document.getElementById("total-pemeriksaan").textContent = pemeriksaanTampil.length;
    document.getElementById("total-resep").textContent = resepTampil.length;

    const panel = document.getElementById("dashboard-role-panel");
    if (pasienRole) {
        const profil = pasienTampil[0];
        const kunjunganTerbaru = kunjunganTampil.slice().sort((a, b) =>
            String(b.tanggal).localeCompare(String(a.tanggal))
        )[0];
        const pemeriksaanTerbaru = pemeriksaanTampil[pemeriksaanTampil.length - 1];
        const resepTerbaru = resepTampil[resepTampil.length - 1];
        panel.innerHTML = `
            <h3>Ringkasan Rekam Medis Saya</h3>
            <p>Nomor rekam medis: <strong>${escapeHTML(profil.noRM)}</strong></p>
            <p>Kunjungan terbaru: <strong>${kunjunganTerbaru ? escapeHTML(kunjunganTerbaru.tanggal) : "Belum ada kunjungan"}</strong></p>
            <p>Diagnosis terakhir: <strong>${pemeriksaanTerbaru ? escapeHTML(pemeriksaanTerbaru.assessment) : "Belum ada catatan pemeriksaan"}</strong></p>
            <p>Resep terbaru: <strong>${resepTerbaru ? escapeHTML(resepTerbaru.namaObat) : "Belum ada resep"}</strong></p>
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="kunjungan">Lihat Kunjungan</button>
                <button type="button" class="btn-secondary" data-go-page="pemeriksaan">Lihat Pemeriksaan</button>
                <button type="button" class="btn-secondary" data-go-page="resep">Lihat Resep</button>
            </div>
        `;
    } else if (["dokter","perawat","apoteker"].includes(sesiAktif.role)) {
        const antrean = kunjunganTerdaftar.slice(0, 5);
        panel.innerHTML = `
            <h3>Antrean Kunjungan</h3>
            ${antrean.length ? `
                <ul class="dashboard-list">
                    ${antrean.map(item => `<li><strong>${escapeHTML(item.namaPasien)}</strong><span>${escapeHTML(item.tanggal)}</span></li>`).join("")}
                </ul>
            ` : "<p>Tidak ada kunjungan yang menunggu pemeriksaan.</p>"}
            <div class="dashboard-links">
                <button type="button" class="btn-primary" data-go-page="kunjungan">Buka Kunjungan</button>
                <button type="button" class="btn-secondary" data-go-page="pemeriksaan">Catat Pemeriksaan</button>
            </div>
        `;
    } else {
        panel.innerHTML = `
            <h3>Ringkasan Operasional</h3>
            <p>${pasienTampil.length} pasien terdaftar dan ${kunjunganTerdaftar.length} kunjungan menunggu proses layanan.</p>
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

function tampilkanLaporan() {
    const laporan = document.getElementById("isi-laporan");
    const statusKunjungan = kunjungan.reduce((rekap, item) => {
        const status = String(item.status || "Belum ditentukan").trim() || "Belum ditentukan";
        rekap[status] = (rekap[status] || 0) + 1;
        return rekap;
    }, {});
    const jumlahKunjungan = kunjungan.length;
    const formatJumlah = jumlah => new Intl.NumberFormat("id-ID").format(jumlah);
    const tanggalTerbit = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());

    document.getElementById("report-date").textContent = tanggalTerbit;
    document.getElementById("report-author").textContent =
        sesiAktif ? sesiAktif.nama : "Petugas NEXMEDA";

    const indikator = [
        { label: "Pasien terdaftar", jumlah: pasien.length, detail: "Total data pasien" },
        { label: "Kunjungan", jumlah: jumlahKunjungan, detail: "Seluruh status layanan" }
    ];

    laporan.innerHTML = indikator.map(item => `
        <div class="report-metric">
            <span>${escapeHTML(item.label)}</span>
            <strong>${formatJumlah(item.jumlah)}</strong>
            <small>${escapeHTML(item.detail)}</small>
        </div>
    `).join("");

    const tabelStatus = document.getElementById("report-visit-status");
    const daftarStatus = Object.entries(statusKunjungan)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"));

    if (daftarStatus.length === 0) {
        tabelStatus.innerHTML = `
            <tr>
                <td colspan="3" class="report-empty">Belum ada data kunjungan.</td>
            </tr>
        `;
        return;
    }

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
    tampilkanTriage();
    tampilkanDashboard();
    tampilkanLaporan();
    tampilkanAkunDokter();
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
