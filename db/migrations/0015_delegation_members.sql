-- Add all member emails and phone numbers to delegation registrations.

alter table public.delegations
    add column if not exists member_emails text,
    add column if not exists member_phones text;

comment on column public.delegations.member_emails is
    'Email addresses of delegation members (one per line).';

comment on column public.delegations.member_phones is
    'Phone numbers of delegation members (one per line).';
