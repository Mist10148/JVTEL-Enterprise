-- Explicit human approval is bound to the exact public content reviewed.
create table if not exists public_chat_reviews (
    business_id bigint not null references businesses(id) on delete cascade,
    source_type text not null check (source_type in ('faq', 'product')),
    source_id bigint not null,
    content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
    created_at timestamptz not null default now(),
    primary key (business_id, source_type, source_id)
);
alter table public_chat_reviews enable row level security;
