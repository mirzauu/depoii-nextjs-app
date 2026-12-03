"use client";

import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Lock, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface EnterpriseLockCardProps {
  sectionName?: string | null;
  onClose?: () => void;
  showBackLink?: boolean;
  className?: string;
}

export function EnterpriseLockCard({
  sectionName,
  onClose,
  showBackLink = false,
  className,
}: EnterpriseLockCardProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="enterprise-lock-title"
      className={cn(
        "relative w-full max-w-sm rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl",
        className,
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
        >
          <X className="size-4" />
        </button>
      )}

      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
          <Lock className="size-4" />
        </div>
        <div className="min-w-0 space-y-1.5 pr-4">
          <h2 id="enterprise-lock-title" className="text-sm font-semibold text-foreground leading-snug">
            Enterprise Package Only
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {sectionName ? (
              <>
                <span className="font-medium text-foreground">{sectionName}</span> is only accessible with the{" "}
                <span className="font-medium text-foreground">Enterprise</span> package.
              </>
            ) : (
              <>
                This section is only accessible with the{" "}
                <span className="font-medium text-foreground">Enterprise</span> package.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
          >
            Close
          </button>
        )}
        {showBackLink && !onClose && (
          <Link
            href="/"
            className="inline-flex items-center h-8 rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            Overview
          </Link>
        )}
        <Link
          href="/upgrade"
          onClick={onClose}
          className={cn(
            "inline-flex items-center gap-1 h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors select-none shadow-xs",
            "bg-blue-600 hover:bg-blue-700 text-white",
            "dark:bg-blue-500 dark:hover:bg-blue-600 dark:text-white",
          )}
        >
          <span>Upgrade</span>
          <ArrowUpRight className="size-3.5 shrink-0" />
        </Link>
      </div>
    </div>
  );
}

export function EnterpriseLockDialog({
  open,
  sectionName,
  onClose,
}: {
  open: boolean;
  sectionName?: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs animate-in fade-in-0 duration-150"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <EnterpriseLockCard sectionName={sectionName} onClose={onClose} />
    </div>,
    document.body,
  );
}
