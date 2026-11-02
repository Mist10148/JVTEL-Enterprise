-- Production RAG foundation. Run after database/schema.sql and seed.sql.

create extension if not exists vector;

create table if not exists rag_documents (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    uploaded_by     bigint not null references users(id) on delete restrict,
    name            text not null,
    storage_path    text not null,
    file_type       text not null check (file_type in ('pdf', 'docx', 'txt', 'csv')),
    checksum        text not null,
    audience        text not null check (audience in ('public', 'internal')),
    allowed_roles   user_role[] not null default '{}',
    status          text not null default 'pending' check (status in ('pending', 'indexing', 'ready', 'failed')),
    error_message   text,
    chunk_count     integer not null default 0,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    unique (business_id, storage_path),
    unique (business_id, checksum)
);
create index if not exists idx_rag_documents_access
    on rag_documents (business_id, audience, status);

create table if not exists rag_chunks (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    document_id     bigint not null references rag_documents(id) on delete cascade,
    chunk_number    integer not null check (chunk_number >= 0),
    content         text not null,
    content_hash    text not null,
    embedding       vector(768) not null,
    created_at      timestamptz not null default now(),
    unique (document_id, chunk_number)
);
create index if not exists idx_rag_chunks_document on rag_chunks (document_id);
create index if not exists idx_rag_chunks_embedding on rag_chunks
    using hnsw (embedding vector_cosine_ops);

create table if not exists ai_audit_events (
    id              bigserial primary key,
    business_id     bigint not null references businesses(id) on delete cascade,
    user_id         bigint references users(id) on delete set null,
    channel         text not null check (channel in ('public', 'staff')),
    outcome         text not null,
    request_id      uuid not null default gen_random_uuid(),
    prompt_hash     text not null,
    retrieval_count integer not null default 0,
    tool_name       text,
    created_at      timestamptz not null default now()
);
create index if not exists idx_ai_audit_events_business_date
    on ai_audit_events (business_id, created_at desc);

drop trigger if exists trg_rag_documents_updated_at on rag_documents;
create trigger trg_rag_documents_updated_at before update on rag_documents
    for each row execute function set_updated_at();

alter table rag_documents enable row level security;
alter table rag_chunks enable row level security;
alter table ai_audit_events enable row level security;

insert into storage.buckets (id, name, public)
values ('msmease-ai-knowledge', 'msmease-ai-knowledge', false)
on conflict (id) do update set public = false;
