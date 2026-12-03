"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Eye,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { adminFetch, field, when } from "@/components/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type ShareLink = {
  id: string;
  token: string;
  parcelId: string;
  propertyAddress: string;
  propertyCity: string;
  label: string;
  hasRoofImage?: boolean;
  createdBy: string;
  createdByName: string;
  createdByEmail: string;
  createdAt: string;
  isActive: boolean;
  revokedAt: string | null;
  revokedBy: string | null;
  revokedByName: string;
  openCount: number;
  uniqueVisitorCount: number;
  lastOpenedAt: string | null;
};

type ShareView = {
  id: number;
  shareLinkId: string;
  visitorHash: string;
  userAgent: string;
  openedAt: string;
};

type ParcelSearchHit = {
  id: string;
  address?: string;
  city?: string;
  accountNumber?: string;
  ownerName?: string;
};

export default function AdminSharesPage() {
  const [shares, setShares] = useState<ShareLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "revoked">("all");
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Create form state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ParcelSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [parcelId, setParcelId] = useState("");
  const [label, setLabel] = useState("");
  const [roofImageFile, setRoofImageFile] = useState<File | null>(null);
  const [roofImagePreview, setRoofImagePreview] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createdUrl, setCreatedUrl] = useState("");

  // Views drawer/panel
  const [selectedShare, setSelectedShare] = useState<ShareLink | null>(null);
  const [views, setViews] = useState<ShareView[]>([]);
  const [loadingViews, setLoadingViews] = useState(false);

  const loadShares = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      const data = await adminFetch<{ shares: ShareLink[] }>(
        `/api/admin/property-shares?status=${statusFilter}&_t=${Date.now()}`,
      );
      setShares(data.shares || []);
      setError("");
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Failed to load shared links.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadShares(false);
  }, [loadShares]);

  // Live polling every 5s while tab is visible to monitor opens
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadShares(true);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [loadShares]);

  const searchParcels = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setError("");
    try {
      const res = await fetch(`/api/engine/parcels/search?q=${encodeURIComponent(q)}&limit=8`);
      const data = await res.json().catch(() => ({}));
      const items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.parcels)
          ? data.parcels
          : Array.isArray(data)
            ? data
            : [];
      setSearchResults(items);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const createLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parcelId.trim()) {
      setError("Enter or select a property parcel ID.");
      return;
    }
    setCreating(true);
    setError("");
    setCreatedUrl("");
    try {
      const formData = new FormData();
      formData.append("parcelId", parcelId.trim());
      formData.append("label", label.trim());
      if (roofImageFile) {
        formData.append("roofImage", roofImageFile);
      }
      const rawRes = await fetch("/api/admin/property-shares", {
        method: "POST",
        body: formData,
      });
      const res = (await rawRes.json().catch(() => ({}))) as { share?: ShareLink; path?: string; error?: string };
      if (!rawRes.ok || !res.path) {
        throw new Error(res.error || "Failed to create shareable link.");
      }
      const fullUrl = `${window.location.origin}${res.path}`;
      setCreatedUrl(fullUrl);
      setParcelId("");
      setLabel("");
      setRoofImageFile(null);
      if (roofImagePreview) {
        URL.revokeObjectURL(roofImagePreview);
        setRoofImagePreview(null);
      }
      setSearchResults([]);
      await loadShares(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create shareable link.");
    } finally {
      setCreating(false);
    }
  };

  const revokeLink = async (id: string) => {
    setRevokingId(id);
    setError("");
    try {
      await adminFetch<{ share: ShareLink }>(`/api/admin/property-shares/${id}/revoke`, {
        method: "POST",
      });
      if (selectedShare?.id === id) {
        setSelectedShare((prev) => (prev ? { ...prev, isActive: false } : null));
      }
      await loadShares(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke link.");
    } finally {
      setRevokingId(null);
    }
  };

  const copyUrl = async (share: ShareLink) => {
    const fullUrl = `${window.location.origin}/share/property/${share.token}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedId(share.id);
    setTimeout(() => setCopiedId((prev) => (prev === share.id ? null : prev)), 2000);
  };

  const inspectViews = async (share: ShareLink) => {
    setSelectedShare(share);
    setLoadingViews(true);
    try {
      const data = await adminFetch<{ share: ShareLink; views: ShareView[] }>(`/api/admin/property-shares/${share.id}`);
      setSelectedShare(data.share);
      setViews(data.views || []);
    } catch {
      setViews([]);
    } finally {
      setLoadingViews(false);
    }
  };

  const stats = useMemo(() => {
    const total = shares.length;
    const active = shares.filter((s) => s.isActive).length;
    const totalOpens = shares.reduce((acc, s) => acc + s.openCount, 0);
    const uniquePeople = shares.reduce((acc, s) => acc + s.uniqueVisitorCount, 0);
    return { total, active, totalOpens, uniquePeople };
  }, [shares]);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Admin · Public Access"
        title="Shared Property Links"
        description="Create unauthenticated shareable links for any property, monitor how many people open them, and revoke access anytime."
        actions={
          <Button variant="outline" size="sm" onClick={() => loadShares(true)} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="mx-4 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-400 lg:mx-8">
          {error}
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Shared Links</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Links</CardDescription>
            <CardTitle className="text-3xl tabular-nums text-emerald-500">{stats.active}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unique People Opened</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{stats.uniquePeople}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Link Opens</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{stats.totalOpens}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Create share link card */}
      <div className="px-4 lg:px-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="size-4" />
              Create Shareable Property Link
            </CardTitle>
            <CardDescription>
              Anyone with this link can view the property intelligence dossier without signing in. Only admins can revoke it.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={searchParcels} className="flex flex-wrap gap-2">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search property by address, owner, or account number…"
                  className="pl-8"
                />
              </div>
              <Button type="submit" variant="secondary" disabled={searching}>
                {searching ? "Searching…" : "Find Property"}
              </Button>
            </form>

            {searchResults.length > 0 && (
              <div className="rounded-md border border-border bg-muted/30 p-2">
                <p className="mb-1.5 px-2 text-xs font-medium text-muted-foreground">Select a property:</p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setParcelId(item.id);
                        if (!label && item.address) setLabel(item.address);
                      }}
                      className="flex flex-col rounded px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted"
                    >
                      <span className="font-medium text-foreground">{item.address || item.id}</span>
                      <span className="text-muted-foreground">
                        {item.city ? `${item.city} · ` : ""}
                        {item.id}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={createLink} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  value={parcelId}
                  onChange={(e) => setParcelId(e.target.value)}
                  placeholder="Parcel ID (e.g. DCAD-PARCEL-...)"
                  required
                />
                <Input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Optional label / recipient note"
                />
                <Button type="submit" disabled={creating}>
                  <Plus className="mr-1.5 size-4" />
                  {creating ? "Creating…" : "Create Link"}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-border px-3 py-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  <ImagePlus className="size-3.5" />
                  <span>{roofImageFile ? "Change roof condition photo" : "Upload current roof condition photo (optional)"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (roofImagePreview) URL.revokeObjectURL(roofImagePreview);
                      setRoofImageFile(file);
                      setRoofImagePreview(file ? URL.createObjectURL(file) : null);
                    }}
                  />
                </label>
                {roofImagePreview && roofImageFile && (
                  <div className="flex items-center gap-2 text-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={roofImagePreview}
                      alt="Roof condition preview"
                      className="size-10 rounded border border-border object-cover"
                    />
                    <span className="max-w-[200px] truncate text-muted-foreground">{roofImageFile.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (roofImagePreview) URL.revokeObjectURL(roofImagePreview);
                        setRoofImageFile(null);
                        setRoofImagePreview(null);
                      }}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Remove photo"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </form>

            {createdUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                <span className="truncate font-mono text-emerald-600 dark:text-emerald-300">{createdUrl}</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigator.clipboard.writeText(createdUrl)}
                  >
                    <Copy className="mr-1 size-3" /> Copy
                  </Button>
                  <a
                    href={createdUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <ExternalLink className="size-3" /> Open
                  </a>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Links table */}
      <div className="space-y-3 px-4 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">All Shared Links</h2>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "revoked")}
            className={field}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="revoked">Revoked only</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>People / Opens</TableHead>
                <TableHead>Last Opened</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    Loading shared links…
                  </TableCell>
                </TableRow>
              ) : shares.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    No shared property links yet.
                  </TableCell>
                </TableRow>
              ) : (
                shares.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">{s.propertyAddress || s.parcelId}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.propertyCity ? `${s.propertyCity} · ` : ""}
                          <span className="font-mono">{s.parcelId}</span>
                        </p>
                        {s.label && (
                          <p className="text-xs text-sky-500 dark:text-sky-400">Note: {s.label}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {s.isActive ? (
                        <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30">
                          Active
                        </Badge>
                      ) : (
                        <div className="space-y-0.5">
                          <Badge variant="destructive">Revoked</Badge>
                          {s.revokedAt && (
                            <p className="text-[11px] text-muted-foreground">{when(s.revokedAt)}</p>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => inspectViews(s)}
                        className="inline-flex items-center gap-2 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                        title="View open history"
                      >
                        <Users className="size-3.5 text-muted-foreground" />
                        <span className="font-semibold tabular-nums">{s.uniqueVisitorCount}</span>
                        <span className="text-muted-foreground">people</span>
                        <span className="text-muted-foreground">·</span>
                        <Eye className="size-3.5 text-muted-foreground" />
                        <span className="tabular-nums">{s.openCount}</span>
                        <span className="text-muted-foreground">opens</span>
                      </button>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.lastOpenedAt ? when(s.lastOpenedAt) : "Never"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{when(s.createdAt)}</div>
                      {s.createdByName && <div>by {s.createdByName}</div>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => copyUrl(s)}
                          disabled={!s.isActive}
                        >
                          {copiedId === s.id ? (
                            <>
                              <Check className="mr-1 size-3.5 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="mr-1 size-3.5" /> Copy
                            </>
                          )}
                        </Button>
                        {s.isActive && (
                          <a
                            href={`/share/property/${s.token}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted"
                            title="Open shared link"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                        {s.isActive && (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={revokingId === s.id}
                            onClick={() => revokeLink(s.id)}
                          >
                            <Ban className="mr-1 size-3.5" />
                            {revokingId === s.id ? "Revoking…" : "Revoke"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Visitor / Open Log Panel */}
      {selectedShare && (
        <div className="px-4 lg:px-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Open History · {selectedShare.propertyAddress || selectedShare.parcelId}
                </CardTitle>
                <CardDescription>
                  {selectedShare.uniqueVisitorCount} unique people · {selectedShare.openCount} total opens
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedShare(null)}>
                Close
              </Button>
            </CardHeader>
            <CardContent>
              {loadingViews ? (
                <p className="text-sm text-muted-foreground">Loading open logs…</p>
              ) : views.length === 0 ? (
                <p className="text-sm text-muted-foreground">No one has opened this link yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Opened At</TableHead>
                      <TableHead>Visitor ID</TableHead>
                      <TableHead>Browser / Device</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {views.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="text-xs">{when(v.openedAt)}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {v.visitorHash.slice(0, 12)}
                        </TableCell>
                        <TableCell className="max-w-md truncate text-xs text-muted-foreground">
                          {v.userAgent || "Unknown"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
