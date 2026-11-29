-- BeautyMatch initial Supabase schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  skin_tone text,
  undertone text,
  skin_type text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text,
  category text,
  shade text,
  image_url text,
  product_url text,
  retailer text,
  currency text not null default 'BRL',
  current_price numeric(10,2),
  price_verified_at timestamptz,
  source text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_category_idx on public.products(category);
create index if not exists products_brand_idx on public.products(brand);
create index if not exists products_name_idx on public.products using gin (to_tsvector('portuguese', name));

create table if not exists public.product_price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  retailer text,
  price numeric(10,2) not null check(price >= 0),
  currency text not null default 'BRL',
  source_url text,
  observed_at timestamptz not null default now()
);
create index if not exists price_history_product_date_idx on public.product_price_history(product_id, observed_at desc);

create table if not exists public.user_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, product_id)
);

create table if not exists public.user_price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  alert_type text not null check(alert_type in ('price_drop','target_price','back_in_stock','new_product')),
  target_price numeric(10,2) check(target_price is null or target_price >= 0),
  is_active boolean not null default true,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id, product_id, alert_type)
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_date_idx on public.user_notifications(user_id, created_at desc);

create table if not exists public.product_watchlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, product_id)
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_price_history enable row level security;
alter table public.user_favorites enable row level security;
alter table public.user_price_alerts enable row level security;
alter table public.user_notifications enable row level security;
alter table public.product_watchlist enable row level security;

create policy "profiles own read" on public.profiles for select using (auth.uid() = id);
create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles own update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "products active public read" on public.products for select using (active);
create policy "price history public read" on public.product_price_history for select using (true);
create policy "favorites own read" on public.user_favorites for select using (auth.uid() = user_id);
create policy "favorites own insert" on public.user_favorites for insert with check (auth.uid() = user_id);
create policy "favorites own delete" on public.user_favorites for delete using (auth.uid() = user_id);
create policy "alerts own read" on public.user_price_alerts for select using (auth.uid() = user_id);
create policy "alerts own insert" on public.user_price_alerts for insert with check (auth.uid() = user_id);
create policy "alerts own update" on public.user_price_alerts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "alerts own delete" on public.user_price_alerts for delete using (auth.uid() = user_id);
create policy "notifications own read" on public.user_notifications for select using (auth.uid() = user_id);
create policy "notifications own update" on public.user_notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications own delete" on public.user_notifications for delete using (auth.uid() = user_id);
create policy "watchlist own read" on public.product_watchlist for select using (auth.uid() = user_id);
create policy "watchlist own insert" on public.product_watchlist for insert with check (auth.uid() = user_id);
create policy "watchlist own delete" on public.product_watchlist for delete using (auth.uid() = user_id);

-- Product and price records should be inserted/updated only by trusted backend jobs.
