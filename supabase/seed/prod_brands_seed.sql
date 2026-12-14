-- =============================================================================
-- PRODUCTION BRAND INITIALIZATION SEED (CANONICAL BRANDS ONLY)
-- Safe, idempotent insert containing ONLY the 3 verified ecosystem brands:
--   1. tbh      — TBH – The Biryani Heritage
--   2. bawaal   — The Bawaal Food
--   3. crave-it — Crave It
--
-- STRICT RULE: Contains ZERO invented outlets, staff, users, payment keys,
-- or test orders. Safe to run after migrations 0001–0013 when explicitly approved.
-- =============================================================================

INSERT INTO public.brands (
  slug,
  name,
  short_name,
  tagline,
  accent_hex,
  order_prefix,
  is_active
) VALUES
  (
    'tbh',
    'TBH – The Biryani Heritage',
    'TBH',
    'Royal Awadhi & Dum Pukht Delicacies',
    '#DB2777',
    'TBH',
    true
  ),
  (
    'bawaal',
    'The Bawaal Food',
    'The Bawaal Food',
    'Khane Mein Bawaal, Taste Mein Kamaal!',
    '#EA580C',
    'BWL',
    true
  ),
  (
    'crave-it',
    'Crave It',
    'Crave It',
    'Bhookh lagi hai? Crave It ho jayega.',
    '#E11D48',
    'CRV',
    true
  )
ON CONFLICT (slug) DO NOTHING;
