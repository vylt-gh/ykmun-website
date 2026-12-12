-- Allow authenticated editors to upload (and replace) photos in `application-photos`.

drop policy if exists "editors upload application photos" on storage.objects;
create policy "editors upload application photos"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'application-photos'
        and (select private.staff_role()) = 'editor'
    );
