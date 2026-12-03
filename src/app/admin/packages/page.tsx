"use client";

import { useCallback, useEffect, useState } from "react";
import { Coins, Package, Plus, Save, Check } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { adminFetch } from "@/components/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoinPricingRule, PackageDefinition, SubscriptionTier } from "@/lib/coins";

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState<PackageDefinition[]>([]);
  const [rules, setRules] = useState<CoinPricingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savedKey, setSavedKey] = useState<string | null>(null);

  // New package form
  const [showNew, setShowNew] = useState(false);
  const [newPkg, setNewPkg] = useState({
    id: "",
    name: "",
    tier: "pro_territory" as SubscriptionTier,
    description: "",
    monthlyCoins: 5000,
    rolloverMultiplier: 1,
    maxActiveClaims: 10,
    maxMonthlyClaims: 30,
    priceUsdCents: 39900,
    isTrial: false,
    defaultTrialDays: 14,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [pkgRes, ruleRes] = await Promise.all([
        adminFetch<{ packages: PackageDefinition[] }>("/api/admin/packages"),
        adminFetch<{ rules: CoinPricingRule[] }>("/api/admin/pricing"),
      ]);
      setPackages(pkgRes.packages || []);
      setRules(ruleRes.rules || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load packages and pricing rules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminFetch<{ packages: PackageDefinition[] }>("/api/admin/packages"),
      adminFetch<{ rules: CoinPricingRule[] }>("/api/admin/pricing"),
    ])
      .then(([pkgRes, ruleRes]) => {
        if (!active) return;
        setPackages(pkgRes.packages || []);
        setRules(ruleRes.rules || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load packages and pricing rules.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const flashSaved = (key: string) => {
    setSavedKey(key);
    setTimeout(() => setSavedKey((curr) => (curr === key ? null : curr)), 2000);
  };

  const savePackage = async (pkg: PackageDefinition) => {
    setError("");
    try {
      await adminFetch("/api/admin/packages", {
        method: "POST",
        body: JSON.stringify(pkg),
      });
      flashSaved(`pkg:${pkg.id}`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save package.");
    }
  };

  const createPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await adminFetch("/api/admin/packages", {
        method: "POST",
        body: JSON.stringify({ ...newPkg, isActive: true, sortOrder: 60 }),
      });
      setShowNew(false);
      setNewPkg({
        id: "",
        name: "",
        tier: "pro_territory",
        description: "",
        monthlyCoins: 5000,
        rolloverMultiplier: 1,
        maxActiveClaims: 10,
        maxMonthlyClaims: 30,
        priceUsdCents: 39900,
        isTrial: false,
        defaultTrialDays: 14,
      });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create package.");
    }
  };

  const saveRule = async (rule: CoinPricingRule) => {
    setError("");
    try {
      await adminFetch("/api/admin/pricing", {
        method: "PATCH",
        body: JSON.stringify({
          actionKey: rule.actionKey,
          coinCost: rule.coinCost,
          isActive: rule.isActive,
          label: rule.label,
          description: rule.description,
        }),
      });
      flashSaved(`rule:${rule.actionKey}`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update pricing rule.");
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        eyebrow="Monetization & Quotas"
        title="Packages & Feature Coin Pricing"
        description="Configure subscription package coin pools, rollover caps, claim limits, and exact coin costs per unlockable feature."
        actions={
          <Button type="button" size="sm" onClick={() => setShowNew((v) => !v)} className="gap-1.5">
            <Plus className="size-3.5" />
            New Package
          </Button>
        }
      />

      {error && (
        <div className="mx-4 lg:mx-8 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
          {error}
        </div>
      )}

      {showNew && (
        <Card className="mx-4 lg:mx-8">
          <CardHeader>
            <CardTitle className="text-base">Create Custom Package</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createPackage} className="grid gap-3 sm:grid-cols-4">
              <label className="text-xs space-y-1">
                <span>Package ID (slug)</span>
                <Input
                  placeholder="enterprise_dfw"
                  value={newPkg.id}
                  onChange={(e) => setNewPkg({ ...newPkg, id: e.target.value })}
                  required
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Display Name</span>
                <Input
                  placeholder="Enterprise DFW"
                  value={newPkg.name}
                  onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value })}
                  required
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Territory Tier</span>
                <select
                  value={newPkg.tier}
                  onChange={(e) => setNewPkg({ ...newPkg, tier: e.target.value as SubscriptionTier })}
                  className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs"
                >
                  <option value="shared_intelligence">shared_intelligence</option>
                  <option value="pro_territory">pro_territory</option>
                  <option value="exclusive_zone">exclusive_zone</option>
                </select>
              </label>
              <label className="text-xs space-y-1">
                <span>Monthly Coins</span>
                <Input
                  type="number"
                  min={0}
                  value={newPkg.monthlyCoins}
                  onChange={(e) => setNewPkg({ ...newPkg, monthlyCoins: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Rollover Multiplier (e.g. 1.0)</span>
                <Input
                  type="number"
                  step="0.25"
                  min={0}
                  value={newPkg.rolloverMultiplier}
                  onChange={(e) => setNewPkg({ ...newPkg, rolloverMultiplier: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Max Active Claims</span>
                <Input
                  type="number"
                  min={0}
                  value={newPkg.maxActiveClaims}
                  onChange={(e) => setNewPkg({ ...newPkg, maxActiveClaims: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Max Monthly Claims</span>
                <Input
                  type="number"
                  min={0}
                  value={newPkg.maxMonthlyClaims}
                  onChange={(e) => setNewPkg({ ...newPkg, maxMonthlyClaims: Number(e.target.value) })}
                />
              </label>
              <label className="text-xs space-y-1">
                <span>Reference Price ($/mo)</span>
                <Input
                  type="number"
                  min={0}
                  value={Math.round(newPkg.priceUsdCents / 100)}
                  onChange={(e) => setNewPkg({ ...newPkg, priceUsdCents: Number(e.target.value) * 100 })}
                />
              </label>
              <div className="sm:col-span-4 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowNew(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">Create Package</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 1. Packages Editor */}
      <section className="px-4 lg:px-8 space-y-3">
        <div className="flex items-center gap-2">
          <Package className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Packages & Monthly Allowances</h2>
        </div>
        {loading ? (
          <p className="text-xs text-muted-foreground">Loading packages…</p>
        ) : (
          <div className="rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Monthly Coins</TableHead>
                  <TableHead>Rollover Cap (×)</TableHead>
                  <TableHead>Active Claims</TableHead>
                  <TableHead>Monthly Claims</TableHead>
                  <TableHead>Price ($/mo)</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Save</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {packages.map((pkg, idx) => (
                  <TableRow key={pkg.id}>
                    <TableCell>
                      <div className="space-y-1">
                        <Input
                          value={pkg.name}
                          onChange={(e) => {
                            const next = [...packages];
                            next[idx] = { ...pkg, name: e.target.value };
                            setPackages(next);
                          }}
                          className="h-8 text-xs font-medium min-w-[150px]"
                        />
                        <span className="block text-[10px] font-mono text-muted-foreground">
                          {pkg.id} {pkg.isTrial ? `· Trial (${pkg.defaultTrialDays}d)` : ""}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[11px] font-mono">
                        {pkg.tier}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={pkg.monthlyCoins}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, monthlyCoins: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="h-8 w-24 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.25"
                        min={0}
                        value={pkg.rolloverMultiplier}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, rolloverMultiplier: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="h-8 w-20 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={pkg.maxActiveClaims}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, maxActiveClaims: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="h-8 w-20 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={pkg.maxMonthlyClaims}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, maxMonthlyClaims: Number(e.target.value) };
                          setPackages(next);
                        }}
                        className="h-8 w-20 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={Math.round(pkg.priceUsdCents / 100)}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, priceUsdCents: Number(e.target.value) * 100 };
                          setPackages(next);
                        }}
                        className="h-8 w-24 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={pkg.isActive}
                        onChange={(e) => {
                          const next = [...packages];
                          next[idx] = { ...pkg, isActive: e.target.checked };
                          setPackages(next);
                        }}
                        className="size-4 accent-primary cursor-pointer"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={savedKey === `pkg:${pkg.id}` ? "secondary" : "outline"}
                        onClick={() => savePackage(pkg)}
                        className="h-8 gap-1 text-xs"
                      >
                        {savedKey === `pkg:${pkg.id}` ? (
                          <>
                            <Check className="size-3.5 text-emerald-400" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Save className="size-3.5" />
                            Save
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* 2. Feature Coin Costs Editor */}
      <section className="px-4 lg:px-8 space-y-3">
        <div className="flex items-center gap-2">
          <Coins className="size-4 text-amber-400" />
          <h2 className="text-sm font-semibold">Feature Coin Pricing Rules</h2>
        </div>
        {loading ? (
          <p className="text-xs text-muted-foreground">Loading pricing rules…</p>
        ) : (
          <div className="rounded-xl border border-border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action Key</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Feature Label & Description</TableHead>
                  <TableHead>Coin Cost</TableHead>
                  <TableHead>Enabled</TableHead>
                  <TableHead className="text-right">Save</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule, idx) => (
                  <TableRow key={rule.actionKey}>
                    <TableCell className="font-mono text-xs text-foreground">{rule.actionKey}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[11px] capitalize">
                        {rule.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <Input
                        value={rule.label}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...rule, label: e.target.value };
                          setRules(next);
                        }}
                        className="h-7 text-xs font-medium mb-1"
                      />
                      <p className="text-[11px] text-muted-foreground">{rule.description}</p>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={rule.coinCost}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...rule, coinCost: Number(e.target.value) };
                          setRules(next);
                        }}
                        className="h-8 w-24 text-xs font-mono tabular-nums"
                      />
                    </TableCell>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={rule.isActive}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...rule, isActive: e.target.checked };
                          setRules(next);
                        }}
                        className="size-4 accent-primary cursor-pointer"
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={savedKey === `rule:${rule.actionKey}` ? "secondary" : "outline"}
                        onClick={() => saveRule(rule)}
                        className="h-8 gap-1 text-xs"
                      >
                        {savedKey === `rule:${rule.actionKey}` ? (
                          <>
                            <Check className="size-3.5 text-emerald-400" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Save className="size-3.5" />
                            Save
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
