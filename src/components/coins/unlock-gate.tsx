"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Lock, Mail, Phone } from "lucide-react";
import { refreshMe, useMe } from "@/hooks/use-me";
import type { TargetType, UnlockActionKey, UnlockScope } from "@/lib/coins";
import type { UnlockMeta } from "@/lib/redaction";
import { cn } from "@/lib/utils";

export function hasUnlockedScope(meta: UnlockMeta | undefined | null, scope: UnlockScope): boolean {
  if (!meta) return true;
  if (meta.isSuperAdmin) return true;
  return Array.isArray(meta.unlockedScopes) && meta.unlockedScopes.includes(scope);
}

export function getScopeCost(meta: UnlockMeta | undefined | null, actionKey: UnlockActionKey, fallback = 0): number {
  if (!meta?.costs) return fallback;
  const val = meta.costs[actionKey];
  return typeof val === "number" ? val : fallback;
}

interface UnlockGateProps {
  meta?: UnlockMeta | null;
  scope: UnlockScope;
  targetType: TargetType;
  targetId: string;
  title: string;
  description: string;
  highlights?: string[];
  onUnlocked?: () => void;
  children: ReactNode;
  className?: string;
}

export function UnlockGate({
  meta,
  scope,
  targetType,
  targetId,
  title,
  description,
  highlights = [],
  onUnlocked,
  children,
  className,
}: UnlockGateProps) {
  const me = useMe();
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<{ text: string; required?: number; available?: number } | null>(null);

  const isSuperAdmin = me?.platformRole === "superadmin" || Boolean(meta?.isSuperAdmin);
  if (isSuperAdmin || hasUnlockedScope(meta, scope)) {
    return <>{children}</>;
  }

  const singleCost = getScopeCost(meta, scope, 3);

  const triggerUnlock = async () => {
    if (unlocking) return;
    setUnlocking(true);
    setError(null);
    try {
      const res = await fetch("/api/coins/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, actionKey: scope }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError({
          text: data.error || "Unable to unlock with credits.",
          required: data.requiredCoins,
          available: data.availableCoins,
        });
        return;
      }
      await refreshMe().catch(() => {});
      onUnlocked?.();
    } catch {
      setError({ text: "Network error unlocking feature." });
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div
      className={cn(
        "@container rounded-lg border border-border/80 bg-muted/20 dark:bg-[#191916] px-4 py-3.5 space-y-2.5",
        className
      )}
    >
      <div className="flex flex-col @xl:flex-row @xl:items-center @xl:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-start gap-2">
            <Lock className="size-3.5 mt-0.5 text-muted-foreground shrink-0" />
            <h4 className="text-[13px] font-medium text-foreground leading-snug">{title}</h4>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
          {highlights.length > 0 && (
            <p className="text-[11px] text-muted-foreground/80 leading-relaxed">
              Includes {highlights.join(" · ")}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerUnlock}
            disabled={unlocking}
            className="inline-flex h-8 items-center gap-2 rounded-md border border-[#EA580C]/45 bg-[#FED7AA]/85 hover:bg-[#FDBA74]/85 text-[#7C2D12] dark:border-[#F97316]/45 dark:bg-[#EA580C]/20 dark:hover:bg-[#EA580C]/30 dark:text-[#FB923C] px-3 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 tabular-nums"
          >
            <span>{unlocking ? "Unlocking…" : "Unlock"}</span>
            <span className="opacity-80 font-normal">{singleCost} {singleCost === 1 ? "credit" : "credits"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-border bg-background px-3 py-2 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>{error.text}</span>
          <Link href="/wallet" className="font-medium text-foreground underline underline-offset-2 hover:opacity-80">
            Wallet →
          </Link>
        </div>
      )}
    </div>
  );
}

interface UnlockActionButtonProps {
  targetType: TargetType;
  targetId: string;
  actionKey: UnlockActionKey;
  label: string;
  cost: number;
  onUnlocked?: () => void;
  onInsufficientCoins?: (info: { requiredCoins?: number; availableCoins?: number; error: string }) => void;
  variant?: "default" | "accent";
  className?: string;
}

export function UnlockActionButton({
  targetType,
  targetId,
  actionKey,
  label,
  cost,
  onUnlocked,
  onInsufficientCoins,
  variant = "default",
  className,
}: UnlockActionButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/coins/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, actionKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onInsufficientCoins?.({
          error: data.error || "Unable to unlock.",
          requiredCoins: data.requiredCoins,
          availableCoins: data.availableCoins,
        });
        return;
      }
      await refreshMe().catch(() => {});
      onUnlocked?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer select-none disabled:opacity-50 tabular-nums",
        variant === "accent"
          ? "border-[#C2410C] bg-[#EA580C] hover:bg-[#C2410C] text-white dark:border-[#F97316] dark:bg-[#EA580C] dark:hover:bg-[#C2410C] dark:text-white"
          : "border-[#EA580C]/45 bg-[#FED7AA]/85 hover:bg-[#FDBA74]/85 text-[#7C2D12] dark:border-[#F97316]/45 dark:bg-[#EA580C]/20 dark:hover:bg-[#EA580C]/30 dark:text-[#FB923C]",
        className
      )}
    >
      <span>{loading ? "Unlocking…" : label}</span>
      <span className="opacity-80 font-normal">
        {cost} {cost === 1 ? "credit" : "credits"}
      </span>
    </button>
  );
}

export function InlineUnlockChip({
  icon = "lock",
  cost,
  loading = false,
  onClick,
  title,
  className,
}: {
  icon?: "lock" | "phone" | "mail";
  label?: string;
  cost: number;
  loading?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  className?: string;
}) {
  const hoverText = `Uses ${cost} credit`;
  const Icon = icon === "phone" ? Phone : icon === "mail" ? Mail : Lock;
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      title={title || hoverText}
      aria-label={hoverText}
      className={cn(
        "group/lock relative inline-flex size-6 items-center justify-center rounded border border-[#EA580C]/40 bg-[#FFEDD5]/85 hover:bg-[#FED7AA] text-[#9A3412] dark:border-[#F97316]/35 dark:bg-[#EA580C]/15 dark:hover:bg-[#EA580C]/25 dark:text-[#FB923C] transition-colors cursor-pointer disabled:opacity-50",
        className
      )}
    >
      <Icon className={cn("size-3", loading && "animate-pulse")} />
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover/lock:block whitespace-nowrap rounded border border-border bg-popover px-2 py-0.5 text-[11px] font-medium text-popover-foreground shadow-sm z-30">
        {hoverText}
      </span>
    </button>
  );
}
