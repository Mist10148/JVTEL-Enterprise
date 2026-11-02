alter table ai_audit_events add column if not exists client_hash text not null default '';
create index if not exists idx_ai_audit_events_public_rate
    on ai_audit_events (business_id, channel, client_hash, created_at desc);
