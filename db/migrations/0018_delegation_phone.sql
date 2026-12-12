-- Add head delegate / contact phone number to delegations.

alter table public.delegations
    add column if not exists phone text;

comment on column public.delegations.phone is
    'Phone number for the delegation contact (head delegate or advisor).';
