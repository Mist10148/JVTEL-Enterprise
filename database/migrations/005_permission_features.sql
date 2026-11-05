-- Lets role permissions and module switches cover every feature the API checks.
-- Adds dashboard, sales, inventory, and website to the allowed role_permissions features.
-- Apply after 004_repairs_admin_finance.sql. Safe to run more than once.

alter table role_permissions drop constraint if exists role_permissions_feature_check;

alter table role_permissions
    add constraint role_permissions_feature_check check (feature in (
        'dashboard', 'sales', 'inventory', 'repairs', 'purchases', 'customers', 'warranties',
        'website', 'accounting', 'reports', 'audit', 'user_management', 'settings'
    ));
