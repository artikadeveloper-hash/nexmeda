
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
let akunDokter = [];
const konfigurasiSupabase = window.NEXMEDA_SUPABASE_CONFIG;
const supabaseClient = window.supabase && konfigurasiSupabase
    ? window.supabase.createClient(konfigurasiSupabase.url, konfigurasiSupabase.publishableKey)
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
            no_bpjs: item.noBpjs || null,
            jenis_pembayaran: item.jenisPembayaran || "Umum",
            no_telepon: item.noTelepon || null
        }),
        dariBaris: item => ({
            id: Number(item.id),
            noRM: item.no_rm,
            nama: item.nama,
            nik: item.nik,
            tanggalLahir: item.tanggal_lahir,
            jenisKelamin: item.jenis_kelamin,
            alamat: item.alamat,
            noBpjs: item.no_bpjs || "",
            jenisPembayaran: item.jenis_pembayaran || "Umum",
            noTelepon: item.no_telepon || ""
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
            status: item.status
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
            statusAntrean: item.status_antrean || "Menunggu",
            status: item.status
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
            pemeriksa_id: item.pemeriksaId || null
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
            pemeriksaId: item.pemeriksa_id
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
        return;
    }

    const peran = sesiAktif.role;
    const dataSaatSimpan = {
        pasien: JSON.parse(JSON.stringify(pasien)),
        kunjungan: JSON.parse(JSON.stringify(kunjungan)),
        pemeriksaan: JSON.parse(JSON.stringify(pemeriksaan)),
        resep: JSON.parse(JSON.stringify(resep))
    };
    antreanSimpan = antreanSimpan.then(async function () {
        const daftar = [
            { kunci: "pasien", data: dataSaatSimpan.pasien, bolehSimpan: ["petugas","petugas_pendaftaran","administrator"].includes(peran) },
            { kunci: "kunjungan", data: dataSaatSimpan.kunjungan, bolehSimpan: ["petugas","petugas_pendaftaran","administrator","perawat"].includes(peran) },
            { kunci: "pemeriksaan", data: dataSaatSimpan.pemeriksaan, bolehSimpan: ["dokter","perawat","administrator"].includes(peran) },
            { kunci: "resep", data: dataSaatSimpan.resep, bolehSimpan: ["dokter","apoteker","administrator"].includes(peran) }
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
    }).catch(function (kesalahan) {
        console.error("Gagal menyimpan data ke Supabase:", kesalahan);
        alert("Data gagal disimpan ke Supabase. Periksa koneksi dan izin akun, lalu coba lagi.\n\n" +
            (kesalahan.message || "Kesalahan tidak diketahui."));
    });

    return antreanSimpan;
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
        { nama: "audit_logs", assign: data => { auditLogs = data; } }
    ]) {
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

    if (["petugas","petugas_pendaftaran","administrator"].includes(sesiAktif.role)) {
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
    document.getElementById("login-form").hidden = false;
    document.getElementById("patient-signup-form").hidden = true;
}

function tampilkanLoginError(pesan) {
    loginError.textContent = pesan;
    loginError.hidden = false;
}

document.getElementById("login-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    loginError.hidden = true;
    document.getElementById("login-status").hidden = true;

    if (!supabaseClient) {
        tampilkanLoginError("Konfigurasi Supabase atau library Supabase belum tersedia.");
        return;
    }

    const email = loginEmail.value.trim().toLowerCase();
    const password = loginPassword.value;
    const tombolMasuk = this.querySelector('button[type="submit"]');
    tombolMasuk.disabled = true;
    try {
        const hasil = cekHasilSupabase(await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        }));
        await mulaiSesi(hasil.user);
    } catch (kesalahan) {
        tampilkanLoginError(pesanKesalahanAuth(kesalahan));
    } finally {
        tombolMasuk.disabled = false;
    }
});

async function mulaiSesi(user) {
    const profil = cekHasilSupabase(await supabaseClient
        .from("profiles")
        .select("id,email,nama,role,patient_id")
        .eq("id", user.id)
        .single());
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

    loginScreen.hidden = true;
    appContainer.hidden = false;
    document.getElementById("profile-name").textContent = sesiAktif.nama;
    document.getElementById("profile-role").textContent = namaPeran[sesiAktif.role];
    aturTampilanPeran();
    bukaHalaman("dashboard");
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
    akunDokter = [];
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
    document.getElementById("login-form").hidden = true;
    document.getElementById("patient-signup-form").hidden = false;
});

document.getElementById("back-to-login").addEventListener("click", function () {
    document.getElementById("patient-signup-form").reset();
    document.getElementById("patient-signup-form").hidden = true;
    document.getElementById("login-form").hidden = false;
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
            this.hidden = true;
            document.getElementById("login-form").hidden = false;
            document.getElementById("login-status").textContent =
                "Pendaftaran berhasil. Konfirmasi email Anda, lalu masuk dengan akun tersebut.";
            document.getElementById("login-status").hidden = false;
        }
    } catch (kesalahan) {
        error.textContent = pesanKesalahanAuth(kesalahan);
        error.hidden = false;
    } finally {
        tombolDaftar.disabled = false;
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
        !["petugas","petugas_pendaftaran","administrator","perawat"].includes(sesiAktif.role);
    document.getElementById("panel-form-soap").hidden =
        !["dokter","perawat","administrator"].includes(sesiAktif.role);
    document.getElementById("panel-form-resep").hidden =
        !["dokter","administrator"].includes(sesiAktif.role);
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
    if (jenis === "pasien" || jenis === "kunjungan") {
        return ["petugas","petugas_pendaftaran","administrator","perawat"].includes(sesiAktif.role);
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
    document.getElementById("status-kunjungan").value = data.status || "Antre";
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
    document.getElementById("berat-badan").value = data.beratBadan || "";
    document.getElementById("tinggi-badan").value = data.tinggiBadan || "";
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

document.getElementById("form-pasien").addEventListener("submit", function(e) {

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

    if (sedangEdit.pasien !== null) {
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
        batalEdit("pasien");
        alert("Data pasien berhasil diperbarui.");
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
        this.reset();
        alert("Data pasien berhasil disimpan. Nomor rekam medis telah dibuat.");
    }

    simpanData();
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
    dataUntukSesi(pasien).forEach(p => {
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
}

// =====================================
// PENDAFTARAN KUNJUNGAN
// =====================================

document.getElementById("form-kunjungan").addEventListener("submit", function(e) {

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
    const status = document.getElementById("status-kunjungan").value;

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

    if (sedangEdit.kunjungan !== null) {
        const dataKunjungan = kunjungan.find(item => item.id === sedangEdit.kunjungan);
        if (!dataKunjungan) {
            alert("Catatan kunjungan yang akan diperbarui tidak ditemukan.");
            batalEdit("kunjungan");
            return;
        }
        dataKunjungan.pasienId = pasienId;
        dataKunjungan.dokterId = dokterId;
        dataKunjungan.namaPasien = data.nama;
        dataKunjungan.tanggal = tanggal;
        dataKunjungan.poliId = poliId;
        dataKunjungan.status = status;
        dataKunjungan.statusAntrean = status === "Antre" ? "Menunggu" : status === "Dilayani" ? "Sedang Dilayani" : status === "Selesai" ? "Selesai" : "Dibatalkan";
        batalEdit("kunjungan");
        alert("Catatan kunjungan berhasil diperbarui.");
    } else {
        const waktu = idBaru(kunjungan);
        kunjungan.push({
            id: waktu,
            noKunjungan: "KJ" + String(waktu).slice(-8),
            pasienId: pasienId,
            dokterId: dokterId,
            namaPasien: data.nama,
            tanggal: tanggal,
            poliId: poliId,
            nomorAntrean: kunjungan.filter(item => item.tanggal === tanggal && item.poliId === poliId).length + 1,
            statusAntrean: status === "Antre" ? "Menunggu" : status === "Dilayani" ? "Sedang Dilayani" : status === "Selesai" ? "Selesai" : "Dibatalkan",
            status: status
        });
        this.reset();
        alert("Kunjungan pasien berhasil dicatat.");
    }

    simpanData();
    tampilkanSemuaData();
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
            <tr>
                <td colspan="${bolehKelola("kunjungan") ? 6 : 5}">Belum ada kunjungan yang tercatat.</td>
            </tr>
        `;
        return;
    }

    dataTampil.forEach(k => {

        tabel.innerHTML += `
            <tr>
                <td>${escapeHTML(k.noKunjungan)}</td>
                <td>${escapeHTML(k.namaPasien)}</td>
                <td>${escapeHTML(namaDokterKunjungan(k.dokterId))}</td>
                <td>${escapeHTML(k.tanggal)}</td>
                <td>${escapeHTML(k.status)}</td>
                ${kolomAksi(k.id, "kunjungan")}
            </tr>
        `;
    });
}

function namaDokterKunjungan(dokterId) {
    if (["dokter","perawat","administrator"].includes(sesiAktif.role) && dokterId === sesiAktif.id) {
        return sesiAktif.nama;
    }
    const dokter = akunDokter.find(item => item.id === dokterId);
    return dokter ? dokter.nama : "Dokter ditugaskan";
}

// =====================================
// PEMERIKSAAN SOAP
// =====================================

document.getElementById("form-soap").addEventListener("submit", function(e) {

    e.preventDefault();
    if (!bolehKelola("soap")) {
        return;
    }

    const kunjunganId = Number(document.getElementById("kunjungan-soap").value);
    const dataKunjungan = kunjungan.find(item => item.id === kunjunganId);
    if (!dataKunjungan || dataKunjungan.dokterId !== sesiAktif.id) {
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
        pemeriksaId: sesiAktif.id
    };

    if (sedangEdit.soap !== null) {
        const pemeriksaanLama = pemeriksaan.find(item => item.id === sedangEdit.soap);
        if (!pemeriksaanLama) {
            alert("Catatan pemeriksaan yang akan diperbarui tidak ditemukan.");
            batalEdit("soap");
            return;
        }
        Object.assign(pemeriksaanLama, dataSOAP);
        batalEdit("soap");
        alert("Pemeriksaan SOAP berhasil diperbarui.");
    } else {
        pemeriksaan.push({
            id: idBaru(pemeriksaan),
            ...dataSOAP
        });
        this.reset();
        alert("Pemeriksaan SOAP berhasil disimpan ke rekam medis.");
    }

    if (["Terdaftar", "Antre"].includes(dataKunjungan.status)) {
        dataKunjungan.status = "Dilayani";
        dataKunjungan.statusAntrean = "Sedang Dilayani";
    }
    simpanData();
    tampilkanSemuaData();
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

document.getElementById("form-resep").addEventListener("submit", function(e) {

    e.preventDefault();
    if (!bolehKelola("resep")) {
        return;
    }

    const kunjunganId = Number(document.getElementById("kunjungan-resep").value);
    const dataKunjungan = kunjungan.find(item => item.id === kunjunganId);
    if (!dataKunjungan || dataKunjungan.dokterId !== sesiAktif.id) {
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

    if (sedangEdit.resep !== null) {
        const resepLama = resep.find(item => item.id === sedangEdit.resep);
        if (!resepLama) {
            alert("Catatan resep yang akan diperbarui tidak ditemukan.");
            batalEdit("resep");
            return;
        }
        Object.assign(resepLama, dataResep);
        batalEdit("resep");
        alert("Resep obat berhasil diperbarui.");
    } else {
        resep.push({ id: idBaru(resep), ...dataResep });
        this.reset();
        alert("Resep obat berhasil disimpan.");
    }

    simpanData();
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
