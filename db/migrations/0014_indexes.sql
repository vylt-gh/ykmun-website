-- Indexes for admin panel sorting by submission timestamp.

create index if not exists applications_created_at_idx
    on public.applications (created_at desc);

create index if not exists delegations_created_at_idx
    on public.delegations (created_at desc);
