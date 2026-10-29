-- ============================================================
-- MSMease database schema (PostgreSQL / Supabase)
-- Run this in the Supabase SQL Editor, then run seed.sql.
-- Every business table has business_id for multi-tenant use.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Enums -------------------------------------------
do $$ begin
    create type user_role as enum ('owner', 'manager', 'cashier', 'technician', 'bookkeeper');
exception when duplicate_object then null; end $$;

do $$ begin
    create type category_type as enum ('product', 'part', 'service');
exception when duplicate_object then null; end $$;

do $$ begin
    create type unit_status as enum ('in_stock', 'sold', 'returned', 'defective', 'in_repair');
exception when duplicate_object then null; end $$;

do $$ begin
    create type stock_reason as enum ('sale', 'purchase', 'return', 'adjustment', 'repair', 'transfer');
exception when duplicate_object then null; end $$;

do $$ begin
    create type sale_status as enum ('completed', 'voided', 'refunded', 'partially_refunded');
exception when duplicate_object then null; end $$;

do $$ begin
    create type payment_method as enum ('cash', 'gcash', 'maya', 'card', 'bank');
exception when duplicate_object then null; end $$;

do $$ begin
    create type repair_status as enum ('received', 'diagnosing', 'waiting_parts', 'repairing', 'ready', 'released', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
    create type warranty_source as enum ('sale', 'repair');
exception when duplicate_object then null; end $$;

-- ---------- Shared trigger: keep updated_at fresh ----------
create or replace function set_updated_at() returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

-- ---------- Businesses (tenants) ----------------------------
create table if not exists businesses (
    id              bigserial primary key,
    name            text not null,
    tagline         text,
    logo_url        text,
    address         text,
    phone           text,
    email           text,
    messenger_url   text,
    facebook_url    text,
    hours           text,
    primary_color   text default '#1e66f5',
    accent_color    text default '#22c55e',
    vat_registered  boolean not null default false,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

-- ---------- Users -------------------------------------------
create table if not exists users (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    name            text not null,
    email           text not null,
    password_hash   text not null,
    role            user_role not null default 'cashier',
    is_active       boolean not null default true,
    last_login_at   timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, email)
);

-- ---------- Catalog -----------------------------------------
create table if not exists categories (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    name            text not null,
    type            category_type not null default 'product',
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, name, type)
);

create table if not exists products (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    category_id     bigint references categories(id) on delete set null,
    sku             text,
    barcode         text,
    name            text not null,
    brand           text,
    description     text,
    variant         jsonb not null default '{}'::jsonb,  -- e.g. {"storage":"128GB","color":"Black","condition":"New"}
    cost_price      numeric(12,2) not null default 0,
    selling_price   numeric(12,2) not null default 0,
    stock_qty       integer not null default 0,
    reorder_point   integer not null default 0,
    is_serialized   boolean not null default false,       -- true = track each unit by IMEI/serial
    is_published    boolean not null default false,       -- true = show on public website
    warranty_days   integer not null default 0,
    image_url       text,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, sku)
);
create index if not exists idx_products_business  on products(business_id);
create index if not exists idx_products_category  on products(category_id);
create index if not exists idx_products_published on products(business_id, is_published);

create table if not exists product_units (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    product_id      bigint not null references products(id) on delete cascade,
    serial_or_imei  text not null,
    status          unit_status not null default 'in_stock',
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, serial_or_imei)
);

create table if not exists stock_movements (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    product_id      bigint not null references products(id) on delete cascade,
    qty_change      integer not null,
    reason          stock_reason not null,
    reference_id    bigint,                               -- sale_id, repair_job_id, etc.
    note            text,
    user_id         bigint references users(id) on delete set null,
    created_at      timestamptz not null default now()
);
create index if not exists idx_stock_movements_product on stock_movements(product_id);

-- ---------- Customers ---------------------------------------
create table if not exists customers (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    name            text not null,
    phone           text,
    email           text,
    notes           text,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
create index if not exists idx_customers_business on customers(business_id);

-- ---------- Sales -------------------------------------------
create table if not exists sales (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    receipt_no      text not null,
    customer_id     bigint references customers(id) on delete set null,
    cashier_id      bigint references users(id) on delete set null,
    subtotal        numeric(12,2) not null default 0,
    discount        numeric(12,2) not null default 0,
    tax             numeric(12,2) not null default 0,
    total           numeric(12,2) not null default 0,
    status          sale_status not null default 'completed',
    notes           text,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, receipt_no)
);
create index if not exists idx_sales_business_date on sales(business_id, created_at);

create table if not exists sale_items (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    sale_id         bigint not null references sales(id) on delete cascade,
    product_id      bigint not null references products(id),
    unit_id         bigint references product_units(id),
    qty             integer not null check (qty > 0),
    unit_price      numeric(12,2) not null,
    unit_cost       numeric(12,2) not null default 0,     -- cost snapshot for profit reports
    discount        numeric(12,2) not null default 0,
    line_total      numeric(12,2) not null
);
create index if not exists idx_sale_items_sale on sale_items(sale_id);

create table if not exists payments (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    sale_id         bigint not null references sales(id) on delete cascade,
    method          payment_method not null,
    amount          numeric(12,2) not null check (amount > 0),
    reference       text,                                 -- GCash/Maya ref no., card approval code
    created_at      timestamptz not null default now()
);

-- ---------- Repairs -----------------------------------------
create table if not exists repair_jobs (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    job_no          text not null,
    customer_id     bigint references customers(id) on delete set null,
    device          text not null,                        -- e.g. "iPhone 13 Pro"
    serial_or_imei  text,
    problem         text not null,
    condition_notes text,
    accessories     text,
    photo_urls      jsonb not null default '[]'::jsonb,
    technician_id   bigint references users(id) on delete set null,
    estimate        numeric(12,2),
    approved_at     timestamptz,
    labor_charge    numeric(12,2) not null default 0,
    status          repair_status not null default 'received',
    promised_on     date,
    released_at     timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, job_no)
);

create table if not exists repair_status_log (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    job_id          bigint not null references repair_jobs(id) on delete cascade,
    status          repair_status not null,
    note            text,
    user_id         bigint references users(id) on delete set null,
    created_at      timestamptz not null default now()
);

-- ---------- Warranty ----------------------------------------
create table if not exists warranties (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    source_type     warranty_source not null,
    source_id       bigint not null,                      -- sale_id or repair_job_id
    serial_or_imei  text,
    receipt_no      text,
    coverage        text,
    starts_on       date not null,
    ends_on         date not null,
    created_at      timestamptz not null default now()
);
create index if not exists idx_warranties_lookup on warranties(business_id, serial_or_imei);

-- ---------- Website content ---------------------------------
create table if not exists testimonials (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    customer_name   text not null,
    rating          smallint not null check (rating between 1 and 5),
    message         text not null,
    photo_url       text,
    is_approved     boolean not null default false,
    created_at      timestamptz not null default now()
);

create table if not exists faqs (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    question        text not null,
    answer          text not null,
    sort_order      integer not null default 0,
    is_published    boolean not null default true,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

create table if not exists inquiries (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    name            text not null,
    email           text,
    phone           text,
    message         text not null,
    status          text not null default 'new',          -- new | replied | closed
    created_at      timestamptz not null default now()
);

-- ---------- Settings & audit --------------------------------
create table if not exists settings (
    business_id     bigint not null references businesses(id) on delete cascade,
    key             text not null,
    value           jsonb not null,
    updated_at      timestamptz not null default now(),
    primary key (business_id, key)
);

create table if not exists audit_log (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    user_id         bigint references users(id) on delete set null,
    action          text not null,                        -- e.g. 'price_change', 'void_sale', 'stock_adjust'
    entity          text not null,                        -- table name
    entity_id       bigint,
    old_value       jsonb,
    new_value       jsonb,
    created_at      timestamptz not null default now()
);
create index if not exists idx_audit_log_business_date on audit_log(business_id, created_at);

-- ---------- updated_at triggers -----------------------------
do $$
declare t text;
begin
    foreach t in array array['businesses','users','categories','products','product_units',
                             'customers','sales','repair_jobs','faqs']
    loop
        execute format('drop trigger if exists trg_%1$s_updated_at on %1$I', t);
        execute format('create trigger trg_%1$s_updated_at before update on %1$I
                        for each row execute function set_updated_at()', t);
    end loop;
end $$;

-- ---------- Row Level Security ------------------------------
-- The PHP backend connects with the database role directly, so RLS is enabled
-- with no policies: this blocks access through Supabase's public REST API
-- (anon key) while PHP still has full access.
do $$
declare t text;
begin
    foreach t in array array['businesses','users','categories','products','product_units',
                             'stock_movements','customers','sales','sale_items','payments',
                             'repair_jobs','repair_status_log','warranties','testimonials',
                             'faqs','inquiries','settings','audit_log']
    loop
        execute format('alter table %I enable row level security', t);
    end loop;
end $$;
