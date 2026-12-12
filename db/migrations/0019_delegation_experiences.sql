-- Add member MUN experiences list to delegations.

alter table public.delegations
    add column if not exists member_experiences text;

comment on column public.delegations.member_experiences is
    'Newline-separated list of delegation member MUN experiences.';
