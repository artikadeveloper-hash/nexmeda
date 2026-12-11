    -- Replaces existing access policies on these five tables.
-- Historical visits must be assigned to a doctor by a petugas before doctors can access them.
begin;

alter table public.visits
    add column if not exists dokter_id uuid references public.profiles(id) on delete restrict;

alter table public.examinations
    add column if not exists kunjungan_id bigint references public.visits(id) on delete restrict;

alter table public.prescriptions
    add column if not exists kunjungan_id bigint references public.visits(id) on delete restrict;

create index if not exists visits_doctor_patient_idx on public.visits(dokter_id, pasien_id);
create index if not exists examinations_visit_idx on public.examinations(kunjungan_id);
create index if not exists prescriptions_visit_idx on public.prescriptions(kunjungan_id);

with unambiguous_visits as (
    select pasien_id, tanggal, min(id) as visit_id
    from public.visits
    group by pasien_id, tanggal
    having count(*) = 1
)
update public.examinations e
set kunjungan_id = v.visit_id
from unambiguous_visits v
where e.kunjungan_id is null
  and e.pasien_id = v.pasien_id
  and e.tanggal = v.tanggal;

-- Prescriptions have no visit/date relationship in the old schema; they remain patient-only until reviewed.
create or replace function public.mark_visit_as_examined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.kunjungan_id is not null then
        update public.visits
        set status = 'Diperiksa'
        where id = new.kunjungan_id
          and pasien_id = new.pasien_id
          and status = 'Terdaftar';
    end if;
    return new;
end;
$$;

drop trigger if exists on_examination_created on public.examinations;
create trigger on_examination_created
after insert or update on public.examinations
for each row execute procedure public.mark_visit_as_examined();

do $$
declare
    kebijakan record;
begin
    for kebijakan in
        select policyname, tablename
        from pg_policies
        where schemaname = 'public'
          and tablename in ('profiles', 'patients', 'visits', 'examinations', 'prescriptions')
    loop
        execute format('drop policy %I on public.%I', kebijakan.policyname, kebijakan.tablename);
    end loop;
end;
$$;

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.visits enable row level security;
alter table public.examinations enable row level security;
alter table public.prescriptions enable row level security;

revoke all on public.profiles, public.patients, public.visits,
    public.examinations, public.prescriptions from anon, authenticated;
grant select on public.profiles, public.patients, public.visits,
    public.examinations, public.prescriptions to authenticated;
grant insert, update on public.patients, public.visits,
    public.examinations, public.prescriptions to authenticated;

create policy "profiles_select_self_or_doctors_for_staff"
on public.profiles for select to authenticated
using (
    id = (select auth.uid())
    or (
        role = 'dokter'
        and (select public.current_user_role()) = 'petugas_pendaftaran'
    )
);

create policy "patients_select_authorized"
on public.patients for select to authenticated
using (
    (select public.current_user_role()) = 'petugas_pendaftaran'
    or (
        (select public.current_user_role()) = 'dokter'
        and exists (
            select 1 from public.visits v
            where v.pasien_id = patients.id
              and v.dokter_id = (select auth.uid())
        )
    )
    or exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.patient_id = patients.id
    )
);
create policy "patients_insert_staff"
on public.patients for insert to authenticated
with check ((select public.current_user_role()) = 'petugas_pendaftaran');
create policy "patients_update_staff"
on public.patients for update to authenticated
using ((select public.current_user_role()) = 'petugas_pendaftaran')
with check ((select public.current_user_role()) = 'petugas_pendaftaran');

create policy "visits_select_authorized"
on public.visits for select to authenticated
using (
    (select public.current_user_role()) = 'petugas_pendaftaran'
    or (
        (select public.current_user_role()) = 'dokter'
        and dokter_id = (select auth.uid())
    )
    or exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.patient_id = visits.pasien_id
    )
);
create policy "visits_insert_staff"
on public.visits for insert to authenticated
with check (
    (select public.current_user_role()) = 'petugas_pendaftaran'
    and dokter_id is not null
    and exists (
        select 1 from public.profiles d
        where d.id = visits.dokter_id and d.role = 'dokter'
    )
);
create policy "visits_update_staff"
on public.visits for update to authenticated
using ((select public.current_user_role()) = 'petugas_pendaftaran')
with check (
    (select public.current_user_role()) = 'petugas_pendaftaran'
    and dokter_id is not null
    and exists (
        select 1 from public.profiles d
        where d.id = visits.dokter_id and d.role = 'dokter'
    )
);

create policy "examinations_select_authorized"
on public.examinations for select to authenticated
using (
    (
        exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.patient_id = examinations.pasien_id
        )
        and (
            examinations.kunjungan_id is null
            or exists (
                select 1 from public.visits v
                where v.id = examinations.kunjungan_id
                  and v.pasien_id = examinations.pasien_id
            )
        )
    )
    or (
        (select public.current_user_role()) = 'dokter'
        and exists (
            select 1 from public.visits v
            where v.id = examinations.kunjungan_id
              and v.pasien_id = examinations.pasien_id
              and v.dokter_id = (select auth.uid())
        )
    )
);
create policy "examinations_insert_doctor"
on public.examinations for insert to authenticated
with check (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = examinations.kunjungan_id
          and v.pasien_id = examinations.pasien_id
          and v.dokter_id = (select auth.uid())
    )
);
create policy "examinations_update_doctor"
on public.examinations for update to authenticated
using (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = examinations.kunjungan_id
          and v.pasien_id = examinations.pasien_id
          and v.dokter_id = (select auth.uid())
    )
)
with check (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = examinations.kunjungan_id
          and v.pasien_id = examinations.pasien_id
          and v.dokter_id = (select auth.uid())
    )
);

create policy "prescriptions_select_authorized"
on public.prescriptions for select to authenticated
using (
    (
        exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.patient_id = prescriptions.pasien_id
        )
        and (
            prescriptions.kunjungan_id is null
            or exists (
                select 1 from public.visits v
                where v.id = prescriptions.kunjungan_id
                  and v.pasien_id = prescriptions.pasien_id
            )
        )
    )
    or (
        (select public.current_user_role()) = 'dokter'
        and exists (
            select 1 from public.visits v
            where v.id = prescriptions.kunjungan_id
              and v.pasien_id = prescriptions.pasien_id
              and v.dokter_id = (select auth.uid())
        )
    )
);
create policy "prescriptions_insert_doctor"
on public.prescriptions for insert to authenticated
with check (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = prescriptions.kunjungan_id
          and v.pasien_id = prescriptions.pasien_id
          and v.dokter_id = (select auth.uid())
    )
);
create policy "prescriptions_update_doctor"
on public.prescriptions for update to authenticated
using (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = prescriptions.kunjungan_id
          and v.pasien_id = prescriptions.pasien_id
          and v.dokter_id = (select auth.uid())
    )
)
with check (
    (select public.current_user_role()) = 'dokter'
    and exists (
        select 1 from public.visits v
        where v.id = prescriptions.kunjungan_id
          and v.pasien_id = prescriptions.pasien_id
          and v.dokter_id = (select auth.uid())
    )
);

create or replace function public.import_local_snapshot(
    p_patients jsonb,
    p_visits jsonb,
    p_examinations jsonb,
    p_prescriptions jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if public.current_user_role() is distinct from 'petugas_pendaftaran' then
        raise exception 'Hanya petugas yang dapat mengimpor data lokal.';
    end if;

    if jsonb_array_length(coalesce(p_examinations, '[]'::jsonb)) > 0
       or jsonb_array_length(coalesce(p_prescriptions, '[]'::jsonb)) > 0 then
        raise exception 'Petugas tidak dapat mengimpor data pemeriksaan atau resep.';
    end if;

    perform pg_advisory_xact_lock(77416029);

    if exists (select 1 from public.patients limit 1)
       or exists (select 1 from public.visits limit 1)
       or exists (select 1 from public.examinations limit 1)
       or exists (select 1 from public.prescriptions limit 1) then
        raise exception 'Impor hanya dapat dilakukan saat seluruh tabel data masih kosong.';
    end if;

    if exists (
        select 1
        from jsonb_to_recordset(coalesce(p_visits, '[]'::jsonb)) as item(dokter_id uuid)
        left join public.profiles d on d.id = item.dokter_id
        where item.dokter_id is null
           or d.role is distinct from 'dokter'
    ) then
        raise exception 'Kunjungan hanya dapat ditugaskan kepada akun dokter.';
    end if;

    insert into public.patients (id, no_rm, nama, nik, tanggal_lahir, jenis_kelamin, alamat)
    select id, no_rm, nama, nik, tanggal_lahir, jenis_kelamin, alamat
    from jsonb_to_recordset(coalesce(p_patients, '[]'::jsonb)) as item(
        id bigint, no_rm text, nama text, nik text, tanggal_lahir date,
        jenis_kelamin text, alamat text
    );

    insert into public.visits (id, no_kunjungan, pasien_id, dokter_id, nama_pasien, tanggal, status)
    select id, no_kunjungan, pasien_id, dokter_id, nama_pasien, tanggal, status
    from jsonb_to_recordset(coalesce(p_visits, '[]'::jsonb)) as item(
        id bigint, no_kunjungan text, pasien_id bigint, dokter_id uuid,
        nama_pasien text, tanggal date, status text
    );

    insert into public.examinations (
        id, pasien_id, kunjungan_id, nama_pasien, subjective, objective, assessment, plan, tanggal
    )
    select id, pasien_id, kunjungan_id, nama_pasien, subjective, objective, assessment, plan, tanggal
    from jsonb_to_recordset(coalesce(p_examinations, '[]'::jsonb)) as item(
        id bigint, pasien_id bigint, kunjungan_id bigint, nama_pasien text,
        subjective text, objective text, assessment text, plan text, tanggal date
    );

    insert into public.prescriptions (id, pasien_id, kunjungan_id, nama_pasien, nama_obat, dosis, jumlah)
    select id, pasien_id, kunjungan_id, nama_pasien, nama_obat, dosis, jumlah
    from jsonb_to_recordset(coalesce(p_prescriptions, '[]'::jsonb)) as item(
        id bigint, pasien_id bigint, kunjungan_id bigint, nama_pasien text,
        nama_obat text, dosis text, jumlah integer
    );

    perform setval(
        pg_get_serial_sequence('public.patients', 'id'),
        coalesce((select max(id) from public.patients), 1),
        exists (select 1 from public.patients)
    );
    perform setval(
        pg_get_serial_sequence('public.visits', 'id'),
        coalesce((select max(id) from public.visits), 1),
        exists (select 1 from public.visits)
    );
    perform setval(
        pg_get_serial_sequence('public.examinations', 'id'),
        coalesce((select max(id) from public.examinations), 1),
        exists (select 1 from public.examinations)
    );
    perform setval(
        pg_get_serial_sequence('public.prescriptions', 'id'),
        coalesce((select max(id) from public.prescriptions), 1),
        exists (select 1 from public.prescriptions)
    );
end;
$$;

revoke execute on function public.import_local_snapshot(jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.import_local_snapshot(jsonb, jsonb, jsonb, jsonb) to authenticated;
revoke execute on function public.mark_visit_as_examined() from public, anon, authenticated;
revoke execute on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

commit;
