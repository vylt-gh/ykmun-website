-- Add member names list to delegations.

alter table public.delegations
    add column if not exists member_names text;

comment on column public.delegations.member_names is
    'Newline-separated list of delegation member full names.';
