-- Fix `application-photos` anon INSERT policy to include the roles used by /photo.
--
-- Migration 0024 only allowed delegate/admin/press/trainee/chair/staff under
-- `badges/<role>/`, which blocked uploads for academy, secretariat, security,
-- entertainment, and executive from photo.html.

drop policy if exists "anyone may upload application photos" on storage.objects;
create policy "anyone may upload application photos"
    on storage.objects
    for insert
    to anon
    with check (
        bucket_id = 'application-photos'
        and name ~* '^(badges/(delegate|admin|press|trainee|chair|staff|academy|secretariat|security|entertainment|executive)/)?[^/]+\.(jpe?g|png|webp)$'
    );
