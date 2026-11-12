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

insert into categories (business_id, name, type) values
    (1, 'Smartphones',  'product'),
    (1, 'Tablets',      'product'),
    (1, 'Accessories',  'product'),
    (1, 'Screens',      'part'),
    (1, 'Batteries',    'part'),
    (1, 'Phone Repair', 'service'),
    (1, 'Laptop Repair','service'),
    (1, 'Tablet Repair','service')
on conflict do nothing;

insert into products (business_id, category_id, sku, name, brand, variant, cost_price, selling_price, stock_qty, reorder_point, is_serialized, is_published, warranty_days)
select 1, c.id, p.sku, p.name, p.brand, p.variant::jsonb, p.cost, p.price, p.qty, p.reorder, p.serialized, p.published, p.warranty
from (values
    ('Smartphones', 'IP15-128-BLK', 'iPhone 15',            'Apple',   '{"storage":"128GB","color":"Black","condition":"New"}', 46000, 49990, 3, 2, true,  true,  365),
    ('Smartphones', 'SGA55-256-BLU','Galaxy A55 5G',        'Samsung', '{"storage":"256GB","color":"Blue","condition":"New"}',  20000, 22990, 5, 2, true,  true,  365),
    ('Smartphones', 'RN13-128-GRY', 'Redmi Note 13',        'Xiaomi',  '{"storage":"128GB","color":"Gray","condition":"New"}',   8500,  9999, 8, 3, true,  true,  365),
    ('Tablets',     'IPAD10-64-SLV','iPad 10th Gen',        'Apple',   '{"storage":"64GB","color":"Silver","condition":"New"}', 21000, 23990, 2, 1, true,  true,  365),
    ('Accessories', 'ACC-CHG-20W',  '20W USB-C Fast Charger','Generic','{}',                                                     250,   499, 25, 10, false, true,   90),
    ('Accessories', 'ACC-TG-UNI',   'Tempered Glass',       'Generic', '{}',                                                      40,   150, 60, 20, false, true,    0),
    ('Screens',     'PRT-SCR-IP11', 'iPhone 11 LCD Screen', 'OEM',     '{}',                                                    1800,  3500, 4, 2, false, false,  30),
    ('Batteries',   'PRT-BAT-IP12', 'iPhone 12 Battery',    'OEM',     '{}',                                                     900,  1800, 5, 2, false, false,  30)
) as p(category, sku, name, brand, variant, cost, price, qty, reorder, serialized, published, warranty)
join categories c on c.business_id = 1 and c.name = p.category
on conflict (business_id, sku) do nothing;

insert into faqs (business_id, question, answer, sort_order) values
    (1, 'Where is JVTEL Enterprise located?', 'We are on the 2nd Floor of Marymart Mall, Valeria Street, Iloilo City Proper.', 1),
    (1, 'What are your store hours?', 'We are open Monday to Sunday, 9:00 AM to 6:00 PM. Repair technicians are available from 10:00 AM.', 2),
    (1, 'Do your phones come with a warranty?', 'Yes. Brand-new units come with a store warranty and accessories. Ask our staff for the exact coverage of each item.', 3),
    (1, 'What devices do you repair?', 'We repair cellphones, laptops and tablets.', 4),
    (1, 'How can I check the status of my repair?', 'Call or message us with the job number printed on your claim slip and we will give you an update.', 5),
    (1, 'What payment methods do you accept?', 'We accept cash, GCash, Maya, card and bank transfer.', 6)
on conflict do nothing;

insert into testimonials (business_id, customer_name, rating, message, is_approved) values
    (1, 'Sample Customer', 5, 'Fast and friendly service! (placeholder — replace with real JVTEL reviews)', true)
on conflict do nothing;

insert into settings (business_id, key, value) values
    (1, 'payment_methods', '{"cash":true,"gcash":true,"maya":true,"card":true,"bank":true}'),
    (1, 'receipt',         '{"prefix":"OR-","next_number":1}'),
    (1, 'repair',          '{"job_prefix":"JOB-","next_number":1001}'),
    (1, 'ai',              '{"chatbot_enabled":true,"assistant_enabled":true,"language":"English/Taglish","tone":"friendly"}')
on conflict (business_id, key) do nothing;
