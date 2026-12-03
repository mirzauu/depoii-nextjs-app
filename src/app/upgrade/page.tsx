"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import type { CoinWallet, PackageDefinition, SubscriptionTier } from "@/lib/coins";
import type { BillingCycle } from "@/lib/packages";
import { cn } from "@/lib/utils";

interface UpgradeConfirmation {
  packageId: string;
  packageName: string;
  billingCycle: BillingCycle;
  monthlyFormatted: string;
  billedFormatted: string;
  userEmail: string;
}

interface NotionPlanCard {
  id: string;
  tier: SubscriptionTier;
  fallbackPackageId: string;
  name: string;
  badge: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  annualBilled: number;
  popular: boolean;
  features: string[];
  ctaText: string;
}

const NOTION_PLANS: NotionPlanCard[] = [
  {
    id: "starter",
    tier: "shared_intelligence",
    fallbackPackageId: "shared_intelligence",
    name: "Starter",
    badge: "Estimator & Rep",
    description: "For solo estimators and commercial reps searching DFW roofs.",
    monthlyPrice: 359,
    annualPrice: 249,
    annualBilled: 2988,
    popular: false,
    features: [
      "300 monthly credits",
      "1 estimator or rep seat",
      "DFW building, roof age & storm filters",
      "County roll & permit history timeline",
      "No claim lock or territory lock",
    ],
    ctaText: "Start Starter Plan",
  },
  {
    id: "growth",
    tier: "pro_territory",
    fallbackPackageId: "pro_territory",
    name: "Growth",
    badge: "Small Roofing Team",
    description: "For small commercial crews protecting active inspections.",
    monthlyPrice: 869,
    annualPrice: 599,
    annualBilled: 7188,
    popular: false,
    features: [
      "1,000 monthly credits",
      "27-day property claim lock",
      "Limited Depoii Intelligence",
      "3 team seats · Walk-sheet export",
      "No territory lock",
    ],
    ctaText: "Start Growth Plan",
  },
  {
    id: "enterprise",
    tier: "exclusive_zone",
    fallbackPackageId: "exclusive_zone",
    name: "Enterprise",
    badge: "1 Territory Lock",
    description: "Full Depoii AI and exclusive corridor protection for scaling crews.",
    monthlyPrice: 1885,
    annualPrice: 1299,
    annualBilled: 15588,
    popular: true,
    features: [
      "2,500 monthly credits",
      "Full Depoii AI Intelligence",
      "10 team seats",
      "1 Exclusive Territory Lock",
      "Direct priority support",
    ],
    ctaText: "Reserve Enterprise Territory",
  },
];

export default function UpgradePage() {
  const [packages, setPackages] = useState<PackageDefinition[]>([]);
  const [wallet, setWallet] = useState<CoinWallet | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("yearly");
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<UpgradeConfirmation | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/coins?limit=1")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load packages"))))
      .then((data) => {
        if (!active) return;
        setPackages(Array.isArray(data.packages) ? data.packages : []);
        setWallet(data.wallet || null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load packages.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resolvePackageId = (plan: NotionPlanCard) => {
    const match = packages.find((p) => !p.isTrial && p.isActive && p.tier === plan.tier);
    return match?.id || plan.fallbackPackageId;
  };

  const handleSelectPlan = async (plan: NotionPlanCard) => {
    const targetPackageId = resolvePackageId(plan);
    if (submittingId) return;
    setSubmittingId(plan.id);
    setError("");
    try {
      const monthlyPrice = billingCycle === "yearly" ? plan.annualPrice : plan.monthlyPrice;
      const billedTotal = billingCycle === "yearly" ? plan.annualBilled : plan.monthlyPrice;
      const res = await fetch("/api/upgrade-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId: targetPackageId,
          billingCycle,
          planName: plan.name,
          monthlyPriceUsd: monthlyPrice,
          billedTotalUsd: billedTotal,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to submit upgrade request.");
        return;
      }
      if (data.request) {
        setConfirmation(data.request as UpgradeConfirmation);
      }
    } catch {
      setError("Network error submitting upgrade request.");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-14">
      <PageHeader
        eyebrow="Subscription Packages"
        title="Pricing for one won roof."
        description={
          wallet
            ? `Current plan: ${wallet.packageName}. Pick the plan sized for your crew and we will email your payment link.`
            : "Pick the plan sized for your crew. One 50,000 sq ft commercial replacement covers Depoii for years."
        }
        actions={
          <Link
            href="/wallet"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Credits</span>
          </Link>
        }
      />

      <div className="px-4 lg:px-8 space-y-6 max-w-6xl">
        {/* Monthly / Annual Billing Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center rounded-full border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                billingCycle === "monthly"
                  ? "bg-foreground text-background shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Monthly billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                billingCycle === "yearly"
                  ? "bg-foreground text-background shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>Annual billing</span>
              <span className="rounded-full bg-[#dcfce7] text-[#14532d] px-2 py-0.5 text-[10px] font-bold">
                Save 31%
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {confirmation && (
          <div className="rounded-xl border border-blue-500/35 bg-blue-50/80 dark:bg-blue-950/30 p-5 space-y-2">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="size-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  You will receive your payment email soon
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  We received your request for{" "}
                  <span className="font-semibold text-foreground">{confirmation.packageName}</span> (
                  {confirmation.billingCycle === "yearly"
                    ? `Annual · ${confirmation.billedFormatted}/yr`
                    : `Monthly · ${confirmation.monthlyFormatted}/mo`}
                  ). Our team has been notified and will send a payment link to{" "}
                  <span className="font-medium text-foreground">{confirmation.userEmail}</span> and activate your
                  package once completed.
                </p>
                <div className="pt-1 flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-medium">
                    <Mail className="size-3.5" />
                    Admin notified for manual activation
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[440px] rounded-3xl border border-border bg-muted/20 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3 items-stretch">
            {NOTION_PLANS.map((plan) => {
              const targetPackageId = resolvePackageId(plan);
              const price = billingCycle === "yearly" ? plan.annualPrice : plan.monthlyPrice;
              const isHighlighted = plan.popular;
              const isCurrent = wallet?.packageId === targetPackageId;
              const isRequested =
                confirmation?.packageId === targetPackageId && confirmation?.billingCycle === billingCycle;
              const isBusy = submittingId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={cn(
                    "w-full rounded-3xl p-7 sm:p-8 flex flex-col justify-between border transition-colors",
                    isHighlighted
                      ? "bg-[#111110] text-white border-[#111110] dark:border-neutral-800"
                      : "bg-card text-card-foreground border-border",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xl sm:text-2xl font-bold tracking-tight">{plan.name}</h3>
                      <span
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap",
                          isHighlighted
                            ? "bg-[#FF9C6D] text-[#111110]"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <p
                      className={cn(
                        "mt-3 text-sm leading-relaxed min-h-[44px]",
                        isHighlighted ? "text-neutral-300" : "text-muted-foreground",
                      )}
                    >
                      {plan.description}
                    </p>

                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="text-4xl sm:text-[44px] font-bold tracking-tight leading-none tabular-nums">
                        ${price.toLocaleString()}
                      </span>
                      <span
                        className={cn(
                          "text-sm font-medium",
                          isHighlighted ? "text-neutral-300" : "text-muted-foreground",
                        )}
                      >
                        / month
                      </span>
                    </div>

                    <p
                      className={cn(
                        "text-xs mt-1.5 tabular-nums",
                        isHighlighted ? "text-neutral-300" : "text-muted-foreground",
                      )}
                    >
                      {billingCycle === "yearly"
                        ? `Billed annually ($${plan.annualBilled.toLocaleString()}/yr)`
                        : "Billed monthly, cancel anytime"}
                    </p>

                    <div className="mt-7 space-y-3">
                      {plan.features.map((feature) => (
                        <div
                          key={feature}
                          className={cn(
                            "flex items-start gap-3 text-sm leading-snug",
                            isHighlighted ? "text-neutral-100" : "text-foreground/90",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "w-2 h-2 rounded-full shrink-0 mt-1.5",
                              isHighlighted ? "bg-[#FF9C6D]" : "bg-[#16a34a]",
                            )}
                          />
                          <span>{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8">
                    <button
                      type="button"
                      disabled={Boolean(submittingId) || isCurrent}
                      onClick={() => handleSelectPlan(plan)}
                      className={cn(
                        "w-full min-h-[44px] py-2.5 px-5 rounded-full font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed",
                        isCurrent
                          ? "border border-border bg-muted text-muted-foreground"
                          : isRequested
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : isHighlighted
                              ? "bg-[#c2410c] hover:bg-[#9a3412] text-white"
                              : "bg-foreground text-background hover:opacity-90",
                      )}
                    >
                      {isCurrent ? (
                        <span>Current Plan</span>
                      ) : isBusy ? (
                        <span>Submitting request…</span>
                      ) : isRequested ? (
                        <>
                          <ShieldCheck className="size-4" />
                          <span>Payment Email Requested</span>
                        </>
                      ) : (
                        <>
                          <span>{plan.ctaText}</span>
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
