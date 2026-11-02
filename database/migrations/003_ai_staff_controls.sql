-- Privacy-minimized metadata for the dedicated staff AI phase.

alter table ai_audit_events
    add column if not exists request_mode text not null default 'chat',
    add column if not exists draft_type text;

do $$
begin
    if not exists (
        select 1 from pg_constraint where conname = 'ai_audit_events_request_mode_check'
    ) then
        alter table ai_audit_events
            add constraint ai_audit_events_request_mode_check check (request_mode in ('chat', 'draft'));
    end if;

    if not exists (
        select 1 from pg_constraint where conname = 'ai_audit_events_draft_type_check'
    ) then
        alter table ai_audit_events
            add constraint ai_audit_events_draft_type_check check (
                draft_type is null or draft_type in ('customer_reply', 'quote', 'supplier_email', 'product_description')
            );
    end if;
end $$;

create index if not exists idx_ai_audit_events_business_mode_date
    on ai_audit_events (business_id, request_mode, created_at desc);
