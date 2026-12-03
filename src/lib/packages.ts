import type { CoinWallet, PackageDefinition } from "@/lib/coins";

export type BillingCycle = "monthly" | "yearly";

export const YEARLY_DISCOUNT_RATE = 0.2;

export const ENTERPRISE_ONLY_PATHS = ["/owners", "/pipeline", "/roof-aging", "/map"] as const;

export function isEnterpriseOnlyPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return ENTERPRISE_ONLY_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

export function hasEnterpriseAccess(
  wallet: Pick<CoinWallet, "packageId" | "packageName" | "subscriptionTier"> | null | undefined,
  platformRole?: string | null,
): boolean {
  if (platformRole === "superadmin") return true;
  if (!wallet || !wallet.packageId || wallet.packageId === "free_trial") return false;
  if (wallet.subscriptionTier === "exclusive_zone") return true;
  const id = wallet.packageId.toLowerCase();
  const name = (wallet.packageName || "").toLowerCase();
  return id.includes("enterprise") || name.includes("enterprise");
}

export function needsPackageUpgrade(
  wallet: Pick<CoinWallet, "packageId"> | null | undefined,
  platformRole?: string | null,
): boolean {
  if (platformRole === "superadmin") return false;
  if (!wallet) return false;
  return !wallet.packageId || wallet.packageId === "free_trial";
}

export function computePackagePrice(priceUsdCents: number, billingCycle: BillingCycle) {
  const baseMonthlyCents = Math.max(0, Math.round(priceUsdCents));
  if (billingCycle === "yearly") {
    const monthlyEquivalentCents = Math.round(baseMonthlyCents * (1 - YEARLY_DISCOUNT_RATE));
    const billedTotalCents = monthlyEquivalentCents * 12;
    return {
      monthlyEquivalentCents,
      billedTotalCents,
      savingsPercent: Math.round(YEARLY_DISCOUNT_RATE * 100),
    };
  }
  return {
    monthlyEquivalentCents: baseMonthlyCents,
    billedTotalCents: baseMonthlyCents,
    savingsPercent: 0,
  };
}

export function formatPackageUsd(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(dollars);
}

export function getPackageHighlights(pkg: PackageDefinition): string[] {
  const items: string[] = [
    `${pkg.monthlyCoins.toLocaleString()} monthly credits`,
    pkg.rolloverMultiplier > 0
      ? `${pkg.rolloverMultiplier}× unused credit rollover`
      : "No unused credit rollover",
    pkg.maxActiveClaims > 0
      ? `Up to ${pkg.maxActiveClaims} active claim-locks (${pkg.maxMonthlyClaims}/mo)`
      : "Shared intelligence access (no claim-locks)",
  ];

  if (pkg.tier === "exclusive_zone") {
    items.push("Sole territory exclusivity (1 contractor per zone)");
  } else if (pkg.tier === "pro_territory") {
    items.push("Territory-scoped access (max 2 subscribers/zone)");
  } else {
    items.push("Shared market intelligence & permit history");
  }

  return items;
}
