"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { Ban, FileWarning } from "lucide-react";
import { DepoiiLoader, DepoiiMark } from "@/components/depoii-logo";
import { mapLeadDossier, mapParcelDossier, type LeadDossier, type ParcelDossier } from "@/lib/engine-api";
import { num, shortDate, usd } from "@/lib/format";

type ShareMeta = {
  id: string;
  parcelId: string;
  propertyAddress: string;
  propertyCity: string;
  label: string;
  createdAt: string;
};

const AERIAL_YEARS = ["2020", "2021", "2022", "2023", "2024"] as const;
const recordedTokensInSession = new Set<string>();

function isStormEvent(kind?: string, title?: string, detail?: string): boolean {
  const hay = `${kind || ""} ${title || ""} ${detail || ""}`.toLowerCase();
  return /storm|hail|wind|fema|nws|gust|outbreak/.test(hay);
}

export default function PublicSharedPropertyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"ok" | "revoked" | "not_found" | "error">("ok");
  const [share, setShare] = useState<ShareMeta | null>(null);
  const [rawParcel, setRawParcel] = useState<Record<string, unknown> | null>(null);
  const [parcel, setParcel] = useState<ParcelDossier | null>(null);
  const [dossier, setDossier] = useState<LeadDossier | null>(null);
  const [erroredYears, setErroredYears] = useState<Record<string, boolean>>({});
  const viewFired = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/public/property-share/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (res.status === 410) {
          if (active) setStatus("revoked");
          return null;
        }
        if (res.status === 404) {
          if (active) setStatus("not_found");
          return null;
        }
        if (!res.ok) {
          if (active) setStatus("error");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setShare(data.share ?? null);
        setRawParcel(data.parcel ?? null);
        setParcel(data.parcel ? mapParcelDossier(data.parcel) : null);
        setDossier(data.dossier ? mapLeadDossier(data.dossier) : null);
        setStatus("ok");

        if (!viewFired.current && !recordedTokensInSession.has(token)) {
          viewFired.current = true;
          recordedTokensInSession.add(token);
          fetch(`/api/public/property-share/${encodeURIComponent(token)}/view`, {
            method: "POST",
          }).catch(() => {});
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const mapsUrl = useMemo(() => {
    if (!parcel) return null;
    if (parcel.lat && parcel.lng) {
      return `https://maps.google.com/?q=${parcel.lat},${parcel.lng}`;
    }
    if (parcel.address) {
      const q = [parcel.address, parcel.city, parcel.state, parcel.zip].filter(Boolean).join(", ");
      return `https://maps.google.com/?q=${encodeURIComponent(q)}`;
    }
    return null;
  }, [parcel]);

  // Build up to 4 concise lead highlights matching the 2-column callout box in the PDF
  const highlights = useMemo(() => {
    if (!parcel) return [];
    const items: { title: string; body: string }[] = [];

    if (dossier?.strong?.length) {
      for (const reason of dossier.strong.slice(0, 2)) {
        const colonIdx = reason.indexOf(":");
        if (colonIdx > 0 && colonIdx < 48) {
          items.push({
            title: reason.slice(0, colonIdx).trim(),
            body: reason.slice(colonIdx + 1).trim(),
          });
        } else {
          items.push({ title: "Verified signal", body: reason });
        }
      }
    }

    if (dossier?.storm || dossier?.hail) {
      items.push({
        title: "Storm & hail exposure",
        body: `${dossier.storm || "Verified storm corridor"}${dossier.stormDate ? ` (${shortDate(dossier.stormDate)})` : ""}${dossier.hail ? ` with ${dossier.hail}" max hail` : ""}.`,
      });
    }

    const roofPermits = (parcel.permits || []).filter((p) =>
      /roof|re-?roof|membrane|tpo|epdm/i.test(`${p.tradeCategory || ""} ${p.category || ""} ${p.scope || ""}`),
    );
    if (roofPermits.length > 0) {
      const latest = roofPermits[0];
      items.push({
        title: "Roofing permit history",
        body: `${roofPermits.length} recorded roof permit${roofPermits.length > 1 ? "s" : ""}; latest ${latest.issued ? shortDate(latest.issued) : ""} (${latest.permitNumber}${latest.contractor ? ` by ${latest.contractor}` : ""}).`,
      });
    } else if (parcel.yearBuilt) {
      items.push({
        title: "No recent roof permit on file",
        body: `Built in ${parcel.yearBuilt}${parcel.sqft ? ` (${num(parcel.sqft)} sq ft)` : ""} with zero commercial re-roof permits logged in municipal records.`,
      });
    }

    const totalVal = Number((rawParcel?.totalValuation as number) || (rawParcel?.total_valuation as number) || parcel.improvementValuation || 0);
    if (parcel.owner || totalVal > 0) {
      items.push({
        title: "Ownership & asset scale",
        body: `Owned by ${parcel.owner || "Owner on record"}${totalVal > 0 ? ` (${usd(totalVal)} valuation)` : ""}${parcel.contact?.organizationName ? ` · Occupied by ${parcel.contact.organizationName}` : ""}.`,
      });
    }

    return items.slice(0, 4);
  }, [parcel, dossier, rawParcel]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white p-8 text-neutral-900">
        <DepoiiLoader label="Loading property brief…" />
      </div>
    );
  }

  if (status === "revoked") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6 text-neutral-900">
        <div className="max-w-md rounded-xl border border-neutral-200 bg-[#f4f3ef] p-8 text-center shadow-xs">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-red-100 text-red-700">
            <Ban className="size-6" />
          </div>
          <h1 className="text-lg font-bold text-neutral-900">Link Revoked</h1>
          <p className="mt-2 text-sm text-neutral-600">
            This shared property link has been revoked by an administrator and is no longer accessible.
          </p>
        </div>
      </div>
    );
  }

  if (status !== "ok" || !parcel) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6 text-neutral-900">
        <div className="max-w-md rounded-xl border border-neutral-200 bg-[#f4f3ef] p-8 text-center shadow-xs">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-neutral-200 text-neutral-600">
            <FileWarning className="size-6" />
          </div>
          <h1 className="text-lg font-bold text-neutral-900">Property Link Not Found</h1>
          <p className="mt-2 text-sm text-neutral-600">
            The shared link may be invalid or the property record is unavailable.
          </p>
        </div>
      </div>
    );
  }

  const totalValuation = Number((rawParcel?.totalValuation as number) || (rawParcel?.total_valuation as number) || 0);
  const landValuation = Number((rawParcel?.landValuation as number) || (rawParcel?.land_valuation as number) || 0);
  const impValuation = Number(parcel.improvementValuation || (rawParcel?.improvement_valuation as number) || 0);
  const displayTotalVal = totalValuation || (impValuation + landValuation);
  const cadUrl =
    (typeof parcel.cadUrl === "string" && parcel.cadUrl.startsWith("http") ? parcel.cadUrl : null) ||
    (typeof parcel.sourceLinks?.dcad === "string" && parcel.sourceLinks.dcad.startsWith("http") ? parcel.sourceLinks.dcad : null) ||
    (typeof rawParcel?.recordUrl === "string" && rawParcel.recordUrl.startsWith("http") ? rawParcel.recordUrl : null) ||
    (typeof rawParcel?.record_url === "string" && rawParcel.record_url.startsWith("http") ? rawParcel.record_url : null);
  const accelaUrl =
    (typeof parcel.sourceLinks?.accela === "string" && parcel.sourceLinks.accela.startsWith("http") ? parcel.sourceLinks.accela : null) ||
    parcel.permits?.find((p) => p.sourceUrl && p.sourceUrl.startsWith("http"))?.sourceUrl ||
    null;
  const websiteUrl = parcel.contact?.websiteUrl
    ? parcel.contact.websiteUrl.startsWith("http")
      ? parcel.contact.websiteUrl
      : `https://${parcel.contact.websiteUrl}`
    : null;

  const photos = (
    parcel.propertyPhotos?.length
      ? parcel.propertyPhotos
      : parcel.propertyPhotoUrl
        ? [{ index: 0, url: parcel.propertyPhotoUrl, capturedDate: "", byteSize: 0 }]
        : [{ index: 0, url: `/api/parcels/${encodeURIComponent(parcel.id)}/photo`, capturedDate: "", byteSize: 0 }]
  ).map((ph) => {
    if (ph.url.startsWith("/api/parcels/") && !ph.url.includes("share=")) {
      const sep = ph.url.includes("?") ? "&" : "?";
      return { ...ph, url: `${ph.url}${sep}share=${encodeURIComponent(token)}` };
    }
    return ph;
  });

  const aerialQuery = `share=${encodeURIComponent(token)}${
    parcel.lat && parcel.lng ? `&lat=${encodeURIComponent(String(parcel.lat))}&lng=${encodeURIComponent(String(parcel.lng))}` : ""
  }`;

  const timelineEvents = parcel.timeline?.events || [];
  const cityStateZip = [parcel.city, parcel.state, parcel.zip].filter(Boolean).join(", ");
  const countyHeader = parcel.county ? `${parcel.county.replace(/\s*county$/i, "")} County` : parcel.city || "Commercial";

  return (
    <div className="min-h-screen bg-[#f0efeb] py-6 text-neutral-900 print:bg-white print:py-0">
      {/* ===================================================================== */}
      {/* PAGE 1: BRIEF OVERVIEW, AERIAL IMAGERY & PROPERTY TIMELINE            */}
      {/* ===================================================================== */}
      <article className="mx-auto max-w-[920px] bg-white px-8 py-8 shadow-sm sm:px-11 sm:py-10 print:max-w-none print:px-6 print:py-4 print:shadow-none">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <DepoiiMark className="size-6 text-neutral-900" />
            <span className="text-[15px] font-bold tracking-tight text-neutral-900">Depoii</span>
            {share?.label && (
              <span className="rounded-full border border-neutral-300 bg-[#f4f3ef] px-2.5 py-0.5 text-[11px] font-semibold text-neutral-800">
                {share.label}
              </span>
            )}
          </div>
          <p className="text-xs text-neutral-500">{countyHeader} Commercial Property Brief</p>
        </header>

        {/* Title & Subtitle */}
        <div className="mt-5">
          <h1 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-[34px]">
            {parcel.address}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {cityStateZip}
            {parcel.sqft ? ` · ${num(parcel.sqft)} sq ft` : ""}
            {parcel.propertyType ? ` ${parcel.propertyType}` : ""}
          </p>
        </div>

        {/* Why this property is an actionable commercial roofing lead */}
        {highlights.length > 0 && (
          <section className="mt-5 rounded-xl bg-[#f4f3ef] px-5 py-4">
            <h2 className="text-[13px] font-bold text-neutral-900">
              Why this property is an actionable commercial roofing lead
            </h2>
            <div className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {highlights.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-neutral-700">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#b91c1c]" />
                  <p>
                    <strong className="font-semibold text-neutral-900">{item.title}:</strong> {item.body}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2-Column Body: Annual aerial imagery + Property photo | Property timeline */}
        <div className="mt-6 grid gap-7 md:grid-cols-[260px_minmax(0,1fr)]">
          {/* Left Column: Aerials & Property Photo */}
          <div className="space-y-4">
            <h2 className="text-[13px] font-bold text-neutral-900">Annual aerial imagery</h2>
            <div className="space-y-3">
              {AERIAL_YEARS.map((year) =>
                erroredYears[year] ? null : (
                  <figure key={year} className="space-y-1">
                    <div className="overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/timeline-aerial/${encodeURIComponent(parcel.id)}/${year}?${aerialQuery}`}
                        alt={`${parcel.address} aerial ${year}`}
                        className="h-[104px] w-full object-cover"
                        onError={() => setErroredYears((prev) => ({ ...prev, [year]: true }))}
                      />
                    </div>
                    <figcaption className="text-[11px] text-neutral-600">
                      <strong className="font-semibold text-neutral-900">{year}</strong> · Overhead roof capture
                    </figcaption>
                  </figure>
                ),
              )}

              {Object.keys(erroredYears).length === AERIAL_YEARS.length && (
                <div className="overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/aerial/${encodeURIComponent(parcel.id)}`}
                    alt={`${parcel.address} aerial view`}
                    className="h-36 w-full object-cover"
                  />
                </div>
              )}
            </div>

            {photos.length > 0 && !erroredYears["property-photo"] && (
              <div className="pt-2 space-y-2">
                <h3 className="text-[13px] font-bold text-neutral-900">Property photo</h3>
                <div className="overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photos[0].url}
                    alt={`${parcel.address} property photo`}
                    className="h-36 w-full object-cover"
                    onError={() => setErroredYears((prev) => ({ ...prev, "property-photo": true }))}
                  />
                </div>
                {photos[0].capturedDate && (
                  <p className="text-[11px] text-neutral-500">Captured {photos[0].capturedDate}</p>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Property Timeline */}
          <div className="space-y-4">
            <h2 className="text-[13px] font-bold text-neutral-900">Property timeline</h2>
            {timelineEvents.length === 0 ? (
              <p className="rounded-lg border border-dashed border-neutral-300 p-4 text-xs text-neutral-500">
                No chronological permit or storm events recorded for this parcel yet.
              </p>
            ) : (
              <ol className="relative ml-1.5 space-y-4 border-l border-neutral-200 pl-4">
                {timelineEvents.map((ev, idx) => {
                  const storm = ev.tone === "storm" || isStormEvent(ev.kind, ev.title, ev.summary);
                  return (
                    <li key={ev.id || idx} className="relative">
                      <span
                        className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full ring-2 ring-white ${
                          storm ? "bg-[#b91c1c]" : "bg-neutral-900"
                        }`}
                      />
                      <p className="text-[12.5px] font-semibold text-neutral-900">
                        {ev.dateLabel ? `${ev.dateLabel}  ` : ""}
                        <span>{ev.title}</span>
                      </p>
                      {ev.summary && (
                        <p className="mt-0.5 text-[12px] leading-relaxed text-neutral-600">{ev.summary}</p>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        {/* Page 1 Footer */}
        <footer className="mt-8 flex items-center justify-between border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
          <span>depoii.com</span>
          <span>
            {parcel.address}, {cityStateZip}
          </span>
          <span>Page 1 of 2</span>
        </footer>
      </article>

      {/* ===================================================================== */}
      {/* PAGE 2: OWNER, OCCUPANT & PARCEL PROFILE                              */}
      {/* ===================================================================== */}
      <article className="mx-auto mt-6 max-w-[920px] break-before-page bg-white px-8 py-8 shadow-sm sm:px-11 sm:py-10 print:mt-0 print:max-w-none print:px-6 print:py-4 print:shadow-none">
        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <DepoiiMark className="size-6 text-neutral-900" />
            <span className="text-[15px] font-bold tracking-tight text-neutral-900">Depoii</span>
          </div>
          <p className="text-xs text-neutral-500">Property Record, Contacts &amp; Location Links</p>
        </header>

        {/* Title & Subtitle */}
        <div className="mt-5">
          <h2 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-[28px]">
            Owner, Occupant &amp; Parcel Profile
          </h2>
          <p className="mt-1 text-xs text-neutral-600">
            {parcel.address}, {cityStateZip}
            {parcel.account ? ` · CAD Account #${parcel.account}` : ""}
          </p>
        </div>

        {/* 2-Column Contact & Ownership Cards */}
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {/* Left Card: On-site occupant & verified contact */}
          <section className="rounded-xl bg-[#f4f3ef] p-5">
            <h3 className="text-[13px] font-bold text-neutral-900">On-site occupant &amp; verified contact</h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div>
                <dt className="text-neutral-500">Operating tenant / organization</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">
                  {parcel.contact?.organizationName || parcel.contact?.tenantOrFacilityName || parcel.owner || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Verified leadership / decision-maker</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">
                  {parcel.contact?.decisionMakerName
                    ? `${parcel.contact.decisionMakerName}${parcel.contact.decisionMakerTitle ? ` (${parcel.contact.decisionMakerTitle})` : ""}`
                    : parcel.officers?.length
                      ? parcel.officers.map((o) => `${o.name}${o.title ? ` (${o.title})` : ""}`).join(" · ")
                      : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Direct office phone</dt>
                <dd className="mt-0.5 font-medium">
                  {parcel.contact?.phoneNumber ? (
                    <a href={`tel:${parcel.contact.phoneNumber}`} className="text-blue-700 hover:underline">
                      {parcel.contact.phoneNumber}
                    </a>
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Email address</dt>
                <dd className="mt-0.5 font-medium">
                  {parcel.contact?.emailAddress ? (
                    <a href={`mailto:${parcel.contact.emailAddress}`} className="text-blue-700 hover:underline">
                      {parcel.contact.emailAddress}
                    </a>
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-500">Company website / directory</dt>
                <dd className="mt-0.5 font-medium">
                  {websiteUrl ? (
                    <a href={websiteUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                      {parcel.contact?.websiteUrl}
                    </a>
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Right Card: Deed ownership & tax valuation */}
          <section className="rounded-xl bg-[#f4f3ef] p-5">
            <h3 className="text-[13px] font-bold text-neutral-900">Deed ownership &amp; tax valuation</h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div>
                <dt className="text-neutral-500">Deed owner</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">{parcel.owner || "—"}</dd>
              </div>
              <div>
                <dt className="text-neutral-500">Owner mailing address</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">
                  {parcel.ownerAddress || parcel.entity?.mailingAddress || "—"}
                </dd>
              </div>
              {parcel.entity?.legalName && (
                <div>
                  <dt className="text-neutral-500">Registered entity &amp; SOS status</dt>
                  <dd className="mt-0.5 font-semibold text-neutral-900">
                    {parcel.entity.legalName}
                    {parcel.entity.sosStatus ? ` · ${parcel.entity.sosStatus}` : ""}
                    {parcel.entity.sosFileNumber ? ` (#${parcel.entity.sosFileNumber})` : ""}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-neutral-500">Certified / assessed market value</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">
                  {displayTotalVal > 0 ? (
                    <>
                      {usd(displayTotalVal)}
                      {(impValuation > 0 || landValuation > 0) && (
                        <span className="font-normal text-neutral-600">
                          {" "}
                          ({impValuation > 0 ? `${usd(impValuation)} Imp` : ""}
                          {impValuation > 0 && landValuation > 0 ? " + " : ""}
                          {landValuation > 0 ? `${usd(landValuation)} Land` : ""})
                        </span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              {parcel.entity?.registeredAgentName && (
                <div>
                  <dt className="text-neutral-500">Registered agent</dt>
                  <dd className="mt-0.5 font-semibold text-neutral-900">{parcel.entity.registeredAgentName}</dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* Verified building & parcel specifications */}
        <section className="mt-6">
          <h3 className="text-[13px] font-bold text-neutral-900">Verified building &amp; parcel specifications</h3>
          <dl className="mt-3 grid gap-x-6 gap-y-3.5 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-neutral-500">Building classification</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">{parcel.propertyType || "Commercial"}</dd>
            </div>
            <div>
              <dt className="text-neutral-500">Gross / footprint area</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {parcel.sqft ? `${num(parcel.sqft)} sq ft` : "—"}
                {parcel.footprintSqft ? ` / ${num(parcel.footprintSqft)} sq ft` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Year built &amp; stories</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {parcel.yearBuilt || "—"}
                {parcel.stories ? ` · ${parcel.stories} Story` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Land parcel area</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {parcel.landSqft
                  ? `${num(parcel.landSqft)} sq ft (${(parcel.landSqft / 43560).toFixed(4)} acres)`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Recommended roof system</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {dossier?.roofSystem || "Commercial Membrane"}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">CAD account &amp; source</dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {parcel.account || parcel.id}
                {parcel.dataProvenance ? ` · ${parcel.dataProvenance}` : ""}
              </dd>
            </div>
          </dl>
        </section>

        {/* Exact location & public record links */}
        <section className="mt-6">
          <h3 className="text-[13px] font-bold text-neutral-900">Exact location &amp; public record links</h3>
          <div className="mt-2.5 space-y-3 rounded-xl bg-[#f4f3ef] p-5 text-xs">
            <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
              <span className="font-semibold text-neutral-900">Google Maps roof pin</span>
              <div>
                {mapsUrl ? (
                  <a href={mapsUrl} target="_blank" rel="noreferrer" className="font-medium text-blue-700 hover:underline">
                    {mapsUrl.replace(/^https?:\/\//, "")}
                  </a>
                ) : (
                  <span className="text-neutral-500">—</span>
                )}
                {parcel.lat && parcel.lng ? (
                  <p className="text-[11px] text-neutral-500">
                    Coordinates: {parcel.lat.toFixed(6)}, {parcel.lng.toFixed(6)} ({parcel.city || "TX"})
                  </p>
                ) : null}
              </div>
            </div>

            {cadUrl && (
              <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
                <span className="font-semibold text-neutral-900">Appraisal CAD property record</span>
                <div>
                  <a href={cadUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-blue-700 hover:underline">
                    {cadUrl.replace(/^https?:\/\//, "")}
                  </a>
                  <p className="text-[11px] text-neutral-500">Official commercial appraisal card and ownership record</p>
                </div>
              </div>
            )}

            {accelaUrl && (
              <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
                <span className="font-semibold text-neutral-900">Municipal permit feed</span>
                <div>
                  <a href={accelaUrl} target="_blank" rel="noreferrer" className="break-all font-medium text-blue-700 hover:underline">
                    {accelaUrl.replace(/^https?:\/\//, "")}
                  </a>
                  <p className="text-[11px] text-neutral-500">Municipal permit filings matched to {parcel.address}</p>
                </div>
              </div>
            )}

            {websiteUrl && (
              <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
                <span className="font-semibold text-neutral-900">Occupant web &amp; contact</span>
                <div>
                  <a href={websiteUrl} target="_blank" rel="noreferrer" className="font-medium text-blue-700 hover:underline">
                    {parcel.contact?.websiteUrl}
                  </a>
                  {parcel.contact?.phoneNumber && (
                    <p className="text-[11px] text-neutral-500">Direct phone: {parcel.contact.phoneNumber}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Verification standard footnote */}
        <p className="mt-5 text-[11px] leading-relaxed text-neutral-500">
          Verification standard: Parcel valuations, ownership details, permit numbers, and occupant contacts in this brief
          are sourced from county appraisal district records, municipal open data filings, and NOAA/NWS storm logs.
        </p>

        {/* Page 2 Footer */}
        <footer className="mt-6 flex items-center justify-between border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
          <span>depoii.com</span>
          <span>
            {parcel.address}, {cityStateZip}
          </span>
          <span>Page 2 of 2</span>
        </footer>
      </article>
    </div>
  );
}
