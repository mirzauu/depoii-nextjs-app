"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { needsPackageUpgrade } from "@/lib/packages";
import { cn } from "@/lib/utils";

function CoinMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="8" cy="8" r="3.4" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
    </svg>
  );
}

export function CoinBadge({ className }: { className?: string }) {
  const me = useMe();
  if (!me?.wallet) return null;

  const isSuperAdmin = me.platformRole === "superadmin";
  const total = me.wallet.totalCoins;
  const low = !isSuperAdmin && total < 10;

  return (
    <Link
      href="/wallet"
      title={`${me.wallet.packageName} · ${me.wallet.monthlyCoins.toLocaleString()} monthly + ${me.wallet.bonusCoins.toLocaleString()} bonus credits`}
      className={cn(
        "inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border text-xs transition-colors tabular-nums select-none",
        "border-[#EA580C]/45 bg-[#FED7AA]/85 hover:bg-[#FDBA74]/85 text-[#7C2D12]",
        "dark:border-[#F97316]/45 dark:bg-[#EA580C]/20 dark:hover:bg-[#EA580C]/30 dark:text-[#FB923C]",
        className
      )}
    >
      <CoinMark className="size-3.5 shrink-0" />
      {isSuperAdmin ? (
        <span className="font-medium tracking-tight">Admin</span>
      ) : (
        <span className="flex items-baseline gap-1">
          <span className="font-semibold tracking-tight">{total.toLocaleString()}</span>
          <span className="hidden md:inline text-[11px] font-normal opacity-75">
            {low ? "credits · low" : "credits"}
          </span>
        </span>
      )}
    </Link>
  );
}

export function UpgradeButton({ className }: { className?: string }) {
  const me = useMe();
  if (!me || !needsPackageUpgrade(me.wallet, me.platformRole)) return null;

  return (
    <Link
      href="/upgrade"
      title="Choose a monthly or yearly Depoii package"
      className={cn(
        "inline-flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-semibold transition-colors select-none shadow-xs",
        "bg-blue-600 hover:bg-blue-700 text-white",
        "dark:bg-blue-500 dark:hover:bg-blue-600 dark:text-white",
        className
      )}
    >
      <span>Upgrade</span>
      <ArrowUpRight className="size-3.5 shrink-0" />
    </Link>
  );
}
