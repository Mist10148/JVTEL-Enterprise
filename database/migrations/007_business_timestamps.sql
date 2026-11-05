-- Backfill sale item timestamps from their parent sale. Other historical creation
-- times are unavailable, so use the existing update time for settings/permissions.
begin;
alter table sale_items add column if not exists created_at timestamptz;
alter table sale_items add column if not exists updated_at timestamptz;
update sale_items i set created_at = coalesce(i.created_at, s.created_at),
    updated_at = coalesce(i.updated_at, s.created_at)
from sales s where i.sale_id = s.id and (i.created_at is null or i.updated_at is null);
update sale_items set created_at = coalesce(created_at, now()), updated_at = coalesce(updated_at, created_at, now())
where created_at is null or updated_at is null;
alter table sale_items alter column created_at set default now(), alter column created_at set not null,
    alter column updated_at set default now(), alter column updated_at set not null;
alter table journal_lines add column if not exists created_at timestamptz;
update journal_lines l set created_at = j.created_at from journal_entries j
where l.journal_id = j.id and l.created_at is null;
update journal_lines set created_at = now() where created_at is null;
alter table journal_lines alter column created_at set default now(), alter column created_at set not null;
alter table settings add column if not exists created_at timestamptz;
update settings set created_at = coalesce(updated_at, now()) where created_at is null;
alter table settings alter column created_at set default now(), alter column created_at set not null;
alter table role_permissions add column if not exists created_at timestamptz;
update role_permissions set created_at = coalesce(updated_at, now()) where created_at is null;
alter table role_permissions alter column created_at set default now(), alter column created_at set not null;
drop trigger if exists trg_sale_items_updated_at on sale_items;
create trigger trg_sale_items_updated_at before update on sale_items for each row execute function set_updated_at();
drop trigger if exists trg_settings_updated_at on settings;
create trigger trg_settings_updated_at before update on settings for each row execute function set_updated_at();
commit;
