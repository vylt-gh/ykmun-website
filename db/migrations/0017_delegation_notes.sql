-- Add optional notes ("Anything else you would like to add") to delegations.

alter table public.delegations
    add column if not exists notes text;

comment on column public.delegations.notes is
    'Additional notes provided by the delegation contact (optional).';
