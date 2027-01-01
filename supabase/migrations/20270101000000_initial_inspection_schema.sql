-- Sethee: private property records and field-inspection photos.
-- Run as the project owner in the Supabase SQL editor.

create table if not exists public.properties (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.properties enable row level security;

revoke all on table public.properties from anon;
grant select, insert, update, delete on table public.properties to authenticated;

drop policy if exists "properties_owner_all" on public.properties;
create policy "properties_owner_all"
  on public.properties
  for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create table if not exists public.inspection_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  item_key text not null,
  storage_path text not null unique,
  thumb_path text,
  file_name text not null,
  mime_type text not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  size_bytes bigint not null check (size_bytes > 0),
  caption text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists inspection_photos_property_idx
  on public.inspection_photos (property_id);

alter table public.inspection_photos enable row level security;

revoke all on table public.inspection_photos from anon;
grant select, insert, update, delete on table public.inspection_photos to authenticated;

drop policy if exists "inspection_photos_owner_all" on public.inspection_photos;
create policy "inspection_photos_owner_all"
  on public.inspection_photos
  for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'inspection-photos',
  'inspection-photos',
  false,
  12582912,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "inspection_photos_owner_select" on storage.objects;
create policy "inspection_photos_owner_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'inspection-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "inspection_photos_owner_insert" on storage.objects;
create policy "inspection_photos_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'inspection-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "inspection_photos_owner_update" on storage.objects;
create policy "inspection_photos_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'inspection-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'inspection-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "inspection_photos_owner_delete" on storage.objects;
create policy "inspection_photos_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'inspection-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
