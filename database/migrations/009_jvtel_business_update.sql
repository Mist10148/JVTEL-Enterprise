-- JVTEL business information update (client documents received 2026-11-12).
-- * Stock is counted only for gadgets: adds products.track_stock.
-- * Categories match JVTEL's product lines and services.
-- * Only Cash and GCash are accepted.
-- * Repair starting prices are stored in the repair_services setting.
-- * FAQs and sample products follow the new warranty policy.
-- Apply after 008_public_chat_reviews.sql. Safe to run more than once. Take a backup first:
-- it updates seeded FAQs, category names, the payment setting and sample product warranty days.

begin;

-- Stock tracking. Non-gadget products are set to untracked only when the column is first
-- added, so re-running this file never undoes a choice made later in Inventory.
-- Repair parts stay tracked because technicians check their stock.
do $$
begin
    if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'products' and column_name = 'track_stock'
    ) then
        alter table products add column track_stock boolean not null default true;
        update products p set track_stock = false
        from categories c
        where c.id = p.category_id and c.business_id = p.business_id
          and c.type = 'product' and c.name not in ('Smartphones', 'Tablets');
    end if;
end $$;

-- Categories. Renames keep existing products and IDs; the guards skip a rename when the
-- new name already exists.
update categories c set name = r.new_name
from (values
    ('Accessories',   'Mobile Accessories',                   'product'),
    ('Phone Repair',  'Gadget Repair & Troubleshooting',      'service'),
    ('Laptop Repair', 'Device Assessment & Diagnosis',        'service'),
    ('Tablet Repair', 'Pre-owned iPhone Repair Assistance',   'service')
) as r(old_name, new_name, type)
where c.name = r.old_name and c.type::text = r.type
  and not exists (
      select 1 from categories x
      where x.business_id = c.business_id and x.name = r.new_name and x.type::text = r.type
  );

insert into categories (business_id, name, type)
select b.id, n.name, n.type::category_type
from businesses b
cross join (values
    ('Smartphones',                           'product'),
    ('Tablets',                               'product'),
    ('Mobile Accessories',                    'product'),
    ('CCTV & Security',                       'product'),
    ('Storage Devices',                       'product'),
    ('Computer & Gadget Upgrades',            'product'),
    ('Other Electronics',                     'product'),
    ('Gadget Repair & Troubleshooting',       'service'),
    ('Device Assessment & Diagnosis',         'service'),
    ('Pre-owned iPhone Repair Assistance',    'service'),
    ('Customer Support & Product Assistance', 'service')
) as n(name, type)
on conflict (business_id, name, type) do nothing;

-- Payments: Cash and GCash only. Other methods stay in the enum for old records.
insert into settings (business_id, key, value)
select id, 'payment_methods', '{"cash":true,"gcash":true,"maya":false,"card":false,"bank":false}'::jsonb
from businesses
on conflict (business_id, key) do update
    set value = settings.value || '{"maya":false,"card":false,"bank":false}'::jsonb;

-- Repair starting prices (PHP). Shown on the Services page and used by the chatbot.
insert into settings (business_id, key, value)
select id, 'repair_services', $json${
  "note": "All prices listed are starting prices. The final cost may vary depending on the extent of the damage, gadget model and brand, and the complexity of the repair. Additional charges may apply if replacement parts or extra services are required.",
  "items": [
    {"name": "LCD/Screen Replacement", "description": "Replacement of cracked, damaged, or unresponsive phone screens.", "starting_price": 1000},
    {"name": "Battery Replacement", "description": "Replacing batteries that drain quickly, overheat, or fail to hold a charge.", "starting_price": 900},
    {"name": "Charging Port Repair", "description": "Repairing loose, damaged, or malfunctioning charging ports.", "starting_price": 650},
    {"name": "Power Button Repair", "description": "Fixing unresponsive or damaged power buttons.", "starting_price": 350},
    {"name": "Speaker Repair", "description": "Resolving distorted, weak, or no sound from device speakers.", "starting_price": 650},
    {"name": "Microphone Repair", "description": "Fixing microphone problems affecting calls and audio recordings.", "starting_price": 650},
    {"name": "Camera Repair", "description": "Repairing or replacing malfunctioning front or rear cameras.", "starting_price": 600},
    {"name": "Water Damage Repair", "description": "Diagnosing and attempting to repair devices exposed to water or liquids.", "starting_price": 600},
    {"name": "Software Troubleshooting", "description": "Fixing system errors, software glitches, freezing, and boot loops.", "starting_price": 800},
    {"name": "Phone Reformatting / Factory Reset", "description": "Restoring devices to factory settings to resolve software-related issues.", "starting_price": 800},
    {"name": "Back Cover Replacement", "description": "Replacing cracked, broken, or damaged phone back panels.", "starting_price": 1000},
    {"name": "Button and Flex Cable Repair", "description": "Repairing faulty volume buttons, side buttons, and internal connecting cables.", "starting_price": 350},
    {"name": "Motherboard Repair", "description": "Diagnosing and repairing internal circuit board and component issues.", "starting_price": 1000},
    {"name": "Data Recovery Assistance", "description": "Attempting to retrieve inaccessible or lost files from malfunctioning devices.", "starting_price": 1000}
  ]
}$json$::jsonb
from businesses
on conflict (business_id, key) do update set value = excluded.value;

-- FAQs for the pilot business. Existing questions are updated in place; new ones are
-- added once. One statement, so it also works in the Supabase SQL Editor, which does not
-- keep temporary tables between statements.
with jvtel_faqs(question, answer, sort_order) as (values
    ('Where is JVTEL Enterprise located?',
     'We are on the 2nd Floor of Marymart Mall, Valeria Street, Iloilo City Proper.', 1),
    ('What are your store hours?',
     'We are open Monday to Sunday, 9:00 AM to 6:00 PM. Repair technicians are available from 10:00 AM.', 2),
    ('How long has JVTEL Enterprise been in business?',
     'JVTEL Enterprise began operating in 2000 and was officially established in 2005. We are a locally owned gadget retail and repair shop in Iloilo City.', 3),
    ('What brands do you sell?',
     'We sell brand-new and pre-owned smartphones from Apple, Samsung, OPPO, vivo, realme, Huawei, Xiaomi/Redmi, Infinix, TECNO, itel, Nubia, Honor and other available brands.', 4),
    ('What products do you sell?',
     'Smartphones and gadgets (brand-new and pre-owned), mobile accessories such as chargers, cables, earphones, cases and screen protectors, CCTV and security equipment, storage devices such as USB flash drives and memory cards, computer and gadget upgrades, and other electronics depending on stock.', 5),
    ('Do your phones come with a warranty?',
     'Yes. Brand-new gadgets have a one-week replacement period at JVTEL (subject to inspection) and a one-year manufacturer''s warranty handled by the brand''s service center. Pre-owned gadgets have a two-month warranty from the date of purchase, handled directly by JVTEL Enterprise.', 6),
    ('Do accessories have a warranty?',
     'Cases and tempered glass have no warranty. Other accessories, and other non-gadget products, have a one-week warranty from the date of purchase. Claims need proof of purchase and are subject to inspection.', 7),
    ('Where do I claim the manufacturer warranty for a brand-new phone?',
     'realme: Robinsons Jaro, 3rd Floor. Samsung: Muelle Loney Street, beside Grand Xing Hotel. Redmi and ZTE: Ryan''s Tecno Hub, Marymart Mall. OPPO: beside UPV and Doctors Iloilo. Infinix, TECNO and itel: Carl Care Service Center, Valeria Street. Brand-new iPhone: iStore, Iloilo City. Pre-owned iPhone: JVTEL Enterprise. Locations may change, so please verify before visiting.', 8),
    ('What do I need for a warranty claim?',
     'Bring the original receipt or proof of purchase and the item for inspection, and describe the issue. Warranty periods start on the purchase date. Physical damage, misuse and unauthorized repairs may void coverage, and manufacturer warranties follow each brand''s policy.', 9),
    ('What devices do you repair?',
     'We repair and troubleshoot mobile devices with hardware or software problems, assess and diagnose gadget issues, and provide repair and warranty assistance for pre-owned iPhones bought from JVTEL.', 10),
    ('How much do repairs cost?',
     'Repairs have starting prices, for example screen replacement from PHP 1,000, battery replacement from PHP 900 and charging port repair from PHP 650. See the Services page for the full list. The final cost depends on the damage, the model and brand, and any parts needed.', 11),
    ('How can I check the status of my repair?',
     'Call or message us with the job number printed on your claim slip and we will give you an update.', 12),
    ('What payment methods do you accept?',
     'We accept cash and GCash.', 13)
),
updated as (
    update faqs f set answer = j.answer, sort_order = j.sort_order
    from jvtel_faqs j
    where f.business_id = 1 and f.question = j.question
      and (f.answer <> j.answer or f.sort_order <> j.sort_order)
    returning f.id
)
insert into faqs (business_id, question, answer, sort_order)
select 1, j.question, j.answer, j.sort_order
from jvtel_faqs j
where exists (select 1 from businesses where id = 1)
  and not exists (select 1 from faqs f where f.business_id = 1 and f.question = j.question);

-- Sample products follow the warranty policy: warranty_days is the period JVTEL itself
-- handles. Brand-new gadgets 7 (replacement), pre-owned 60, other accessories 7,
-- cases and tempered glass 0.
update products set warranty_days = s.days
from (values
    ('IP15-128-BLK', 7), ('SGA55-256-BLU', 7), ('RN13-128-GRY', 7), ('IPAD10-64-SLV', 7),
    ('ACC-CHG-20W', 7), ('ACC-TG-UNI', 0)
) as s(sku, days)
where products.business_id = 1 and products.sku = s.sku and products.warranty_days <> s.days;

insert into products (business_id, category_id, sku, name, brand, variant, cost_price, selling_price,
                      stock_qty, reorder_point, is_serialized, is_published, warranty_days, track_stock)
select 1, c.id, 'IP13-128-PO', 'iPhone 13', 'Apple',
       '{"storage":"128GB","color":"Midnight","condition":"Pre-owned"}'::jsonb,
       21000, 25990, 2, 1, true, true, 60, true
from categories c
where c.business_id = 1 and c.name = 'Smartphones' and c.type = 'product'
on conflict (business_id, sku) do nothing;

commit;
