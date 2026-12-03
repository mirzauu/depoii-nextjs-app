"use client";

import { useMemo, useState } from "react";
import type { PropertyTimelineData, TimelineEvent } from "@/lib/property-timeline";
import { cn } from "@/lib/utils";

interface PropertyTimelineProps {
  timeline: PropertyTimelineData;
  variant?: "app" | "print";
  compact?: boolean;
  showCallouts?: boolean;
  className?: string;
}

type TimelineFilter = "all" | "permits" | "storms";

function kindBadgeLabel(event: TimelineEvent): string | null {
  switch (event.kind) {
    case "roof":
      return "Roofing";
    case "solar":
      return "Solar";
    case "storm":
      return event.hailInches ? `${event.hailInches}" hail` : event.windMph ? `${Math.round(event.windMph)} mph` : "Storm";
    case "capital":
      return "Capital permit";
    case "built":
      return "Built";
    default:
      return null;
  }
}

export function PropertyTimeline({
  timeline,
  variant = "app",
  compact = false,
  showCallouts = false,
  className,
}: PropertyTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>("all");

  const visibleEvents = useMemo(() => {
    if (filter === "permits") {
      return timeline.events.filter((e) => e.kind !== "storm");
    }
    if (filter === "storms") {
      return timeline.events.filter((e) => e.kind === "storm");
    }
    return timeline.events;
  }, [timeline.events, filter]);

  const isPrint = variant === "print";
  const permitCount = timeline.events.filter((e) => e.kind !== "storm").length;
  const stormCount = timeline.events.filter((e) => e.kind === "storm").length;

  return (
    <div className={cn("space-y-4", className)}>
      {showCallouts && timeline.callouts.length > 0 && (
        <div
          className={cn(
            "rounded-lg p-4",
            isPrint
              ? "bg-[#f3f1ec] border border-[#e5e1d8]"
              : "bg-neutral-50 dark:bg-[#171714] border border-border",
          )}
        >
          <p
            className={cn(
              "text-xs font-semibold mb-2.5",
              isPrint ? "text-neutral-900" : "text-foreground",
            )}
          >
            Why this property is an actionable commercial lead
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {timeline.callouts.map((c, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs leading-snug">
                <span className="mt-1.5 size-1.5 rounded-full bg-[#be123c] shrink-0" />
                <p className={isPrint ? "text-neutral-700" : "text-muted-foreground"}>
                  <strong className={isPrint ? "text-neutral-900 font-semibold" : "text-foreground font-semibold"}>
                    {c.label}:
                  </strong>{" "}
                  {c.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isPrint && !compact && timeline.events.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 border-b border-border pb-2 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "pb-1 font-medium transition-colors cursor-pointer flex items-center gap-1.5 -mb-[9px] select-none",
              filter === "all"
                ? "border-b-2 border-foreground text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>All Milestones</span>
            <span className="rounded px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-neutral-100 dark:bg-[#232320] text-muted-foreground">
              {timeline.events.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("permits")}
            className={cn(
              "pb-1 font-medium transition-colors cursor-pointer flex items-center gap-1.5 -mb-[9px] select-none",
              filter === "permits"
                ? "border-b-2 border-foreground text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>Build &amp; Permits</span>
            <span className="rounded px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-neutral-100 dark:bg-[#232320] text-muted-foreground">
              {permitCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("storms")}
            className={cn(
              "pb-1 font-medium transition-colors cursor-pointer flex items-center gap-1.5 -mb-[9px] select-none",
              filter === "storms"
                ? "border-b-2 border-foreground text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>Storm Swaths</span>
            <span className="rounded px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-neutral-100 dark:bg-[#232320] text-muted-foreground">
              {stormCount}
            </span>
          </button>
        </div>
      )}

      {visibleEvents.length === 0 ? (
        <p
          className={cn(
            "rounded-md border border-dashed p-4 text-center text-xs",
            isPrint ? "border-neutral-300 text-neutral-500" : "border-border text-muted-foreground",
          )}
        >
          No chronological events recorded for this filter.
        </p>
      ) : (
        <ol className="relative space-y-3.5">
          {visibleEvents.map((ev, index) => {
            const isStorm = ev.tone === "storm";
            const isLast = index === visibleEvents.length - 1;
            const badge = kindBadgeLabel(ev);

            return (
              <li key={ev.id} className="relative pl-6">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-[5px] top-3 bottom-[-18px] w-px",
                      isPrint ? "bg-neutral-300" : "bg-border",
                    )}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute left-0 top-[5px] size-[11px] rounded-full ring-2",
                    isStorm
                      ? isPrint
                        ? "bg-[#be123c] ring-white"
                        : "bg-[#be123c] ring-white dark:ring-[#1c1c18]"
                      : isPrint
                        ? "bg-neutral-900 ring-white"
                        : "bg-neutral-900 dark:bg-neutral-200 ring-white dark:ring-[#1c1c18]",
                  )}
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <p
                      className={cn(
                        "leading-snug",
                        compact ? "text-xs" : "text-[13px]",
                        isPrint ? "text-neutral-900" : "text-foreground",
                      )}
                    >
                      <span className="font-bold">{ev.dateLabel}</span>{" "}
                      <span className="font-semibold">{ev.title}</span>
                    </p>
                    {!isPrint && !compact && badge && (
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border",
                          isStorm
                            ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                            : ev.kind === "solar"
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : ev.kind === "roof"
                                ? "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                : "border-border bg-neutral-100 dark:bg-[#232320] text-muted-foreground",
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "leading-relaxed",
                      compact ? "text-[11px]" : "text-xs",
                      isPrint ? "text-neutral-600" : "text-muted-foreground",
                    )}
                  >
                    {ev.summary}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
