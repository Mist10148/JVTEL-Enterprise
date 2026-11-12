-- ============================================================
-- MSMease seed data — JVTEL Enterprise (pilot business)
-- Run after schema.sql. Prices and products are SAMPLE data
-- until JVTEL provides its real inventory list.
-- ============================================================

insert into businesses (id, name, tagline, address, phone, email, messenger_url, facebook_url, hours, vat_registered)
values (
    1,
    'JVTEL Enterprise',
    'Your go-to shop for high quality GADGET NEEDS and REPAIR SERVICES!',
    '2nd Floor, Marymart Mall, Valeria Street, Iloilo City Proper, Iloilo City, Philippines',
    '0916-563-8486 / 0930-849-3100',
    'jvtelenterprise062426@gmail.com',
    'https://m.me/',            -- TODO: replace with JVTEL's Messenger link
    'https://www.facebook.com/', -- TODO: replace with JVTEL's Facebook page
    'Mon–Sun 9:00 AM – 6:00 PM (repair technicians from 10:00 AM)',
    false
)
on conflict (id) do nothing;
select setval('businesses_id_seq', (select max(id) from businesses));

-- Default owner account. Password: ChangeMe123!  (change after first login)
-- pgcrypto's bcrypt output is compatible with PHP password_verify().
insert into users (business_id, name, email, password_hash, role)
values (1, 'JVTEL Owner', 'owner@jvtel.local', crypt('ChangeMe123!', gen_salt('bf', 10)), 'owner')
on conflict (business_id, email) do nothing;

-- Stock is counted only for gadgets (Smartphones, Tablets); migration 009 adds
-- products.track_stock and marks the other product categories as untracked.
insert into categories (business_id, name, type) values
    (1, 'Smartphones',                           'product'),
    (1, 'Tablets',                               'product'),
    (1, 'Mobile Accessories',                    'product'),
    (1, 'CCTV & Security',                       'product'),
    (1, 'Storage Devices',                       'product'),
    (1, 'Computer & Gadget Upgrades',            'product'),
    (1, 'Other Electronics',                     'product'),
    (1, 'Screens',                               'part'),
    (1, 'Batteries',                             'part'),
    (1, 'Gadget Repair & Troubleshooting',       'service'),
    (1, 'Device Assessment & Diagnosis',         'service'),
    (1, 'Pre-owned iPhone Repair Assistance',    'service'),
    (1, 'Customer Support & Product Assistance', 'service')
on conflict do nothing;

-- warranty_days is the period JVTEL itself handles: brand-new gadgets 7 (replacement;
-- the 1-year manufacturer warranty is claimed at the brand's service center), pre-owned
-- gadgets 60, other accessories 7, cases and tempered glass 0.
insert into products (business_id, category_id, sku, name, brand, variant, cost_price, selling_price, stock_qty, reorder_point, is_serialized, is_published, warranty_days)
select 1, c.id, p.sku, p.name, p.brand, p.variant::jsonb, p.cost, p.price, p.qty, p.reorder, p.serialized, p.published, p.warranty
from (values
    ('Smartphones', 'IP15-128-BLK', 'iPhone 15',            'Apple',   '{"storage":"128GB","color":"Black","condition":"New"}', 46000, 49990, 3, 2, true,  true,    7),
    ('Smartphones', 'IP13-128-PO',  'iPhone 13',            'Apple',   '{"storage":"128GB","color":"Midnight","condition":"Pre-owned"}', 21000, 25990, 2, 1, true, true, 60),
    ('Smartphones', 'SGA55-256-BLU','Galaxy A55 5G',        'Samsung', '{"storage":"256GB","color":"Blue","condition":"New"}',  20000, 22990, 5, 2, true,  true,    7),
    ('Smartphones', 'RN13-128-GRY', 'Redmi Note 13',        'Xiaomi',  '{"storage":"128GB","color":"Gray","condition":"New"}',   8500,  9999, 8, 3, true,  true,    7),
    ('Tablets',     'IPAD10-64-SLV','iPad 10th Gen',        'Apple',   '{"storage":"64GB","color":"Silver","condition":"New"}', 21000, 23990, 2, 1, true,  true,    7),
    ('Mobile Accessories', 'ACC-CHG-20W', '20W USB-C Fast Charger','Generic','{}',                                              250,   499, 25, 10, false, true,    7),
    ('Mobile Accessories', 'ACC-TG-UNI',   'Tempered Glass',       'Generic', '{}',                                                      40,   150, 60, 20, false, true,    0),
    ('Screens',     'PRT-SCR-IP11', 'iPhone 11 LCD Screen', 'OEM',     '{}',                                                    1800,  3500, 4, 2, false, false,  30),
    ('Batteries',   'PRT-BAT-IP12', 'iPhone 12 Battery',    'OEM',     '{}',                                                     900,  1800, 5, 2, false, false,  30)
) as p(category, sku, name, brand, variant, cost, price, qty, reorder, serialized, published, warranty)
join categories c on c.business_id = 1 and c.name = p.category
on conflict (business_id, sku) do nothing;

-- FAQs and the repair starting-price list (settings key repair_services) come from
-- migrations/009_jvtel_business_update.sql, so they live in one place.

insert into testimonials (business_id, customer_name, rating, message, is_approved) values
    (1, 'Sample Customer', 5, 'Fast and friendly service! (placeholder — replace with real JVTEL reviews)', true)
on conflict do nothing;

insert into settings (business_id, key, value) values
    (1, 'payment_methods', '{"cash":true,"gcash":true,"maya":false,"card":false,"bank":false}'),
    (1, 'receipt',         '{"prefix":"OR-","next_number":1}'),
    (1, 'repair',          '{"job_prefix":"JOB-","next_number":1001}'),
    (1, 'ai',              '{"chatbot_enabled":true,"assistant_enabled":true,"language":"English/Taglish","tone":"friendly"}')
on conflict (business_id, key) do nothing;
