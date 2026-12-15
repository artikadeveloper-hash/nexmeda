begin;

create table if not exists public.consultation_conversations (
  id uuid primary key default gen_random_uuid(),
  patient_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'ai_active'
    check (status in ('ai_active', 'needs_human', 'claimed', 'closed')),
  assigned_to uuid references auth.users(id) on delete set null,
  consent_at timestamptz not null,
  consent_version text not null default '2026-01',
  escalated_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists consultation_one_open_per_patient
  on public.consultation_conversations(patient_user_id)
  where status <> 'closed';
create index if not exists consultation_clinician_queue
  on public.consultation_conversations(status, created_at)
  where status = 'needs_human' and assigned_to is null;
create index if not exists consultation_assigned_queue
  on public.consultation_conversations(assigned_to, updated_at desc)
  where status = 'claimed';

create table if not exists public.consultation_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.consultation_conversations(id) on delete cascade,
  sender_type text not null
    check (sender_type in ('patient', 'assistant', 'clinician')),
  sender_user_id uuid references auth.users(id) on delete set null,
  body text not null check (length(body) between 1 and 4000),
  reply_to_message_id bigint references public.consultation_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (
    (sender_type = 'assistant' and sender_user_id is null and reply_to_message_id is not null)
    or (sender_type <> 'assistant' and sender_user_id is not null and reply_to_message_id is null)
  )
);

create unique index if not exists consultation_one_ai_reply_per_message
  on public.consultation_messages(reply_to_message_id)
  where reply_to_message_id is not null;
create index if not exists consultation_messages_timeline
  on public.consultation_messages(conversation_id, id);

alter table public.consultation_conversations enable row level security;
alter table public.consultation_messages enable row level security;
revoke all on public.consultation_conversations, public.consultation_messages
  from public, anon, authenticated;
grant select, insert, update on public.consultation_conversations to service_role;
grant select, insert, update on public.consultation_messages to service_role;
grant usage, select on sequence public.consultation_messages_id_seq to service_role;

create or replace function public.consultation_start(p_consent boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_conversation_id uuid;
begin
  if v_user_id is null or p_consent is distinct from true then
    raise exception 'Persetujuan pasien diperlukan untuk memulai konsultasi.';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id and p.aktif;
  if v_role is distinct from 'pasien' then
    raise exception 'Hanya pasien aktif yang dapat memulai konsultasi.';
  end if;

  select c.id into v_conversation_id
  from public.consultation_conversations c
  where c.patient_user_id = v_user_id and c.status <> 'closed'
  order by c.created_at desc
  limit 1;
  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  insert into public.consultation_conversations(patient_user_id, consent_at)
  values (v_user_id, now())
  returning id into v_conversation_id;
  return v_conversation_id;
exception
  when unique_violation then
    select c.id into v_conversation_id
    from public.consultation_conversations c
    where c.patient_user_id = auth.uid() and c.status <> 'closed'
    order by c.created_at desc
    limit 1;
    if v_conversation_id is null then raise; end if;
    return v_conversation_id;
end;
$$;

create or replace function public.consultation_list()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_result jsonb;
begin
  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id and p.aktif;
  if v_user_id is null or v_role is null
    or v_role not in ('pasien', 'dokter', 'perawat', 'administrator') then
    raise exception 'Akun tidak memiliki akses ke daftar konsultasi.';
  end if;

  if v_role = 'pasien' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'status', c.status, 'createdAt', c.created_at, 'updatedAt', c.updated_at
    ) order by c.updated_at desc), '[]'::jsonb)
    into v_result
    from public.consultation_conversations c
    where c.patient_user_id = v_user_id;
  elsif v_role = 'administrator' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'status', c.status, 'createdAt', c.created_at, 'updatedAt', c.updated_at
    ) order by c.updated_at desc), '[]'::jsonb)
    into v_result
    from public.consultation_conversations c;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'status', c.status, 'createdAt', c.created_at,
      'updatedAt', c.updated_at, 'assignedToMe', c.assigned_to = v_user_id
    ) order by c.updated_at desc), '[]'::jsonb)
    into v_result
    from public.consultation_conversations c
    where (c.status = 'needs_human' and c.assigned_to is null)
      or (c.status = 'claimed' and c.assigned_to = v_user_id);
  end if;
  return v_result;
end;
$$;

create or replace function public.consultation_get_messages(p_conversation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_allowed boolean;
  v_result jsonb;
begin
  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id and p.aktif;
  if v_role is null or v_role not in ('pasien', 'dokter', 'perawat') then
    raise exception 'Akun tidak memiliki akses ke isi konsultasi.';
  end if;

  select exists (
    select 1
    from public.consultation_conversations c
    where c.id = p_conversation_id
      and (
        (v_role = 'pasien' and c.patient_user_id = v_user_id)
        or (v_role in ('dokter', 'perawat') and c.assigned_to = v_user_id and c.status = 'claimed')
      )
  ) into v_allowed;
  if not v_allowed then
    raise exception 'Percakapan belum ditugaskan kepada akun ini atau tidak ditemukan.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'senderType', m.sender_type, 'body', m.body, 'createdAt', m.created_at
  ) order by m.id), '[]'::jsonb)
  into v_result
  from public.consultation_messages m
  where m.conversation_id = p_conversation_id;
  return v_result;
end;
$$;

create or replace function public.consultation_send_patient_message(
  p_conversation_id uuid,
  p_body text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_message_id bigint;
  v_body text := btrim(p_body);
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role = 'pasien' and p.aktif
  ) then
    raise exception 'Hanya pasien aktif yang dapat mengirim pesan.';
  end if;
  if v_body is null or length(v_body) = 0 or length(v_body) > 4000 then
    raise exception 'Pesan harus berisi 1 sampai 4000 karakter.';
  end if;
  if (
    select count(*) from public.consultation_messages m
    where m.conversation_id = p_conversation_id
      and m.sender_user_id = v_user_id
      and m.created_at > now() - interval '1 minute'
  ) >= 10 then
    raise exception 'Batas pengiriman sementara tercapai. Coba lagi sebentar.';
  end if;

  insert into public.consultation_messages(conversation_id, sender_type, sender_user_id, body)
  select c.id, 'patient', v_user_id, v_body
  from public.consultation_conversations c
  where c.id = p_conversation_id
    and c.patient_user_id = v_user_id
    and c.status in ('ai_active', 'needs_human', 'claimed')
  returning id into v_message_id;
  if v_message_id is null then
    raise exception 'Percakapan tidak aktif atau bukan milik akun ini.';
  end if;
  update public.consultation_conversations
  set updated_at = now()
  where id = p_conversation_id;
  return v_message_id;
end;
$$;

create or replace function public.consultation_escalate(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role = 'pasien' and p.aktif
  ) then
    raise exception 'Hanya pasien aktif yang dapat mengalihkan konsultasi.';
  end if;
  update public.consultation_conversations c
  set status = 'needs_human', escalated_at = coalesce(c.escalated_at, now()), updated_at = now()
  where c.id = p_conversation_id and c.patient_user_id = v_user_id and c.status = 'ai_active'
    and exists (
      select 1 from public.profiles p
      where p.id = v_user_id and p.role = 'pasien' and p.aktif
    );
  if not found and not exists (
    select 1 from public.consultation_conversations c
    where c.id = p_conversation_id and c.patient_user_id = v_user_id
      and c.status in ('needs_human', 'claimed')
  ) then
    raise exception 'Percakapan tidak dapat dieskalasikan.';
  end if;
end;
$$;

create or replace function public.consultation_claim(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role in ('dokter', 'perawat') and p.aktif
  ) then
    raise exception 'Hanya dokter atau perawat aktif yang dapat mengambil konsultasi.';
  end if;
  update public.consultation_conversations c
  set status = 'claimed', assigned_to = v_user_id, updated_at = now()
  where c.id = p_conversation_id and c.status = 'needs_human' and c.assigned_to is null;
  if not found and not exists (
    select 1 from public.consultation_conversations c
    where c.id = p_conversation_id and c.status = 'claimed' and c.assigned_to = v_user_id
  ) then
    raise exception 'Konsultasi sudah diambil petugas lain atau tidak tersedia.';
  end if;
end;
$$;

create or replace function public.consultation_send_clinician_message(
  p_conversation_id uuid,
  p_body text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_message_id bigint;
  v_body text := btrim(p_body);
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role in ('dokter', 'perawat') and p.aktif
  ) then
    raise exception 'Hanya dokter atau perawat aktif yang dapat membalas.';
  end if;
  if v_body is null or length(v_body) = 0 or length(v_body) > 4000 then
    raise exception 'Pesan harus berisi 1 sampai 4000 karakter.';
  end if;
  insert into public.consultation_messages(conversation_id, sender_type, sender_user_id, body)
  select c.id, 'clinician', v_user_id, v_body
  from public.consultation_conversations c
  where c.id = p_conversation_id and c.assigned_to = v_user_id and c.status = 'claimed'
  returning id into v_message_id;
  if v_message_id is null then
    raise exception 'Percakapan tidak ditugaskan kepada akun ini.';
  end if;
  update public.consultation_conversations
  set updated_at = now()
  where id = p_conversation_id;
  return v_message_id;
end;
$$;

create or replace function public.consultation_save_ai_reply(
  p_conversation_id uuid,
  p_message_id bigint,
  p_body text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply text;
  v_message_body text := btrim(p_body);
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Akses server diperlukan untuk menyimpan balasan AI.';
  end if;
  if v_message_body is null or length(v_message_body) = 0 or length(v_message_body) > 4000 then
    raise exception 'Balasan AI harus berisi 1 sampai 4000 karakter.';
  end if;

  perform 1
  from public.consultation_conversations c
  where c.id = p_conversation_id and c.status = 'ai_active'
  for update;
  if not found then
    raise exception 'Konsultasi telah dialihkan atau ditutup.';
  end if;
  if not exists (
    select 1 from public.consultation_messages m
    where m.id = p_message_id and m.conversation_id = p_conversation_id
      and m.sender_type = 'patient'
  ) then
    raise exception 'Pesan pasien untuk balasan ini tidak ditemukan.';
  end if;

  insert into public.consultation_messages(
    conversation_id, sender_type, body, reply_to_message_id
  )
  values (p_conversation_id, 'assistant', v_message_body, p_message_id)
  on conflict (reply_to_message_id) where reply_to_message_id is not null do nothing
  returning body into v_reply;
  if v_reply is null then
    select m.body into v_reply
    from public.consultation_messages m
    where m.reply_to_message_id = p_message_id;
  end if;
  update public.consultation_conversations
  set updated_at = now()
  where id = p_conversation_id;
  return v_reply;
end;
$$;

create or replace function public.consultation_close(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
begin
  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id and p.aktif;
  update public.consultation_conversations c
  set status = 'closed', closed_at = now(), updated_at = now()
  where c.id = p_conversation_id and c.status <> 'closed'
    and (
      (v_role = 'pasien' and c.patient_user_id = v_user_id)
      or (v_role in ('dokter', 'perawat') and c.assigned_to = v_user_id and c.status = 'claimed')
    );
  if not found then
    raise exception 'Percakapan tidak dapat ditutup oleh akun ini.';
  end if;
end;
$$;

revoke execute on function public.consultation_start(boolean) from public, anon;
revoke execute on function public.consultation_list() from public, anon;
revoke execute on function public.consultation_get_messages(uuid) from public, anon;
revoke execute on function public.consultation_send_patient_message(uuid, text) from public, anon;
revoke execute on function public.consultation_escalate(uuid) from public, anon;
revoke execute on function public.consultation_claim(uuid) from public, anon;
revoke execute on function public.consultation_send_clinician_message(uuid, text) from public, anon;
revoke execute on function public.consultation_close(uuid) from public, anon;
revoke execute on function public.consultation_save_ai_reply(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.consultation_start(boolean) to authenticated;
grant execute on function public.consultation_list() to authenticated;
grant execute on function public.consultation_get_messages(uuid) to authenticated;
grant execute on function public.consultation_send_patient_message(uuid, text) to authenticated;
grant execute on function public.consultation_escalate(uuid) to authenticated;
grant execute on function public.consultation_claim(uuid) to authenticated;
grant execute on function public.consultation_send_clinician_message(uuid, text) to authenticated;
grant execute on function public.consultation_close(uuid) to authenticated;
grant execute on function public.consultation_save_ai_reply(uuid, bigint, text) to service_role;

notify pgrst, 'reload schema';
commit;
