"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoinPricingRule, CoinWallet, CreditLedgerEntry } from "@/lib/coins";
import { needsPackageUpgrade } from "@/lib/packages";
import { cn } from "@/lib/utils";

export default function WalletPage() {
  const [wallet, setWallet] = useState<CoinWallet | null>(null);
  const [rules, setRules] = useState<CoinPricingRule[]>([]);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/coins?limit=100")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load wallet"))))
      .then((data) => {
        if (!active) return;
        setWallet(data.wallet || null);
        setRules(data.pricingRules || []);
        setLedger(data.ledger || []);
        setIsSuperAdmin(Boolean(data.isSuperAdmin));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load coin wallet.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeRules = rules.filter((r) => r.isActive);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Credits & usage"
        description={
          wallet
            ? `${wallet.packageName}${wallet.periodEndsAt ? ` · Renews ${new Date(wallet.periodEndsAt).toLocaleDateString()}` : ""}`
            : "Organization balance, unlock rates, and credit ledger."
        }
      />

      {error && (
        <div className="mx-4 lg:mx-8 rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-xs text-red-500">
          {error}
        </div>
      )}

      {loading ? (
        <div className="px-4 lg:px-8 space-y-6">
          <div className="h-24 rounded-lg border border-border bg-muted/20" />
          <div className="h-56 rounded-lg border border-border bg-muted/20" />
        </div>
      ) : wallet ? (
        <div className="space-y-8 px-4 lg:px-8">
          {/* Divided Flat Balance Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-card">
            <div className="px-5 py-4 space-y-1 bg-[#FFF7ED] dark:bg-[#EA580C]/[0.07]">
              <p className="text-xs text-muted-foreground">Available balance</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-[#C2410C] dark:text-[#FB923C]">
                {isSuperAdmin ? "Unlimited" : wallet.totalCoins.toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">Shared org pool</p>
            </div>

            <div className="px-5 py-4 space-y-1">
              <p className="text-xs text-muted-foreground">Monthly allowance</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {wallet.monthlyCoins.toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Spent first{wallet.rolloverMultiplier > 0 ? ` · ${wallet.rolloverMultiplier}× rollover` : ""}
              </p>
            </div>

            <div className="px-5 py-4 space-y-1">
              <p className="text-xs text-muted-foreground">Bonus credits</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {wallet.bonusCoins.toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">Never expire</p>
            </div>

            <div className="px-5 py-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">Plan</p>
                {needsPackageUpgrade(wallet, isSuperAdmin ? "superadmin" : null) && (
                  <Link
                    href="/upgrade"
                    className="inline-flex items-center rounded-md bg-blue-600 hover:bg-blue-700 px-2 py-0.5 text-[11px] font-semibold text-white transition-colors"
                  >
                    Upgrade
                  </Link>
                )}
              </div>
              <p className="text-xl font-semibold tracking-tight capitalize truncate">
                {wallet.packageName}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {wallet.maxActiveClaims} active · {wallet.maxMonthlyClaims}/mo locks
              </p>
            </div>
          </div>

          {/* Unlock Rates */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-medium text-foreground">Unlock rates</h2>
              <span className="text-xs text-muted-foreground tabular-nums">{activeRules.length} actions</span>
            </div>
            <div className="rounded-lg border border-border bg-card overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-5 text-xs font-medium text-muted-foreground normal-case tracking-normal">Feature</TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground normal-case tracking-normal">Scope</TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground normal-case tracking-normal">Includes</TableHead>
                    <TableHead className="pr-5 text-right text-xs font-medium text-muted-foreground normal-case tracking-normal">Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeRules.map((rule) => (
                    <TableRow key={rule.actionKey}>
                      <TableCell className="pl-5 text-xs font-medium whitespace-nowrap">{rule.label}</TableCell>
                      <TableCell className="text-xs text-muted-foreground capitalize whitespace-nowrap">{rule.category}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{rule.description}</TableCell>
                      <TableCell className="pr-5 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#C2410C] dark:text-[#FB923C]">
                        {rule.coinCost} {rule.coinCost === 1 ? "credit" : "credits"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>

          {/* Credit Ledger */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-medium text-foreground">Credit ledger</h2>
              <span className="text-xs text-muted-foreground tabular-nums">{ledger.length} entries</span>
            </div>
            {ledger.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                No credit transactions recorded yet.
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-card overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-5 text-xs font-medium text-muted-foreground normal-case tracking-normal">Date</TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground normal-case tracking-normal">Action</TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground normal-case tracking-normal">Target</TableHead>
                      <TableHead className="text-xs font-medium text-muted-foreground normal-case tracking-normal">Member</TableHead>
                      <TableHead className="text-right text-xs font-medium text-muted-foreground normal-case tracking-normal">Change</TableHead>
                      <TableHead className="pr-5 text-right text-xs font-medium text-muted-foreground normal-case tracking-normal">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledger.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="pl-5 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {new Date(entry.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-foreground">
                          {entry.actionKey || entry.reason}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">
                          {entry.targetId ? `${entry.targetType}: ${entry.targetId}` : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {entry.actorName || "System"}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-mono text-xs font-medium tabular-nums",
                            entry.totalDelta > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                          )}
                        >
                          {entry.totalDelta > 0 ? `+${entry.totalDelta}` : entry.totalDelta}
                        </TableCell>
                        <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                          {entry.balanceTotalAfter.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
