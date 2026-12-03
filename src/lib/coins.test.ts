import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { createOrganization, updateMember } from "@/lib/admin";
import {
  InsufficientCoinsError,
  adminAdjustCoins,
  adminAssignPackageToOrg,
  adminUpdatePricingRule,
  adminUpsertPackage,
  assignPackageToNewOrg,
  getCoinWallet,
  getOrgLedger,
  getOrgUnlockSet,
  listPackages,
  listPricingRules,
  processAllOrgRollovers,
  refundReservation,
  reserveCoins,
  unlockWithCoins,
} from "@/lib/coins";
import { closePool, query } from "@/lib/pg";
import { getOrgTerritories } from "@/lib/territories";

beforeEach(async () => {
  await query(`DELETE FROM app.login_links`);
  await query(`DELETE FROM app.credit_ledger`);
  await query(`DELETE FROM app.org_unlocks`);
  await query(`DELETE FROM app.memberships`);
  await query(`DELETE FROM app.activity`);
  await query(`DELETE FROM app.users`);
  await query(`DELETE FROM app.orgs`);
});

afterAll(async () => {
  await closePool();
});

async function seedOrgWithUsers() {
  const org = await createOrganization("seed-actor", {
    name: "Apex Commercial Roofing",
    ownerName: "Owner One",
    ownerEmail: "owner@apex.test",
    ownerPassword: "password1234",
  });
  const u1 = await query<{ id: string }>(`SELECT id FROM app.users WHERE email = 'owner@apex.test'`);
  const secondUserId = "user-teammate-2";
  await query(
    `INSERT INTO app.users (id, email, name, password_hash, platform_role)
     VALUES ($1, 'rep2@apex.test', 'Rep Two', 'hash', '')`,
    [secondUserId]
  );
  await query(
    `INSERT INTO app.memberships (user_id, org_id, role) VALUES ($1, $2, 'estimator')`,
    [secondUserId, org.id]
  );
  return { orgId: org.id, user1Id: u1[0].id, user2Id: secondUserId };
}

describe("Coin & Credit System", () => {
  test("seeds default packages and pricing rules", async () => {
    const packages = await listPackages();
    const ids = packages.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining(["free_trial", "shared_intelligence", "pro_territory", "exclusive_zone"])
    );

    const rules = await listPricingRules();
    const costMap = new Map(rules.map((r) => [r.actionKey, r.coinCost]));
    expect(costMap.get("owner_entity")).toBe(3);
    expect(costMap.get("timeline_permits_aerial")).toBe(4);
    expect(costMap.get("brief_playbook")).toBe(2);
    expect(costMap.get("full_dossier")).toBe(8);
    expect(costMap.get("contact_email")).toBe(2);
    expect(costMap.get("contact_phone")).toBe(10);
    expect(costMap.get("claim_lock")).toBe(25);
  });

  test("assignPackageToNewOrg defaults org to free_trial (10 coins) and adminAssignPackageToOrg switches plan + bonus coins", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    const trialWallet = await getCoinWallet(orgId);
    if (!trialWallet) throw new Error("expected trialWallet");
    expect(trialWallet.packageId).toBe("free_trial");
    expect(trialWallet.monthlyCoins).toBe(10);
    expect(trialWallet.bonusCoins).toBe(0);
    expect(trialWallet.totalCoins).toBe(10);
    expect(trialWallet.maxActiveClaims).toBe(3);

    const allTerritories = await query<{ cnt: string }>(`SELECT count(*)::text AS cnt FROM app.territories`);
    const orgTerritories = await getOrgTerritories(orgId);
    expect(orgTerritories.length).toBe(Number(allTerritories[0]?.cnt || 0));
    expect(orgTerritories.length).toBeGreaterThan(0);

    const proWallet = await adminAssignPackageToOrg({
      actorId: user1Id,
      orgId,
      packageId: "pro_territory",
      grantBonusCoins: 250,
      reason: "Pilot upgrade",
    });
    expect(proWallet.packageId).toBe("pro_territory");
    expect(proWallet.subscriptionTier).toBe("pro_territory");
    expect(proWallet.monthlyCoins).toBe(6500);
    expect(proWallet.bonusCoins).toBe(250);
    expect(proWallet.totalCoins).toBe(6750);
    expect(proWallet.maxActiveClaims).toBe(15);

    // Explicit reassign checks assignPackageToNewOrg directly
    await assignPackageToNewOrg(orgId, "shared_intelligence");
    const sharedWallet = await getCoinWallet(orgId);
    if (!sharedWallet) throw new Error("expected sharedWallet");
    expect(sharedWallet.packageId).toBe("shared_intelligence");
    expect(sharedWallet.monthlyCoins).toBe(2000);
  });

  test("spends monthly_coins before bonus_coins and shares unlock forever across org teammates", async () => {
    const { orgId, user1Id, user2Id } = await seedOrgWithUsers();
    await adminAssignPackageToOrg({
      actorId: user1Id,
      orgId,
      packageId: "pro_territory",
      customMonthlyCoins: 5,
      grantBonusCoins: 10,
      reason: "Dual bucket spend test",
    });

    // Spend 10 coins for contact_phone on DCAD-PARCEL-999: takes all 5 monthly + 5 bonus -> 0 monthly, 5 bonus left
    const first = await unlockWithCoins({
      orgId,
      userId: user1Id,
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "DCAD-PARCEL-999",
    });
    expect(first.cached).toBe(false);
    expect(first.coinsSpent).toBe(10);
    expect(first.wallet.monthlyCoins).toBe(0);
    expect(first.wallet.bonusCoins).toBe(5);
    expect(first.unlockedScopes).toContain("contact_phone");

    // Second user in same org unlocks normalized ID '999' -> 0 coins, cached = true
    const second = await unlockWithCoins({
      orgId,
      userId: user2Id,
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "999",
    });
    expect(second.cached).toBe(true);
    expect(second.coinsSpent).toBe(0);
    expect(second.wallet.totalCoins).toBe(5);

    // Verify batch lookup recognizes both raw & normalized parcel IDs
    const map = await getOrgUnlockSet(orgId, "parcel", ["DCAD-PARCEL-999", "999"]);
    expect(map.get("DCAD-PARCEL-999")?.has("contact_phone")).toBe(true);
    expect(map.get("999")?.has("contact_phone")).toBe(true);
  });

  test("full_dossier grants all 3 scopes and reduces price fairly when a scope was already unlocked", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    // Free trial starts with 10 coins
    const ownerRes = await unlockWithCoins({
      orgId,
      userId: user1Id,
      actionKey: "owner_entity",
      targetType: "parcel",
      targetId: "P-100",
    });
    expect(ownerRes.coinsSpent).toBe(3);
    expect(ownerRes.wallet.monthlyCoins).toBe(7);

    // Remaining scopes = timeline_permits_aerial (4) + brief_playbook (2) = 6 (< full_dossier cost 8)
    const bundleRes = await unlockWithCoins({
      orgId,
      userId: user1Id,
      actionKey: "full_dossier",
      targetType: "parcel",
      targetId: "P-100",
    });
    expect(bundleRes.cached).toBe(false);
    expect(bundleRes.coinsSpent).toBe(6);
    expect(bundleRes.wallet.monthlyCoins).toBe(1);
    expect(bundleRes.unlockedScopes).toEqual(
      expect.arrayContaining(["owner_entity", "timeline_permits_aerial", "brief_playbook"])
    );

    // Re-running full_dossier is now cached at 0 coins
    const replay = await unlockWithCoins({
      orgId,
      userId: user1Id,
      actionKey: "full_dossier",
      targetType: "parcel",
      targetId: "P-100",
    });
    expect(replay.cached).toBe(true);
    expect(replay.coinsSpent).toBe(0);
  });

  test("prevents overdraft under concurrent unlock attempts", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    await adminAssignPackageToOrg({
      actorId: user1Id,
      orgId,
      packageId: "pro_territory",
      customMonthlyCoins: 5,
      grantBonusCoins: 0,
    });

    const attempts = await Promise.allSettled([
      unlockWithCoins({ orgId, userId: user1Id, actionKey: "owner_entity", targetType: "parcel", targetId: "RACE-1" }),
      unlockWithCoins({ orgId, userId: user1Id, actionKey: "owner_entity", targetType: "parcel", targetId: "RACE-2" }),
      unlockWithCoins({ orgId, userId: user1Id, actionKey: "owner_entity", targetType: "parcel", targetId: "RACE-3" }),
    ]);

    const fulfilled = attempts.filter((a) => a.status === "fulfilled");
    const rejected = attempts.filter((a) => a.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    for (const r of rejected) {
      expect(r.status).toBe("rejected");
      if (r.status === "rejected") {
        expect(r.reason).toBeInstanceOf(InsufficientCoinsError);
      }
    }

    const wallet = await getCoinWallet(orgId);
    if (!wallet) throw new Error("expected wallet");
    expect(wallet.monthlyCoins).toBe(2);
    expect(wallet.bonusCoins).toBe(0);
  });

  test("reserveCoins and refundReservation restore exact buckets idempotently", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    await adminAssignPackageToOrg({
      actorId: user1Id,
      orgId,
      packageId: "pro_territory",
      customMonthlyCoins: 6,
      grantBonusCoins: 10,
    });

    const resv = await reserveCoins({
      orgId,
      userId: user1Id,
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "APOLLO-1",
    });
    expect(resv.coinsSpent).toBe(10);
    expect(resv.deltaMonthly).toBe(-6);
    expect(resv.deltaBonus).toBe(-4);
    expect(resv.wallet.monthlyCoins).toBe(0);
    expect(resv.wallet.bonusCoins).toBe(6);

    const refunded1 = await refundReservation({
      orgId,
      actorUserId: user1Id,
      ledgerId: resv.ledgerId,
      deltaMonthly: resv.deltaMonthly,
      deltaBonus: resv.deltaBonus,
      reason: "apollo_not_found",
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "APOLLO-1",
    });
    expect(refunded1?.monthlyCoins).toBe(6);
    expect(refunded1?.bonusCoins).toBe(10);

    // Calling refundReservation twice must be a no-op
    const refunded2 = await refundReservation({
      orgId,
      actorUserId: user1Id,
      ledgerId: resv.ledgerId,
      deltaMonthly: resv.deltaMonthly,
      deltaBonus: resv.deltaBonus,
      reason: "apollo_not_found",
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "APOLLO-1",
    });
    expect(refunded2?.monthlyCoins).toBe(6);
    expect(refunded2?.bonusCoins).toBe(10);
  });

  test("applies 1x period rollover cap on paid plans and logs ledger entries", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    await adminAssignPackageToOrg({
      actorId: user1Id,
      orgId,
      packageId: "pro_territory", // monthly_coins = 6500, rollover_multiplier = 1.0 -> cap = 6500
      customMonthlyCoins: 10000,
    });

    // Backdate period_ends_at to simulate billing period elapsed
    await query(
      `UPDATE app.orgs SET period_started_at = now() - interval '35 days', period_ends_at = now() - interval '1 day' WHERE id = $1`,
      [orgId]
    );

    const stats = await processAllOrgRollovers();
    expect(stats.rolledOver).toBeGreaterThanOrEqual(1);

    const wallet = await getCoinWallet(orgId);
    if (!wallet) throw new Error("expected wallet");
    // Carried 6500 (capped at 1x of 6500) + 6500 new grant = 13000
    expect(wallet.monthlyCoins).toBe(13000);

    const ledger = await getOrgLedger(orgId, 10);
    const rolloverEntry = ledger.find((e) => e.reason === "monthly_rollover");
    expect(rolloverEntry).toBeDefined();
    expect(rolloverEntry?.metadata).toMatchObject({
      carried: 6500,
      expired: 3500,
      granted: 6500,
      rolloverCap: 6500,
    });
  });

  test("superadmin adjusts coins, creates custom packages, and updates pricing rules", async () => {
    const { orgId, user1Id } = await seedOrgWithUsers();
    await updateMember(user1Id, user1Id, { platformRole: "superadmin" });

    const granted = await adminAdjustCoins({
      actorId: user1Id,
      orgId,
      bucket: "bonus",
      delta: 120,
      reason: "Customer success credit",
    });
    expect(granted.bonusCoins).toBe(120);

    const deducted = await adminAdjustCoins({
      actorId: user1Id,
      orgId,
      bucket: "bonus",
      delta: -20,
      reason: "Correction",
    });
    expect(deducted.bonusCoins).toBe(100);

    const pkg = await adminUpsertPackage(user1Id, {
      id: "custom_enterprise",
      name: "Custom Enterprise",
      tier: "exclusive_zone",
      monthlyCoins: 30000,
      maxActiveClaims: 50,
      maxMonthlyClaims: 200,
      priceUsdCents: 249900,
    });
    expect(pkg.id).toBe("custom_enterprise");
    expect(pkg.monthlyCoins).toBe(30000);

    const updatedRule = await adminUpdatePricingRule(user1Id, "owner_entity", { coinCost: 5 });
    expect(updatedRule.coinCost).toBe(5);

    // Superadmin unlock bypasses charges
    const adminUnlock = await unlockWithCoins({
      orgId,
      userId: user1Id,
      isSuperAdmin: true,
      actionKey: "contact_phone",
      targetType: "parcel",
      targetId: "ADMIN-BYPASS-1",
    });
    expect(adminUnlock.coinsSpent).toBe(0);
    expect(adminUnlock.unlockedScopes).toContain("contact_phone");

    // Reset pricing rule back to 3 for clean seed state
    await adminUpdatePricingRule(user1Id, "owner_entity", { coinCost: 3 });
  });
});
