-- Migration: Coin & Credit System (Packages, Feature Pricing, Org Dual-Bucket Wallet, Credit Ledger & Org Unlock Cache)
-- Compatible with both Supabase Postgres and local embedded-postgres test harness.

BEGIN;

-- ============================================================ 1. Packages (Superadmin Configurable)
CREATE TABLE IF NOT EXISTS app.packages (
  id text PRIMARY KEY,
  name text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('shared_intelligence', 'pro_territory', 'exclusive_zone')),
  description text NOT NULL DEFAULT '',
  monthly_coins integer NOT NULL DEFAULT 0 CHECK (monthly_coins >= 0),
  rollover_multiplier numeric(4,2) NOT NULL DEFAULT 1.0 CHECK (rollover_multiplier >= 0),
  max_active_claims integer NOT NULL DEFAULT 0 CHECK (max_active_claims >= 0),
  max_monthly_claims integer NOT NULL DEFAULT 0 CHECK (max_monthly_claims >= 0),
  price_usd_cents integer NOT NULL DEFAULT 0 CHECK (price_usd_cents >= 0),
  is_trial boolean NOT NULL DEFAULT false,
  default_trial_days integer NOT NULL DEFAULT 14 CHECK (default_trial_days >= 1),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================ 2. Feature Coin Pricing Rules (Superadmin Configurable)
CREATE TABLE IF NOT EXISTS app.coin_pricing_rules (
  action_key text PRIMARY KEY,
  label text NOT NULL,
  category text NOT NULL DEFAULT 'parcel',
  description text NOT NULL DEFAULT '',
  coin_cost integer NOT NULL CHECK (coin_cost >= 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================ 3. Org Wallet & Package Columns
ALTER TABLE app.orgs
  ADD COLUMN IF NOT EXISTS package_id text REFERENCES app.packages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS monthly_coins integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bonus_coins integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS period_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS period_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS package_assigned_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_orgs_package_id ON app.orgs (package_id);

-- ============================================================ 4. Append-Only Credit Ledger
CREATE TABLE IF NOT EXISTS app.credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id text NOT NULL REFERENCES app.orgs(id) ON DELETE CASCADE,
  actor_user_id text,
  delta_monthly integer NOT NULL DEFAULT 0,
  delta_bonus integer NOT NULL DEFAULT 0,
  balance_monthly_after integer NOT NULL,
  balance_bonus_after integer NOT NULL,
  reason text NOT NULL,
  action_key text,
  target_type text,
  target_id text,
  idempotency_key text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_org_created
  ON app.credit_ledger (org_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_credit_ledger_idempotency
  ON app.credit_ledger (org_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- ============================================================ 5. Org-Wide Unlock Cache
CREATE TABLE IF NOT EXISTS app.org_unlocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id text NOT NULL REFERENCES app.orgs(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  target_id text NOT NULL,
  scope text NOT NULL,
  unlocked_by_user_id text,
  coins_spent integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_org_unlocks_scope UNIQUE (org_id, target_type, target_id, scope)
);

CREATE INDEX IF NOT EXISTS idx_org_unlocks_lookup
  ON app.org_unlocks (org_id, target_type, target_id);

-- ============================================================ 6. Default Seed Packages & Pricing Rules
INSERT INTO app.packages (
  id, name, tier, description, monthly_coins, rollover_multiplier,
  max_active_claims, max_monthly_claims, price_usd_cents, is_trial, default_trial_days, is_active, sort_order
) VALUES
  ('free_trial', '14-Day Free Trial', 'pro_territory', 'Pilot evaluation package with 10 trial coins and 3 active property locks.', 10, 0.0, 3, 10, 0, true, 14, true, 10),
  ('shared_intelligence', 'Shared Intelligence', 'shared_intelligence', 'Entry intelligence plan with monthly coins and shared market access.', 2000, 1.0, 0, 0, 19900, false, 14, true, 20),
  ('pro_territory', 'Pro Territory', 'pro_territory', 'Territory-scoped plan (max 2 subscribers/zone) with claim-locks and team coin pool.', 6500, 1.0, 15, 50, 49900, false, 14, true, 30),
  ('exclusive_zone', 'Exclusive Zone', 'exclusive_zone', 'Sole zone exclusivity with high-volume coin pool and maximum active claim-locks.', 18000, 1.0, 30, 100, 119900, false, 14, true, 40)
ON CONFLICT (id) DO NOTHING;

INSERT INTO app.coin_pricing_rules (action_key, label, category, description, coin_cost, is_active) VALUES
  ('owner_entity', 'Owner & Corporate Entity', 'parcel', 'Unlock deed owner name, mailing address, LLC sponsor trace, SOS officers, registered agent, and domain.', 3, true),
  ('timeline_permits_aerial', 'Timeline, Permits & Aerials', 'parcel', 'Unlock chronological property timeline, municipal permits, CAD improvement sections, DCAD/Accela links, and 2020-2024 aerials/3D.', 4, true),
  ('brief_playbook', 'Tactical Playbook & PDF Brief', 'parcel', 'Unlock tailored pitch scripts, assessment scorecard details, and printable 2-page PDF brief.', 2, true),
  ('full_dossier', 'Full Dossier Bundle', 'parcel', '1-click bundle unlocking Owner & Entity, Timeline/Permits/Aerials, and Playbook/PDF Brief together.', 8, true),
  ('contact_email', 'Decision-Maker Work Email', 'contact', 'Reveal verified executive work email and LinkedIn profile (0 coins if cached or not found).', 2, true),
  ('contact_phone', 'Decision-Maker Direct / Mobile', 'contact', 'Reveal executive mobile or direct phone number (0 coins if cached or not found).', 10, true),
  ('permit_contacts', 'Permit Applicant Contacts', 'permit', 'Unlock municipal permit applicant, contractor, and owner-rep contact details.', 3, true),
  ('owner_portfolio', 'Owner / REIT Portfolio Rollup', 'owner', 'Unlock corporate headquarters and full multi-property asset portfolio for an owner/REIT.', 10, true),
  ('claim_lock', '21-Day Exclusive Claim-Lock', 'claim', 'Lock a commercial parcel exclusively for your organization for 21 days.', 25, true),
  ('csv_export', 'CSV / CRM Lead Export (per row)', 'export', 'Export un-unlocked property intelligence row to CSV or CRM.', 1, true)
ON CONFLICT (action_key) DO NOTHING;

-- Backfill existing orgs to their matching package and initial monthly coins
UPDATE app.orgs o
SET
  package_id = COALESCE(o.package_id, CASE
    WHEN o.subscription_tier IN ('shared_intelligence', 'pro_territory', 'exclusive_zone') THEN o.subscription_tier
    ELSE 'pro_territory'
  END),
  monthly_coins = CASE
    WHEN o.package_id IS NULL AND o.monthly_coins = 0 THEN COALESCE(p.monthly_coins, 2000)
    ELSE o.monthly_coins
  END,
  period_started_at = COALESCE(o.period_started_at, now()),
  period_ends_at = COALESCE(o.period_ends_at, now() + interval '1 month'),
  package_assigned_at = COALESCE(o.package_assigned_at, now())
FROM app.packages p
WHERE p.id = COALESCE(o.package_id, CASE
  WHEN o.subscription_tier IN ('shared_intelligence', 'pro_territory', 'exclusive_zone') THEN o.subscription_tier
  ELSE 'pro_territory'
END);

-- Record initial migration grant in ledger once per backfilled org
INSERT INTO app.credit_ledger (
  org_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
  reason, action_key, idempotency_key, metadata
)
SELECT
  o.id, o.monthly_coins, o.bonus_coins, o.monthly_coins, o.bonus_coins,
  'initial_migration_grant', o.package_id, 'migration:20261125:' || o.id,
  jsonb_build_object('packageId', o.package_id)
FROM app.orgs o
WHERE o.monthly_coins > 0
  AND NOT EXISTS (
    SELECT 1 FROM app.credit_ledger cl
    WHERE cl.org_id = o.id AND cl.idempotency_key = 'migration:20261125:' || o.id
  );

-- ============================================================ 7. RLS Lockdown (Deny-by-default for Data API)
ALTER TABLE app.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.coin_pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.org_unlocks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON app.packages FROM anon;
    REVOKE ALL ON app.coin_pricing_rules FROM anon;
    REVOKE ALL ON app.credit_ledger FROM anon;
    REVOKE ALL ON app.org_unlocks FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON app.packages FROM authenticated;
    REVOKE ALL ON app.coin_pricing_rules FROM authenticated;
    REVOKE ALL ON app.credit_ledger FROM authenticated;
    REVOKE ALL ON app.org_unlocks FROM authenticated;
  END IF;
END $$;

COMMIT;
