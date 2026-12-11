-- Apply after nexmeda-workflow-migration.sql.
begin;

alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles
set role = 'petugas_pendaftaran'
where role = 'petugas';
alter table public.profiles add constraint profiles_role_check
  check (role in (
    'administrator','petugas_pendaftaran','perawat','dokter',
    'apoteker','billing','kepala_klinik','pasien'
  ));
alter table public.profiles
  add column if not exists aktif boolean not null default true;

with exact_medicine_matches as (
  select p.id as prescription_id, min(m.id) as medicine_id
  from public.prescriptions p
  join public.medicines m
    on lower(btrim(m.nama_obat)) = lower(btrim(p.nama_obat))
  where p.obat_id is null
    and p.status in ('Menunggu','Diproses')
  group by p.id
  having count(m.id) = 1
)
update public.prescriptions p
set obat_id = matches.medicine_id
from exact_medicine_matches matches
where p.id = matches.prescription_id;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.aktif
$$;

create or replace function public.admin_update_user_profile(
  p_actor_id uuid,
  p_target_id uuid,
  p_role text default null,
  p_active boolean default null,
  p_name text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_role text;
  v_old_active boolean;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role = 'administrator' and aktif
  ) then
    raise exception 'Aktor bukan administrator aktif.';
  end if;
  if p_actor_id = p_target_id then
    raise exception 'Administrator tidak dapat mengubah role atau status akunnya sendiri.';
  end if;
  if p_role is not null and p_role not in (
    'administrator','petugas_pendaftaran','perawat','dokter','apoteker','billing','kepala_klinik'
  ) then
    raise exception 'Role staf tidak valid.';
  end if;
  if p_name is not null and nullif(trim(p_name), '') is null then
    raise exception 'Nama tidak boleh kosong.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('nexmeda-admin-user-change', 0)
  );
  select role, aktif into v_old_role, v_old_active
  from public.profiles
  where id = p_target_id and patient_id is null
  for update;
  if not found then
    raise exception 'Akun staf tidak ditemukan atau terhubung sebagai pasien.';
  end if;

  if v_old_role = 'administrator' and v_old_active
     and (coalesce(p_role, v_old_role) <> 'administrator'
          or coalesce(p_active, v_old_active) = false)
     and (
       select count(*) from public.profiles
       where role = 'administrator' and aktif
     ) <= 1 then
    raise exception 'Tidak dapat menonaktifkan administrator aktif terakhir.';
  end if;

  update public.profiles
  set role = coalesce(p_role, role),
      aktif = coalesce(p_active, aktif),
      nama = coalesce(nullif(trim(p_name), ''), nama)
  where id = p_target_id;
end;
$$;

revoke execute on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;
revoke execute on function public.admin_update_user_profile(uuid, uuid, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.admin_update_user_profile(uuid, uuid, text, boolean, text)
  to service_role;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles','patients','visits','examinations','prescriptions',
        'diagnoses','medicines','polis','audit_logs','system_settings',
        'satusehat_logs','medicine_stock_movements','triage_records'
      )
  loop
    execute format(
      'drop policy if exists %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename
    );
  end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.visits enable row level security;
alter table public.examinations enable row level security;
alter table public.prescriptions enable row level security;
alter table public.diagnoses enable row level security;
alter table public.medicines enable row level security;
alter table public.polis enable row level security;
alter table public.audit_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.satusehat_logs enable row level security;
alter table public.medicine_stock_movements enable row level security;
alter table public.triage_records enable row level security;

revoke all on public.profiles, public.patients, public.visits,
  public.examinations, public.prescriptions, public.diagnoses,
  public.medicines, public.polis, public.audit_logs, public.system_settings,
  public.satusehat_logs, public.medicine_stock_movements, public.triage_records
  from public, anon, authenticated;

grant select on public.profiles, public.patients, public.visits,
  public.examinations, public.prescriptions, public.diagnoses,
  public.medicines, public.polis, public.audit_logs, public.system_settings,
  public.satusehat_logs, public.medicine_stock_movements, public.triage_records
  to authenticated;
grant insert, update on public.patients, public.visits,
  public.examinations, public.prescriptions, public.diagnoses,
  public.triage_records to authenticated;
grant insert, update, delete on public.polis, public.system_settings
  to authenticated;
grant insert (
  kode_obat, nama_obat, satuan, stok_minimum, tanggal_kedaluwarsa, kategori, harga
) on public.medicines to authenticated;
grant update (
  kode_obat, nama_obat, satuan, stok_minimum, tanggal_kedaluwarsa, kategori, harga
) on public.medicines to authenticated;
grant usage, select on sequence public.patients_id_seq,
  public.visits_id_seq, public.examinations_id_seq,
  public.prescriptions_id_seq, public.diagnoses_id_seq,
  public.medicines_id_seq, public.polis_id_seq, public.triage_records_id_seq
  to authenticated;

create policy "profiles_select_self_and_doctor_directory"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.current_user_role() = 'administrator'
  or (
    role = 'dokter'
    and aktif
    and public.current_user_role() in (
      'petugas_pendaftaran','perawat','dokter','apoteker'
    )
  )
);

create policy "patients_select_registration_or_care"
on public.patients for select to authenticated
using (
  public.current_user_role() = 'petugas_pendaftaran'
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = patients.id
  )
  or (
    public.current_user_role() = 'dokter'
    and exists (
      select 1 from public.visits v
      where v.pasien_id = patients.id and v.dokter_id = (select auth.uid())
    )
  )
  or (
    public.current_user_role() = 'perawat'
    and exists (
      select 1 from public.visits v
      where v.pasien_id = patients.id
        and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
    )
  )
);

create policy "patients_insert_registration"
on public.patients for insert to authenticated
with check (public.current_user_role() = 'petugas_pendaftaran');
create policy "patients_update_registration"
on public.patients for update to authenticated
using (public.current_user_role() = 'petugas_pendaftaran')
with check (public.current_user_role() = 'petugas_pendaftaran');

create policy "visits_select_role_scope"
on public.visits for select to authenticated
using (
  public.current_user_role() = 'petugas_pendaftaran'
  or (
    public.current_user_role() = 'perawat'
    and status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
  or (
    public.current_user_role() = 'dokter'
    and dokter_id = (select auth.uid())
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = visits.pasien_id
  )
);
create policy "visits_insert_registration"
on public.visits for insert to authenticated
with check (
  public.current_user_role() = 'petugas_pendaftaran'
  and exists (
    select 1 from public.profiles d
    where d.id = visits.dokter_id and d.role = 'dokter' and d.aktif
  )
  and exists (
    select 1 from public.polis po
    where po.id = visits.poli_id and po.aktif
  )
);
create policy "visits_update_registration"
on public.visits for update to authenticated
using (public.current_user_role() = 'petugas_pendaftaran')
with check (
  public.current_user_role() = 'petugas_pendaftaran'
  and exists (
    select 1 from public.profiles d
    where d.id = visits.dokter_id and d.role = 'dokter' and d.aktif
  )
);

create policy "examinations_select_doctor_or_patient"
on public.examinations for select to authenticated
using (
  (
    public.current_user_role() = 'dokter'
    and exists (
      select 1 from public.visits v
      where v.id = examinations.kunjungan_id
        and v.pasien_id = examinations.pasien_id
        and v.dokter_id = (select auth.uid())
    )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = examinations.pasien_id
  )
);
create policy "examinations_insert_assigned_doctor"
on public.examinations for insert to authenticated
with check (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = examinations.kunjungan_id
      and v.pasien_id = examinations.pasien_id
      and v.dokter_id = (select auth.uid())
  )
);
create policy "examinations_update_assigned_doctor"
on public.examinations for update to authenticated
using (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = examinations.kunjungan_id
      and v.pasien_id = examinations.pasien_id
      and v.dokter_id = (select auth.uid())
  )
)
with check (
  public.current_user_role() = 'dokter'
  and exists (
    select 1 from public.visits v
    where v.id = examinations.kunjungan_id
      and v.pasien_id = examinations.pasien_id
      and v.dokter_id = (select auth.uid())
  )
);

create policy "prescriptions_select_role_scope"
on public.prescriptions for select to authenticated
using (
  public.current_user_role() = 'apoteker'
  or (
    public.current_user_role() = 'dokter'
    and exists (
      select 1 from public.visits v
      where v.id = prescriptions.kunjungan_id
        and v.pasien_id = prescriptions.pasien_id
        and v.dokter_id = (select auth.uid())
    )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = prescriptions.pasien_id
  )
);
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
  )
);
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
  )
);

create policy "diagnoses_select_doctor_or_patient"
on public.diagnoses for select to authenticated
using (
  (
    public.current_user_role() = 'dokter'
    and exists (
      select 1 from public.visits v
      where v.id = diagnoses.kunjungan_id
        and v.pasien_id = diagnoses.pasien_id
        and v.dokter_id = (select auth.uid())
    )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = diagnoses.pasien_id
  )
);
create policy "diagnoses_manage_assigned_doctor"
on public.diagnoses for all to authenticated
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

create policy "medicines_select_pharmacy_and_prescribing_doctor"
on public.medicines for select to authenticated
using (public.current_user_role() in ('apoteker','dokter'));
create policy "medicines_manage_pharmacy"
on public.medicines for all to authenticated
using (public.current_user_role() = 'apoteker')
with check (public.current_user_role() = 'apoteker');

create policy "polis_select_staff"
on public.polis for select to authenticated
using (public.current_user_role() in (
  'administrator','petugas_pendaftaran','perawat','dokter','apoteker','kepala_klinik'
));
create policy "polis_manage_admin"
on public.polis for all to authenticated
using (public.current_user_role() = 'administrator')
with check (public.current_user_role() = 'administrator');

create policy "audit_logs_select_admin"
on public.audit_logs for select to authenticated
using (public.current_user_role() = 'administrator');
create policy "system_settings_admin"
on public.system_settings for all to authenticated
using (public.current_user_role() = 'administrator')
with check (public.current_user_role() = 'administrator');
create policy "satusehat_logs_admin"
on public.satusehat_logs for select to authenticated
using (public.current_user_role() = 'administrator');
create policy "stock_movements_select_pharmacy"
on public.medicine_stock_movements for select to authenticated
using (public.current_user_role() = 'apoteker');

create policy "triage_select_assigned_care"
on public.triage_records for select to authenticated
using (
  (
    public.current_user_role() = 'perawat'
    and (
      nurse_id = (select auth.uid())
      or exists (
        select 1 from public.visits v
        where v.id = triage_records.visit_id
          and v.pasien_id = triage_records.patient_id
          and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
      )
    )
  )
  or (
    public.current_user_role() = 'dokter'
    and exists (
      select 1 from public.visits v
      where v.id = triage_records.visit_id
        and v.pasien_id = triage_records.patient_id
        and v.dokter_id = (select auth.uid())
    )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.patient_id = triage_records.patient_id
  )
);
create policy "triage_insert_assigned_nurse"
on public.triage_records for insert to authenticated
with check (
  public.current_user_role() = 'perawat'
  and nurse_id = (select auth.uid())
  and exists (
    select 1 from public.visits v
    where v.id = triage_records.visit_id
      and v.pasien_id = triage_records.patient_id
      and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
);
create policy "triage_update_assigned_nurse"
on public.triage_records for update to authenticated
using (
  public.current_user_role() = 'perawat'
  and nurse_id = (select auth.uid())
)
with check (
  public.current_user_role() = 'perawat'
  and nurse_id = (select auth.uid())
  and exists (
    select 1 from public.visits v
    where v.id = triage_records.visit_id
      and v.pasien_id = triage_records.patient_id
      and v.status_antrean in ('Menunggu','Dipanggil','Sedang Dilayani')
  )
);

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

  if v_role = 'perawat'
     and (v_visit.status_antrean not in ('Menunggu','Dipanggil','Sedang Dilayani')
          or p_status not in ('Dipanggil','Sedang Dilayani')) then
    raise exception 'Perawat hanya dapat memanggil atau memulai layanan pada antrean aktif.';
  end if;
  if v_role = 'dokter'
     and (v_visit.dokter_id is distinct from auth.uid()
          or v_visit.status_antrean not in ('Menunggu','Dipanggil','Sedang Dilayani')
          or p_status not in ('Sedang Dilayani','Selesai')
          or (p_status = 'Selesai' and v_visit.status_antrean <> 'Sedang Dilayani')) then
    raise exception 'Dokter hanya dapat mengubah antrean yang ditugaskan kepadanya.';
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
    raise exception 'Hanya apoteker yang dapat memproses resep.';
  end if;
  select * into v_prescription
  from public.prescriptions
  where id = p_prescription_id
  for update;
  if not found then raise exception 'Resep tidak ditemukan.'; end if;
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
begin
  if public.current_user_role() is distinct from 'apoteker' then
    raise exception 'Hanya apoteker yang dapat menyerahkan obat.';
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
  if v_prescription.obat_id is null then
    raise exception 'Resep belum terhubung dengan obat pada master obat.';
  end if;
  update public.medicines
  set stok = stok - v_prescription.jumlah
  where id = v_prescription.obat_id
    and stok >= v_prescription.jumlah
    and (tanggal_kedaluwarsa is null or tanggal_kedaluwarsa >= current_date);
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
     and v_medicine.tanggal_kedaluwarsa < current_date then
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

create or replace function public.clinic_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.current_user_role();
begin
  if v_role is null or v_role not in ('administrator','kepala_klinik') then
    raise exception 'Ringkasan klinik hanya tersedia untuk administrator dan kepala klinik.';
  end if;
  return jsonb_build_object(
    'total_patients', (select count(*) from public.patients where aktif),
    'total_visits', (select count(*) from public.visits),
    'visits_today', (select count(*) from public.visits where tanggal = current_date),
    'visits_this_month', (
      select count(*) from public.visits
      where tanggal >= date_trunc('month', current_date)::date
        and tanggal < (date_trunc('month', current_date) + interval '1 month')::date
    ),
    'completed_examinations', (select count(*) from public.examinations),
    'total_prescriptions', (select count(*) from public.prescriptions),
    'waiting_visits', (
      select count(*) from public.visits
      where status_antrean in ('Menunggu','Dipanggil')
    ),
    'active_services', (
      select count(*) from public.visits where status_antrean = 'Sedang Dilayani'
    ),
    'completed_visits', (
      select count(*) from public.visits where status_antrean = 'Selesai'
    ),
    'visit_status', coalesce((
      select jsonb_agg(jsonb_build_object('status', status_antrean, 'jumlah', jumlah)
                       order by status_antrean)
      from (
        select status_antrean, count(*)::integer as jumlah
        from public.visits group by status_antrean
      ) counts
    ), '[]'::jsonb),
    'visits_by_poli', coalesce((
      select jsonb_agg(
        jsonb_build_object('label', coalesce(p.nama, 'Poli belum ditentukan'), 'jumlah', counts.jumlah)
        order by counts.jumlah desc, coalesce(p.nama, 'Poli belum ditentukan')
      )
      from (
        select poli_id, count(*)::integer as jumlah
        from public.visits
        group by poli_id
      ) counts
      left join public.polis p on p.id = counts.poli_id
    ), '[]'::jsonb),
    'top_diagnoses', coalesce((
      select jsonb_agg(
        jsonb_build_object('label', kode_icd10 || ' · ' || nama_diagnosis, 'jumlah', jumlah)
        order by jumlah desc, kode_icd10
      )
      from (
        select d.kode_icd10, d.nama_diagnosis, count(*)::integer as jumlah
        from public.diagnoses d
        group by d.kode_icd10, d.nama_diagnosis
        order by count(*) desc, d.kode_icd10
        limit 10
      ) counts
    ), '[]'::jsonb),
    'medicines_dispensed', coalesce((
      select jsonb_agg(
        jsonb_build_object('label', nama_obat, 'jumlah', jumlah)
        order by jumlah desc, nama_obat
      )
      from (
        select coalesce(nullif(m.nama_obat, ''), p.nama_obat) as nama_obat,
               sum(p.jumlah)::integer as jumlah
        from public.prescriptions p
        left join public.medicines m on m.id = p.obat_id
        where p.status = 'Selesai'
        group by coalesce(nullif(m.nama_obat, ''), p.nama_obat)
        order by sum(p.jumlah) desc, coalesce(nullif(m.nama_obat, ''), p.nama_obat)
        limit 10
      ) dispensed
    ), '[]'::jsonb),
    'visits_by_month', coalesce((
      select jsonb_agg(
        jsonb_build_object('label', to_char(bulan, 'YYYY-MM'), 'jumlah', jumlah)
        order by bulan
      )
      from (
        select date_trunc('month', tanggal)::date as bulan, count(*)::integer as jumlah
        from public.visits
        group by date_trunc('month', tanggal)::date
        order by date_trunc('month', tanggal)::date desc
        limit 12
      ) monthly
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.clinic_management_report(
  p_start_date date,
  p_end_date date,
  p_poli_id bigint,
  p_doctor_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.current_user_role();
begin
  if v_role is null or v_role not in ('administrator','kepala_klinik') then
    raise exception 'Laporan manajemen hanya tersedia untuk administrator dan kepala klinik.';
  end if;
  if p_start_date is not null and p_end_date is not null and p_start_date > p_end_date then
    raise exception 'Tanggal awal tidak boleh melewati tanggal akhir.';
  end if;

  return (
    with filtered_visits as (
      select v.id,
             v.pasien_id,
             v.tanggal,
             v.poli_id,
             v.dokter_id,
             coalesce(nullif(v.status_antrean, ''), nullif(v.status, ''), 'Belum ditentukan') as status_layanan,
             coalesce(nullif(v.jenis_pembayaran, ''), 'Umum') as jenis_pembayaran
      from public.visits v
      where (p_start_date is null or v.tanggal >= p_start_date)
        and (p_end_date is null or v.tanggal <= p_end_date)
        and (p_poli_id is null or v.poli_id = p_poli_id)
        and (p_doctor_id is null or v.dokter_id = p_doctor_id)
    )
    select jsonb_build_object(
      'total_patients', (select count(distinct pasien_id)::integer from filtered_visits),
      'total_visits', (select count(*)::integer from filtered_visits),
      'completed_examinations', (
        select count(distinct e.id)::integer
        from public.examinations e
        join filtered_visits v on v.id = e.kunjungan_id
      ),
      'total_prescriptions', (
        select count(*)::integer
        from public.prescriptions p
        join filtered_visits v on v.id = p.kunjungan_id
      ),
      'dispensed_quantity', (
        select coalesce(sum(p.jumlah), 0)::integer
        from public.prescriptions p
        join filtered_visits v on v.id = p.kunjungan_id
        where p.status = 'Selesai'
      ),
      'filters', jsonb_build_object(
        'polis', coalesce((
          select jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama) order by p.nama)
          from public.polis p
          where p.aktif
        ), '[]'::jsonb),
        'doctors', coalesce((
          select jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama) order by p.nama)
          from public.profiles p
          where p.role = 'dokter' and p.aktif
        ), '[]'::jsonb)
      ),
      'visit_status', coalesce((
        select jsonb_agg(jsonb_build_object('label', status_layanan, 'jumlah', jumlah)
                         order by jumlah desc, status_layanan)
        from (
          select status_layanan, count(*)::integer as jumlah
          from filtered_visits
          group by status_layanan
        ) counts
      ), '[]'::jsonb),
      'visits_by_poli', coalesce((
        select jsonb_agg(jsonb_build_object('label', nama, 'jumlah', jumlah)
                         order by jumlah desc, nama)
        from (
          select coalesce(p.nama, 'Poli belum ditentukan') as nama,
                 count(*)::integer as jumlah
          from filtered_visits v
          left join public.polis p on p.id = v.poli_id
          group by coalesce(p.nama, 'Poli belum ditentukan')
        ) counts
      ), '[]'::jsonb),
      'visits_by_doctor', coalesce((
        select jsonb_agg(jsonb_build_object('label', nama, 'jumlah', jumlah)
                         order by jumlah desc, nama)
        from (
          select coalesce(p.nama, 'Dokter belum ditentukan') as nama,
                 count(*)::integer as jumlah
          from filtered_visits v
          left join public.profiles p on p.id = v.dokter_id and p.role = 'dokter'
          group by coalesce(p.nama, 'Dokter belum ditentukan')
        ) counts
      ), '[]'::jsonb),
      'payment_types', coalesce((
        select jsonb_agg(jsonb_build_object('label', jenis_pembayaran, 'jumlah', jumlah)
                         order by jumlah desc, jenis_pembayaran)
        from (
          select jenis_pembayaran, count(*)::integer as jumlah
          from filtered_visits
          group by jenis_pembayaran
        ) counts
      ), '[]'::jsonb),
      'top_diagnoses', coalesce((
        select jsonb_agg(
          jsonb_build_object('label', kode_icd10 || ' · ' || nama_diagnosis, 'jumlah', jumlah)
          order by jumlah desc, kode_icd10
        )
        from (
          select d.kode_icd10, d.nama_diagnosis, count(*)::integer as jumlah
          from public.diagnoses d
          join filtered_visits v on v.id = d.kunjungan_id
          group by d.kode_icd10, d.nama_diagnosis
          order by count(*) desc, d.kode_icd10
          limit 10
        ) counts
      ), '[]'::jsonb),
      'medicines_dispensed', coalesce((
        select jsonb_agg(jsonb_build_object('label', nama_obat, 'jumlah', jumlah)
                         order by jumlah desc, nama_obat)
        from (
          select coalesce(nullif(m.nama_obat, ''), p.nama_obat) as nama_obat,
                 sum(p.jumlah)::integer as jumlah
          from public.prescriptions p
          join filtered_visits v on v.id = p.kunjungan_id
          left join public.medicines m on m.id = p.obat_id
          where p.status = 'Selesai'
          group by coalesce(nullif(m.nama_obat, ''), p.nama_obat)
          order by sum(p.jumlah) desc, coalesce(nullif(m.nama_obat, ''), p.nama_obat)
          limit 10
        ) dispensed
      ), '[]'::jsonb),
      'visits_by_month', coalesce((
        select jsonb_agg(jsonb_build_object('label', to_char(bulan, 'YYYY-MM'), 'jumlah', jumlah)
                         order by bulan)
        from (
          select date_trunc('month', tanggal)::date as bulan, count(*)::integer as jumlah
          from filtered_visits
          group by date_trunc('month', tanggal)::date
          order by date_trunc('month', tanggal)::date
        ) monthly
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke execute on function public.process_prescription(bigint) from public, anon;
revoke execute on function public.deliver_prescription(bigint) from public, anon;
revoke execute on function public.adjust_medicine_stock(bigint, text, integer, text)
  from public, anon;
revoke execute on function public.clinic_dashboard_summary() from public, anon;
revoke execute on function public.clinic_management_report(date, date, bigint, uuid)
  from public, anon;
grant execute on function public.process_prescription(bigint) to authenticated;
grant execute on function public.deliver_prescription(bigint) to authenticated;
grant execute on function public.adjust_medicine_stock(bigint, text, integer, text)
  to authenticated;
grant execute on function public.clinic_dashboard_summary() to authenticated;
grant execute on function public.clinic_management_report(date, date, bigint, uuid)
  to authenticated;

commit;
