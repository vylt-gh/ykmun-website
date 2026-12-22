-- Switch editor deletes to soft-deletes and revoke hard DELETE privileges.
--
-- Even if the editor password is compromised, authenticated users can only mark
-- rows as deleted (`deleted_at`) and can no longer permanently DELETE rows or
-- storage files. Only direct database access (Supabase SQL Editor) can purge.

alter table public.applications
    add column if not exists deleted_at timestamptz;

alter table public.delegations
    add column if not exists deleted_at timestamptz;

comment on column public.applications.deleted_at is
    'Soft-delete timestamp set by editors. Null means active; non-null hides the row from normal views.';

comment on column public.delegations.deleted_at is
    'Soft-delete timestamp set by editors. Null means active; non-null hides the row from normal views.';

drop policy if exists "editors delete applications" on public.applications;
revoke delete on table public.applications from authenticated;

drop policy if exists "editors delete delegations" on public.delegations;
revoke delete on table public.delegations from authenticated;

drop policy if exists "editors delete application photos" on storage.objects;
drop policy if exists "editors delete delegation rosters" on storage.objects;
