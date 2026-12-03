import { describe, expect, test } from "vitest";
import {
  computePackagePrice,
  formatPackageUsd,
  getPackageHighlights,
  hasEnterpriseAccess,
  isEnterpriseOnlyPath,
  needsPackageUpgrade,
} from "@/lib/packages";

describe("packages helpers", () => {
  test("needsPackageUpgrade shows upgrade only for non-superadmin users on null or free_trial package", () => {
    expect(needsPackageUpgrade(null, "user")).toBe(false);
    expect(needsPackageUpgrade({ packageId: null }, "user")).toBe(true);
    expect(needsPackageUpgrade({ packageId: "free_trial" }, "user")).toBe(true);
    expect(needsPackageUpgrade({ packageId: "shared_intelligence" }, "user")).toBe(false);
    expect(needsPackageUpgrade({ packageId: "pro_territory" }, "user")).toBe(false);
    expect(needsPackageUpgrade({ packageId: "exclusive_zone" }, "user")).toBe(false);
    expect(needsPackageUpgrade({ packageId: "free_trial" }, "superadmin")).toBe(false);
    expect(needsPackageUpgrade({ packageId: null }, "superadmin")).toBe(false);
  });

  test("computePackagePrice computes monthly and 20% discounted yearly totals", () => {
    const monthly = computePackagePrice(19900, "monthly");
    expect(monthly).toEqual({
      monthlyEquivalentCents: 19900,
      billedTotalCents: 19900,
      savingsPercent: 0,
    });

    const yearly = computePackagePrice(19900, "yearly");
    expect(yearly).toEqual({
      monthlyEquivalentCents: 15920,
      billedTotalCents: 191040,
      savingsPercent: 20,
    });
    expect(formatPackageUsd(yearly.monthlyEquivalentCents)).toBe("$159.20");
    expect(formatPackageUsd(19900)).toBe("$199");
  });

  test("getPackageHighlights summarizes monthly credits, rollover, and claims", () => {
    const highlights = getPackageHighlights({
      id: "pro_territory",
      name: "Pro Territory",
      tier: "pro_territory",
      description: "Territory-scoped plan",
      monthlyCoins: 6500,
      rolloverMultiplier: 1,
      maxActiveClaims: 15,
      maxMonthlyClaims: 50,
      priceUsdCents: 49900,
      isTrial: false,
      defaultTrialDays: 14,
      isActive: true,
      sortOrder: 30,
    });
    expect(highlights).toContain("6,500 monthly credits");
    expect(highlights).toContain("1× unused credit rollover");
    expect(highlights).toContain("Up to 15 active claim-locks (50/mo)");
    expect(highlights).toContain("Territory-scoped access (max 2 subscribers/zone)");
  });

  test("hasEnterpriseAccess locks new/unactivated and non-enterprise packages, unlocks enterprise and superadmin", () => {
    expect(hasEnterpriseAccess(null, "user")).toBe(false);
    expect(hasEnterpriseAccess({ packageId: null, packageName: "", subscriptionTier: "pro_territory" }, "user")).toBe(false);
    expect(hasEnterpriseAccess({ packageId: "free_trial", packageName: "14-Day Free Trial", subscriptionTier: "pro_territory" }, "user")).toBe(false);
    expect(hasEnterpriseAccess({ packageId: "shared_intelligence", packageName: "Shared Intelligence", subscriptionTier: "shared_intelligence" }, "user")).toBe(false);
    expect(hasEnterpriseAccess({ packageId: "pro_territory", packageName: "Pro Territory", subscriptionTier: "pro_territory" }, "user")).toBe(false);
    expect(hasEnterpriseAccess({ packageId: "exclusive_zone", packageName: "Exclusive Zone", subscriptionTier: "exclusive_zone" }, "user")).toBe(true);
    expect(hasEnterpriseAccess({ packageId: "custom_enterprise", packageName: "Custom Enterprise", subscriptionTier: "pro_territory" }, "user")).toBe(true);
    expect(hasEnterpriseAccess({ packageId: "free_trial", packageName: "14-Day Free Trial", subscriptionTier: "pro_territory" }, "superadmin")).toBe(true);
    expect(hasEnterpriseAccess(null, "superadmin")).toBe(true);
  });

  test("isEnterpriseOnlyPath matches the 4 enterprise-only sections", () => {
    expect(isEnterpriseOnlyPath("/owners")).toBe(true);
    expect(isEnterpriseOnlyPath("/pipeline")).toBe(true);
    expect(isEnterpriseOnlyPath("/roof-aging")).toBe(true);
    expect(isEnterpriseOnlyPath("/map")).toBe(true);
    expect(isEnterpriseOnlyPath("/owners/123")).toBe(true);
    expect(isEnterpriseOnlyPath("/buildings")).toBe(false);
    expect(isEnterpriseOnlyPath("/permits")).toBe(false);
    expect(isEnterpriseOnlyPath("/")).toBe(false);
  });
});
