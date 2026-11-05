-- Gives every business the standard chart of accounts that POS checkout and repair
-- release post to. 004 only seeded businesses that existed when it ran; this adds a
-- trigger for businesses created later and backfills any business still missing them.
-- Apply after 005_permission_features.sql. Safe to run more than once.

create or replace function seed_standard_accounts(p_business_id bigint)
returns void
language sql
as $$
    insert into accounts (business_id, code, name, account_type, is_system)
    select p_business_id, seed.code, seed.name, seed.account_type, true
    from (values
        ('1000','Cash','asset'),
        ('1010','E-wallets and bank','asset'),
        ('1100','Accounts receivable','asset'),
        ('1200','Inventory','asset'),
        ('2000','Accounts payable','liability'),
        ('2100','Tax payable','liability'),
        ('3000','Owner equity','equity'),
        ('4000','Sales revenue','revenue'),
        ('4100','Repair revenue','revenue'),
        ('5000','Cost of goods sold','expense'),
        ('6000','Operating expenses','expense')
    ) as seed(code, name, account_type)
    on conflict (business_id, code) do nothing;
$$;

create or replace function seed_standard_accounts_trigger()
returns trigger
language plpgsql
as $$
begin
    perform seed_standard_accounts(new.id);
    return new;
end;
$$;

drop trigger if exists trg_businesses_standard_accounts on businesses;
create trigger trg_businesses_standard_accounts
    after insert on businesses
    for each row execute function seed_standard_accounts_trigger();

select seed_standard_accounts(id) from businesses;
