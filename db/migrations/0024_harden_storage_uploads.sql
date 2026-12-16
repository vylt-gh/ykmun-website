-- Restrict anonymous storage uploads to expected filename extensions and flat object keys.
--
-- Supabase Storage's `allowed_mime_types` checks the caller-supplied Content-Type
-- header, which a direct API caller can spoof (e.g. uploading `.txt` or `.html`
-- with `Content-Type: image/jpeg`). Checking `name` in the `anon` INSERT RLS
-- policy blocks unexpected extensions and nested paths at the database layer.

drop policy if exists "anyone may upload application photos" on storage.objects;
create policy "anyone may upload application photos"
    on storage.objects
    for insert
    to anon
    with check (
        bucket_id = 'application-photos'
        and name ~* '^(badges/(delegate|admin|press|trainee|chair|staff)/)?[^/]+\.(jpe?g|png|webp)$'
    );

drop policy if exists "anyone may upload delegation rosters" on storage.objects;
create policy "anyone may upload delegation rosters"
    on storage.objects
    for insert
    to anon
    with check (
        bucket_id = 'delegation-rosters'
        and name ~* '^[^/]+\.(xlsx|xls|ods|csv)$'
    );
