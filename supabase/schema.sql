-- ─── Expos ────────────────────────────────────────────────────────────────────
create table if not exists expos (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users(id) on delete cascade,
  name        text        not null,
  imported_at timestamptz not null default now(),
  data        jsonb       not null,
  created_at  timestamptz not null default now()
);

alter table expos enable row level security;

create policy "Users manage their own expos"
  on expos for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── Products ─────────────────────────────────────────────────────────────────
create table if not exists products (
  id         uuid          primary key default gen_random_uuid(),
  user_id    uuid          not null references auth.users(id) on delete cascade,
  name       text          not null,
  price      numeric(10,2) not null default 0,
  category   text          not null default 'other',
  created_at timestamptz   not null default now()
);

alter table products enable row level security;

create policy "Users manage their own products"
  on products for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ─── User Settings ────────────────────────────────────────────────────────────
create table if not exists user_settings (
  user_id        uuid          primary key references auth.users(id) on delete cascade,
  goal_target    numeric(10,2) not null default 1000,
  goal_enabled   boolean       not null default false,
  active_expo_id uuid          references expos(id) on delete set null,
  updated_at     timestamptz   not null default now()
);

alter table user_settings enable row level security;

create policy "Users manage their own settings"
  on user_settings for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);
