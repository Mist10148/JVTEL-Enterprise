-- PHP sessions stored in the database (src/DbSessionHandler.php).
-- Used when SESSION_DRIVER=database, and by default on Vercel, where session
-- files do not survive between requests. Safe to run twice.

create table if not exists php_sessions (
    id          text primary key,
    data        text not null default '',
    updated_at  timestamptz not null default now()
);

create index if not exists idx_php_sessions_updated_at on php_sessions(updated_at);

-- Sessions hold the signed-in user and CSRF token. Block Supabase's public REST API;
-- PHP connects as the database role and still has full access.
alter table php_sessions enable row level security;
