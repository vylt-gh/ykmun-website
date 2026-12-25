-- Audit hardening: close soft-delete bypass on anon INSERT, validate storage
-- path patterns on anon INSERT, guard tc_number casts with CASE, restrict
-- delegation-rosters MIME types, and mirror path/ext regex on editor uploads.

drop policy if exists "anyone may submit an application" on public.applications;
create policy "anyone may submit an application"
    on public.applications
    for insert
    to anon
    with check (
        deleted_at is null
        and payment_state = 'unpaid'
        and status = 'pending'
        and application_type in ('delegate', 'admin', 'press', 'trainee')
        and length(trim(coalesce(full_name, ''))) >= 2
        and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
        and length(trim(coalesce(phone, ''))) > 0
        and length(trim(coalesce(school_grade, ''))) > 0
        and length(trim(coalesce(experience, ''))) > 0
        and birth_date is not null
        and case
            when tc_number ~ '^[1-9][0-9]{10}$'
                 and tc_number not in (
                     '11111111110', '22222222220', '33333333330',
                     '44444444440', '55555555550', '66666666660',
                     '77777777770', '88888888880', '99999999990'
                 )
            then
                (
                    ((
                        substr(tc_number, 1, 1)::int + substr(tc_number, 3, 1)::int +
                        substr(tc_number, 5, 1)::int + substr(tc_number, 7, 1)::int +
                        substr(tc_number, 9, 1)::int
                    ) * 7 - (
                        substr(tc_number, 2, 1)::int + substr(tc_number, 4, 1)::int +
                        substr(tc_number, 6, 1)::int + substr(tc_number, 8, 1)::int
                    )) % 10 + 10
                ) % 10 = substr(tc_number, 10, 1)::int
                and (
                    substr(tc_number, 1, 1)::int + substr(tc_number, 2, 1)::int +
                    substr(tc_number, 3, 1)::int + substr(tc_number, 4, 1)::int +
                    substr(tc_number, 5, 1)::int + substr(tc_number, 6, 1)::int +
                    substr(tc_number, 7, 1)::int + substr(tc_number, 8, 1)::int +
                    substr(tc_number, 9, 1)::int + substr(tc_number, 10, 1)::int
                ) % 10 = substr(tc_number, 11, 1)::int
            else false
        end
        and consent_at is not null
        and length(trim(coalesce(consent_version, ''))) > 0
        and (photo_path is null or photo_path ~* '^[^/]+\.(jpe?g|png|webp)$')
        and (
            application_type not in ('delegate', 'trainee')
            or length(trim(coalesce(motivation, ''))) >= 150
        )
        and (
            application_type <> 'delegate'
            or (
                length(trim(coalesce(committee_1, ''))) > 0
                and length(trim(coalesce(committee_2, ''))) > 0
                and length(trim(coalesce(committee_3, ''))) > 0
                and committee_1 <> committee_2
                and committee_1 <> committee_3
                and committee_2 <> committee_3
            )
        )
        and (
            application_type <> 'press'
            or length(trim(coalesce(camera_model, ''))) > 0
        )
        and (
            application_type <> 'trainee'
            or (
                length(trim(coalesce(trainee_q1, ''))) >= 150
                and length(trim(coalesce(trainee_q2, ''))) >= 150
                and length(trim(coalesce(trainee_q3, ''))) >= 150
                and length(trim(coalesce(trainee_q4, ''))) >= 150
            )
        )
    );

drop policy if exists "anyone may register a delegation" on public.delegations;
create policy "anyone may register a delegation"
    on public.delegations
    for insert
    to anon
    with check (
        deleted_at is null
        and status = 'pending'
        and length(trim(coalesce(group_type, ''))) > 0
        and length(trim(coalesce(organisation, ''))) >= 2
        and length(trim(coalesce(contact_name, ''))) >= 2
        and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
        and length(trim(coalesce(phone, ''))) > 0
        and headcount between 1 and 500
        and (roster_path is null or roster_path ~* '^[^/]+\.(xlsx|xls|ods|csv)$')
        and (
            (roster_path is not null and roster_path ~* '^[^/]+\.(xlsx|xls|ods|csv)$')
            or (
                length(trim(coalesce(member_names, ''))) > 0
                and length(trim(coalesce(member_emails, ''))) > 0
                and length(trim(coalesce(member_phones, ''))) > 0
                and length(trim(coalesce(member_tckns, ''))) > 0
                and length(trim(coalesce(member_experiences, ''))) > 0
            )
        )
    );

drop policy if exists "editors upload application photos" on storage.objects;
create policy "editors upload application photos"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'application-photos'
        and (select private.staff_role()) = 'editor'
        and name ~* '^(badges/(delegate|admin|press|trainee|chair|staff|academy|secretariat|security|entertainment|executive)/)?[^/]+\.(jpe?g|png|webp)$'
    );

update storage.buckets
set allowed_mime_types = array[
    'text/csv',
    'application/csv',
    'text/plain',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.oasis.opendocument.spreadsheet',
    'application/octet-stream'
]
where id = 'delegation-rosters';
