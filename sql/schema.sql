-- ENGINOVA database schema (Supabase / PostgreSQL)
-- Apply in Supabase SQL editor. Uses RLS: users only ever see their own data.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  company text,
  country text,
  preferred_standard text,      -- e.g. 'IEC', 'NEC', 'BS'
  units text default 'metric',  -- 'metric' | 'imperial'
  created_at timestamptz default now()
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  address text,
  created_at timestamptz default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  name text not null,
  discipline text not null,      -- solar|electrical|wiring|power|mechanical|civil|electronics
  country text,
  standard text,                 -- applicable standard for this project
  status text default 'draft',   -- draft|active|archived
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Saved calculation inputs + engine outputs, verbatim
create table if not exists project_calculations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  module text not null,          -- which calculator produced it
  tool text not null,            -- e.g. voltageDrop, batteryCapacity
  inputs jsonb not null,
  result jsonb not null,         -- value, unit, formula, steps, assumptions
  created_at timestamptz default now()
);

-- Equipment catalogue. Verification is explicit: never present unverified specs as current.
create table if not exists equipment (
  id uuid primary key default gen_random_uuid(),
  owner uuid references auth.users(id) on delete cascade, -- null = public catalogue entry
  category text not null,        -- solar_panel|inverter|battery|charge_controller|breaker|cable|...
  manufacturer text,
  model text,
  specs jsonb,                   -- datasheet values as provided
  price numeric(12,2),
  currency text,
  country_availability text[],
  source_url text,
  verified boolean default false,
  verified_at timestamptz,
  created_at timestamptz default now()
);

-- Quotations
create table if not exists quotations (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  customer_id uuid references customers(id) on delete set null,
  currency text not null default 'USD',
  labour numeric(12,2) default 0,
  other_charges numeric(12,2) default 0,
  discount numeric(12,2) default 0,
  tax_percent numeric(5,2) default 0,
  status text default 'draft',
  created_at timestamptz default now()
);

create table if not exists quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations(id) on delete cascade,
  description text not null,
  quantity numeric(12,2) not null default 1,
  unit_price numeric(12,2) not null default 0
);

-- Row Level Security
alter table customers            enable row level security;
alter table projects             enable row level security;
alter table project_calculations enable row level security;
alter table equipment            enable row level security;
alter table quotations           enable row level security;
alter table quotation_items      enable row level security;
alter table profiles             enable row level security;

create policy "own rows" on customers            for all using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "own rows" on projects             for all using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "own rows" on project_calculations for all using (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid())) with check (exists (select 1 from projects p where p.id = project_id and p.owner = auth.uid()));
create policy "public read + own write" on equipment for select using (verified or owner = auth.uid());
create policy "own equipment" on equipment for all using (owner = auth.uid() or owner is null) with check (owner = auth.uid());
create policy "own rows" on quotations           for all using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "own items" on quotation_items     for all using (exists (select 1 from quotations q where q.id = quotation_id and q.owner = auth.uid())) with check (exists (select 1 from quotations q where q.id = quotation_id and q.owner = auth.uid()));
create policy "own profile" on profiles          for all using (auth.uid() = id) with check (auth.uid() = id);
