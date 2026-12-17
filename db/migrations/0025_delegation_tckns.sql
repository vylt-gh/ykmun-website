-- Add member T.C. identity numbers list to delegations and include it in the
-- `anon` INSERT RLS policy when no roster spreadsheet is uploaded.

alter table public.delegations
    add column if not exists member_tckns text;

comment on column public.delegations.member_tckns is
    'Newline-separated list of delegation member T.C. identity numbers.';

drop policy if exists "anyone may register a delegation" on public.delegations;
create policy "anyone may register a delegation"
    on public.delegations
    for insert
    to anon
    with check (
        status = 'pending'
        and length(trim(coalesce(group_type, ''))) > 0
        and length(trim(coalesce(organisation, ''))) >= 2
        and length(trim(coalesce(contact_name, ''))) >= 2
        and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
        and length(trim(coalesce(phone, ''))) > 0
        and headcount between 1 and 500
        and (
            length(trim(coalesce(roster_path, ''))) > 0
            or (
                length(trim(coalesce(member_names, ''))) > 0
                and length(trim(coalesce(member_emails, ''))) > 0
                and length(trim(coalesce(member_phones, ''))) > 0
                and length(trim(coalesce(member_tckns, ''))) > 0
                and length(trim(coalesce(member_experiences, ''))) > 0
            )
        )
    );
