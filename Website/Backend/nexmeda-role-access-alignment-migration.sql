-- Apply after nexmeda-clinic-management-report-migration.sql.
-- Aligns frontend role actions with the database authorization and visit workflow.
begin;

-- Visit writes must go through the validated registration/queue RPCs.
-- The patient-name trigger in supabase.sql continues to synchronize name snapshots.
revoke insert, update on public.visits from authenticated;

create or replace function public.update_visit_queue_status(
  p_visit_id bigint,
  p_status text
)
returns public.visits
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_visit public.visits%rowtype;
  v_visit_status text;
  v_role text := public.current_user_role();
begin
  if v_role is null or v_role not in ('petugas_pendaftaran','perawat','dokter') then
    raise exception 'Role ini tidak dapat mengubah status antrean.';
  end if;
  if p_status is null or p_status not in ('Menunggu','Dipanggil','Sedang Dilayani','Selesai','Batal') then
    raise exception 'Status antrean tidak valid.';
  end if;

  select * into v_visit
  from public.visits
  where id = p_visit_id
  for update;
  if not found then raise exception 'Kunjungan tidak ditemukan.'; end if;
  if v_visit.status_antrean is null then
    raise exception 'Status antrean belum valid dan tidak dapat diubah.';
  end if;
  if v_visit.status_antrean in ('Selesai','Batal','Dibatalkan') then
    raise exception 'Kunjungan yang sudah selesai atau dibatalkan tidak dapat diubah.';
  end if;

  if v_role = 'petugas_pendaftaran'
     and (v_visit.status_antrean not in ('Menunggu','Dipanggil')
          or p_status not in ('Menunggu','Dipanggil','Batal')) then
    raise exception 'Petugas pendaftaran hanya dapat mengatur antrean yang belum dilayani atau membatalkannya.';
  end if;
  if v_role = 'perawat'
     and (
       v_visit.status_antrean not in ('Menunggu','Dipanggil','Sedang Dilayani')
       or p_status not in ('Dipanggil','Sedang Dilayani')
       or (v_visit.status_antrean = 'Sedang Dilayani' and p_status <> 'Sedang Dilayani')
     ) then
    raise exception 'Perawat hanya dapat memanggil atau memulai layanan pada antrean aktif.';
  end if;
  if v_role = 'dokter'
     and (
       v_visit.dokter_id is distinct from auth.uid()
       or v_visit.status_antrean not in ('Menunggu','Dipanggil','Sedang Dilayani')
       or p_status not in ('Sedang Dilayani','Selesai')
       or (p_status = 'Selesai' and v_visit.status_antrean <> 'Sedang Dilayani')
     ) then
    raise exception 'Dokter hanya dapat memulai atau menyelesaikan antrean yang ditugaskan kepadanya.';
  end if;
  if v_role = 'dokter' and p_status = 'Selesai'
     and not exists (
       select 1 from public.examinations e where e.kunjungan_id = p_visit_id
     ) then
    raise exception 'Catatan pemeriksaan SOAP harus disimpan sebelum kunjungan diselesaikan.';
  end if;

  v_visit_status := case p_status
    when 'Menunggu' then 'Antre'
    when 'Dipanggil' then 'Antre'
    when 'Sedang Dilayani' then 'Dilayani'
    when 'Selesai' then 'Selesai'
    when 'Batal' then 'Batal'
  end;
  update public.visits
  set status_antrean = p_status, status = v_visit_status
  where id = p_visit_id
  returning * into v_visit;
  return v_visit;
end;
$$;

create or replace function public.register_visit(
  p_patient_id bigint,
  p_doctor_id uuid,
  p_poli_id bigint,
  p_visit_date date,
  p_initial_complaint text default null
)
returns public.visits
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := public.current_user_role();
  v_patient public.patients%rowtype;
  v_poli public.polis%rowtype;
  v_queue_number integer;
  v_visit public.visits%rowtype;
begin
  if v_role is distinct from 'petugas_pendaftaran' then
    raise exception 'Hanya petugas pendaftaran aktif yang dapat mendaftarkan kunjungan.';
  end if;

  select * into v_patient
  from public.patients
  where id = p_patient_id and aktif
  for share;
  if not found then raise exception 'Pasien tidak ditemukan atau sudah nonaktif.'; end if;

  if not exists (
    select 1 from public.profiles d
    where d.id = p_doctor_id and d.role = 'dokter' and d.aktif
  ) then
    raise exception 'Dokter tidak valid atau sudah nonaktif.';
  end if;

  select * into v_poli
  from public.polis
  where id = p_poli_id and aktif;
  if not found then raise exception 'Poli tidak ditemukan atau sudah nonaktif.'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_visit_date::text || ':' || p_poli_id::text, 0)
  );
  select coalesce(max(v.nomor_antrean), 0) + 1 into v_queue_number
  from public.visits v
  where v.tanggal = p_visit_date and v.poli_id = p_poli_id;

  insert into public.visits (
    no_kunjungan, pasien_id, dokter_id, nama_pasien, tanggal,
    poli_id, nomor_antrean, status_antrean, status,
    keluhan_awal, jenis_pembayaran, waktu_pendaftaran
  ) values (
    'KJ-' || to_char(p_visit_date, 'YYYYMMDD') || '-' || v_poli.kode || '-' || lpad(v_queue_number::text, 4, '0'),
    v_patient.id, p_doctor_id, v_patient.nama, p_visit_date,
    p_poli_id, v_queue_number, 'Menunggu', 'Antre',
    nullif(trim(p_initial_complaint), ''), v_patient.jenis_pembayaran, now()
  )
  returning * into v_visit;

  return v_visit;
end;
$$;

create or replace function public.update_visit_registration(
  p_visit_id bigint,
  p_patient_id bigint,
  p_doctor_id uuid,
  p_poli_id bigint,
  p_visit_date date,
  p_initial_complaint text default null
)
returns public.visits
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := public.current_user_role();
  v_old_visit public.visits%rowtype;
  v_patient public.patients%rowtype;
  v_poli public.polis%rowtype;
  v_queue_number integer;
  v_no_kunjungan text;
  v_visit public.visits%rowtype;
begin
  if v_role is distinct from 'petugas_pendaftaran' then
    raise exception 'Hanya petugas pendaftaran aktif yang dapat mengubah data pendaftaran.';
  end if;

  select * into v_old_visit
  from public.visits
  where id = p_visit_id
  for update;
  if not found then raise exception 'Kunjungan tidak ditemukan.'; end if;
  if v_old_visit.status_antrean is null
     or v_old_visit.status_antrean not in ('Menunggu','Dipanggil') then
    raise exception 'Pendaftaran tidak dapat diubah setelah pelayanan dimulai atau dibatalkan.';
  end if;
  if exists (select 1 from public.examinations e where e.kunjungan_id = p_visit_id)
     or exists (select 1 from public.prescriptions r where r.kunjungan_id = p_visit_id)
     or exists (select 1 from public.diagnoses d where d.kunjungan_id = p_visit_id)
     or exists (select 1 from public.triage_records t where t.visit_id = p_visit_id) then
    raise exception 'Data pendaftaran dengan triase, diagnosis, pemeriksaan, atau resep tidak dapat diubah.';
  end if;

  select * into v_patient
  from public.patients
  where id = p_patient_id and aktif
  for share;
  if not found then raise exception 'Pasien tidak ditemukan atau sudah nonaktif.'; end if;
  if not exists (
    select 1 from public.profiles d
    where d.id = p_doctor_id and d.role = 'dokter' and d.aktif
  ) then
    raise exception 'Dokter tidak valid atau sudah nonaktif.';
  end if;
  select * into v_poli from public.polis where id = p_poli_id and aktif;
  if not found then raise exception 'Poli tidak ditemukan atau sudah nonaktif.'; end if;

  if v_old_visit.tanggal is distinct from p_visit_date
     or v_old_visit.poli_id is distinct from p_poli_id
     or v_old_visit.nomor_antrean is null then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(p_visit_date::text || ':' || p_poli_id::text, 0)
    );
    select coalesce(max(v.nomor_antrean), 0) + 1 into v_queue_number
    from public.visits v
    where v.tanggal = p_visit_date
      and v.poli_id = p_poli_id
      and v.id <> p_visit_id;
    v_no_kunjungan := 'KJ-' || to_char(p_visit_date, 'YYYYMMDD') || '-' ||
      v_poli.kode || '-' || lpad(v_queue_number::text, 4, '0');
  else
    v_queue_number := v_old_visit.nomor_antrean;
    v_no_kunjungan := v_old_visit.no_kunjungan;
  end if;

  update public.visits
  set no_kunjungan = v_no_kunjungan,
      pasien_id = v_patient.id,
      dokter_id = p_doctor_id,
      nama_pasien = v_patient.nama,
      tanggal = p_visit_date,
      poli_id = p_poli_id,
      nomor_antrean = v_queue_number,
      keluhan_awal = nullif(trim(p_initial_complaint), ''),
      jenis_pembayaran = v_patient.jenis_pembayaran
  where id = p_visit_id
  returning * into v_visit;

  return v_visit;
end;
$$;

drop policy if exists "examinations_insert_assigned_doctor" on public.examinations;
create policy "examinations_insert_assigned_doctor"
on public.examinations for insert to authenticated
with check (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = examinations.kunjungan_id
      and v.pasien_id = examinations.pasien_id
      and v.dokter_id = (select auth.uid())
      and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
);

drop policy if exists "prescriptions_insert_assigned_doctor" on public.prescriptions;
create policy "prescriptions_insert_assigned_doctor"
on public.prescriptions for insert to authenticated
with check (
  public.current_user_role() = 'dokter'
  and status = 'Menunggu'
  and exists (
    select 1 from public.visits v
    where v.id = prescriptions.kunjungan_id
      and v.pasien_id = prescriptions.pasien_id
      and v.dokter_id = (select auth.uid())
      and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
);

drop policy if exists "prescriptions_update_assigned_doctor" on public.prescriptions;
create policy "prescriptions_update_assigned_doctor"
on public.prescriptions for update to authenticated
using (
  public.current_user_role() = 'dokter'
  and status = 'Menunggu'
  and exists (
    select 1 from public.visits v
    where v.id = prescriptions.kunjungan_id
      and v.pasien_id = prescriptions.pasien_id
      and v.dokter_id = (select auth.uid())
      and v.status_antrean not in ('Batal','Dibatalkan')
  )
)
with check (
  public.current_user_role() = 'dokter'
  and status = 'Menunggu'
  and exists (
    select 1 from public.visits v
    where v.id = prescriptions.kunjungan_id
      and v.pasien_id = prescriptions.pasien_id
      and v.dokter_id = (select auth.uid())
      and v.status_antrean not in ('Batal','Dibatalkan')
  )
);

drop policy if exists "diagnoses_manage_assigned_doctor" on public.diagnoses;
drop policy if exists "diagnoses_insert_assigned_doctor" on public.diagnoses;
drop policy if exists "diagnoses_update_assigned_doctor" on public.diagnoses;
create policy "diagnoses_insert_assigned_doctor"
on public.diagnoses for insert to authenticated
with check (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = diagnoses.kunjungan_id
      and v.pasien_id = diagnoses.pasien_id
      and v.dokter_id = (select auth.uid())
      and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
);
create policy "diagnoses_update_assigned_doctor"
on public.diagnoses for update to authenticated
using (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = diagnoses.kunjungan_id
      and v.pasien_id = diagnoses.pasien_id
      and v.dokter_id = (select auth.uid())
  )
)
with check (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = diagnoses.kunjungan_id
      and v.pasien_id = diagnoses.pasien_id
      and v.dokter_id = (select auth.uid())
  )
);

create or replace function public.process_prescription(p_prescription_id bigint)
returns public.prescriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prescription public.prescriptions%rowtype;
begin
  if public.current_user_role() is distinct from 'apoteker' then
    raise exception 'Hanya apoteker aktif yang dapat memproses resep.';
  end if;
  select * into v_prescription
  from public.prescriptions
  where id = p_prescription_id
  for update;
  if not found then raise exception 'Resep tidak ditemukan.'; end if;
  if exists (
    select 1 from public.visits v
    where v.id = v_prescription.kunjungan_id
      and v.status_antrean in ('Batal','Dibatalkan')
  ) then
    raise exception 'Resep dari kunjungan batal tidak dapat diproses.';
  end if;
  if v_prescription.status = 'Diproses' then return v_prescription; end if;
  if v_prescription.status <> 'Menunggu' then
    raise exception 'Hanya resep yang menunggu dapat diproses.';
  end if;

  update public.prescriptions
  set status = 'Diproses'
  where id = p_prescription_id
  returning * into v_prescription;
  return v_prescription;
end;
$$;

create or replace function public.deliver_prescription(p_prescription_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prescription public.prescriptions%rowtype;
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if public.current_user_role() is distinct from 'apoteker' then
    raise exception 'Hanya apoteker aktif yang dapat menyerahkan obat.';
  end if;
  select * into v_prescription
  from public.prescriptions
  where id = p_prescription_id
  for update;
  if not found then raise exception 'Resep tidak ditemukan.'; end if;
  if v_prescription.status = 'Selesai' then return; end if;
  if v_prescription.status <> 'Diproses' then
    raise exception 'Resep harus diproses sebelum obat diserahkan.';
  end if;
  if exists (
    select 1 from public.visits v
    where v.id = v_prescription.kunjungan_id
      and v.status_antrean in ('Batal','Dibatalkan')
  ) then
    raise exception 'Resep dari kunjungan batal tidak dapat diserahkan.';
  end if;
  if v_prescription.obat_id is null then
    raise exception 'Resep belum terhubung dengan obat pada master obat.';
  end if;

  update public.medicines
  set stok = stok - v_prescription.jumlah
  where id = v_prescription.obat_id
    and stok >= v_prescription.jumlah
    and (tanggal_kedaluwarsa is null or tanggal_kedaluwarsa >= v_today);
  if not found then raise exception 'Stok tidak cukup atau obat sudah kedaluwarsa.'; end if;

  insert into public.medicine_stock_movements (
    medicine_id, user_id, jenis, jumlah, prescription_id, catatan
  ) values (
    v_prescription.obat_id, auth.uid(), 'Penyerahan Resep',
    v_prescription.jumlah, v_prescription.id, 'Penyerahan resep'
  );
  update public.prescriptions
  set status = 'Selesai', diserahkan_at = now(), diserahkan_by = auth.uid()
  where id = p_prescription_id;
end;
$$;

create or replace function public.adjust_medicine_stock(
  p_medicine_id bigint,
  p_jenis text,
  p_jumlah integer,
  p_catatan text default null
)
returns public.medicines
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_medicine public.medicines%rowtype;
  v_role text := public.current_user_role();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_role is distinct from 'apoteker' then
    raise exception 'Hanya apoteker aktif yang dapat mengubah stok obat.';
  end if;
  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'Jumlah mutasi harus lebih besar dari nol.';
  end if;
  if p_jenis is null or p_jenis not in ('Masuk','Keluar') then
    raise exception 'Jenis mutasi stok tidak valid.';
  end if;
  if length(coalesce(p_catatan, '')) > 300 then
    raise exception 'Catatan mutasi maksimal 300 karakter.';
  end if;

  select * into v_medicine
  from public.medicines
  where id = p_medicine_id
  for update;
  if not found then raise exception 'Obat tidak ditemukan.'; end if;
  if p_jenis = 'Masuk'
     and v_medicine.tanggal_kedaluwarsa is not null
     and v_medicine.tanggal_kedaluwarsa < v_today then
    raise exception 'Stok masuk tidak dapat dicatat untuk obat kedaluwarsa.';
  end if;

  if p_jenis = 'Masuk' then
    update public.medicines
    set stok = stok + p_jumlah
    where id = p_medicine_id
    returning * into v_medicine;
  else
    update public.medicines
    set stok = stok - p_jumlah
    where id = p_medicine_id and stok >= p_jumlah
    returning * into v_medicine;
    if not found then raise exception 'Stok obat tidak mencukupi.'; end if;
  end if;

  insert into public.medicine_stock_movements (
    medicine_id, user_id, jenis, jumlah, catatan
  ) values (
    p_medicine_id, auth.uid(), p_jenis, p_jumlah, nullif(trim(p_catatan), '')
  );
  return v_medicine;
end;
$$;

revoke execute on function public.register_visit(bigint, uuid, bigint, date, text) from public, anon;
revoke execute on function public.update_visit_registration(bigint, bigint, uuid, bigint, date, text) from public, anon;
revoke execute on function public.update_visit_queue_status(bigint, text) from public, anon;
revoke execute on function public.process_prescription(bigint) from public, anon;
revoke execute on function public.deliver_prescription(bigint) from public, anon;
revoke execute on function public.adjust_medicine_stock(bigint, text, integer, text) from public, anon;
grant execute on function public.register_visit(bigint, uuid, bigint, date, text) to authenticated;
grant execute on function public.update_visit_registration(bigint, bigint, uuid, bigint, date, text) to authenticated;
grant execute on function public.update_visit_queue_status(bigint, text) to authenticated;
grant execute on function public.process_prescription(bigint) to authenticated;
grant execute on function public.deliver_prescription(bigint) to authenticated;
grant execute on function public.adjust_medicine_stock(bigint, text, integer, text) to authenticated;

commit;
