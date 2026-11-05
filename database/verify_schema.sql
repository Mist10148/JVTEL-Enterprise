-- Read-only deployment verification. Run after schema.sql, seed.sql, and migrations.

with expected_tables(table_name) as (
    values
        ('users'), ('categories'), ('products'), ('product_units'),
        ('stock_movements'), ('customers'), ('sales'), ('sale_items'),
        ('payments'), ('repair_jobs'), ('repair_status_log'), ('warranties'),
        ('testimonials'), ('faqs'), ('inquiries'), ('settings'), ('audit_log'),
        ('rag_documents'), ('rag_chunks'), ('ai_audit_events'),
        ('repair_parts'), ('repair_payments'), ('accounts'), ('journal_entries'),
        ('journal_lines'), ('expenses'), ('role_permissions'), ('warranty_claims')
)
select e.table_name, case when c.column_name is null then 'missing business_id' else 'ok' end as tenant_column
from expected_tables e
left join information_schema.columns c
    on c.table_schema = 'public' and c.table_name = e.table_name and c.column_name = 'business_id'
order by e.table_name;

select tablename, rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
  and tablename in (
      'businesses', 'users', 'categories', 'products', 'product_units', 'stock_movements',
      'customers', 'sales', 'sale_items', 'payments', 'repair_jobs', 'repair_status_log',
      'warranties', 'testimonials', 'faqs', 'inquiries', 'settings', 'audit_log',
      'rag_documents', 'rag_chunks', 'ai_audit_events',
      'repair_parts', 'repair_payments', 'accounts', 'journal_entries', 'journal_lines',
      'expenses', 'role_permissions', 'warranty_claims'
  )
order by tablename;

select
    exists(select 1 from users where business_id = 1 and email = 'owner@jvtel.local') as seeded_owner_exists,
    exists(select 1 from products where business_id = 1 and is_published = true) as seeded_public_catalog_exists,
    exists(select 1 from pg_indexes where schemaname = 'public' and indexname = 'idx_rag_chunks_embedding') as rag_vector_index_exists,
    exists(select 1 from storage.buckets where id = 'msmease-ai-knowledge' and public = false) as private_knowledge_bucket_exists;

select
    exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ai_audit_events' and column_name = 'request_mode') as ai_request_mode_exists,
    exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ai_audit_events' and column_name = 'draft_type') as ai_draft_type_exists;

-- Operations and finance migrations (004-006).
select
    (select count(*) from accounts where business_id = 1 and is_system = true) = 11 as standard_accounts_seeded,
    exists(select 1 from pg_trigger where tgname = 'trg_businesses_standard_accounts') as new_business_accounts_trigger_exists,
    exists(select 1 from pg_trigger where tgname = 'trg_journal_lines_balanced') as balanced_journal_trigger_exists,
    pg_get_constraintdef((select oid from pg_constraint where conname = 'role_permissions_feature_check')) like '%dashboard%'
        as permission_features_widened;
