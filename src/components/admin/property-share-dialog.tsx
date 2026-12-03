"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, Check, Copy, ExternalLink, Eye, Link2, Plus, Users } from "lucide-react";
import { adminFetch, when } from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type ShareLink = {
  id: string;
  token: string;
  parcelId: string;
  propertyAddress: string;
  label: string;
  createdAt: string;
  isActive: boolean;
  revokedAt: string | null;
  openCount: number;
  uniqueVisitorCount: number;
  lastOpenedAt: string | null;
};

export function PropertyShareDialog({
  open,
  onOpenChange,
  parcelId,
  address,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parcelId: string;
  address: string;
}) {
  const [shares, setShares] = useState<ShareLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!parcelId) return;
    setLoading(true);
    setError("");
    try {
      const data = await adminFetch<{ shares: ShareLink[] }>(
        `/api/admin/property-shares?parcelId=${encodeURIComponent(parcelId)}&_t=${Date.now()}`,
      );
      setShares(data.shares || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load share links.");
    } finally {
      setLoading(false);
    }
  }, [parcelId]);

  useEffect(() => {
    if (open) {
      load();
    }
  }, [open, load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const res = await adminFetch<{ share: ShareLink; path: string }>("/api/admin/property-shares", {
        method: "POST",
        body: JSON.stringify({ parcelId, label: label.trim() }),
      });
      setLabel("");
      const fullUrl = `${window.location.origin}${res.path}`;
      await navigator.clipboard.writeText(fullUrl).catch(() => {});
      setCopiedId(res.share.id);
      setTimeout(() => setCopiedId((prev) => (prev === res.share.id ? null : prev)), 2500);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create share link.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    setError("");
    try {
      await adminFetch(`/api/admin/property-shares/${id}/revoke`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke link.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopy = async (s: ShareLink) => {
    const fullUrl = `${window.location.origin}/share/property/${s.token}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedId(s.id);
    setTimeout(() => setCopiedId((prev) => (prev === s.id ? null : prev)), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="size-4" />
            Shareable Property Link
          </DialogTitle>
          <DialogDescription>
            {address || parcelId} · Anyone with an active link can view this property without signing in. Only admins can revoke it.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="flex gap-2">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Optional label (e.g. Sent to prospect)"
          />
          <Button type="submit" disabled={creating} size="sm">
            <Plus className="mr-1 size-3.5" />
            {creating ? "Creating…" : "Create & Copy"}
          </Button>
        </form>

        <div className="max-h-72 space-y-2 overflow-y-auto pt-1">
          {loading ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Loading links…</p>
          ) : shares.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No shareable links created for this property yet.
            </p>
          ) : (
            shares.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2.5 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {s.isActive ? (
                      <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="destructive">Revoked</Badge>
                    )}
                    {s.label && <span className="truncate font-medium">{s.label}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3" /> {s.uniqueVisitorCount} people
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-3" /> {s.openCount} opens
                    </span>
                    <span>Created {when(s.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!s.isActive}
                    onClick={() => handleCopy(s)}
                  >
                    {copiedId === s.id ? (
                      <>
                        <Check className="mr-1 size-3 text-emerald-500" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1 size-3" /> Copy
                      </>
                    )}
                  </Button>
                  {s.isActive && (
                    <a
                      href={`/share/property/${s.token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center rounded-md border border-border px-2 hover:bg-muted"
                      title="Open shared link"
                    >
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                  {s.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={revokingId === s.id}
                      onClick={() => handleRevoke(s.id)}
                    >
                      <Ban className="mr-1 size-3" />
                      {revokingId === s.id ? "…" : "Revoke"}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
