-- ENGINOVA authentication migration (Supabase / PostgreSQL) — idempotent.
-- Apply AFTER sql/schema.sql in the Supabase SQL editor.
-- Runs entirely on the database server: RLS + triggers, no service-role key
-- is ever needed by the app.

-- 1. Roles on the profile ----------------------------------------------------
alter table profiles add column if not exists role text not null default 'customer';
alter table profiles add column if not exists updated_at timestamptz default now();

do $$ begin
  alter table profiles add constraint profiles_role_check
    check (role in ('customer','professional','company','supplier','student'));
exception when duplicate_object then null; end $$;

-- 2. Quotation fields the workspace stores -----------------------------------
alter table quotations add column if not exists number text;
alter table quotations add column if not exists title text;
alter table quotations add column if not exists client text;
alter table quotations add column if not exists data jsonb;

-- 3. Diagrams stored per project ----------------------------------------------
create table if not exists project_diagrams (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  kind text not null,            -- solar|electrical|db|electronics
  title text,
  classification text not null default 'educational',
  svg text not null,
  meta jsonb,
  created_at timestamptz default now()
);

-- 4. Profile auto-creation on signup ------------------------------------------
create or replace function enginova.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data->>'role' in ('customer','professional','company','supplier','student')
      then new.raw_user_meta_data->>'role' else 'customer' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function enginova.handle_new_user();

-- 5. Row Level Security --------------------------------------------------------
alter table project_diagrams enable row level security;

create policy "own rows" on project_diagrams
  for all using (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid()))
  with check (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid()));
