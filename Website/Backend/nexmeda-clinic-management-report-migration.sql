-- Apply after nexmeda-rbac-hardening-migration.sql.
-- Keeps the clinic-lead dashboard aggregates current and report periods comparable.
begin;

create or replace function public.clinic_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.current_user_role();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if v_role is null or v_role not in ('administrator','kepala_klinik') then
    raise exception 'Ringkasan klinik hanya tersedia untuk administrator dan kepala klinik.';
  end if;

  return jsonb_build_object(
    'total_patients', (select count(*) from public.patients where aktif),
    'total_visits', (select count(*) from public.visits),
    'visits_today', (select count(*) from public.visits where tanggal = v_today),
    'visits_this_month', (
      select count(*) from public.visits
      where tanggal >= date_trunc('month', v_today::timestamp)::date
        and tanggal < (date_trunc('month', v_today::timestamp) + interval '1 month')::date
    ),
    'completed_examinations', (select count(*) from public.examinations),
    'total_prescriptions', (select count(*) from public.prescriptions),
    'waiting_visits', (
      select count(*) from public.visits
      where tanggal = v_today
        and status_antrean in ('Menunggu','Dipanggil')
    ),
    'active_services', (
      select count(*) from public.visits
      where tanggal = v_today and status_antrean = 'Sedang Dilayani'
    ),
    'completed_visits', (
      select count(*) from public.visits
      where tanggal = v_today and status_antrean = 'Selesai'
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
        jsonb_build_object('label', to_char(calendar.month_start, 'YYYY-MM'),
                           'jumlah', coalesce(monthly.jumlah, 0))
        order by calendar.month_start
      )
      from generate_series(
        date_trunc('month', v_today::timestamp) - interval '11 months',
        date_trunc('month', v_today::timestamp),
        interval '1 month'
      ) as calendar(month_start)
      left join (
        select date_trunc('month', tanggal)::date as bulan, count(*)::integer as jumlah
        from public.visits
        where tanggal >= (date_trunc('month', v_today::timestamp) - interval '11 months')::date
          and tanggal < (date_trunc('month', v_today::timestamp) + interval '1 month')::date
        group by date_trunc('month', tanggal)::date
      ) monthly on monthly.bulan = calendar.month_start::date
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
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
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
             case
               when coalesce(nullif(v.status_antrean, ''), nullif(v.status, ''), 'Belum ditentukan') = 'Dibatalkan'
                 then 'Batal'
               else coalesce(nullif(v.status_antrean, ''), nullif(v.status, ''), 'Belum ditentukan')
             end as status_layanan,
             coalesce(nullif(v.jenis_pembayaran, ''), 'Umum') as jenis_pembayaran
      from public.visits v
      where (p_start_date is null or v.tanggal >= p_start_date)
        and (p_end_date is null or v.tanggal <= p_end_date)
        and (p_poli_id is null or v.poli_id = p_poli_id)
        and (p_doctor_id is null or v.dokter_id = p_doctor_id)
    )
    select jsonb_build_object(
      'total_patients', (
        select (count(distinct pasien_id) filter (where status_layanan <> 'Batal'))::integer
        from filtered_visits
      ),
      'total_visits', (select count(*)::integer from filtered_visits),
      'completed_visits', (
        select count(*)::integer from filtered_visits where status_layanan = 'Selesai'
      ),
      'cancelled_visits', (
        select count(*)::integer from filtered_visits where status_layanan = 'Batal'
      ),
      'completion_rate', coalesce((
        select round(
          100.0 * count(*) filter (where status_layanan = 'Selesai') / nullif(count(*), 0),
          1
        )
        from filtered_visits
      ), 0),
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
        select jsonb_agg(
          jsonb_build_object('label', to_char(calendar.month_start, 'YYYY-MM'),
                             'jumlah', coalesce(monthly.jumlah, 0))
          order by calendar.month_start
        )
        from generate_series(
          date_trunc('month', coalesce(
            p_start_date,
            (select min(tanggal) from filtered_visits),
            p_end_date,
            v_today
          )::timestamp),
          date_trunc('month', coalesce(
            p_end_date,
            (select max(tanggal) from filtered_visits),
            p_start_date,
            v_today
          )::timestamp),
          interval '1 month'
        ) as calendar(month_start)
        left join (
          select date_trunc('month', tanggal)::date as bulan, count(*)::integer as jumlah
          from filtered_visits
          group by date_trunc('month', tanggal)::date
        ) monthly on monthly.bulan = calendar.month_start::date
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke execute on function public.clinic_dashboard_summary() from public, anon;
revoke execute on function public.clinic_management_report(date, date, bigint, uuid)
  from public, anon;
grant execute on function public.clinic_dashboard_summary() to authenticated;
grant execute on function public.clinic_management_report(date, date, bigint, uuid)
  to authenticated;

commit;
