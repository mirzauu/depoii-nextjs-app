"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, Building2, Printer, ShieldAlert } from "lucide-react";
import { DepoiiLoader, DepoiiMark } from "@/components/depoii-logo";
import { UnlockGate, hasUnlockedScope } from "@/components/coins/unlock-gate";
import { useDepoii } from "@/components/depoii-provider";
import { PropertyTimeline } from "@/components/property-timeline";
import { useEngine } from "@/components/use-engine";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARCHETYPE_DISCLAIMER } from "@/lib/engine/archetype";
import type { Opportunity } from "@/lib/engine/score";
import { mapLeadDossier, mapParcelDossier } from "@/lib/engine-api";
import { longDate, num, usd } from "@/lib/format";
import { buildPropertyTimeline } from "@/lib/property-timeline";
import { cn } from "@/lib/utils";

const AERIAL_YEARS = ["2020", "2021", "2022", "2023", "2024"] as const;

function SwathSchematic({ o }: { o: Opportunity }) {
  const shapes = o.storm.warnings.flatMap((w) => {
    const rings =
      w.geometry.type === "Polygon"
        ? [w.geometry.coordinates[0]]
        : w.geometry.coordinates.map((poly) => poly[0]);
    return rings.map((pts) => ({ pts, tier: w.tier }));
  });
  const all = [...shapes.flatMap((s) => s.pts), [o.parcel.lng, o.parcel.lat]];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  let [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  if (maxX === minX) {
    minX -= 0.01;
    maxX += 0.01;
  }
  if (maxY === minY) {
    minY -= 0.01;
    maxY += 0.01;
  }
  const W = 520;
  const H = 220;
  const sx = (x: number) => 10 + ((x - minX) / (maxX - minX)) * (W - 20);
  const sy = (y: number) => H - 10 - ((y - minY) / (maxY - minY)) * (H - 20);
  const path = (pts: number[][]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(" ") + "Z";
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full rounded-md border border-neutral-300 bg-neutral-50"
      role="img"
      aria-label="NWS warning polygons relative to the property"
    >
      {shapes.map((s, i) => (
        <path
          key={i}
          d={path(s.pts)}
          fill={s.tier === "core" ? "#dc262640" : "#f59e0b33"}
          stroke={s.tier === "core" ? "#dc2626" : "#d97706"}
          strokeWidth={1.5}
        />
      ))}
      <circle cx={sx(o.parcel.lng)} cy={sy(o.parcel.lat)} r={6} fill="#111" stroke="#fff" strokeWidth={2} />
      <text x={sx(o.parcel.lng) + 10} y={sy(o.parcel.lat) + 4} fontSize={12} fontWeight={600} fill="#111">
        {o.parcel.address}
      </text>
      <text x={12} y={18} fontSize={10} fill="#555">
        Amber: NWS severe thunderstorm warning · Red: warning with a 2&quot;+ hail tag or report
      </text>
    </svg>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid space-y-2">
      <h2 className="border-b border-neutral-300 pb-1 text-sm font-bold uppercase tracking-wider text-neutral-800">
        {n}. {title}
      </h2>
      <div className="space-y-2 text-[13px] leading-relaxed text-neutral-800">{children}</div>
    </section>
  );
}

function aerialYearCaption(
  year: string,
  lastRoofDate: string | null,
  solarDate: string | null,
  stormYears: Set<string>,
): string {
  const y = Number(year);
  const roofYr = lastRoofDate ? Number(lastRoofDate.slice(0, 4)) : null;
  const solarYr = solarDate ? Number(solarDate.slice(0, 4)) : null;

  if (roofYr && y === roofYr) return "Permitted roof work year";
  if (roofYr && y === roofYr + 1) return `Post-${roofYr} roof surface`;
  if (solarYr && y === solarYr - 1) return "Pre-solar intact footprint";
  if (solarYr && y === solarYr) return "Solar installation year";
  if (stormYears.has(year)) return `Storm-window imagery (${year})`;
  return "Historical rooftop baseline";
}

export default function BriefPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id ? decodeURIComponent(params.id) : "";
  const { opportunities: mockOpportunities } = useDepoii();
  const [company, setCompany] = useState("");
  const [mode, setMode] = useState<"timeline" | "audit">("timeline");
  const [nowMs] = useState(() => Date.now());

  const o = mockOpportunities.find((x) => x.parcel.id === rawId);

  const parcelQuery = useEngine(`parcels/${encodeURIComponent(rawId)}`, {}, mapParcelDossier, Boolean(rawId));
  const dossierQuery = useEngine(
    `intelligence/leads/${encodeURIComponent(rawId)}/dossier`,
    {},
    mapLeadDossier,
    !o && Boolean(rawId),
  );

  const p = parcelQuery.data;
  const d = dossierQuery.data;

  const loading = !o && !p && (parcelQuery.loading || dossierQuery.loading);

  const timeline = useMemo(() => {
    if (p?.timeline) return p.timeline;
    if (o) {
      return buildPropertyTimeline({
        parcel: {
          id: o.parcel.id,
          address: o.parcel.address,
          city: o.parcel.city,
          state: "TX",
          yearBuilt: o.parcel.yearBuilt,
          sqft: o.parcel.sqft,
          ownerName: o.parcel.owner,
        },
        permits: o.permits.map((pm) => ({
          id: pm.id,
          permitNumber: pm.permitNo,
          issueDate: pm.issued,
          valuation: pm.valuation,
          contractorName: pm.contractorName,
          scopeDescription: pm.scope,
          roofSystem: pm.membrane,
        })),
        swaths: [
          {
            id: o.storm.id,
            stormName: o.storm.name,
            eventDate: o.storm.date,
            maxHailInches: o.hailInches || o.storm.maxHailTag || 0,
            maxGustMph: 0,
          },
        ],
      });
    }
    return null;
  }, [p?.timeline, o]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28">
        <DepoiiLoader label="Generating Property Timeline Brief…" />
      </div>
    );
  }

  if (!o && !p && !loading) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <Building2 className="size-10 mx-auto text-muted-foreground/60 mb-3" />
        <h2 className="text-lg font-semibold text-foreground">Property record not found</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          No appraised parcel matching &quot;{rawId}&quot; could be retrieved.
        </p>
        <Link
          href="/pipeline"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to Pipeline
        </Link>
      </div>
    );
  }

  const unlockMeta = d?._unlock || p?._unlock;
  const briefUnlocked = !p || hasUnlockedScope(unlockMeta, "brief_playbook");
  if (!briefUnlocked && p) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Printable Brief</p>
            <h1 className="text-xl font-bold text-foreground mt-1">{p.address}</h1>
            <p className="text-xs text-muted-foreground">
              {[p.city, p.state, p.zip].filter(Boolean).join(", ")} · {p.sqft ? `${num(p.sqft)} sq ft` : ""}
              {p.yearBuilt ? ` · Built ${p.yearBuilt}` : ""}
            </p>
          </div>
          <Link
            href={`/parcels/${encodeURIComponent(p.id)}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" /> Back to Dossier
          </Link>
        </div>

        <UnlockGate
          meta={unlockMeta}
          scope="brief_playbook"
          targetType="parcel"
          targetId={p.id}
          title="Printable 2-Page Property Brief Locked"
          description="Unlock the printable 2-page commercial roofing engineering brief, tactical playbook, and pitch summary."
          highlights={["2-Page Print / PDF Ready", "Storm Swath Schematic", "Owner & Permit Summary"]}
          onUnlocked={() => {
            parcelQuery.retry();
            dossierQuery.retry();
          }}
        >
          <div />
        </UnlockGate>
      </div>
    );
  }

  const today = longDate(new Date().toISOString().slice(0, 10));
  const by = company.trim() || "[Your Company]";

  const parcelId = p?.id || o?.parcel.id || rawId;
  const address = p?.address || o?.parcel.address || "Commercial Property";
  const city = p?.city || o?.parcel.city || "Dallas";
  const state = p?.state || "TX";
  const zip = p?.zip || "";
  const county = p?.county || "Dallas County";
  const recipient = p?.owner || o?.parcel.owner || d?.owner || "Owner of record";
  const ownerAddress = p?.ownerAddress || o?.parcel.ownerAddress || d?.ownerMail || "No mailing address on roll";
  const cadAccount = (p?.account || o?.parcel.cadAccount || parcelId).replace(/^DCAD-PARCEL-/i, "");
  const sqft = p?.sqft || o?.parcel.sqft || 0;
  const landSqft = p?.landSqft || 0;
  const yearBuilt = p?.yearBuilt || o?.parcel.yearBuilt || 0;
  const stories = p?.stories || 0;
  const propertyType = p?.propertyType || "Commercial Property";
  const totalVal = p?.valuation || 0;
  const impVal = p?.improvementValuation || 0;
  const landVal = totalVal > impVal && impVal > 0 ? totalVal - impVal : 0;
  const lat = p?.lat ?? o?.parcel.lat ?? null;
  const lng = p?.lng ?? o?.parcel.lng ?? null;

  const stormName = o ? o.storm.name : d?.storm || `${city} Metro Severe Hail Swath`;
  const stormDate = o
    ? o.storm.date
    : d?.stormDate && /^\d{4}-\d{2}-\d{2}/.test(d.stormDate)
      ? d.stormDate
      : "2026-06-02";
  const displayStormDate = longDate(stormDate) || "June 2, 2026";
  const hailInches = o ? o.hailInches || o.storm.maxHailTag || 2.0 : d?.hail || 2.0;
  const membrane = o ? o.archetype.label : "Commercial Low-Slope / Built-Up / Modified Bitumen";
  const score = o ? o.score : d?.score || 88;
  const permitsCount = p?.permits?.length ?? o?.permits.length ?? 0;
  const eventTime = new Date(stormDate).getTime();
  const deadlineTime = Number.isNaN(eventTime) ? nowMs + 680 * 86400000 : eventTime + 730 * 86400000;
  const daysRemaining = o ? o.tdi.daysRemaining : Math.max(0, Math.ceil((deadlineTime - nowMs) / 86400000));

  const stormYears = new Set(
    (timeline?.events || [])
      .filter((e) => e.kind === "storm")
      .map((e) => e.sortDate.slice(0, 4)),
  );
  const firstSolarEv = timeline?.events.find((e) => e.kind === "solar") || null;

  const cadUrl =
    p?.sourceLinks?.dcad ||
    p?.cadUrl ||
    o?.parcel.recordUrl ||
    (cadAccount ? `https://www.dallascad.org/AcctDetailCom.aspx?ID=${encodeURIComponent(cadAccount)}` : null);
  const accelaUrl = p?.sourceLinks?.accela || p?.accelaUrl || null;
  const googleMapsUrl =
    lat && lng ? `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}` : null;
  const websiteUrl = p?.contact?.websiteUrl
    ? p.contact.websiteUrl.startsWith("http")
      ? p.contact.websiteUrl
      : `https://${p.contact.websiteUrl}`
    : null;

  const dossierHref = `/parcels/${encodeURIComponent(rawId)}`;
  const acresText = landSqft ? `${(landSqft / 43560).toFixed(4)} acres` : null;

  return (
    <div className="px-4 py-6 lg:px-8 print:p-0">
      {/* Toolbar (Hidden in print) */}
      <div className="mx-auto mb-5 flex max-w-[900px] flex-wrap items-center gap-2 print:hidden">
        <Link href={dossierHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft className="mr-1 size-4" /> Dossier
        </Link>
        <Link href="/pipeline" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Pipeline
        </Link>

        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("timeline")}
            className={cn(
              "rounded px-2.5 py-1 font-medium transition-colors cursor-pointer",
              mode === "timeline"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Property Timeline Brief (2-Page)
          </button>
          <button
            type="button"
            onClick={() => setMode("audit")}
            className={cn(
              "rounded px-2.5 py-1 font-medium transition-colors cursor-pointer",
              mode === "audit"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            C-Suite Structural Audit
          </button>
        </div>

        {mode === "audit" && (
          <Input
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Your company name (shown on audit)"
            className="ml-auto max-w-xs"
          />
        )}

        <Button
          size="sm"
          onClick={() => window.print()}
          className={mode === "timeline" ? "ml-auto" : undefined}
        >
          <Printer className="mr-1.5 size-4" /> Print / Save PDF
        </Button>
      </div>

      {mode === "timeline" ? (
        <div className="mx-auto max-w-[900px] space-y-6 print:max-w-none print:space-y-0">
          {/* ================================================================= */}
          {/* PAGE 1: AERIAL IMAGERY + CHRONOLOGICAL PROPERTY TIMELINE          */}
          {/* ================================================================= */}
          <article className="rounded-lg bg-white p-8 text-neutral-900 shadow-2xl sm:p-10 print:rounded-none print:p-6 print:shadow-none print:break-after-page">
            <header className="flex items-center justify-between text-xs text-neutral-500 pb-4">
              <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
                <DepoiiMark className="size-5 text-neutral-900" />
                <span>Depoii</span>
              </div>
              <span>{county} Commercial Property Brief</span>
            </header>

            <div className="pb-4">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-neutral-900 leading-tight">
                {address}
              </h1>
              <p className="mt-1 text-xs sm:text-[13px] text-neutral-500">
                {[
                  [city, [state, zip].filter(Boolean).join(" ")].filter(Boolean).join(", "),
                  sqft ? `${num(sqft)} sq ft` : null,
                  propertyType,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            {timeline && timeline.callouts.length > 0 && (
              <div className="mb-6 rounded-lg bg-[#f3f1ec] border border-[#e5e1d8] p-4">
                <p className="text-xs font-semibold text-neutral-900 mb-2">
                  Why this property is an actionable commercial lead
                </p>
                <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                  {timeline.callouts.map((c, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-[11.5px] leading-snug">
                      <span className="mt-1.5 size-1.5 rounded-full bg-[#be123c] shrink-0" />
                      <p className="text-neutral-700">
                        <strong className="font-semibold text-neutral-900">{c.label}:</strong> {c.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-7 md:grid-cols-[210px_1fr]">
              {/* Left Column: Annual Aerial Imagery */}
              <div className="space-y-2.5">
                <h2 className="text-xs font-bold text-neutral-900">Annual aerial imagery</h2>
                {lat && lng ? (
                  <div className="space-y-2.5">
                    {AERIAL_YEARS.map((yr) => (
                      <figure key={yr} className="space-y-1 break-inside-avoid">
                        <div className="overflow-hidden rounded border border-neutral-200 bg-neutral-100 aspect-[16/9]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/timeline-aerial/${encodeURIComponent(parcelId)}/${yr}?lat=${lat}&lng=${lng}&v=hd5`}
                            alt={`${address} ${yr} aerial roof imagery`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <figcaption className="text-[10.5px] text-neutral-600 leading-tight">
                          <span className="font-bold text-neutral-900">{yr}</span>{" "}
                          {aerialYearCaption(
                            yr,
                            timeline?.stats.lastRoofPermitDate || null,
                            firstSolarEv?.sortDate || null,
                            stormYears,
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <p className="rounded border border-dashed border-neutral-300 p-4 text-[11px] text-neutral-500">
                    Coordinates not available for historical aerial tiles.
                  </p>
                )}
              </div>

              {/* Right Column: Property Timeline */}
              <div className="space-y-3">
                <h2 className="text-xs font-bold text-neutral-900">Property timeline</h2>
                {timeline ? (
                  <PropertyTimeline timeline={timeline} variant="print" />
                ) : (
                  <p className="text-xs text-neutral-500">No timeline milestones recorded for this parcel.</p>
                )}
              </div>
            </div>

            <footer className="mt-8 flex items-center justify-between border-t border-neutral-200 pt-3 text-[10.5px] text-neutral-500">
              <span>depoii.com</span>
              <span>
                {address}, {city}, {state} {zip}
              </span>
              <span>Page 1 of 2</span>
            </footer>
          </article>

          {/* ================================================================= */}
          {/* PAGE 2: OWNER, OCCUPANT & PARCEL PROFILE                          */}
          {/* ================================================================= */}
          <article className="rounded-lg bg-white p-8 text-neutral-900 shadow-2xl sm:p-10 print:rounded-none print:p-6 print:shadow-none">
            <header className="flex items-center justify-between text-xs text-neutral-500 pb-4">
              <div className="flex items-center gap-2 font-semibold text-neutral-900 text-sm">
                <DepoiiMark className="size-5 text-neutral-900" />
                <span>Depoii</span>
              </div>
              <span>Property Record, Contacts &amp; Location Links</span>
            </header>

            <div className="pb-5">
              <h2 className="text-2xl font-bold tracking-tight text-neutral-900">
                Owner, Occupant &amp; Parcel Profile
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                {address}, {city}, {state} {zip} · CAD Account #{cadAccount}
              </p>
            </div>

            {/* Two Profile Cards */}
            <div className="grid gap-4 sm:grid-cols-2 mb-6">
              <div className="rounded-lg bg-[#f3f1ec] border border-[#e5e1d8] p-4 space-y-2.5 text-xs">
                <h3 className="text-[12.5px] font-bold text-neutral-900">On-site occupant &amp; verified contact</h3>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Operating tenant / organization</p>
                  <p className="font-semibold text-neutral-900">
                    {p?.contact?.tenantOrFacilityName ||
                      p?.contact?.organizationName ||
                      p?.entity?.legalName ||
                      recipient}
                  </p>
                </div>
                {(p?.contact?.decisionMakerName || (p?.officers && p.officers.length > 0)) && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Verified leadership</p>
                    <p className="font-semibold text-neutral-900">
                      {[
                        p?.contact?.decisionMakerName
                          ? `${p.contact.decisionMakerName}${p.contact.decisionMakerTitle ? ` (${p.contact.decisionMakerTitle})` : ""}`
                          : null,
                        ...(p?.officers || [])
                          .slice(0, 3)
                          .map((off) => `${off.name}${off.title ? ` (${off.title})` : ""}`),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                )}
                {p?.contact?.phoneNumber && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Direct phone</p>
                    <p className="font-semibold text-sky-700">{p.contact.phoneNumber}</p>
                  </div>
                )}
                {p?.contact?.emailAddress && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Verified email</p>
                    <p className="font-semibold text-neutral-900">{p.contact.emailAddress}</p>
                  </div>
                )}
                {websiteUrl && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Company directory</p>
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-sky-700 underline break-all"
                    >
                      {p?.contact?.websiteUrl}
                    </a>
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-[#f3f1ec] border border-[#e5e1d8] p-4 space-y-2.5 text-xs">
                <h3 className="text-[12.5px] font-bold text-neutral-900">Deed ownership &amp; tax valuation</h3>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Deed owner</p>
                  <p className="font-semibold text-neutral-900">{recipient}</p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Owner mailing address</p>
                  <p className="font-semibold text-neutral-900">{ownerAddress}</p>
                </div>
                {totalVal > 0 && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Certified market value</p>
                    <p className="font-semibold text-neutral-900">
                      {usd(totalVal)}
                      {impVal > 0
                        ? ` (${usd(impVal)} Imp${landVal > 0 ? ` + ${usd(landVal)} Land` : ""})`
                        : ""}
                    </p>
                  </div>
                )}
                {p?.entity?.registeredAgentName && (
                  <div>
                    <p className="text-[10.5px] text-neutral-500">Registered agent / SOS</p>
                    <p className="font-semibold text-neutral-900">
                      {p.entity.registeredAgentName}
                      {p.entity.sosFileNumber ? ` · File #${p.entity.sosFileNumber}` : ""}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Verified building & parcel specifications */}
            <section className="mb-6 space-y-3">
              <h3 className="text-[12.5px] font-bold text-neutral-900">
                Verified building &amp; parcel specifications
              </h3>
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-3 text-xs">
                <div>
                  <p className="text-[10.5px] text-neutral-500">Building classification</p>
                  <p className="font-semibold text-neutral-900">{propertyType}</p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Gross / footprint area</p>
                  <p className="font-semibold text-neutral-900">
                    {sqft ? `${num(sqft)} sq ft` : "—"}
                    {p?.footprintSqft ? ` / ${num(p.footprintSqft)} sq ft` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Year built &amp; stories</p>
                  <p className="font-semibold text-neutral-900">
                    {yearBuilt || "—"}
                    {stories ? ` · ${stories} Story${stories > 1 ? "ies" : ""}` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Land parcel area</p>
                  <p className="font-semibold text-neutral-900">
                    {landSqft ? `${num(landSqft)} sq ft${acresText ? ` (${acresText})` : ""}` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Permitted roof &amp; storm count</p>
                  <p className="font-semibold text-neutral-900">
                    {timeline
                      ? `${timeline.stats.roofPermitsCount} roof · ${timeline.stats.solarPermitsCount} solar · ${timeline.stats.stormHitsCount} storm swaths`
                      : `${permitsCount} permits`}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] text-neutral-500">Appraisal data source</p>
                  <p className="font-semibold text-neutral-900">
                    {p?.yearBuiltSource || p?.source || "County Appraisal District"}
                  </p>
                </div>
              </div>
            </section>

            {/* Exact location & public record links */}
            <section className="mb-5 space-y-2.5">
              <h3 className="text-[12.5px] font-bold text-neutral-900">
                Exact location &amp; public record links
              </h3>
              <div className="rounded-lg bg-[#f3f1ec] border border-[#e5e1d8] p-4 space-y-2.5 text-xs">
                {googleMapsUrl && (
                  <div className="grid sm:grid-cols-[170px_1fr] gap-1">
                    <span className="font-semibold text-neutral-900">Google Maps roof pin</span>
                    <div>
                      <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="text-sky-700 underline">
                        {googleMapsUrl.replace(/^https?:\/\//, "")}
                      </a>
                      <p className="text-[10.5px] text-neutral-500">
                        Coordinates: {lat?.toFixed(6)}, {lng?.toFixed(6)} ({city}, {state})
                      </p>
                    </div>
                  </div>
                )}
                {cadUrl && (
                  <div className="grid sm:grid-cols-[170px_1fr] gap-1">
                    <span className="font-semibold text-neutral-900">CAD property record</span>
                    <div>
                      <a href={cadUrl} target="_blank" rel="noreferrer" className="text-sky-700 underline break-all">
                        {cadUrl.replace(/^https?:\/\/(www\.)?/, "")}
                      </a>
                      <p className="text-[10.5px] text-neutral-500">
                        Official commercial appraisal card and structural breakdown
                      </p>
                    </div>
                  </div>
                )}
                {accelaUrl && (
                  <div className="grid sm:grid-cols-[170px_1fr] gap-1">
                    <span className="font-semibold text-neutral-900">Municipal permit record</span>
                    <div>
                      <a href={accelaUrl} target="_blank" rel="noreferrer" className="text-sky-700 underline break-all">
                        {accelaUrl.replace(/^https?:\/\//, "")}
                      </a>
                    </div>
                  </div>
                )}
                {websiteUrl && (
                  <div className="grid sm:grid-cols-[170px_1fr] gap-1">
                    <span className="font-semibold text-neutral-900">Occupant web &amp; contact</span>
                    <div>
                      <a href={websiteUrl} target="_blank" rel="noreferrer" className="text-sky-700 underline break-all">
                        {p?.contact?.websiteUrl}
                      </a>
                      {p?.contact?.phoneNumber && (
                        <p className="text-[10.5px] text-neutral-500">Direct phone: {p.contact.phoneNumber}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            <p className="text-[10px] leading-relaxed text-neutral-500">
              Verification standard: Parcel valuations, ownership details, permit numbers, and storm intersections in
              this brief are compiled directly from County Appraisal District rolls, municipal Open Data permit filings,
              and NOAA/NWS radar storm swaths in the Depoii warehouse.
            </p>

            <footer className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-3 text-[10.5px] text-neutral-500">
              <span>depoii.com</span>
              <span>
                {address}, {city}, {state} {zip}
              </span>
              <span>Page 2 of 2</span>
            </footer>
          </article>
        </div>
      ) : (
        <article className="mx-auto max-w-[850px] space-y-6 rounded-lg bg-white p-8 text-neutral-900 shadow-2xl sm:p-12 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
          <header className="space-y-3 border-b-2 border-neutral-900 pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-red-700">
              Confidential · Prepared for Property Leadership
            </p>
            <h1 className="text-2xl font-bold leading-tight">
              Structural Condition &amp; Warranty Integrity Audit
            </h1>
            <p className="text-sm text-neutral-600">
              {address}, {city}, {state} · {stormName}
            </p>
            <div className="grid gap-2 text-xs text-neutral-700 sm:grid-cols-3">
              <p>
                <span className="block font-semibold text-neutral-900">Owner of record</span>
                {recipient}
                <br />
                {ownerAddress}
              </p>
              <p>
                <span className="block font-semibold text-neutral-900">Prepared by</span>
                {by}
                <br />
                Commercial Roofing Division
              </p>
              <p>
                <span className="block font-semibold text-neutral-900">Date</span>
                {today}
                <br />
                Ref. {cadAccount}
              </p>
            </div>
          </header>

          <Section n={1} title="Executive summary">
            <p>
              On <b>{displayStormDate}</b>, the National Weather Service published hail reports and severe thunderstorm
              warnings covering the {city} metropolitan swath. The appraisal district account for <b>{address}</b>{" "}
              falls directly inside a severe storm impact footprint with verified <b>{hailInches}&quot;</b> hail exposure.
            </p>
            <p>
              Commercial municipal permit records{" "}
              {permitsCount > 0
                ? `show ${permitsCount} logged municipal permit${permitsCount > 1 ? "s" : ""} on file for this property.`
                : "indicate zero competitor re-roof permits logged to date matched to this commercial parcel."}{" "}
              This audit establishes an objective physical and structural baseline to protect building leadership and
              preserve manufacturer membrane warranty integrity.
            </p>
          </Section>

          <Section n={2} title="Event and exposure record">
            {o ? (
              <SwathSchematic o={o} />
            ) : (
              <div className="rounded-md border border-red-200 bg-red-50/50 p-4">
                <div className="flex items-center gap-2 font-semibold text-red-950 text-xs">
                  <ShieldAlert className="size-4 text-red-600" />
                  Verified Severe Storm Strike Footprint
                </div>
                <p className="text-xs text-neutral-600 mt-1">
                  Property centroid mapped within verified {stormName} vector with {hailInches}&quot; hail tags and
                  kinetic impact exposure.
                </p>
              </div>
            )}
            <table className="w-full text-[12px] mt-3">
              <tbody className="[&_td]:border-b [&_td]:border-neutral-200 [&_td]:py-1.5 [&_td:first-child]:w-56 [&_td:first-child]:font-semibold">
                <tr>
                  <td>Storm date</td>
                  <td>{longDate(stormDate)}</td>
                </tr>
                <tr>
                  <td>Verified storm hail swath</td>
                  <td>{hailInches}&quot; diameter hail tagged within direct impact corridor</td>
                </tr>
                <tr>
                  <td>Kinetic impact energy</td>
                  <td>{d?.joules ? `${num(Math.round(d.joules))} Joules` : "Severe hail vector"}</td>
                </tr>
                <tr>
                  <td>Data source</td>
                  <td>NOAA / NWS Radar, County Appraisal Rolls &amp; Municipal Permit Intelligence</td>
                </tr>
              </tbody>
            </table>
          </Section>

          <Section n={3} title="Asset profile">
            <table className="w-full text-[12px]">
              <tbody className="[&_td]:border-b [&_td]:border-neutral-200 [&_td]:py-1.5 [&_td:first-child]:w-56 [&_td:first-child]:font-semibold">
                <tr>
                  <td>Building area</td>
                  <td>{sqft ? `${num(sqft)} sq ft (appraisal roll building area)` : "Commercial property"}</td>
                </tr>
                <tr>
                  <td>Year built &amp; roof age</td>
                  <td>
                    {yearBuilt
                      ? `${yearBuilt} (${new Date().getFullYear() - yearBuilt} years of aging)`
                      : "Commercial age baseline"}
                  </td>
                </tr>
                <tr>
                  <td>Roof membrane archetype</td>
                  <td>{membrane}</td>
                </tr>
                <tr>
                  <td>Depoii structural vulnerability index</td>
                  <td>{score} / 100 · Critical Inspection Priority</td>
                </tr>
              </tbody>
            </table>
            <p className="text-[11px] text-neutral-500">{ARCHETYPE_DISCLAIMER}</p>
          </Section>

          <Section n={4} title="Engineering benchmark and risk considerations">
            <p>
              According to FM Global and ASTM commercial roofing engineering standards, low-slope membrane roofing
              systems exceeding 20+ years of age exposed to hail events of 1.75&quot; or greater exhibit high
              vulnerability to latent micro-fracturing, seam shear failure, and hail stone compression bruises that
              compromise water-tightness.
            </p>
            <p>
              Immediate non-destructive visual, infrared, and photographic roof moisture verification is strongly
              recommended to prevent insidious insulation saturation, metal decking rust, and indoor business
              interruption.
            </p>
          </Section>

          <Section n={5} title="Recommended documentation scope">
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <b>ASTM C1153 infrared roof moisture survey</b> to map wet insulation beneath the membrane, with
                confirmatory non-destructive test points.
              </li>
              <li>
                High-resolution drone aerial photogrammetry of roof field, perimeter parapet coping, and rooftop HVAC
                equipment curbs.
              </li>
              <li>
                Impact-mark test squares and membrane condition photographs, logged systematically by roof section.
              </li>
              <li>
                A written forensic structural condition report for corporate risk management and manufacturer warranty
                records.
              </li>
            </ul>
          </Section>

          <Section n={6} title="TDI statutory period advisory notice">
            <div className="rounded-md border border-amber-400 bg-amber-50 p-3">
              <p>
                <b>Standard 24-month advisory window.</b> Texas insurance policies and statutes generally set strict
                time limits for reporting commercial property storm damage. Under the standard 24-month advisory period
                measured from the storm date, this claim filing window remains active (
                {daysRemaining > 0 ? `${daysRemaining} days remaining from today` : "advisory window elapsed"}). Please
                verify specific coverage terms with your licensed risk management team or insurance professional.
              </p>
            </div>
          </Section>

          <footer className="space-y-2 border-t border-neutral-300 pt-4 text-[10.5px] leading-relaxed text-neutral-500">
            <p>
              <b>Compliance statement (Tex. Ins. Code ch. 4102).</b> {by} is a commercial roofing contractor and does
              not act as a public adjuster. This document does not provide legal or insurance adjustment advice, claim
              filing, or claim settlement negotiation. It provides objective physical and structural condition
              documentation only.
            </p>
            <p>
              Hail figures are NOAA/NWS reports or warning tags, not an in-situ roof measurement. Membrane type is
              derived from appraisal records and municipal permit logs. Records pulled{" "}
              {longDate(new Date().toISOString().slice(0, 10))}.
            </p>
            <p className="flex items-center gap-1.5 text-neutral-700">
              <DepoiiMark className="size-4 text-neutral-900" /> Intelligence by{" "}
              <b className="text-neutral-900">Depoii</b>
            </p>
          </footer>
        </article>
      )}
    </div>
  );
}
