-- Applicant photo column and private Supabase Storage bucket.
--
-- Adds:
--   * public.applications.photo_path (object key inside `application-photos`)
--   * storage.buckets row `application-photos` (private, 15 MB limit)
--   * RLS policies on storage.objects: anon upload, staff read, editor delete

alter table public.applications
    add column if not exists photo_path text;

comment on column public.applications.photo_path is
    'Object path inside the `application-photos` storage bucket, if a photo was uploaded.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'application-photos',
    'application-photos',
    false,
    15728640,
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "anyone may upload application photos" on storage.objects;
create policy "anyone may upload application photos"
    on storage.objects
    for insert
    to anon
    with check (bucket_id = 'application-photos');

drop policy if exists "staff read application photos" on storage.objects;
create policy "staff read application photos"
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'application-photos'
        and (select private.staff_role()) is not null
    );

drop policy if exists "editors delete application photos" on storage.objects;
create policy "editors delete application photos"
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'application-photos'
        and (select private.staff_role()) = 'editor'
    );
