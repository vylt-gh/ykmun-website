-- Add references field for trainee applications.

alter table public.applications
    add column if not exists trainee_references text;

comment on column public.applications.trainee_references is
    'References listed by trainee applicants (optional).';
