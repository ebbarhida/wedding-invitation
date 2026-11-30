-- ============================================================================
-- SETUP DATABASE SUPABASE UNTUK UNDANGAN NIKAH WEB (GITHUB PAGES READY)
-- ============================================================================
-- Cara pakai:
-- 1. Buka dashboard project Supabase Anda -> menu "SQL Editor" -> "New query".
-- 2. Tempel seluruh isi file ini dan klik "Run".
-- 3. Salin Project URL & anon public key (Project Settings -> API) ke js/config.js.
-- ============================================================================

-- 1. Tabel Ucapan & RSVP Kehadiran
create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  attendance text not null check (attendance in ('Hadir', 'Masih Ragu', 'Tidak Hadir')),
  guests_count integer not null default 1 check (guests_count >= 0 and guests_count <= 20),
  relation text not null default '',
  message text not null,
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  admin_reply text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists wishes_pin_created_idx
  on public.wishes (is_pinned desc, created_at desc);

-- 2. Tabel Daftar Tamu, Link Khusus (?id=...) & Pesan Web Personal
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  web_message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists guests_code_lower_idx
  on public.guests (lower(code));

-- 3. Aktifkan Row Level Security (RLS) & Izin Akses Schema/Tabel
grant usage on schema public to anon, authenticated;
grant select, insert on public.wishes to anon, authenticated;
grant select on public.guests to anon, authenticated;

alter table public.wishes enable row level security;
alter table public.guests enable row level security;

-- Hapus policy lama jika dijalankan ulang
drop policy if exists "Public can read visible wishes" on public.wishes;
drop policy if exists "Public can insert wishes" on public.wishes;
drop policy if exists "Public can read guests" on public.guests;

-- Tamu publik hanya bisa membaca ucapan yang tidak disembunyikan
create policy "Public can read visible wishes"
  on public.wishes
  for select
  to anon, authenticated
  using (is_hidden = false);

-- Tamu publik bisa mengirim ucapan baru (tidak bisa memalsukan pin/hidden/reply)
create policy "Public can insert wishes"
  on public.wishes
  for insert
  to anon, authenticated
  with check (
    char_length(trim(name)) > 0
    and char_length(trim(message)) > 0
    and is_pinned = false
    and is_hidden = false
    and coalesce(admin_reply, '') = ''
  );

-- Tamu publik bisa membaca data tamu berdasarkan kode link (?id=...)
create policy "Public can read guests"
  on public.guests
  for select
  to anon, authenticated
  using (true);

-- 4. Fungsi Helper Verifikasi Sandi Admin (SHA-256)
create or replace function public.is_valid_admin_password(p_password text)
returns boolean
language sql
immutable
set search_path = pg_catalog, public
as $$
  select encode(sha256(convert_to(coalesce(p_password, ''), 'UTF8')), 'hex')
    = '616599f4a88f1e97f03601ea208895da34519f2088d502a9920b98bdb27afd54';
$$;

-- 5. RPC Admin: Cek Sandi
create or replace function public.verify_admin_password(p_password text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select public.is_valid_admin_password(p_password);
$$;

-- 6. RPC Admin: Ambil Semua Ucapan (termasuk yang disembunyikan)
create or replace function public.admin_list_wishes(p_password text)
returns setof public.wishes
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  return query
    select *
    from public.wishes
    order by is_pinned desc, created_at desc;
end;
$$;

-- 7. RPC Admin: Update / Pin / Sembunyikan / Balas / Edit Ucapan
create or replace function public.admin_update_wish(
  p_password text,
  p_id uuid,
  p_is_pinned boolean default null,
  p_is_hidden boolean default null,
  p_admin_reply text default null,
  p_name text default null,
  p_attendance text default null,
  p_guests_count integer default null,
  p_message text default null
)
returns public.wishes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.wishes;
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  update public.wishes
  set
    is_pinned = coalesce(p_is_pinned, is_pinned),
    is_hidden = coalesce(p_is_hidden, is_hidden),
    admin_reply = coalesce(p_admin_reply, admin_reply),
    name = coalesce(nullif(trim(p_name), ''), name),
    attendance = coalesce(nullif(trim(p_attendance), ''), attendance),
    guests_count = coalesce(p_guests_count, guests_count),
    message = coalesce(nullif(trim(p_message), ''), message)
  where id = p_id
  returning * into v_updated;

  if v_updated.id is null then
    raise exception 'Ucapan tidak ditemukan' using errcode = 'P0002';
  end if;

  return v_updated;
end;
$$;

-- 8. RPC Admin: Hapus Ucapan
create or replace function public.admin_delete_wish(p_password text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  delete from public.wishes where id = p_id;
  return found;
end;
$$;

-- 9. RPC Admin: Kelola Daftar Tamu & Pesan Web
create or replace function public.admin_list_guests(p_password text)
returns setof public.guests
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  return query
    select *
    from public.guests
    order by created_at desc;
end;
$$;

create or replace function public.admin_upsert_guest(
  p_password text,
  p_code text,
  p_name text,
  p_web_message text default ''
)
returns public.guests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest public.guests;
  v_clean_code text := lower(trim(p_code));
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  if v_clean_code = '' or trim(coalesce(p_name, '')) = '' then
    raise exception 'Kode dan nama tamu wajib diisi';
  end if;

  insert into public.guests (code, name, web_message)
  values (v_clean_code, trim(p_name), coalesce(trim(p_web_message), ''))
  on conflict (code) do update set
    name = excluded.name,
    web_message = excluded.web_message
  returning * into v_guest;

  return v_guest;
end;
$$;

create or replace function public.admin_delete_guest(p_password text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_valid_admin_password(p_password) then
    raise exception 'Sandi admin tidak valid' using errcode = '28000';
  end if;

  delete from public.guests where lower(code) = lower(trim(p_code));
  return found;
end;
$$;

-- Izinkan pemanggilan RPC dari frontend statis (validasi tetap dikunci oleh p_password)
grant execute on function public.verify_admin_password(text) to anon, authenticated;
grant execute on function public.admin_list_wishes(text) to anon, authenticated;
grant execute on function public.admin_update_wish(text, uuid, boolean, boolean, text, text, text, integer, text) to anon, authenticated;
grant execute on function public.admin_delete_wish(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_guests(text) to anon, authenticated;
grant execute on function public.admin_upsert_guest(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_delete_guest(text, text) to anon, authenticated;
