-- Bank and e-wallet statement imports and manual journal matching.
-- Apply after schema.sql and the existing repairs/admin/finance migration.

create table if not exists reconciliation_imports (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    account_id      bigint not null references accounts(id) on delete restrict,
    source_name     text not null,
    row_count       integer not null check (row_count > 0 and row_count <= 500),
    imported_by     bigint references users(id) on delete set null,
    imported_at     timestamptz not null default now(),
    unique (business_id, id)
);

create table if not exists reconciliation_lines (
    id                      bigserial primary key,
    business_id             bigint not null references businesses(id) on delete cascade,
    import_id               bigint not null,
    row_number              integer not null check (row_number > 0),
    transaction_date        date not null,
    description             text not null,
    reference               text,
    amount                  numeric(12,2) not null check (amount <> 0),
    matched_journal_line_id bigint unique references journal_lines(id) on delete restrict,
    matched_by              bigint references users(id) on delete set null,
    matched_at              timestamptz,
    created_at              timestamptz not null default now(),
    unique (import_id, row_number),
    foreign key (business_id, import_id)
        references reconciliation_imports(business_id, id) on delete cascade,
    check (
        (matched_journal_line_id is null and matched_by is null and matched_at is null)
        or (matched_journal_line_id is not null and matched_at is not null)
    )
);

create index if not exists idx_reconciliation_imports_account_date
    on reconciliation_imports(business_id, account_id, imported_at desc);
create index if not exists idx_reconciliation_lines_import_status
    on reconciliation_lines(business_id, import_id, matched_journal_line_id);

alter table reconciliation_imports enable row level security;
alter table reconciliation_lines enable row level security;
