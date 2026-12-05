-- Read-only deployment verification. Run after schema.sql, seed.sql, and migrations.

with expected_tables(table_name) as (
    values
        ('users'), ('categories'), ('products'), ('product_units'),
        ('stock_movements'), ('customers'), ('sales'), ('sale_items'),
        ('payments'), ('repair_jobs'), ('repair_status_log'), ('warranties'),
        ('testimonials'), ('faqs'), ('inquiries'), ('settings'), ('audit_log'),
        ('rag_documents'), ('rag_chunks'), ('ai_audit_events'),
        ('repair_parts'), ('repair_payments'), ('accounts'), ('journal_entries'),
        ('journal_lines'), ('expenses'), ('role_permissions'), ('warranty_claims'), ('public_chat_reviews')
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
      'expenses', 'role_permissions', 'warranty_claims', 'public_chat_reviews'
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


-- Foundation checks: every tenant table needs a non-null tenant foreign key,
-- primary key, creation timestamp and RLS. Updated timestamps are required on
-- mutable records that already use them, including the three migration targets.
with expected(table_name) as (
    values ('businesses'), ('users'), ('categories'), ('products'), ('product_units'),
      ('stock_movements'), ('customers'), ('sales'), ('sale_items'), ('payments'),
      ('repair_jobs'), ('repair_status_log'), ('warranties'), ('testimonials'), ('faqs'),
      ('inquiries'), ('settings'), ('audit_log'), ('rag_documents'), ('rag_chunks'),
      ('ai_audit_events'), ('repair_parts'), ('repair_payments'), ('accounts'),
      ('journal_entries'), ('journal_lines'), ('expenses'), ('role_permissions'), ('warranty_claims'), ('public_chat_reviews')
)
select e.table_name,
    exists (select 1 from information_schema.table_constraints c where c.table_schema = 'public'
        and c.table_name = e.table_name and c.constraint_type = 'PRIMARY KEY') as has_primary_key,
    (e.table_name = 'businesses' or exists (
        select 1 from information_schema.columns c
        join information_schema.key_column_usage k on k.table_schema = c.table_schema
          and k.table_name = c.table_name and k.column_name = c.column_name
        join information_schema.referential_constraints r on r.constraint_schema = k.constraint_schema
          and r.constraint_name = k.constraint_name
        join information_schema.constraint_column_usage u on u.constraint_schema = r.unique_constraint_schema
          and u.constraint_name = r.unique_constraint_name
        where c.table_schema = 'public' and c.table_name = e.table_name and c.column_name = 'business_id'
          and c.is_nullable = 'NO' and u.table_schema = 'public' and u.table_name = 'businesses' and u.column_name = 'id'
    )) as has_tenant_key,
    exists (select 1 from information_schema.columns c where c.table_schema = 'public'
        and c.table_name = e.table_name and c.column_name = 'created_at' and c.is_nullable = 'NO'
        and c.column_default is not null) as has_created_at,
    coalesce((select p.rowsecurity from pg_tables p where p.schemaname = 'public' and p.tablename = e.table_name), false) as rls_enabled
from expected e order by e.table_name;

select e.table_name,
    exists (select 1 from information_schema.columns c where c.table_schema = 'public'
        and c.table_name = e.table_name and c.column_name = 'updated_at'
        and c.is_nullable = 'NO' and c.column_default is not null) as has_updated_at,
    exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname = e.table_name and t.tgname = 'trg_' || e.table_name || '_updated_at'
          and not t.tgisinternal and t.tgenabled <> 'D') as has_update_trigger
from (values ('sale_items'), ('settings'), ('role_permissions')) e(table_name);

-- JVTEL business update (009).
select
    exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products'
        and column_name = 'track_stock' and is_nullable = 'NO') as products_track_stock_exists,
    exists(select 1 from settings where business_id = 1 and key = 'repair_services'
        and jsonb_array_length(value->'items') > 0) as repair_services_seeded,
    coalesce((select (value->>'maya')::boolean or (value->>'card')::boolean or (value->>'bank')::boolean
        from settings where business_id = 1 and key = 'payment_methods'), true) = false as only_cash_and_gcash_enabled;

select
    exists(select 1 from information_schema.tables where table_schema = 'public' and table_name = 'php_sessions') as php_sessions_table_exists,
    coalesce((select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'php_sessions'), false) as php_sessions_rls_enabled;
