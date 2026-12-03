"use client";

import { cn } from "@/lib/utils";

export type SkeletonColumn =
  | { kind: "checkbox"; className?: string }
  | { kind: "sticky-text"; className?: string; widths?: string[]; subWidths?: string[] }
  | { kind: "avatar-text"; className?: string; widths?: string[]; subWidths?: string[] }
  | { kind: "text"; className?: string; align?: "left" | "center" | "right"; widths?: string[] }
  | { kind: "two-line"; className?: string; widths?: string[]; subWidths?: string[] }
  | { kind: "pill"; className?: string; align?: "left" | "center" | "right"; widths?: string[] }
  | { kind: "actions"; className?: string };

const DEFAULT_WIDTHS = ["w-36", "w-44", "w-32", "w-40", "w-28", "w-48"];
const DEFAULT_SUB_WIDTHS = ["w-24", "w-20", "w-28", "w-16", "w-24", "w-32"];
const DEFAULT_PILL_WIDTHS = ["w-20", "w-24", "w-16", "w-24", "w-20", "w-28"];
const ROW_COUNT = 12;

export function TableSkeletonRows({ columns }: { columns: SkeletonColumn[] }) {
  return (
    <>
      {Array.from({ length: ROW_COUNT }, (_, i) => {
        const delay = `${i * 70}ms`;
        return (
          <tr
            key={i}
            className="border-b border-border/40 dark:border-neutral-800/40 transition-opacity"
            style={{ opacity: Math.max(0.3, 1 - i * 0.05) }}
          >
            {columns.map((col, colIdx) => {
              if (col.kind === "checkbox") {
                return (
                  <td key={colIdx} className={cn("w-12 px-4 py-2.5 text-center", col.className)}>
                    <div
                      style={{ animationDelay: delay }}
                      className="size-3.5 mx-auto rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-200/70 dark:bg-neutral-800/80 animate-pulse"
                    />
                  </td>
                );
              }

              if (col.kind === "sticky-text") {
                const w = (col.widths ?? DEFAULT_WIDTHS)[i % (col.widths ?? DEFAULT_WIDTHS).length];
                const subW = col.subWidths ? col.subWidths[i % col.subWidths.length] : null;
                return (
                  <td
                    key={colIdx}
                    className={cn(
                      "sticky left-12 z-10 px-4 py-2 h-14 align-middle whitespace-nowrap bg-background dark:bg-[#171714]",
                      col.className,
                    )}
                  >
                    <div className="flex flex-col gap-1.5">
                      <div
                        style={{ animationDelay: delay }}
                        className={cn("h-4 rounded bg-neutral-200 dark:bg-neutral-800/90 animate-pulse", w)}
                      />
                      {subW && (
                        <div
                          style={{ animationDelay: delay }}
                          className={cn("h-2.5 rounded bg-neutral-200/70 dark:bg-neutral-800/60 animate-pulse", subW)}
                        />
                      )}
                    </div>
                  </td>
                );
              }

              if (col.kind === "avatar-text") {
                const w = (col.widths ?? DEFAULT_WIDTHS)[i % (col.widths ?? DEFAULT_WIDTHS).length];
                const subW = col.subWidths ? col.subWidths[i % col.subWidths.length] : null;
                return (
                  <td key={colIdx} className={cn("px-4 py-2 h-14 align-middle whitespace-nowrap", col.className)}>
                    <div className="flex items-center gap-2">
                      <div
                        style={{ animationDelay: delay }}
                        className="size-5 rounded-full bg-neutral-200 dark:bg-neutral-800/90 animate-pulse shrink-0"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <div
                          style={{ animationDelay: delay }}
                          className={cn("h-3.5 rounded bg-neutral-200 dark:bg-neutral-800/90 animate-pulse", w)}
                        />
                        {subW && (
                          <div
                            style={{ animationDelay: delay }}
                            className={cn("h-2.5 rounded bg-neutral-200/70 dark:bg-neutral-800/60 animate-pulse", subW)}
                          />
                        )}
                      </div>
                    </div>
                  </td>
                );
              }

              if (col.kind === "two-line") {
                const w = (col.widths ?? DEFAULT_WIDTHS)[i % (col.widths ?? DEFAULT_WIDTHS).length];
                const subW = (col.subWidths ?? DEFAULT_SUB_WIDTHS)[i % (col.subWidths ?? DEFAULT_SUB_WIDTHS).length];
                return (
                  <td key={colIdx} className={cn("px-4 py-2 h-14 align-middle whitespace-nowrap", col.className)}>
                    <div className="flex flex-col gap-1.5">
                      <div
                        style={{ animationDelay: delay }}
                        className={cn("h-3.5 rounded bg-neutral-200 dark:bg-neutral-800/90 animate-pulse", w)}
                      />
                      <div
                        style={{ animationDelay: delay }}
                        className={cn("h-2.5 rounded bg-neutral-200/70 dark:bg-neutral-800/60 animate-pulse", subW)}
                      />
                    </div>
                  </td>
                );
              }

              if (col.kind === "pill") {
                const w = (col.widths ?? DEFAULT_PILL_WIDTHS)[i % (col.widths ?? DEFAULT_PILL_WIDTHS).length];
                const alignCls = col.align === "right" ? "ml-auto" : col.align === "center" ? "mx-auto" : "";
                return (
                  <td key={colIdx} className={cn("px-4 py-2 h-14 align-middle whitespace-nowrap", col.className)}>
                    <div
                      style={{ animationDelay: delay }}
                      className={cn(
                        "h-5 rounded-full border border-neutral-300 dark:border-neutral-700/70 bg-neutral-200/70 dark:bg-neutral-800/70 animate-pulse",
                        alignCls,
                        w,
                      )}
                    />
                  </td>
                );
              }

              if (col.kind === "actions") {
                return (
                  <td key={colIdx} className={cn("px-4 py-2 h-14 align-middle pr-4 text-right whitespace-nowrap", col.className)}>
                    <div className="inline-flex items-center gap-1.5 ml-auto">
                      <div
                        style={{ animationDelay: delay }}
                        className="size-6 rounded border border-neutral-300 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 animate-pulse"
                      />
                      <div
                        style={{ animationDelay: delay }}
                        className="h-7 w-20 rounded-md border border-neutral-300 dark:border-neutral-700/80 bg-neutral-100 dark:bg-neutral-900 animate-pulse"
                      />
                    </div>
                  </td>
                );
              }

              // kind === "text"
              const w = (col.widths ?? DEFAULT_WIDTHS)[i % (col.widths ?? DEFAULT_WIDTHS).length];
              const alignCls = col.align === "right" ? "ml-auto" : col.align === "center" ? "mx-auto" : "";
              return (
                <td key={colIdx} className={cn("px-4 py-2 h-14 align-middle whitespace-nowrap", col.className)}>
                  <div
                    style={{ animationDelay: delay }}
                    className={cn("h-3.5 rounded bg-neutral-200/80 dark:bg-neutral-800/70 animate-pulse", alignCls, w)}
                  />
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
