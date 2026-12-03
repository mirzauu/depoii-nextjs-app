"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { Ban, ExternalLink, FileWarning, MapPin, Maximize2, RotateCcw, Satellite, X, ZoomIn, ZoomOut } from "lucide-react";
import { DepoiiLoader, DepoiiMark } from "@/components/depoii-logo";
import { RoofInspector3D } from "@/components/roof-inspector-3d";
import { mapLeadDossier, mapParcelDossier, type LeadDossier, type ParcelDossier } from "@/lib/engine-api";
import { num, shortDate, usd } from "@/lib/format";

type ShareMeta = {
  id: string;
  parcelId: string;
  propertyAddress: string;
  propertyCity: string;
  label: string;
  hasRoofImage?: boolean;
  roofImageUrl?: string | null;
  createdAt: string;
};

const AERIAL_YEARS = ["2020", "2021", "2022", "2023", "2024"] as const;
const recordedTokensInSession = new Set<string>();

function isStormEvent(kind?: string, title?: string, detail?: string): boolean {
  const hay = `${kind || ""} ${title || ""} ${detail || ""}`.toLowerCase();
  return /storm|hail|wind|fema|nws|gust|outbreak/.test(hay);
}

function splitContactValues(raw?: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,;\n|]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

type MergedPhone = {
  number: string;
  label: string;
};

type MergedContactPerson = {
  name: string;
  title: string;
  role: string;
  phones: MergedPhone[];
  emails: string[];
  address: string;
};

function mergeContactPeople(
  primary: ParcelDossier["contact"] | null | undefined,
  officers: ParcelDossier["officers"] | undefined,
): MergedContactPerson[] {
  const map = new Map<string, MergedContactPerson>();

  const upsert = (
    name: string,
    title?: string,
    role?: string,
    phoneRaw?: string,
    phoneLabel?: string,
    emailRaw?: string,
    address?: string,
  ) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const existing = map.get(key) ?? {
      name: cleanName,
      title: "",
      role: "",
      phones: [],
      emails: [],
      address: "",
    };

    if (title && !existing.title) existing.title = title.trim();
    if (role && !existing.role) existing.role = role.trim();
    if (address && !existing.address) existing.address = address.trim();

    for (const ph of splitContactValues(phoneRaw)) {
      const normalized = ph.replace(/\D/g, "");
      if (!existing.phones.some((p) => p.number.replace(/\D/g, "") === normalized)) {
        existing.phones.push({ number: ph, label: phoneLabel || "" });
      }
    }
    for (const em of splitContactValues(emailRaw)) {
      if (!existing.emails.some((e) => e.toLowerCase() === em.toLowerCase())) {
        existing.emails.push(em);
      }
    }

    map.set(key, existing);
  };

  if (primary?.decisionMakerName) {
    upsert(
      primary.decisionMakerName,
      primary.decisionMakerTitle,
      primary.organizationName,
      primary.phoneNumber,
      primary.phoneType || "Direct",
      primary.emailAddress,
      "",
    );
  }

  for (const o of officers || []) {
    const isWebsiteSource = Boolean(o.source && o.source.includes("."));
    const label = isWebsiteSource ? `Office line · ${o.source}` : o.source ? `Direct · ${o.source}` : "";
    upsert(o.name, o.title, o.role, o.phone, label, o.email, o.address);
  }

  return Array.from(map.values());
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
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [liveModalTab, setLiveModalTab] = useState<"map" | "satellite">("map");
  const [roofZoomOpen, setRoofZoomOpen] = useState(false);
  const [aerialModal, setAerialModal] = useState<{ src: string; title: string; subtitle: string } | null>(null);
  const [aerialZoom, setAerialZoom] = useState(1);
  const [aerialOrigin, setAerialOrigin] = useState({ x: 50, y: 50 });
  const viewFired = useRef(false);

  const openAerialModal = (src: string, title: string, subtitle: string) => {
    setAerialZoom(1);
    setAerialOrigin({ x: 50, y: 50 });
    setAerialModal({ src, title, subtitle });
  };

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
  const mergedPeople = mergeContactPeople(parcel.contact, parcel.officers);
  const primaryPerson = mergedPeople[0] ?? null;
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

        {/* Highlighted Current Roof Condition Image (uploaded by admin) */}
        {share?.roofImageUrl && (
          <section className="mt-6 overflow-hidden rounded-lg border border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-[#f6f5f1] px-4 py-3">
              <div>
                <h2 className="text-[13px] font-semibold tracking-tight text-neutral-900">
                  Current roof condition
                </h2>
                <p className="text-[11px] text-neutral-500">
                  Field inspection capture · {parcel.address}
                </p>
              </div>
              <div className="flex items-center gap-1.5 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setLiveModalTab(parcel.lat && parcel.lng ? "map" : "satellite");
                    setShowLiveModal(true);
                  }}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 text-[11px] font-medium text-neutral-900 transition-colors hover:border-neutral-900 hover:bg-neutral-50 cursor-pointer"
                  title="Open live satellite & Google Maps view"
                >
                  <Satellite className="size-3.5 text-neutral-700" />
                  <span>Live satellite</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoofZoomOpen(true)}
                  aria-label="Inspect full size roof condition photo"
                  title="Full view"
                  className="inline-flex size-7 items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-700 transition-colors hover:border-neutral-900 hover:text-neutral-950 cursor-pointer"
                >
                  <Maximize2 className="size-3.5" />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRoofZoomOpen(true)}
              className="group relative block w-full bg-neutral-100 cursor-zoom-in"
              aria-label="Enlarge current roof condition photo"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={share.roofImageUrl}
                alt={`Current roof condition for ${parcel.address}`}
                className="max-h-[480px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.005]"
              />
            </button>
            <div className="flex items-center justify-between border-t border-neutral-200 bg-[#faf9f6] px-4 py-2 text-[11px] text-neutral-500">
              <span>Inspected roof surface</span>
              <span className="print:hidden">Click photo to inspect full resolution</span>
            </div>
          </section>
        )}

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
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-bold text-neutral-900">Annual aerial imagery</h2>
              <button
                type="button"
                onClick={() => {
                  setLiveModalTab(parcel.lat && parcel.lng ? "map" : "satellite");
                  setShowLiveModal(true);
                }}
                className="inline-flex h-6 items-center gap-1 rounded border border-neutral-300 bg-white px-2 text-[11px] font-medium text-neutral-800 transition-colors hover:border-neutral-900 hover:bg-neutral-50 cursor-pointer print:hidden"
                title="Open live satellite & Google Maps view"
              >
                <Satellite className="size-3 text-neutral-600" />
                <span>Live</span>
              </button>
            </div>
            <div className="space-y-3">
              {AERIAL_YEARS.map((year) => {
                if (erroredYears[year]) return null;
                const imgSrc = `/api/timeline-aerial/${encodeURIComponent(parcel.id)}/${year}?${aerialQuery}`;
                return (
                  <figure key={year} className="space-y-1">
                    <div className="group relative overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgSrc}
                        alt={`${parcel.address} aerial ${year}`}
                        className="h-[104px] w-full cursor-pointer object-cover"
                        onClick={() => openAerialModal(imgSrc, `${year} Aerial Imagery`, parcel.address)}
                        onError={() => setErroredYears((prev) => ({ ...prev, [year]: true }))}
                      />
                      <button
                        type="button"
                        onClick={() => openAerialModal(imgSrc, `${year} Aerial Imagery`, parcel.address)}
                        aria-label={`Full view of ${year} aerial image`}
                        title={`Full view (${year})`}
                        className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-800 shadow-sm transition hover:bg-white cursor-pointer print:hidden"
                      >
                        <Maximize2 className="size-3.5" />
                      </button>
                    </div>
                    <figcaption className="text-[11px] text-neutral-600">
                      <strong className="font-semibold text-neutral-900">{year}</strong> · Overhead roof capture
                    </figcaption>
                  </figure>
                );
              })}

              {Object.keys(erroredYears).length === AERIAL_YEARS.length && (
                <div className="group relative overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/aerial/${encodeURIComponent(parcel.id)}?share=${encodeURIComponent(token)}`}
                    alt={`${parcel.address} aerial view`}
                    className="h-36 w-full cursor-pointer object-cover"
                    onClick={() =>
                      openAerialModal(
                        `/api/aerial/${encodeURIComponent(parcel.id)}?share=${encodeURIComponent(token)}`,
                        "Aerial Imagery",
                        parcel.address,
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      openAerialModal(
                        `/api/aerial/${encodeURIComponent(parcel.id)}?share=${encodeURIComponent(token)}`,
                        "Aerial Imagery",
                        parcel.address,
                      )
                    }
                    aria-label="Full view of aerial image"
                    title="Full view"
                    className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-800 shadow-sm transition hover:bg-white cursor-pointer print:hidden"
                  >
                    <Maximize2 className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            {photos.length > 0 && !erroredYears["property-photo"] && (
              <div className="pt-2 space-y-2">
                <h3 className="text-[13px] font-bold text-neutral-900">Property photo</h3>
                <div className="group relative overflow-hidden rounded border border-neutral-200 bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photos[0].url}
                    alt={`${parcel.address} property photo`}
                    className="h-36 w-full cursor-pointer object-cover"
                    onClick={() =>
                      openAerialModal(
                        photos[0].url,
                        "Property Photo",
                        photos[0].capturedDate ? `${parcel.address} · Captured ${photos[0].capturedDate}` : parcel.address,
                      )
                    }
                    onError={() => setErroredYears((prev) => ({ ...prev, "property-photo": true }))}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      openAerialModal(
                        photos[0].url,
                        "Property Photo",
                        photos[0].capturedDate ? `${parcel.address} · Captured ${photos[0].capturedDate}` : parcel.address,
                      )
                    }
                    aria-label="Full view of property photo"
                    title="Full view"
                    className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-md bg-white/90 text-neutral-800 shadow-sm transition hover:bg-white cursor-pointer print:hidden"
                  >
                    <Maximize2 className="size-3.5" />
                  </button>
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

              {parcel.contact?.tenantOrFacilityName &&
                parcel.contact?.organizationName &&
                parcel.contact.tenantOrFacilityName !== parcel.contact.organizationName && (
                  <div>
                    <dt className="text-neutral-500">Facility / site name</dt>
                    <dd className="mt-0.5 font-semibold text-neutral-900">{parcel.contact.tenantOrFacilityName}</dd>
                  </div>
                )}

              <div>
                <dt className="text-neutral-500">Primary decision-maker</dt>
                <dd className="mt-0.5 font-semibold text-neutral-900">
                  {parcel.contact?.decisionMakerName
                    ? `${parcel.contact.decisionMakerName}${parcel.contact.decisionMakerTitle ? ` (${parcel.contact.decisionMakerTitle})` : ""}`
                    : parcel.officers?.[0]
                      ? `${parcel.officers[0].name}${parcel.officers[0].title ? ` (${parcel.officers[0].title})` : ""}`
                      : "—"}
                </dd>
              </div>

              <div>
                <dt className="text-neutral-500">
                  Direct phone{parcel.contact?.phoneType ? ` (${parcel.contact.phoneType})` : ""}
                </dt>
                <dd className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 font-medium">
                  {splitContactValues(parcel.contact?.phoneNumber).length > 0 ? (
                    splitContactValues(parcel.contact?.phoneNumber).map((phone) => (
                      <a key={phone} href={`tel:${phone}`} className="text-blue-700 hover:underline">
                        {phone}
                      </a>
                    ))
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>

              {(() => {
                const directDigits = new Set(
                  splitContactValues(parcel.contact?.phoneNumber).map((p) => p.replace(/\D/g, "")),
                );
                const officePhones = (primaryPerson?.phones || []).filter(
                  (p) => !directDigits.has(p.number.replace(/\D/g, "")),
                );
                if (officePhones.length === 0) return null;
                return (
                  <div>
                    <dt className="text-neutral-500">Office / company line</dt>
                    <dd className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 font-medium">
                      {officePhones.map((p) => (
                        <a key={p.number} href={`tel:${p.number}`} className="text-blue-700 hover:underline">
                          {p.number}
                          {p.label ? <span className="ml-1 text-[11px] font-normal text-neutral-500">({p.label})</span> : null}
                        </a>
                      ))}
                    </dd>
                  </div>
                );
              })()}

              <div>
                <dt className="text-neutral-500">
                  Email address{parcel.contact?.emailStatus ? ` (${parcel.contact.emailStatus})` : ""}
                </dt>
                <dd className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 font-medium">
                  {(primaryPerson?.emails.length ? primaryPerson.emails : splitContactValues(parcel.contact?.emailAddress)).length > 0 ? (
                    (primaryPerson?.emails.length ? primaryPerson.emails : splitContactValues(parcel.contact?.emailAddress)).map((email) => (
                      <a key={email} href={`mailto:${email}`} className="break-all text-blue-700 hover:underline">
                        {email}
                      </a>
                    ))
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-neutral-500">Company website / directory</dt>
                <dd className="mt-0.5 font-medium">
                  {websiteUrl ? (
                    <a href={websiteUrl} target="_blank" rel="noreferrer" className="break-all text-blue-700 hover:underline">
                      {parcel.contact?.websiteUrl}
                    </a>
                  ) : (
                    <span className="text-neutral-500">—</span>
                  )}
                </dd>
              </div>
            </dl>

            {/* All unique contacts / leadership with merged phones & emails */}
            {mergedPeople.length > 0 && (
              <div className="mt-4 border-t border-neutral-200 pt-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                  All Contacts &amp; Leadership ({mergedPeople.length})
                </h4>
                <ul className="mt-2 space-y-2">
                  {mergedPeople.map((person, idx) => (
                    <li
                      key={`${person.name}-${idx}`}
                      className="rounded-lg border border-neutral-200/80 bg-white/80 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <span className="font-semibold text-neutral-900">{person.name}</span>
                        {(person.title || person.role) && (
                          <span className="text-[11px] text-neutral-600">
                            {person.title || person.role}
                          </span>
                        )}
                      </div>
                      {(person.phones.length > 0 || person.emails.length > 0) && (
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                          {person.phones.map((ph) => (
                            <a key={ph.number} href={`tel:${ph.number}`} className="font-medium text-blue-700 hover:underline">
                              {ph.number}
                              {ph.label ? <span className="ml-1 font-normal text-neutral-500">({ph.label})</span> : null}
                            </a>
                          ))}
                          {person.emails.map((em) => (
                            <a key={em} href={`mailto:${em}`} className="break-all font-medium text-blue-700 hover:underline">
                              {em}
                            </a>
                          ))}
                        </div>
                      )}
                      {person.address && (
                        <p className="mt-0.5 text-[11px] text-neutral-500">{person.address}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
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

      {/* Live Satellite & Google Maps Modal */}
      {showLiveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live satellite and Google Maps view"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLiveModal(false);
          }}
        >
          {process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && parcel.lat && parcel.lng ? (
            <div className="relative h-[85vh] w-full max-w-5xl overflow-hidden rounded-xl border border-neutral-300 bg-neutral-950 shadow-2xl">
              <RoofInspector3D
                lat={parcel.lat}
                lng={parcel.lng}
                address={parcel.address}
                onClose={() => setShowLiveModal(false)}
              />
            </div>
          ) : (
            <div className="flex h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-[#f4f3ef] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-600 animate-pulse" />
                    <h3 className="text-sm font-bold text-neutral-900">Live Satellite &amp; Map View</h3>
                  </div>
                  <p className="truncate text-xs text-neutral-600">
                    {parcel.address}
                    {cityStateZip ? `, ${cityStateZip}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {parcel.lat && parcel.lng && (
                    <div className="inline-flex rounded-md border border-neutral-300 bg-white p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setLiveModalTab("map")}
                        className={`rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                          liveModalTab === "map" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
                        }`}
                      >
                        Google Maps
                      </button>
                      <button
                        type="button"
                        onClick={() => setLiveModalTab("satellite")}
                        className={`rounded px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                          liveModalTab === "satellite"
                            ? "bg-neutral-900 text-white"
                            : "text-neutral-700 hover:bg-neutral-100"
                        }`}
                      >
                        Satellite Capture
                      </button>
                    </div>
                  )}

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                    >
                      <MapPin className="size-3.5" />
                      Open in Maps
                      <ExternalLink className="size-3" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowLiveModal(false)}
                    aria-label="Close live map modal"
                    className="flex size-8 items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              <div className="relative flex-1 bg-neutral-100">
                {liveModalTab === "map" && parcel.lat && parcel.lng ? (
                  <iframe
                    title={`Google Maps satellite view of ${parcel.address}`}
                    src={`https://maps.google.com/maps?q=${parcel.lat},${parcel.lng}&t=k&z=19&output=embed`}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/aerial/${encodeURIComponent(parcel.id)}?share=${encodeURIComponent(token)}`}
                      alt={`${parcel.address} current satellite imagery`}
                      className="max-h-full max-w-full rounded-lg border border-neutral-200 object-contain shadow-sm"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full-size Current Roof Condition Lightbox */}
      {roofZoomOpen && share?.roofImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full size current roof condition photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setRoofZoomOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setRoofZoomOpen(false)}
              aria-label="Close roof photo preview"
              className="absolute top-3 right-3 z-10 flex size-8 items-center justify-center rounded-full bg-white/90 text-neutral-800 shadow hover:bg-white cursor-pointer"
            >
              <X className="size-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={share.roofImageUrl}
              alt={`Current roof condition for ${parcel.address}`}
              className="max-h-[82vh] w-auto max-w-full object-contain"
            />
            <div className="border-t border-neutral-200 bg-[#f4f3ef] px-4 py-2.5 text-xs font-medium text-neutral-800">
              Current Roof Condition · {parcel.address}
            </div>
          </div>
        </div>
      )}

      {/* Full View Aerial / Property Image Modal with Zoom */}
      {aerialModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={aerialModal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setAerialModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-[#f4f3ef] px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-neutral-900">{aerialModal.title}</h3>
                <p className="truncate text-xs text-neutral-600">{aerialModal.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setAerialZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                    disabled={aerialZoom <= 1}
                    aria-label="Zoom out"
                    title="Zoom out"
                    className="flex size-7 items-center justify-center rounded text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomOut className="size-3.5" />
                  </button>
                  <span className="min-w-[44px] text-center font-mono text-[11px] font-semibold tabular-nums text-neutral-800">
                    {Math.round(aerialZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setAerialZoom((z) => Math.min(4, Number((z + 0.5).toFixed(2))))}
                    disabled={aerialZoom >= 4}
                    aria-label="Zoom in"
                    title="Zoom in"
                    className="flex size-7 items-center justify-center rounded text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomIn className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAerialZoom(1);
                      setAerialOrigin({ x: 50, y: 50 });
                    }}
                    disabled={aerialZoom === 1}
                    aria-label="Reset zoom"
                    title="Reset zoom"
                    className="flex size-7 items-center justify-center rounded text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="size-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAerialModal(null)}
                  aria-label="Close aerial preview"
                  className="flex size-8 items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div
              className={`relative flex-1 overflow-hidden bg-neutral-100 flex items-center justify-center select-none ${
                aerialZoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
              onMouseMove={(e) => {
                if (aerialZoom <= 1) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                setAerialOrigin({ x, y });
              }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width && rect.height) {
                  const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                  const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                  setAerialOrigin({ x, y });
                }
                setAerialZoom((z) => (z > 1 ? 1 : 2));
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={aerialModal.src}
                alt={aerialModal.title}
                className="max-h-full max-w-full object-contain transition-transform duration-150 ease-out"
                style={{
                  transformOrigin: `${aerialOrigin.x}% ${aerialOrigin.y}%`,
                  transform: `scale(${aerialZoom})`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
