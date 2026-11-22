-- Real JVTEL Enterprise customer reviews (from Facebook and Google Reviews, received 2026-11-22).
-- * Adds the chosen 5-star reviews as approved testimonials, so staff can see and manage them.
-- * Hides the old "Sample Customer" placeholder review.
-- Text matches public/assets/js/reviews.js (grammar lightly cleaned, meaning unchanged).
-- Apply after 009_jvtel_business_update.sql. Safe to run more than once: a review is only
-- added if a testimonial with the same customer name does not exist yet.

begin;

insert into testimonials (business_id, customer_name, rating, message, is_approved, created_at)
select 1, r.name, 5, r.message, true, r.created_at::timestamptz
from (values
    ('Nica Ferrer',      'Highly recommended shop in Marymart Mall! The staff are very friendly and their phones and gadgets are super affordable. I love the freebies that came with my purchase. I will definitely buy here again!', '2026-09-22'),
    ('Marvin Taton',     '100% legit and trusted gadget shop. Thank you so much, JVTEL Enterprise!', '2025-10-01'),
    ('Vanessa Guilaran', 'Trusted store, highly recommended! Bakal na!', '2025-11-01'),
    ('Andaluz Erwin',    'Legit store, masaligan!', '2026-10-01'),
    ('Demetria Camit',   'Trusted store! I give it 5 stars.', '2026-10-01'),
    ('Arban Luna',       'Trusted store, JVTEL! I give it 5 stars!', '2026-10-01')
) as r(name, message, created_at)
where not exists (
    select 1 from testimonials t where t.business_id = 1 and lower(t.customer_name) = lower(r.name)
);

-- The seeded placeholder is not a real customer review.
update testimonials set is_approved = false
where business_id = 1 and customer_name = 'Sample Customer' and message like '%(placeholder%';

commit;
