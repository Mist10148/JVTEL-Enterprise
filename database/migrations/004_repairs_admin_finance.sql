-- Additive operations and finance migration for MSMease.
-- Apply after database/schema.sql, seed.sql and 001-003. No existing rows are rewritten.
-- (Originally committed as 20261102_repairs_admin_finance.sql; renamed to keep NNN_ order.)

create table if not exists repair_parts (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    job_id          bigint not null references repair_jobs(id) on delete restrict,
    product_id      bigint not null references products(id) on delete restrict,
    qty             integer not null check (qty > 0),
    unit_cost       numeric(12,2) not null check (unit_cost >= 0),
    unit_price      numeric(12,2) not null default 0 check (unit_price >= 0),
    user_id         bigint references users(id) on delete set null,
    created_at      timestamptz not null default now()
);
alter table repair_parts add column if not exists unit_price numeric(12,2) not null default 0 check (unit_price >= 0);
alter table repair_jobs add column if not exists invoice_total numeric(12,2) not null default 0 check (invoice_total >= 0);
alter table repair_jobs add column if not exists paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0 and paid_amount <= invoice_total);

create table if not exists repair_payments (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    job_id          bigint not null references repair_jobs(id) on delete restrict,
    method          payment_method not null,
    amount          numeric(12,2) not null check (amount > 0),
    reference       text,
    recorded_by     bigint references users(id) on delete set null,
    created_at      timestamptz not null default now()
);
create index if not exists idx_repair_payments_job on repair_payments(business_id, job_id, created_at);
create index if not exists idx_repair_parts_job on repair_parts(business_id, job_id);

create table if not exists accounts (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    code            text not null,
    name            text not null,
    account_type    text not null check (account_type in ('asset','liability','equity','revenue','expense')),
    is_system       boolean not null default false,
    is_active       boolean not null default true,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, code)
);

create table if not exists journal_entries (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    entry_no        text not null,
    entry_date      date not null default current_date,
    memo            text not null,
    source_type     text,
    source_id       bigint,
    status          text not null default 'posted' check (status in ('posted','reversed')),
    created_by      bigint references users(id) on delete set null,
    created_at      timestamptz not null default now(),
    unique (business_id, entry_no)
);
create unique index if not exists idx_journal_source_once
    on journal_entries(business_id, source_type, source_id)
    where source_type is not null and source_id is not null;
create index if not exists idx_journal_entries_date
    on journal_entries(business_id, entry_date, id);

create table if not exists journal_lines (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    journal_id      bigint not null references journal_entries(id) on delete cascade,
    account_id      bigint not null references accounts(id) on delete restrict,
    description     text,
    debit           numeric(12,2) not null default 0 check (debit >= 0),
    credit          numeric(12,2) not null default 0 check (credit >= 0),
    check ((debit = 0 and credit > 0) or (credit = 0 and debit > 0))
);
create index if not exists idx_journal_lines_account on journal_lines(business_id, account_id, journal_id);

create table if not exists expenses (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    expense_no      text not null,
    account_id      bigint not null references accounts(id) on delete restrict,
    payment_account_id bigint not null references accounts(id) on delete restrict,
    amount          numeric(12,2) not null check (amount > 0),
    expense_date    date not null default current_date,
    description     text not null,
    receipt_url     text,
    journal_id      bigint references journal_entries(id) on delete restrict,
    created_by      bigint references users(id) on delete set null,
    created_at      timestamptz not null default now(),
    unique (business_id, expense_no)
);
create index if not exists idx_expenses_business_date on expenses(business_id, expense_date);

create table if not exists role_permissions (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    role            user_role not null,
    feature         text not null check (feature in ('repairs','purchases','customers','warranties','accounting','reports','audit','user_management','settings')),
    can_view        boolean not null default false,
    can_create      boolean not null default false,
    can_edit        boolean not null default false,
    can_delete      boolean not null default false,
    updated_at      timestamptz not null default now(),
    unique (business_id, role, feature)
);
alter table customers add column if not exists tags jsonb not null default '[]'::jsonb;

create table if not exists warranty_claims (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    claim_no        text not null,
    warranty_id     bigint not null references warranties(id) on delete restrict,
    customer_id     bigint references customers(id) on delete set null,
    repair_job_id   bigint references repair_jobs(id) on delete set null,
    issue           text not null,
    status          text not null default 'new' check (status in ('new','approved','denied','repaired','closed')),
    resolution      text,
    created_by      bigint references users(id) on delete set null,
    updated_by      bigint references users(id) on delete set null,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, claim_no)
);
create index if not exists idx_warranty_claims_business_status
    on warranty_claims(business_id, status, created_at desc);
drop trigger if exists trg_warranty_claims_updated_at on warranty_claims;
create trigger trg_warranty_claims_updated_at before update on warranty_claims
    for each row execute function set_updated_at();
drop trigger if exists trg_role_permissions_updated_at on role_permissions;
create trigger trg_role_permissions_updated_at before update on role_permissions
    for each row execute function set_updated_at();

create or replace function assert_journal_balanced(p_business_id bigint, p_journal_id bigint)
returns void as $$
declare
    current_status text;
    line_count integer;
    debit_total numeric(14,2);
    credit_total numeric(14,2);
begin
    select status into current_status
    from journal_entries where id = p_journal_id and business_id = p_business_id;
    if not found or current_status <> 'posted' then
        return;
    end if;
    select count(*), coalesce(sum(debit), 0), coalesce(sum(credit), 0)
      into line_count, debit_total, credit_total
    from journal_lines where journal_id = p_journal_id and business_id = p_business_id;
    if line_count < 2 or debit_total <= 0 or debit_total <> credit_total then
        raise exception 'Posted journal entry % must have at least two balanced lines', p_journal_id
            using errcode = '23514';
    end if;
end;
$$ language plpgsql;

create or replace function check_journal_balance_trigger()
returns trigger as $$
begin
    if tg_table_name = 'journal_lines' then
        if tg_op <> 'INSERT' then
            perform assert_journal_balanced(old.business_id, old.journal_id);
        end if;
        if tg_op <> 'DELETE' then
            perform assert_journal_balanced(new.business_id, new.journal_id);
        end if;
    else
        if tg_op = 'DELETE' then
            perform assert_journal_balanced(old.business_id, old.id);
        else
            perform assert_journal_balanced(new.business_id, new.id);
        end if;
    end if;
    return null;
end;
$$ language plpgsql;

drop trigger if exists trg_journal_entries_balanced on journal_entries;
create constraint trigger trg_journal_entries_balanced
    after insert or update on journal_entries
    deferrable initially deferred
    for each row execute function check_journal_balance_trigger();

drop trigger if exists trg_journal_lines_balanced on journal_lines;
create constraint trigger trg_journal_lines_balanced
    after insert or update or delete on journal_lines
    deferrable initially deferred
    for each row execute function check_journal_balance_trigger();

drop trigger if exists trg_accounts_updated_at on accounts;
create trigger trg_accounts_updated_at before update on accounts
    for each row execute function set_updated_at();

insert into accounts (business_id, code, name, account_type, is_system)
select b.id, seed.code, seed.name, seed.account_type, true
from businesses b
cross join (values
    ('1000','Cash','asset'),
    ('1010','E-wallets and bank','asset'),
    ('1100','Accounts receivable','asset'),
    ('1200','Inventory','asset'),
    ('2000','Accounts payable','liability'),
    ('2100','Tax payable','liability'),
    ('3000','Owner equity','equity'),
    ('4000','Sales revenue','revenue'),
    ('4100','Repair revenue','revenue'),
    ('5000','Cost of goods sold','expense'),
    ('6000','Operating expenses','expense')
) as seed(code, name, account_type)
on conflict (business_id, code) do nothing;

do $$
declare t text;
begin
    foreach t in array array['repair_parts','repair_payments','accounts','journal_entries','journal_lines','expenses','role_permissions','warranty_claims']
    loop
        execute format('alter table %I enable row level security', t);
    end loop;
end $$;
