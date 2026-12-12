-- Delegation spreadsheet upload column and private Supabase Storage bucket.
--
-- Adds:
--   * public.delegations.roster_path (object key inside `delegation-rosters`)
--   * storage.buckets row `delegation-rosters` (private, 10 MB limit)
--   * RLS policies on storage.objects: anon upload, staff read, editor delete

alter table public.delegations
    add column if not exists roster_path text;

comment on column public.delegations.roster_path is
    'Object path inside the `delegation-rosters` storage bucket, if a spreadsheet (.xlsx, .xls, .ods, .csv) was uploaded.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'delegation-rosters',
    'delegation-rosters',
    false,
    10485760,
    null
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "anyone may upload delegation rosters" on storage.objects;
create policy "anyone may upload delegation rosters"
    on storage.objects
    for insert
    to anon
    with check (bucket_id = 'delegation-rosters');

drop policy if exists "staff read delegation rosters" on storage.objects;
create policy "staff read delegation rosters"
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'delegation-rosters'
        and (select private.staff_role()) is not null
    );

drop policy if exists "editors delete delegation rosters" on storage.objects;
create policy "editors delete delegation rosters"
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'delegation-rosters'
        and (select private.staff_role()) = 'editor'
    );
