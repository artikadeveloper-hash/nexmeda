alter table public.medicines
  add column if not exists bentuk_sediaan text,
  add column if not exists kekuatan text,
  add column if not exists kelas_terapi text,
  add column if not exists fornas_fkptp boolean not null default false,
  add column if not exists restriksi_fornas text,
  add column if not exists fornas_version text;

grant insert (
  bentuk_sediaan, kekuatan, kelas_terapi, fornas_fkptp, restriksi_fornas
) on public.medicines to authenticated;
grant update (
  bentuk_sediaan, kekuatan, kelas_terapi, fornas_fkptp, restriksi_fornas
) on public.medicines to authenticated;

insert into public.medicines (
  kode_obat,
  nama_obat,
  satuan,
  stok,
  stok_minimum,
  bentuk_sediaan,
  kekuatan,
  kelas_terapi,
  fornas_fkptp,
  restriksi_fornas,
  fornas_version
) values
  (
    'FNS25-PARA-TAB-500',
    'Parasetamol',
    'tablet',
    0,
    10,
    'Tablet',
    '500 mg',
    'Analgesik non narkotik',
    true,
    null,
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-AMOX-TAB-500',
    'Amoksisilin',
    'tablet',
    0,
    10,
    'Tablet',
    '500 mg',
    'Antiinfeksi - antibakteri - beta laktam',
    true,
    null,
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-AMLO-TAB-5',
    'Amlodipin',
    'tablet',
    0,
    10,
    'Tablet',
    '5 mg',
    'Obat kardiovaskular - antihipertensi sistemik',
    true,
    'Catatan Fornas: pemberian obat antihipertensi harus mengikuti prinsip titrasi, dimulai dari dosis terkecil hingga tercapai respons tekanan darah terbaik.',
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-METF-TAB-500',
    'Metformin',
    'tablet',
    0,
    10,
    'Tablet',
    '500 mg',
    'Hormon dan obat endokrin - antidiabetes oral',
    true,
    null,
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-OMEP-KAP-20',
    'Omeprazol',
    'kapsul',
    0,
    10,
    'Kapsul',
    '20 mg',
    'Obat saluran cerna - antasida dan antiulkus',
    true,
    'Fornas mencantumkan penggunaan jangka pendek untuk tukak lambung, tukak duodenum, dan refluks esofagitis; lihat dokumen resmi untuk ketentuan lengkap.',
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-ZINC-TD-20',
    'Zinc',
    'tablet',
    0,
    10,
    'Tablet dispersible',
    '20 mg',
    'Obat saluran cerna - obat untuk diare',
    true,
    'Fornas mencantumkan pemberian bersama oralit; verifikasi ketentuan lengkap pada dokumen resmi.',
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-SALB-MDI-100',
    'Salbutamol',
    'inhaler',
    0,
    10,
    'Metered dose inhaler/aerosol',
    '100 mikrogram/dosis',
    'Obat saluran napas - antiasma',
    true,
    'Fornas membatasi indikasi pada serangan asma akut dan/atau bronkospasme yang menyertai PPOK atau SOPT.',
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-CETI-TAB-10',
    'Setirizin',
    'tablet',
    0,
    10,
    'Tablet',
    '10 mg',
    'Antialergi dan obat untuk anafilaksis',
    true,
    null,
    'KMK HK.01.07/MENKES/1199/2025'
  ),
  (
    'FNS25-IBUP-TAB-200',
    'Ibuprofen',
    'tablet',
    0,
    10,
    'Tablet',
    '200 mg',
    'Analgesik non narkotik',
    true,
    null,
    'KMK HK.01.07/MENKES/1199/2025'
  )
on conflict (kode_obat) do nothing;
