-- Apply after nexmeda-workflow-migration.sql.
begin;

alter table public.prescriptions
  add column if not exists catatan_dokter text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'prescriptions_catatan_dokter_length_check'
      and conrelid = 'public.prescriptions'::regclass
  ) then
    alter table public.prescriptions
      add constraint prescriptions_catatan_dokter_length_check
      check (catatan_dokter is null or length(catatan_dokter) <= 1000);
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
