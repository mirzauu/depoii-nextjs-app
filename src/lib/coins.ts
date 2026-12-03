import type { PoolClient } from "pg";
import { query, queryOne, withClient } from "@/lib/pg";
import { recordActivity } from "@/lib/activity";

export type SubscriptionTier = "shared_intelligence" | "pro_territory" | "exclusive_zone";

export type UnlockScope =
  | "owner_entity"
  | "timeline_permits_aerial"
  | "brief_playbook"
  | "contact_email"
  | "contact_phone"
  | "permit_contacts"
  | "owner_portfolio"
  | "claim_lock"
  | "csv_export";

export type UnlockActionKey = UnlockScope | "full_dossier";

export type TargetType = "parcel" | "owner" | "owner_contact" | "permit" | "export";

export const FULL_DOSSIER_SCOPES: UnlockScope[] = [
  "owner_entity",
  "timeline_permits_aerial",
  "brief_playbook",
];

export interface PackageDefinition {
  id: string;
  name: string;
  tier: SubscriptionTier;
  description: string;
  monthlyCoins: number;
  rolloverMultiplier: number;
  maxActiveClaims: number;
  maxMonthlyClaims: number;
  priceUsdCents: number;
  isTrial: boolean;
  defaultTrialDays: number;
  isActive: boolean;
  sortOrder: number;
}

export interface CoinPricingRule {
  actionKey: string;
  label: string;
  category: string;
  description: string;
  coinCost: number;
  isActive: boolean;
  updatedBy: string | null;
  updatedAt: string;
}

export interface CoinWallet {
  orgId: string;
  packageId: string | null;
  packageName: string;
  subscriptionTier: SubscriptionTier;
  monthlyCoins: number;
  bonusCoins: number;
  totalCoins: number;
  periodStartedAt: string | null;
  periodEndsAt: string | null;
  rolloverMultiplier: number;
  packageMonthlyCoins: number;
  maxActiveClaims: number;
  maxMonthlyClaims: number;
}

export interface CreditLedgerEntry {
  id: string;
  orgId: string;
  actorUserId: string | null;
  actorName?: string | null;
  deltaMonthly: number;
  deltaBonus: number;
  totalDelta: number;
  balanceMonthlyAfter: number;
  balanceBonusAfter: number;
  balanceTotalAfter: number;
  reason: string;
  actionKey: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  owner_entity: "Owner & Corporate Entity",
  timeline_permits_aerial: "Timeline, Permits & Aerials",
  brief_playbook: "Tactical Playbook & PDF Brief",
  full_dossier: "Full Dossier",
  contact_email: "Work Email",
  contact_phone: "Direct Phone",
  permit_contacts: "Permit Contacts",
  owner_portfolio: "Owner Portfolio",
  claim_lock: "21-Day Claim Lock",
  csv_export: "CSV Export",
};

export function formatActionLabel(actionKey: string): string {
  return (
    ACTION_LABELS[actionKey] ||
    actionKey
      .replace(/_/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
  );
}

export class InsufficientCoinsError extends Error {
  status = 402;
  code = "INSUFFICIENT_COINS";
  requiredCoins: number;
  availableCoins: number;
  actionKey: string;

  constructor(requiredCoins: number, availableCoins: number, actionKey: string, message?: string) {
    const label = formatActionLabel(actionKey);
    const reqUnit = requiredCoins === 1 ? "credit" : "credits";
    const availUnit = availableCoins === 1 ? "credit" : "credits";
    super(
      message ||
        `Not enough credits: ${label} requires ${requiredCoins} ${reqUnit}, but only ${availableCoins} ${availUnit} available.`
    );
    this.requiredCoins = requiredCoins;
    this.availableCoins = availableCoins;
    this.actionKey = actionKey;
  }
}

export class CoinConfigError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let schemaReadyPromise: Promise<void> | null = null;

/**
 * Ensures coin tables & default seed records exist even if the SQL migration
 * has not been manually applied to an existing database yet.
 */
export async function ensureCoinsSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      try {
        const reg = await queryOne<{ ok: boolean }>(
          `SELECT to_regclass('app.packages') IS NOT NULL AND to_regclass('app.org_unlocks') IS NOT NULL AS ok`
        );
        if (reg?.ok) return;

        await query(`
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

          ALTER TABLE app.orgs
            ADD COLUMN IF NOT EXISTS package_id text REFERENCES app.packages(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS monthly_coins integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS bonus_coins integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS period_started_at timestamptz,
            ADD COLUMN IF NOT EXISTS period_ends_at timestamptz,
            ADD COLUMN IF NOT EXISTS package_assigned_at timestamptz;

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
        `);

        await query(`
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
        `);
      } catch (err) {
        schemaReadyPromise = null;
        throw err;
      }
    })();
  }
  return schemaReadyPromise;
}

/** Normalizes IDs across DCAD/TAD prefixes so unlocks never fragment across routes. */
export function normalizeTargetId(targetType: TargetType, rawId: string): string {
  const trimmed = String(rawId || "").trim();
  if (!trimmed) return "";
  if (targetType === "parcel") {
    return trimmed
      .replace(/^(?:DCAD|TAD):/i, "")
      .replace(/^(?:DCAD-PARCEL-|TAD-PARCEL-)/i, "");
  }
  return trimmed;
}

/** Returns candidate keys that match normalized or raw parcel IDs in DB queries. */
export function parcelIdVariants(parcelId: string): string[] {
  const raw = String(parcelId || "").trim();
  if (!raw) return [];
  const norm = normalizeTargetId("parcel", raw);
  const set = new Set<string>([raw, norm, `DCAD-PARCEL-${norm}`, `TAD-PARCEL-${norm}`]);
  return Array.from(set).filter(Boolean);
}

type PackageRow = {
  id: string;
  name: string;
  tier: SubscriptionTier;
  description: string;
  monthly_coins: number;
  rollover_multiplier: string | number;
  max_active_claims: number;
  max_monthly_claims: number;
  price_usd_cents: number;
  is_trial: boolean;
  default_trial_days: number;
  is_active: boolean;
  sort_order: number;
};

function mapPackage(r: PackageRow): PackageDefinition {
  return {
    id: r.id,
    name: r.name,
    tier: r.tier,
    description: r.description,
    monthlyCoins: Number(r.monthly_coins || 0),
    rolloverMultiplier: Number(r.rollover_multiplier ?? 1),
    maxActiveClaims: Number(r.max_active_claims || 0),
    maxMonthlyClaims: Number(r.max_monthly_claims || 0),
    priceUsdCents: Number(r.price_usd_cents || 0),
    isTrial: Boolean(r.is_trial),
    defaultTrialDays: Number(r.default_trial_days || 14),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order || 0),
  };
}

type PricingRow = {
  action_key: string;
  label: string;
  category: string;
  description: string;
  coin_cost: number;
  is_active: boolean;
  updated_by: string | null;
  updated_at: string;
};

function mapPricing(r: PricingRow): CoinPricingRule {
  return {
    actionKey: r.action_key,
    label: r.label,
    category: r.category,
    description: r.description,
    coinCost: Number(r.coin_cost || 0),
    isActive: Boolean(r.is_active),
    updatedBy: r.updated_by,
    updatedAt: r.updated_at ? String(r.updated_at) : "",
  };
}

export async function listPackages(includeInactive = true): Promise<PackageDefinition[]> {
  await ensureCoinsSchema();
  const rows = await query<PackageRow>(
    `SELECT * FROM app.packages
     ${includeInactive ? "" : "WHERE is_active = true"}
     ORDER BY sort_order ASC, name ASC`
  );
  return rows.map(mapPackage);
}

export async function listPricingRules(): Promise<CoinPricingRule[]> {
  await ensureCoinsSchema();
  const rows = await query<PricingRow>(
    `SELECT *, updated_at::text FROM app.coin_pricing_rules ORDER BY category ASC, action_key ASC`
  );
  return rows.map(mapPricing);
}

export async function getPricingMap(): Promise<Record<string, number>> {
  const rules = await listPricingRules();
  const map: Record<string, number> = {};
  for (const r of rules) {
    map[r.actionKey] = r.isActive ? r.coinCost : 0;
  }
  return map;
}

type OrgWalletRow = {
  id: string;
  package_id: string | null;
  subscription_tier: SubscriptionTier;
  monthly_coins: number;
  bonus_coins: number;
  period_started_at: string | null;
  period_ends_at: string | null;
  max_active_claims: number;
  max_monthly_claims: number;
  pkg_name: string | null;
  pkg_monthly_coins: number | null;
  pkg_rollover_multiplier: string | number | null;
  pkg_is_trial: boolean | null;
};

function walletFromRow(r: OrgWalletRow): CoinWallet {
  const monthly = Number(r.monthly_coins || 0);
  const bonus = Number(r.bonus_coins || 0);
  return {
    orgId: r.id,
    packageId: r.package_id,
    packageName: r.pkg_name || (r.subscription_tier || "pro_territory").replace(/_/g, " "),
    subscriptionTier: (r.subscription_tier || "pro_territory") as SubscriptionTier,
    monthlyCoins: monthly,
    bonusCoins: bonus,
    totalCoins: monthly + bonus,
    periodStartedAt: r.period_started_at ? String(r.period_started_at) : null,
    periodEndsAt: r.period_ends_at ? String(r.period_ends_at) : null,
    rolloverMultiplier: Number(r.pkg_rollover_multiplier ?? 1),
    packageMonthlyCoins: Number(r.pkg_monthly_coins ?? 0),
    maxActiveClaims: Number(r.max_active_claims || 0),
    maxMonthlyClaims: Number(r.max_monthly_claims || 0),
  };
}

async function fetchLockedOrgWallet(client: PoolClient, orgId: string): Promise<OrgWalletRow | undefined> {
  const res = await client.query<OrgWalletRow>(
    `SELECT o.id, o.package_id, o.subscription_tier, o.monthly_coins, o.bonus_coins,
            o.period_started_at::text, o.period_ends_at::text,
            o.max_active_claims, o.max_monthly_claims,
            p.name AS pkg_name, p.monthly_coins AS pkg_monthly_coins,
            p.rollover_multiplier AS pkg_rollover_multiplier, p.is_trial AS pkg_is_trial
     FROM app.orgs o
     LEFT JOIN app.packages p ON p.id = o.package_id
     WHERE o.id = $1
     FOR UPDATE OF o`,
    [orgId]
  );
  return res.rows[0];
}

/**
 * Inside an active transaction with `app.orgs` locked FOR UPDATE, applies
 * monthly coin reset/rollover if `period_ends_at <= NOW()` and the package is non-trial.
 */
async function applyPeriodRolloverIfDue(client: PoolClient, row: OrgWalletRow): Promise<OrgWalletRow> {
  if (!row.package_id || !row.period_ends_at || row.pkg_is_trial) return row;
  const endsAtMs = new Date(row.period_ends_at).getTime();
  if (!Number.isFinite(endsAtMs) || endsAtMs > Date.now()) return row;

  const pkgMonthly = Math.max(0, Number(row.pkg_monthly_coins ?? 0));
  const multiplier = Math.max(0, Number(row.pkg_rollover_multiplier ?? 1));
  const rolloverCap = Math.floor(pkgMonthly * multiplier);
  const currentMonthly = Math.max(0, Number(row.monthly_coins || 0));
  const carried = Math.min(currentMonthly, rolloverCap);
  const expired = currentMonthly - carried;
  const nextMonthly = carried + pkgMonthly;
  const deltaMonthly = nextMonthly - currentMonthly;

  const updated = await client.query<{
    monthly_coins: number;
    period_started_at: string;
    period_ends_at: string;
  }>(
    `UPDATE app.orgs
     SET monthly_coins = $1,
         period_started_at = now(),
         period_ends_at = now() + interval '1 month'
     WHERE id = $2
     RETURNING monthly_coins, period_started_at::text, period_ends_at::text`,
    [nextMonthly, row.id]
  );

  await client.query(
    `INSERT INTO app.credit_ledger (
       org_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
       reason, action_key, metadata
     ) VALUES ($1, $2, 0, $3, $4, 'monthly_rollover', $5, $6::jsonb)`,
    [
      row.id,
      deltaMonthly,
      nextMonthly,
      Number(row.bonus_coins || 0),
      row.package_id,
      JSON.stringify({ carried, expired, granted: pkgMonthly, rolloverCap }),
    ]
  );

  return {
    ...row,
    monthly_coins: updated.rows[0].monthly_coins,
    period_started_at: updated.rows[0].period_started_at,
    period_ends_at: updated.rows[0].period_ends_at,
  };
}

/** Returns the org's live coin wallet, lazily applying monthly rollover if due. */
export async function getCoinWallet(orgId: string): Promise<CoinWallet | null> {
  await ensureCoinsSchema();
  if (!orgId) return null;
  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const row = await fetchLockedOrgWallet(client, orgId);
      if (!row) {
        await client.query("COMMIT");
        return null;
      }
      const fresh = await applyPeriodRolloverIfDue(client, row);
      await client.query("COMMIT");
      return walletFromRow(fresh);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });
}

export async function getOrgLedger(orgId: string, limit = 50): Promise<CreditLedgerEntry[]> {
  await ensureCoinsSchema();
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = await query<{
    id: string;
    org_id: string;
    actor_user_id: string | null;
    actor_name: string | null;
    delta_monthly: number;
    delta_bonus: number;
    balance_monthly_after: number;
    balance_bonus_after: number;
    reason: string;
    action_key: string | null;
    target_type: string | null;
    target_id: string | null;
    metadata: Record<string, unknown> | string;
    created_at: string;
  }>(
    `SELECT cl.*, u.name AS actor_name, cl.created_at::text
     FROM app.credit_ledger cl
     LEFT JOIN app.users u ON u.id = cl.actor_user_id
     WHERE cl.org_id = $1
     ORDER BY cl.created_at DESC
     LIMIT $2`,
    [orgId, safeLimit]
  );
  return rows.map((r) => {
    let metadata: Record<string, unknown> = {};
    if (r.metadata && typeof r.metadata === "object") metadata = r.metadata as Record<string, unknown>;
    else if (typeof r.metadata === "string") {
      try {
        metadata = JSON.parse(r.metadata);
      } catch {
        metadata = {};
      }
    }
    return {
      id: r.id,
      orgId: r.org_id,
      actorUserId: r.actor_user_id,
      actorName: r.actor_name,
      deltaMonthly: Number(r.delta_monthly || 0),
      deltaBonus: Number(r.delta_bonus || 0),
      totalDelta: Number(r.delta_monthly || 0) + Number(r.delta_bonus || 0),
      balanceMonthlyAfter: Number(r.balance_monthly_after || 0),
      balanceBonusAfter: Number(r.balance_bonus_after || 0),
      balanceTotalAfter: Number(r.balance_monthly_after || 0) + Number(r.balance_bonus_after || 0),
      reason: r.reason,
      actionKey: r.action_key,
      targetType: r.target_type,
      targetId: r.target_id,
      metadata,
      createdAt: String(r.created_at),
    };
  });
}

/** Batch lookup of unlocked scopes for a set of target IDs (e.g. parcel IDs or owner IDs). */
export async function getOrgUnlockSet(
  orgId: string,
  targetType: TargetType,
  rawIds: string[]
): Promise<Map<string, Set<UnlockScope>>> {
  await ensureCoinsSchema();
  const result = new Map<string, Set<UnlockScope>>();
  if (!orgId || rawIds.length === 0) return result;

  const normToRaw = new Map<string, string[]>();
  const normalizedIds: string[] = [];
  for (const raw of rawIds) {
    const norm = normalizeTargetId(targetType, raw);
    if (!norm) continue;
    if (!normToRaw.has(norm)) {
      normToRaw.set(norm, []);
      normalizedIds.push(norm);
    }
    normToRaw.get(norm)!.push(raw);
  }
  if (normalizedIds.length === 0) return result;

  const rows = await query<{ target_id: string; scope: UnlockScope }>(
    `SELECT target_id, scope
     FROM app.org_unlocks
     WHERE org_id = $1 AND target_type = $2 AND target_id = ANY($3::text[])`,
    [orgId, targetType, normalizedIds]
  );

  for (const r of rows) {
    const rawMatches = normToRaw.get(r.target_id) || [r.target_id];
    for (const key of [r.target_id, ...rawMatches]) {
      if (!result.has(key)) result.set(key, new Set());
      result.get(key)!.add(r.scope);
    }
  }
  return result;
}

export async function getOrgRevealedApolloParcelIds(
  orgId: string,
  parcelIds: string[]
): Promise<Map<string, { hasEmail: boolean; hasPhone: boolean }>> {
  const map = new Map<string, { hasEmail: boolean; hasPhone: boolean }>();
  if (!orgId || parcelIds.length === 0) return map;

  const variants = new Set<string>();
  for (const id of parcelIds) {
    for (const v of parcelIdVariants(id)) variants.add(v);
  }
  if (variants.size === 0) return map;

  const rows = await query<{
    parcel_id: string | null;
    has_email: boolean;
    has_phone: boolean;
  }>(
    `SELECT parcel_id,
            bool_or(email IS NOT NULL AND email <> '') AS has_email,
            bool_or(phone IS NOT NULL AND phone <> '') AS has_phone
     FROM app.apollo_revealed_contacts
     WHERE org_id = $1 AND parcel_id = ANY($2::text[])
     GROUP BY parcel_id`,
    [orgId, Array.from(variants)]
  );

  for (const r of rows) {
    if (!r.parcel_id) continue;
    const norm = normalizeTargetId("parcel", r.parcel_id);
    const val = { hasEmail: Boolean(r.has_email), hasPhone: Boolean(r.has_phone) };
    map.set(r.parcel_id, val);
    map.set(norm, val);
  }
  return map;
}

async function getActionCostFromClient(client: PoolClient, actionKey: string): Promise<number> {
  const res = await client.query<{ coin_cost: number; is_active: boolean }>(
    `SELECT coin_cost, is_active FROM app.coin_pricing_rules WHERE action_key = $1`,
    [actionKey]
  );
  const row = res.rows[0];
  if (!row) return 0;
  return row.is_active ? Math.max(0, Number(row.coin_cost || 0)) : 0;
}

export interface UnlockCoinsParams {
  orgId: string;
  userId: string;
  isSuperAdmin?: boolean;
  actionKey: UnlockActionKey;
  targetType: TargetType;
  targetId: string;
  scopesToGrant?: UnlockScope[];
  costOverride?: number;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}

export interface UnlockCoinsResult {
  unlocked: boolean;
  cached: boolean;
  coinsSpent: number;
  unlockedScopes: UnlockScope[];
  ledgerId: string | null;
  wallet: CoinWallet;
}

/**
 * Atomically checks org-wide unlock cache and spends coins (monthly_coins first,
 * then bonus_coins) inside a serializable row-locked transaction.
 */
export async function unlockWithCoins(params: UnlockCoinsParams): Promise<UnlockCoinsResult> {
  await ensureCoinsSchema();
  const normalizedId = normalizeTargetId(params.targetType, params.targetId);
  if (!normalizedId) throw new CoinConfigError(400, "Target ID is required.");

  const scopes: UnlockScope[] =
    params.scopesToGrant && params.scopesToGrant.length > 0
      ? params.scopesToGrant
      : params.actionKey === "full_dossier"
        ? FULL_DOSSIER_SCOPES
        : [params.actionKey as UnlockScope];

  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const lockedRow = await fetchLockedOrgWallet(client, params.orgId);
      if (!lockedRow) throw new CoinConfigError(404, "Organization not found.");

      const orgRow = await applyPeriodRolloverIfDue(client, lockedRow);

      // 1. Check already unlocked scopes for this org
      const existingRes = await client.query<{ scope: UnlockScope }>(
        `SELECT scope FROM app.org_unlocks
         WHERE org_id = $1 AND target_type = $2 AND target_id = $3 AND scope = ANY($4::text[])`,
        [params.orgId, params.targetType, normalizedId, scopes]
      );
      const existingSet = new Set(existingRes.rows.map((r) => r.scope));
      const missingScopes = scopes.filter((s) => !existingSet.has(s));

      if (missingScopes.length === 0) {
        const allRes = await client.query<{ scope: UnlockScope }>(
          `SELECT scope FROM app.org_unlocks WHERE org_id = $1 AND target_type = $2 AND target_id = $3`,
          [params.orgId, params.targetType, normalizedId]
        );
        await client.query("COMMIT");
        return {
          unlocked: true,
          cached: true,
          coinsSpent: 0,
          unlockedScopes: allRes.rows.map((r) => r.scope),
          ledgerId: null,
          wallet: walletFromRow(orgRow),
        };
      }

      // 2. Superadmin bypass (records unlock at 0 coins)
      if (params.isSuperAdmin) {
        for (const s of missingScopes) {
          await client.query(
            `INSERT INTO app.org_unlocks (org_id, target_type, target_id, scope, unlocked_by_user_id, coins_spent, metadata)
             VALUES ($1, $2, $3, $4, $5, 0, $6::jsonb)
             ON CONFLICT (org_id, target_type, target_id, scope) DO NOTHING`,
            [params.orgId, params.targetType, normalizedId, s, params.userId, JSON.stringify(params.metadata || {})]
          );
        }
        const allRes = await client.query<{ scope: UnlockScope }>(
          `SELECT scope FROM app.org_unlocks WHERE org_id = $1 AND target_type = $2 AND target_id = $3`,
          [params.orgId, params.targetType, normalizedId]
        );
        await client.query("COMMIT");
        return {
          unlocked: true,
          cached: false,
          coinsSpent: 0,
          unlockedScopes: allRes.rows.map((r) => r.scope),
          ledgerId: null,
          wallet: walletFromRow(orgRow),
        };
      }

      // 3. Determine fair cost (if full_dossier and some scopes already unlocked, cap at sum of missing scopes)
      let cost =
        params.costOverride !== undefined
          ? Math.max(0, Math.trunc(params.costOverride))
          : await getActionCostFromClient(client, params.actionKey);

      if (params.actionKey === "full_dossier" && params.costOverride === undefined) {
        let missingSum = 0;
        for (const s of missingScopes) {
          missingSum += await getActionCostFromClient(client, s);
        }
        cost = Math.min(cost, missingSum);
      }

      // 4. Idempotency check
      if (params.idempotencyKey) {
        const dup = await client.query<{ id: string }>(
          `SELECT id FROM app.credit_ledger WHERE org_id = $1 AND idempotency_key = $2`,
          [params.orgId, params.idempotencyKey]
        );
        if (dup.rows[0]) {
          const allRes = await client.query<{ scope: UnlockScope }>(
            `SELECT scope FROM app.org_unlocks WHERE org_id = $1 AND target_type = $2 AND target_id = $3`,
            [params.orgId, params.targetType, normalizedId]
          );
          await client.query("COMMIT");
          return {
            unlocked: true,
            cached: true,
            coinsSpent: 0,
            unlockedScopes: allRes.rows.map((r) => r.scope),
            ledgerId: dup.rows[0].id,
            wallet: walletFromRow(orgRow),
          };
        }
      }

      const currentMonthly = Math.max(0, Number(orgRow.monthly_coins || 0));
      const currentBonus = Math.max(0, Number(orgRow.bonus_coins || 0));
      const totalAvailable = currentMonthly + currentBonus;

      if (totalAvailable < cost) {
        throw new InsufficientCoinsError(cost, totalAvailable, params.actionKey);
      }

      const deductMonthly = Math.min(currentMonthly, cost);
      const deductBonus = cost - deductMonthly;
      const nextMonthly = currentMonthly - deductMonthly;
      const nextBonus = currentBonus - deductBonus;

      if (cost > 0) {
        await client.query(
          `UPDATE app.orgs SET monthly_coins = $1, bonus_coins = $2 WHERE id = $3`,
          [nextMonthly, nextBonus, params.orgId]
        );
      }

      const ledgerRes = await client.query<{ id: string }>(
        `INSERT INTO app.credit_ledger (
           org_id, actor_user_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, target_type, target_id, idempotency_key, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, 'unlock', $7, $8, $9, $10, $11::jsonb)
         RETURNING id`,
        [
          params.orgId,
          params.userId,
          -deductMonthly,
          -deductBonus,
          nextMonthly,
          nextBonus,
          params.actionKey,
          params.targetType,
          normalizedId,
          params.idempotencyKey || null,
          JSON.stringify({ ...(params.metadata || {}), scopes: missingScopes }),
        ]
      );

      for (let i = 0; i < missingScopes.length; i++) {
        const s = missingScopes[i];
        await client.query(
          `INSERT INTO app.org_unlocks (org_id, target_type, target_id, scope, unlocked_by_user_id, coins_spent, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
           ON CONFLICT (org_id, target_type, target_id, scope) DO NOTHING`,
          [
            params.orgId,
            params.targetType,
            normalizedId,
            s,
            params.userId,
            i === 0 ? cost : 0,
            JSON.stringify({ actionKey: params.actionKey, ...(params.metadata || {}) }),
          ]
        );
      }

      const allRes = await client.query<{ scope: UnlockScope }>(
        `SELECT scope FROM app.org_unlocks WHERE org_id = $1 AND target_type = $2 AND target_id = $3`,
        [params.orgId, params.targetType, normalizedId]
      );

      await client.query("COMMIT");

      return {
        unlocked: true,
        cached: false,
        coinsSpent: cost,
        unlockedScopes: allRes.rows.map((r) => r.scope),
        ledgerId: ledgerRes.rows[0].id,
        wallet: walletFromRow({
          ...orgRow,
          monthly_coins: nextMonthly,
          bonus_coins: nextBonus,
        }),
      };
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });
}

export interface ReserveCoinsResult {
  ledgerId: string | null;
  coinsSpent: number;
  deltaMonthly: number;
  deltaBonus: number;
  wallet: CoinWallet;
}

/**
 * Reserves/deducts coins before an external API call or race-sensitive write.
 * Use `refundReservation()` if the external call fails or returns empty results.
 */
export async function reserveCoins(params: {
  orgId: string;
  userId: string;
  isSuperAdmin?: boolean;
  actionKey: string;
  targetType: TargetType;
  targetId: string;
  amountOverride?: number;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}): Promise<ReserveCoinsResult> {
  await ensureCoinsSchema();
  const normalizedId = normalizeTargetId(params.targetType, params.targetId);

  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const lockedRow = await fetchLockedOrgWallet(client, params.orgId);
      if (!lockedRow) throw new CoinConfigError(404, "Organization not found.");

      const orgRow = await applyPeriodRolloverIfDue(client, lockedRow);

      if (params.isSuperAdmin) {
        await client.query("COMMIT");
        return {
          ledgerId: null,
          coinsSpent: 0,
          deltaMonthly: 0,
          deltaBonus: 0,
          wallet: walletFromRow(orgRow),
        };
      }

      const cost =
        params.amountOverride !== undefined
          ? Math.max(0, Math.trunc(params.amountOverride))
          : await getActionCostFromClient(client, params.actionKey);

      const currentMonthly = Math.max(0, Number(orgRow.monthly_coins || 0));
      const currentBonus = Math.max(0, Number(orgRow.bonus_coins || 0));
      const totalAvailable = currentMonthly + currentBonus;

      if (totalAvailable < cost) {
        throw new InsufficientCoinsError(cost, totalAvailable, params.actionKey);
      }

      const deductMonthly = Math.min(currentMonthly, cost);
      const deductBonus = cost - deductMonthly;
      const nextMonthly = currentMonthly - deductMonthly;
      const nextBonus = currentBonus - deductBonus;

      if (cost > 0) {
        await client.query(
          `UPDATE app.orgs SET monthly_coins = $1, bonus_coins = $2 WHERE id = $3`,
          [nextMonthly, nextBonus, params.orgId]
        );
      }

      const ledgerRes = await client.query<{ id: string }>(
        `INSERT INTO app.credit_ledger (
           org_id, actor_user_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, target_type, target_id, idempotency_key, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, 'reserve', $7, $8, $9, $10, $11::jsonb)
         RETURNING id`,
        [
          params.orgId,
          params.userId,
          -deductMonthly,
          -deductBonus,
          nextMonthly,
          nextBonus,
          params.actionKey,
          params.targetType,
          normalizedId,
          params.idempotencyKey || null,
          JSON.stringify(params.metadata || {}),
        ]
      );

      await client.query("COMMIT");
      return {
        ledgerId: ledgerRes.rows[0].id,
        coinsSpent: cost,
        deltaMonthly: -deductMonthly,
        deltaBonus: -deductBonus,
        wallet: walletFromRow({ ...orgRow, monthly_coins: nextMonthly, bonus_coins: nextBonus }),
      };
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });
}

/**
 * Refunds an earlier `reserveCoins` deduction back into the exact monthly/bonus
 * buckets it came from, guarded by an idempotency key so refunds never duplicate.
 */
export async function refundReservation(params: {
  orgId: string;
  actorUserId?: string;
  ledgerId: string | null;
  deltaMonthly: number;
  deltaBonus: number;
  reason: string;
  actionKey: string;
  targetType: TargetType;
  targetId: string;
  metadata?: Record<string, unknown>;
}): Promise<CoinWallet | null> {
  await ensureCoinsSchema();
  const restoreMonthly = Math.abs(Math.trunc(params.deltaMonthly));
  const restoreBonus = Math.abs(Math.trunc(params.deltaBonus));
  if (!params.ledgerId || (restoreMonthly === 0 && restoreBonus === 0)) {
    return getCoinWallet(params.orgId);
  }

  const normalizedId = normalizeTargetId(params.targetType, params.targetId);
  const idemKey = `refund:${params.ledgerId}`;

  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const orgRow = await fetchLockedOrgWallet(client, params.orgId);
      if (!orgRow) {
        await client.query("COMMIT");
        return null;
      }

      const existingRefund = await client.query<{ id: string }>(
        `SELECT id FROM app.credit_ledger WHERE org_id = $1 AND idempotency_key = $2`,
        [params.orgId, idemKey]
      );
      if (existingRefund.rows[0]) {
        await client.query("COMMIT");
        return walletFromRow(orgRow);
      }

      const nextMonthly = Number(orgRow.monthly_coins || 0) + restoreMonthly;
      const nextBonus = Number(orgRow.bonus_coins || 0) + restoreBonus;

      await client.query(
        `UPDATE app.orgs SET monthly_coins = $1, bonus_coins = $2 WHERE id = $3`,
        [nextMonthly, nextBonus, params.orgId]
      );

      await client.query(
        `INSERT INTO app.credit_ledger (
           org_id, actor_user_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, target_type, target_id, idempotency_key, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
        [
          params.orgId,
          params.actorUserId || null,
          restoreMonthly,
          restoreBonus,
          nextMonthly,
          nextBonus,
          params.reason,
          params.actionKey,
          params.targetType,
          normalizedId,
          idemKey,
          JSON.stringify({ refundedLedgerId: params.ledgerId, ...(params.metadata || {}) }),
        ]
      );

      await client.query("COMMIT");
      return walletFromRow({ ...orgRow, monthly_coins: nextMonthly, bonus_coins: nextBonus });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });
}

/** Records an unlock marker in `app.org_unlocks` without charging (used after `reserveCoins`). */
export async function recordOrgUnlock(params: {
  orgId: string;
  userId: string;
  targetType: TargetType;
  targetId: string;
  scope: UnlockScope;
  coinsSpent: number;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await ensureCoinsSchema();
  const normalizedId = normalizeTargetId(params.targetType, params.targetId);
  await query(
    `INSERT INTO app.org_unlocks (org_id, target_type, target_id, scope, unlocked_by_user_id, coins_spent, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (org_id, target_type, target_id, scope) DO UPDATE SET
       coins_spent = app.org_unlocks.coins_spent + EXCLUDED.coins_spent`,
    [
      params.orgId,
      params.targetType,
      normalizedId,
      params.scope,
      params.userId,
      Math.max(0, params.coinsSpent),
      JSON.stringify(params.metadata || {}),
    ]
  );
}

/** Assigns a package (and initial coin pool + claim caps) to a newly created org inside or outside a client tx. */
export async function assignPackageToNewOrg(
  orgId: string,
  packageId = "free_trial",
  client?: PoolClient
): Promise<void> {
  await ensureCoinsSchema();
  const run = async (c: PoolClient) => {
    const pkgRes = await c.query<PackageRow>(`SELECT * FROM app.packages WHERE id = $1`, [packageId]);
    const pkg = pkgRes.rows[0];
    if (!pkg) return;

    const days = pkg.is_trial ? Math.max(1, Number(pkg.default_trial_days || 14)) : 30;
    await c.query(
      `UPDATE app.orgs
       SET package_id = $1,
           subscription_tier = $2,
           max_active_claims = $3,
           max_monthly_claims = $4,
           monthly_coins = $5,
           period_started_at = now(),
           period_ends_at = now() + ($6 || ' days')::interval,
           package_assigned_at = now()
       WHERE id = $7`,
      [pkg.id, pkg.tier, pkg.max_active_claims, pkg.max_monthly_claims, pkg.monthly_coins, days, orgId]
    );

    if (pkg.monthly_coins > 0) {
      await c.query(
        `INSERT INTO app.credit_ledger (
           org_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, idempotency_key, metadata
         ) VALUES ($1, $2, 0, $2, 0, 'package_initial_grant', $3, $4, $5::jsonb)
         ON CONFLICT (org_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING`,
        [orgId, pkg.monthly_coins, pkg.id, `init:${orgId}:${pkg.id}`, JSON.stringify({ packageName: pkg.name })]
      );
    }

    // Assign all active territories to newly created org by default
    await c.query(
      `INSERT INTO app.territory_subscriptions (territory_id, org_id, tier, starts_at, ends_at, status)
       SELECT t.id, $1, 'pro_territory', now(), NULL, 'active'
       FROM app.territories t
       ON CONFLICT (territory_id, org_id) DO NOTHING`,
      [orgId]
    );
  };

  if (client) {
    await run(client);
  } else {
    await withClient(run);
  }
}

/** Superadmin: assigns a package (and optionally sets monthly coins / trial window / bonus coins) to an org. */
export async function adminAssignPackageToOrg(params: {
  actorId: string;
  orgId: string;
  packageId: string;
  resetMonthlyCoins?: boolean;
  customMonthlyCoins?: number;
  grantBonusCoins?: number;
  trialDays?: number;
  reason?: string;
}): Promise<CoinWallet> {
  await ensureCoinsSchema();

  const wallet = await withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const orgRow = await fetchLockedOrgWallet(client, params.orgId);
      if (!orgRow) throw new CoinConfigError(404, "Organization not found.");

      const pkgRes = await client.query<PackageRow>(`SELECT * FROM app.packages WHERE id = $1`, [params.packageId]);
      const pkg = pkgRes.rows[0];
      if (!pkg) throw new CoinConfigError(404, "Package not found.");

      const shouldReset = params.resetMonthlyCoins !== false;
      const targetMonthly =
        params.customMonthlyCoins !== undefined
          ? Math.max(0, Math.trunc(params.customMonthlyCoins))
          : shouldReset
            ? Number(pkg.monthly_coins || 0)
            : Number(orgRow.monthly_coins || 0);

      const bonusDelta = Math.max(0, Math.trunc(params.grantBonusCoins || 0));
      const nextBonus = Number(orgRow.bonus_coins || 0) + bonusDelta;
      const deltaMonthly = targetMonthly - Number(orgRow.monthly_coins || 0);

      const days = pkg.is_trial
        ? Math.max(1, Math.min(Number(params.trialDays || pkg.default_trial_days || 14), 365))
        : 30;

      await client.query(
        `UPDATE app.orgs
         SET package_id = $1,
             subscription_tier = $2,
             max_active_claims = $3,
             max_monthly_claims = $4,
             monthly_coins = $5,
             bonus_coins = $6,
             period_started_at = now(),
             period_ends_at = now() + ($7 || ' days')::interval,
             package_assigned_at = now()
         WHERE id = $8`,
        [pkg.id, pkg.tier, pkg.max_active_claims, pkg.max_monthly_claims, targetMonthly, nextBonus, days, params.orgId]
      );

      await client.query(
        `INSERT INTO app.credit_ledger (
           org_id, actor_user_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, 'package_assign', $7, $8::jsonb)`,
        [
          params.orgId,
          params.actorId,
          deltaMonthly,
          bonusDelta,
          targetMonthly,
          nextBonus,
          pkg.id,
          JSON.stringify({
            packageName: pkg.name,
            tier: pkg.tier,
            note: params.reason || "",
            trialDays: pkg.is_trial ? days : null,
          }),
        ]
      );

      const updatedRow = await fetchLockedOrgWallet(client, params.orgId);
      await client.query("COMMIT");
      return walletFromRow(updatedRow!);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });

  await recordActivity({
    actorId: params.actorId,
    orgId: params.orgId,
    action: "package.assign",
    targetType: "org",
    targetId: params.orgId,
    detail: {
      packageId: params.packageId,
      monthlyCoins: wallet.monthlyCoins,
      bonusCoins: wallet.bonusCoins,
      reason: params.reason || "",
    },
  }).catch(() => {});

  return wallet;
}

/** Superadmin: manually grants or deducts Monthly or Bonus coins for an org. */
export async function adminAdjustCoins(params: {
  actorId: string;
  orgId: string;
  bucket: "monthly" | "bonus";
  delta: number;
  reason: string;
}): Promise<CoinWallet> {
  await ensureCoinsSchema();
  const delta = Math.trunc(Number(params.delta) || 0);
  if (delta === 0) throw new CoinConfigError(400, "Coin adjustment delta must be non-zero.");
  const reasonText = (params.reason || "").trim() || (delta > 0 ? "Admin coin grant" : "Admin coin deduction");

  const wallet = await withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const orgRow = await fetchLockedOrgWallet(client, params.orgId);
      if (!orgRow) throw new CoinConfigError(404, "Organization not found.");

      const currentMonthly = Number(orgRow.monthly_coins || 0);
      const currentBonus = Number(orgRow.bonus_coins || 0);
      const nextMonthly = params.bucket === "monthly" ? Math.max(0, currentMonthly + delta) : currentMonthly;
      const nextBonus = params.bucket === "bonus" ? Math.max(0, currentBonus + delta) : currentBonus;

      const actualDeltaMonthly = nextMonthly - currentMonthly;
      const actualDeltaBonus = nextBonus - currentBonus;

      await client.query(
        `UPDATE app.orgs SET monthly_coins = $1, bonus_coins = $2 WHERE id = $3`,
        [nextMonthly, nextBonus, params.orgId]
      );

      await client.query(
        `INSERT INTO app.credit_ledger (
           org_id, actor_user_id, delta_monthly, delta_bonus, balance_monthly_after, balance_bonus_after,
           reason, action_key, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
        [
          params.orgId,
          params.actorId,
          actualDeltaMonthly,
          actualDeltaBonus,
          nextMonthly,
          nextBonus,
          delta > 0 ? "admin_grant" : "admin_deduct",
          params.bucket,
          JSON.stringify({ note: reasonText, requestedDelta: delta }),
        ]
      );

      const updatedRow = await fetchLockedOrgWallet(client, params.orgId);
      await client.query("COMMIT");
      return walletFromRow(updatedRow!);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  });

  await recordActivity({
    actorId: params.actorId,
    orgId: params.orgId,
    action: delta > 0 ? "coin.grant" : "coin.deduct",
    targetType: "org",
    targetId: params.orgId,
    detail: { bucket: params.bucket, delta, reason: reasonText, totalAfter: wallet.totalCoins },
  }).catch(() => {});

  return wallet;
}

/** Superadmin: creates or updates a package definition. */
export async function adminUpsertPackage(
  actorId: string,
  input: {
    id: string;
    name: string;
    tier: SubscriptionTier;
    description?: string;
    monthlyCoins: number;
    rolloverMultiplier?: number;
    maxActiveClaims: number;
    maxMonthlyClaims: number;
    priceUsdCents?: number;
    isTrial?: boolean;
    defaultTrialDays?: number;
    isActive?: boolean;
    sortOrder?: number;
  }
): Promise<PackageDefinition> {
  await ensureCoinsSchema();
  const id = String(input.id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  if (!id) throw new CoinConfigError(400, "Package ID is required.");
  const name = String(input.name || "").trim();
  if (!name) throw new CoinConfigError(400, "Package name is required.");
  if (!["shared_intelligence", "pro_territory", "exclusive_zone"].includes(input.tier)) {
    throw new CoinConfigError(400, "Invalid subscription tier.");
  }

  const row = await queryOne<PackageRow>(
    `INSERT INTO app.packages (
       id, name, tier, description, monthly_coins, rollover_multiplier,
       max_active_claims, max_monthly_claims, price_usd_cents, is_trial, default_trial_days, is_active, sort_order, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       tier = EXCLUDED.tier,
       description = EXCLUDED.description,
       monthly_coins = EXCLUDED.monthly_coins,
       rollover_multiplier = EXCLUDED.rollover_multiplier,
       max_active_claims = EXCLUDED.max_active_claims,
       max_monthly_claims = EXCLUDED.max_monthly_claims,
       price_usd_cents = EXCLUDED.price_usd_cents,
       is_trial = EXCLUDED.is_trial,
       default_trial_days = EXCLUDED.default_trial_days,
       is_active = EXCLUDED.is_active,
       sort_order = EXCLUDED.sort_order,
       updated_at = now()
     RETURNING *`,
    [
      id,
      name,
      input.tier,
      String(input.description || "").trim(),
      Math.max(0, Math.trunc(Number(input.monthlyCoins) || 0)),
      Math.max(0, Number(input.rolloverMultiplier ?? 1)),
      Math.max(0, Math.trunc(Number(input.maxActiveClaims) || 0)),
      Math.max(0, Math.trunc(Number(input.maxMonthlyClaims) || 0)),
      Math.max(0, Math.trunc(Number(input.priceUsdCents || 0))),
      Boolean(input.isTrial),
      Math.max(1, Math.trunc(Number(input.defaultTrialDays || 14))),
      input.isActive !== false,
      Math.trunc(Number(input.sortOrder || 50)),
    ]
  );

  await recordActivity({
    actorId,
    orgId: null,
    action: "package.update",
    targetType: "package",
    targetId: id,
    detail: { name, tier: input.tier, monthlyCoins: input.monthlyCoins },
  }).catch(() => {});

  return mapPackage(row!);
}

/** Superadmin: updates a feature pricing rule (`coin_cost` / `is_active`). */
export async function adminUpdatePricingRule(
  actorId: string,
  actionKey: string,
  input: { coinCost?: number; isActive?: boolean; label?: string; description?: string }
): Promise<CoinPricingRule> {
  await ensureCoinsSchema();
  const existing = await queryOne<PricingRow>(
    `SELECT *, updated_at::text FROM app.coin_pricing_rules WHERE action_key = $1`,
    [actionKey]
  );
  if (!existing) throw new CoinConfigError(404, `Pricing rule '${actionKey}' not found.`);

  const nextCost =
    input.coinCost !== undefined ? Math.max(0, Math.trunc(Number(input.coinCost))) : existing.coin_cost;
  const nextActive = input.isActive !== undefined ? Boolean(input.isActive) : existing.is_active;
  const nextLabel = input.label !== undefined ? String(input.label).trim() || existing.label : existing.label;
  const nextDesc = input.description !== undefined ? String(input.description).trim() : existing.description;

  const updated = await queryOne<PricingRow>(
    `UPDATE app.coin_pricing_rules
     SET coin_cost = $1, is_active = $2, label = $3, description = $4, updated_by = $5, updated_at = now()
     WHERE action_key = $6
     RETURNING *, updated_at::text`,
    [nextCost, nextActive, nextLabel, nextDesc, actorId, actionKey]
  );

  await recordActivity({
    actorId,
    orgId: null,
    action: "pricing.update",
    targetType: "pricing_rule",
    targetId: actionKey,
    detail: { coinCost: nextCost, isActive: nextActive },
  }).catch(() => {});

  return mapPricing(updated!);
}

/** Cron helper: processes monthly coin rollovers for all non-trial orgs past their period end. */
export async function processAllOrgRollovers(): Promise<{ checked: number; rolledOver: number }> {
  await ensureCoinsSchema();
  const dueOrgs = await query<{ id: string }>(
    `SELECT o.id
     FROM app.orgs o
     JOIN app.packages p ON p.id = o.package_id
     WHERE o.period_ends_at IS NOT NULL
       AND o.period_ends_at <= now()
       AND p.is_trial = false`
  );
  let rolledOver = 0;
  for (const org of dueOrgs) {
    try {
      await getCoinWallet(org.id);
      rolledOver++;
    } catch (err) {
      console.error("[coins] rollover failed for org", org.id, err);
    }
  }
  return { checked: dueOrgs.length, rolledOver };
}
