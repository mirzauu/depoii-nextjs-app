import { usd } from "@/lib/format";

export type TimelineEventKind = "built" | "roof" | "solar" | "capital" | "storm";
export type TimelineEventTone = "neutral" | "storm";

export interface TimelineEvent {
  id: string;
  kind: TimelineEventKind;
  tone: TimelineEventTone;
  dateLabel: string;
  sortDate: string;
  title: string;
  summary: string;
  permitNumbers?: string[];
  contractorName?: string;
  valuation?: number;
  hailInches?: number;
  windMph?: number;
  stormCount?: number;
}

export interface TimelineCallout {
  label: string;
  detail: string;
  tone: "alert" | "weather" | "capital" | "info";
}

export interface PropertyTimelineStats {
  totalEvents: number;
  roofPermitsCount: number;
  solarPermitsCount: number;
  capitalPermitsCount: number;
  capitalPermitsTotal: number;
  lastRoofPermitDate: string | null;
  lastRoofPermitAgeYears: number | null;
  stormHitsCount: number;
  maxHailInches: number;
  maxWindMph: number;
  postRoofStormCount: number;
  postSolarStormCount: number;
}

export interface PropertyTimelineData {
  callouts: TimelineCallout[];
  events: TimelineEvent[];
  stats: PropertyTimelineStats;
}

export interface TimelinePermitInput {
  id: string;
  permitNumber: string;
  issueDate: string; // YYYY-MM-DD or ISO
  valuation?: number;
  valuationFormatted?: string;
  category?: string;
  tradeCategory?: string;
  permitScope?: string;
  roofSystem?: string;
  contractorName?: string;
  scopeDescription?: string;
  squareFootage?: number;
}

export interface TimelineSwathInput {
  id: string;
  stormName: string;
  eventDate: string; // YYYY-MM-DD
  maxHailInches: number;
  maxGustMph: number;
  polygon?: unknown;
}

export interface TimelineHailReportInput {
  stormDate: string; // YYYY-MM-DD
  lat: number;
  lng: number;
  inches: number;
  city?: string;
  source?: string;
  distanceMi?: number;
}

export interface TimelineParcelInput {
  id: string;
  address: string;
  city: string;
  state: string;
  yearBuilt?: number;
  sqft?: number;
  landSqft?: number;
  stories?: number;
  propertyType?: string;
  ownerName?: string;
  tenantName?: string;
  totalValuation?: number;
}

export type ClassifiedPermitKind =
  | "solar"
  | "roof_replacement"
  | "roof_repair"
  | "electrical"
  | "plumbing"
  | "hvac"
  | "foundation"
  | "renovation";

const SOLAR_RE = /\b(solar|photovoltaic|pv\s+system|solar\s+array|roof[\s-]+mounted\s+solar|com-solar)\b/i;
const ROOF_REPLACE_RE = /\b(re-?roof|reroof|roof\s+replacement|remove\s+existing\s+roof|tear[\s-]?off|new\s+roof|full\s+replacement)\b/i;
const ROOF_WORK_RE = /\b(roof|roofing|tpo|epdm|modified\s+bitumen|built[\s-]?up|shingle|membrane|parapet|flashing)\b/i;
const FOUNDATION_RE = /\b(foundation|piling|pilings|pier|piers|slab\s+stabiliz|underpinning)\b/i;
const HVAC_RE = /\b(hvac|air\s+condition|chiller|rtu|rooftop\s+unit|mechanical|heating|ventilation)\b/i;
const ELECTRICAL_RE = /\b(electrical|transformer|panel|switchgear|amp\s+service|wiring|elc)\b/i;
const PLUMBING_RE = /\b(plumbing|backflow|sewer|water\s+line|grease\s+trap)\b/i;

export function parseValuation(valuation?: number, formatted?: string): number {
  if (typeof valuation === "number" && Number.isFinite(valuation) && valuation > 0) {
    return valuation;
  }
  if (!formatted) return 0;
  const parsed = Number(formatted.replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function classifyPermitKind(p: TimelinePermitInput): ClassifiedPermitKind {
  const desc = p.scopeDescription || "";
  const no = p.permitNumber || "";
  const cat = p.category || "";
  const trade = p.tradeCategory || "";
  const scope = p.permitScope || "";

  if (SOLAR_RE.test(desc) || SOLAR_RE.test(no)) {
    return "solar";
  }
  if (scope.toUpperCase() === "FULL_REPLACEMENT" || ROOF_REPLACE_RE.test(desc)) {
    return "roof_replacement";
  }
  if (
    trade === "roofing" ||
    /roof/i.test(cat) ||
    (ROOF_WORK_RE.test(desc) && !FOUNDATION_RE.test(desc) && !HVAC_RE.test(desc) && !PLUMBING_RE.test(desc))
  ) {
    return "roof_repair";
  }
  if (FOUNDATION_RE.test(desc)) return "foundation";
  if (HVAC_RE.test(desc) || trade === "hvac") return "hvac";
  if (PLUMBING_RE.test(desc) || trade === "plumbing" || /plumb/i.test(cat)) return "plumbing";
  if (ELECTRICAL_RE.test(desc) || trade === "electrical_solar" || /electr/i.test(cat)) return "electrical";
  return "renovation";
}

export function isRoofPermitForStats(p: TimelinePermitInput): boolean {
  const kind = classifyPermitKind(p);
  return kind === "roof_replacement" || kind === "roof_repair";
}

function isoDate(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonthYear(iso: string): string {
  const d = isoDate(iso);
  if (!d) return "";
  const year = d.slice(0, 4);
  const monthIdx = Number(d.slice(5, 7)) - 1;
  return monthIdx >= 0 && monthIdx < 12 ? `${MONTH_SHORT[monthIdx]} ${year}` : year;
}

export function formatDateRangeLabel(startIso: string, endIso: string): string {
  const s = isoDate(startIso);
  const e = isoDate(endIso);
  if (!s) return "";
  if (!e || s.slice(0, 7) === e.slice(0, 7)) return formatMonthYear(s);
  const sYear = s.slice(0, 4);
  const eYear = e.slice(0, 4);
  const sMonth = MONTH_SHORT[Number(s.slice(5, 7)) - 1] || "";
  const eMonth = MONTH_SHORT[Number(e.slice(5, 7)) - 1] || "";
  if (sYear === eYear) {
    return `${sMonth} – ${eMonth} ${sYear}`;
  }
  return `${sMonth} ${sYear} – ${eMonth} ${eYear}`;
}

function cleanContractorName(raw?: string): string {
  if (!raw) return "";
  const t = raw.trim();
  if (/^(on municipal record|unknown|licensed contractor|n\/a|none)$/i.test(t)) return "";
  // Title case ALL-CAPS contractor names cleanly while preserving LLC/INC
  if (t === t.toUpperCase() && t.length > 3) {
    return t
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase())
      .replace(/\b(Llc|Inc|Lp|Llp|Co)\b/g, (m) => m.toUpperCase());
  }
  return t;
}

function cleanDescription(raw?: string): string {
  if (!raw) return "";
  const cleaned = raw
    .replace(/^\([A-Z0-9]+\)\s*/i, "")
    .replace(/^Building\s*\([A-Z0-9]+\)\s*/i, "")
    .replace(/^MCR\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length > 4 && cleaned === cleaned.toUpperCase()) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return cleaned;
}

function toClauseCase(text: string): string {
  if (!text) return "";
  return text.charAt(0).toLowerCase() + text.slice(1);
}

interface EnrichedPermit extends TimelinePermitInput {
  cleanDate: string;
  classified: ClassifiedPermitKind;
  numericValuation: number;
  cleanContractor: string;
  cleanDesc: string;
  mergedNumbers: string[];
}

export function deduplicateTimelinePermits(permits: TimelinePermitInput[]): EnrichedPermit[] {
  const normalized: EnrichedPermit[] = permits
    .map((p) => {
      const cleanDate = isoDate(p.issueDate);
      return {
        ...p,
        cleanDate,
        classified: classifyPermitKind(p),
        numericValuation: parseValuation(p.valuation, p.valuationFormatted),
        cleanContractor: cleanContractorName(p.contractorName),
        cleanDesc: cleanDescription(p.scopeDescription),
        mergedNumbers: p.permitNumber ? [p.permitNumber] : [],
      };
    })
    .filter((p) => Boolean(p.cleanDate))
    .sort((a, b) => a.cleanDate.localeCompare(b.cleanDate));

  const deduped: EnrichedPermit[] = [];

  for (const item of normalized) {
    const baseNo = item.permitNumber.split("_")[0];
    const itemMs = new Date(`${item.cleanDate}T12:00:00Z`).getTime();

    const existing = deduped.find((prev) => {
      const prevBase = prev.permitNumber.split("_")[0];
      if (baseNo && prevBase && baseNo === prevBase) return true;
      const prevMs = new Date(`${prev.cleanDate}T12:00:00Z`).getTime();
      const dayDiff = Math.abs(itemMs - prevMs) / 86_400_000;
      if (dayDiff > 30) return false;
      // Same contractor & same non-zero valuation in the same 30-day window -> same job
      if (
        item.numericValuation > 0 &&
        prev.numericValuation === item.numericValuation &&
        item.cleanContractor &&
        prev.cleanContractor.toLowerCase() === item.cleanContractor.toLowerCase()
      ) {
        return true;
      }
      // Same classified type and identical description within 14 days
      if (
        dayDiff <= 14 &&
        item.classified === prev.classified &&
        item.cleanDesc &&
        prev.cleanDesc.toLowerCase() === item.cleanDesc.toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    if (existing) {
      for (const n of item.mergedNumbers) {
        if (!existing.mergedNumbers.includes(n)) existing.mergedNumbers.push(n);
      }
      // Keep whichever description is more informative (avoid generic "Alteration: OFFICE SHOWROOM")
      const genericPrev = /^alteration:/i.test(existing.cleanDesc);
      const genericCurr = /^alteration:/i.test(item.cleanDesc);
      if ((genericPrev && !genericCurr) || (!existing.cleanDesc && item.cleanDesc) || (item.cleanDesc.length > existing.cleanDesc.length && !genericCurr)) {
        existing.cleanDesc = item.cleanDesc;
      }
      if (!existing.cleanContractor && item.cleanContractor) existing.cleanContractor = item.cleanContractor;
      if (!existing.numericValuation && item.numericValuation) existing.numericValuation = item.numericValuation;
      if (!existing.squareFootage && item.squareFootage) existing.squareFootage = item.squareFootage;
      if (item.classified === "roof_replacement") existing.classified = "roof_replacement";
    } else {
      deduped.push({ ...item });
    }
  }

  return deduped;
}

export function extractPolygonRings(polygon: unknown): [number, number][][] {
  if (!Array.isArray(polygon) || polygon.length === 0) return [];
  const first = polygon[0];
  if (Array.isArray(first) && typeof first[0] === "number" && typeof first[1] === "number") {
    return [polygon as [number, number][]];
  }
  if (Array.isArray(first) && Array.isArray(first[0]) && typeof first[0][0] === "number") {
    return polygon as [number, number][][];
  }
  return [];
}

export function pointInRing(lng: number, lat: number, ring: [number, number][]): boolean {
  if (ring.length < 3) return false;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const pt of ring) {
    if (pt[0] < minX) minX = pt[0];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[1] > maxY) maxY = pt[1];
  }
  if (lng < minX || lng > maxX || lat < minY || lat > maxY) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = (yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInSwath(lat: number, lng: number, polygon: unknown): boolean {
  const rings = extractPolygonRings(polygon);
  return rings.some((ring) => pointInRing(lng, lat, ring));
}

export function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatPermitMilestone(group: EnrichedPermit[]): TimelineEvent {
  const first = group[0];
  const last = group[group.length - 1];
  const dateLabel =
    group.length === 1
      ? formatMonthYear(first.cleanDate)
      : formatDateRangeLabel(first.cleanDate, last.cleanDate);

  const allNumbers = Array.from(new Set(group.flatMap((g) => g.mergedNumbers)));
  const totalVal = group.reduce((sum, g) => sum + g.numericValuation, 0);
  const valTag = totalVal > 0 ? ` (${usd(totalVal)})` : "";

  if (first.classified === "solar") {
    const sqft = group.reduce((max, g) => Math.max(max, g.squareFootage || 0), 0);
    const scopeParts = [
      `${allNumbers.length > 1 ? `${allNumbers.length} commercial solar permits` : "Commercial solar permit"} (${allNumbers.slice(0, 3).join(" & ")}${sqft > 0 ? `, ${sqft.toLocaleString()} sq ft` : ""}) added racking and roof penetrations.`,
    ];
    if (first.cleanContractor) {
      scopeParts.push(`Installed by ${first.cleanContractor}.`);
    }
    return {
      id: `permit-solar-${first.cleanDate}`,
      kind: "solar",
      tone: "neutral",
      dateLabel,
      sortDate: first.cleanDate,
      title: "Roof-mounted solar array installed",
      summary: scopeParts.join(" "),
      permitNumbers: allNumbers,
      contractorName: first.cleanContractor || undefined,
      valuation: totalVal || undefined,
    };
  }

  if (first.classified === "roof_replacement" || first.classified === "roof_repair") {
    const isFull = first.classified === "roof_replacement";
    const contractor = first.cleanContractor || "Licensed roofing contractor";
    const sqft = first.squareFootage ? `${first.squareFootage.toLocaleString()} sq ft ` : "";
    const sys = first.roofSystem && !/unspecified/i.test(first.roofSystem) ? first.roofSystem : "commercial roofing system";
    const desc = first.cleanDesc
      ? toClauseCase(first.cleanDesc)
      : isFull
        ? "removed prior roof and installed new commercial roof"
        : "completed roof repair/alteration";
    const summary = first.cleanContractor
      ? `${contractor}: ${desc} — ${sqft}${sys} (#${allNumbers[0]}).`
      : `Permitted ${isFull ? "roof replacement" : "roof work"}: ${desc} (#${allNumbers[0]}).`;

    return {
      id: `permit-roof-${first.cleanDate}-${allNumbers[0]}`,
      kind: "roof",
      tone: "neutral",
      dateLabel,
      sortDate: first.cleanDate,
      title: `${isFull ? "Full roof replacement" : "Commercial roof permit"}${valTag}`,
      summary,
      permitNumbers: allNumbers,
      contractorName: first.cleanContractor || undefined,
      valuation: totalVal || undefined,
    };
  }

  if (group.length > 1) {
    const trades = Array.from(new Set(group.map((g) => g.classified)));
    const titleMap: Record<string, string> = {
      electrical: "Electrical",
      plumbing: "Plumbing",
      hvac: "HVAC",
      foundation: "Foundation",
      renovation: "Building",
    };
    const labelList = trades.map((t) => titleMap[t] || "Capital").slice(0, 2).join(" & ");
    const snippets = group.map((g) => {
      const who = g.cleanContractor ? `${g.cleanContractor}: ` : "";
      const val = g.numericValuation > 0 ? ` (${usd(g.numericValuation)})` : "";
      return `${who}${g.cleanDesc || g.category || "building improvement"}${val}`;
    });
    return {
      id: `permit-cap-${first.cleanDate}`,
      kind: "capital",
      tone: "neutral",
      dateLabel,
      sortDate: first.cleanDate,
      title: `${labelList} modernization${valTag}`,
      summary: snippets.join("; ") + ".",
      permitNumbers: allNumbers,
      valuation: totalVal || undefined,
    };
  }

  const singleTitleMap: Record<ClassifiedPermitKind, string> = {
    solar: "Roof-mounted solar array installed",
    roof_replacement: "Full roof replacement",
    roof_repair: "Commercial roof permit",
    foundation: "Foundation stabilization",
    hvac: "HVAC / mechanical upgrade",
    electrical: "Electrical system upgrade",
    plumbing: "Plumbing modernization",
    renovation: "Commercial renovation",
  };
  const contractorPrefix = first.cleanContractor ? `${first.cleanContractor} ` : "";
  const descBody = first.cleanDesc || first.category || "completed permitted work";
  const summary = `${contractorPrefix ? `${contractorPrefix}— ` : ""}${descBody} (#${allNumbers[0]}).`;

  return {
    id: `permit-cap-${first.cleanDate}-${allNumbers[0]}`,
    kind: "capital",
    tone: "neutral",
    dateLabel,
    sortDate: first.cleanDate,
    title: `${singleTitleMap[first.classified]}${valTag}`,
    summary,
    permitNumbers: allNumbers,
    contractorName: first.cleanContractor || undefined,
    valuation: totalVal || undefined,
  };
}

function groupPermitsForTimeline(permits: EnrichedPermit[]): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const used = new Set<number>();

  for (let i = 0; i < permits.length; i++) {
    if (used.has(i)) continue;
    const p = permits[i];

    // Group solar permits within 45 days together
    if (p.classified === "solar") {
      const group = [p];
      used.add(i);
      const pMs = new Date(`${p.cleanDate}T12:00:00Z`).getTime();
      for (let j = i + 1; j < permits.length; j++) {
        if (used.has(j)) continue;
        if (permits[j].classified === "solar") {
          const jMs = new Date(`${permits[j].cleanDate}T12:00:00Z`).getTime();
          if ((jMs - pMs) / 86_400_000 <= 45) {
            group.push(permits[j]);
            used.add(j);
          }
        }
      }
      events.push(formatPermitMilestone(group));
      continue;
    }

    // Keep roof permits standalone so each reroof / repair stands out clearly
    if (p.classified === "roof_replacement" || p.classified === "roof_repair") {
      used.add(i);
      events.push(formatPermitMilestone([p]));
      continue;
    }

    // Group adjacent non-roof/non-solar capital permits within 180 days (up to 3) for readability
    const group = [p];
    used.add(i);
    let lastMs = new Date(`${p.cleanDate}T12:00:00Z`).getTime();
    for (let j = i + 1; j < permits.length && group.length < 3; j++) {
      if (used.has(j)) continue;
      const q = permits[j];
      if (q.classified === "solar" || q.classified === "roof_replacement" || q.classified === "roof_repair") break;
      const qMs = new Date(`${q.cleanDate}T12:00:00Z`).getTime();
      if ((qMs - lastMs) / 86_400_000 <= 180) {
        group.push(q);
        used.add(j);
        lastMs = qMs;
      } else {
        break;
      }
    }
    events.push(formatPermitMilestone(group));
  }

  return events;
}

interface StormPoint {
  date: string;
  name: string;
  hailInches: number;
  windMph: number;
  nearestReportDistMi?: number;
  nearestReportCity?: string;
}

function clusterStormEvents(
  swaths: TimelineSwathInput[],
  hailReports: TimelineHailReportInput[],
  boundaryDates: string[],
  solarDate: string | null,
  lastRoofDate: string | null,
): TimelineEvent[] {
  const byDate = new Map<string, StormPoint>();

  for (const sw of swaths) {
    const d = isoDate(sw.eventDate);
    if (!d) continue;
    const prev = byDate.get(d);
    if (prev) {
      prev.hailInches = Math.max(prev.hailInches, sw.maxHailInches || 0);
      prev.windMph = Math.max(prev.windMph, sw.maxGustMph || 0);
    } else {
      byDate.set(d, {
        date: d,
        name: sw.stormName,
        hailInches: sw.maxHailInches || 0,
        windMph: sw.maxGustMph || 0,
      });
    }
  }

  for (const rep of hailReports) {
    const d = isoDate(rep.stormDate);
    if (!d) continue;
    const prev = byDate.get(d);
    if (prev) {
      prev.hailInches = Math.max(prev.hailInches, rep.inches || 0);
      if (
        rep.distanceMi != null &&
        (prev.nearestReportDistMi == null || rep.distanceMi < prev.nearestReportDistMi)
      ) {
        prev.nearestReportDistMi = rep.distanceMi;
        prev.nearestReportCity = rep.city;
      }
    } else {
      byDate.set(d, {
        date: d,
        name: rep.city ? `NOAA Hail Report (${rep.city})` : "NOAA Severe Hail Report",
        hailInches: rep.inches || 0,
        windMph: 0,
        nearestReportDistMi: rep.distanceMi,
        nearestReportCity: rep.city,
      });
    }
  }

  const sorted = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length === 0) return [];

  // Cluster consecutive storm dates within 90 days unless separated by a major permit milestone
  const clusters: StormPoint[][] = [];
  for (const pt of sorted) {
    const prevCluster = clusters[clusters.length - 1];
    if (!prevCluster) {
      clusters.push([pt]);
      continue;
    }
    const prevLast = prevCluster[prevCluster.length - 1];
    const gapDays =
      (new Date(`${pt.date}T12:00:00Z`).getTime() -
        new Date(`${prevLast.date}T12:00:00Z`).getTime()) /
      86_400_000;
    const crossesMilestone = boundaryDates.some(
      (b) => b > prevLast.date && b <= pt.date,
    );
    const sameSeasonSpan =
      (new Date(`${pt.date}T12:00:00Z`).getTime() -
        new Date(`${prevCluster[0].date}T12:00:00Z`).getTime()) /
      86_400_000 <=
      240;

    if (!crossesMilestone && gapDays <= 110 && sameSeasonSpan) {
      prevCluster.push(pt);
    } else {
      clusters.push([pt]);
    }
  }

  return clusters.map((cluster, idx) => {
    const start = cluster[0].date;
    const end = cluster[cluster.length - 1].date;
    const maxHail = Math.max(...cluster.map((c) => c.hailInches));
    const maxWind = Math.max(...cluster.map((c) => c.windMph));
    const dateLabel =
      cluster.length === 1 ? formatMonthYear(start) : formatDateRangeLabel(start, end);

    const isPostSolar = Boolean(solarDate && start >= solarDate);
    const isPostRoof = Boolean(lastRoofDate && start >= lastRoofDate);

    let title = "Severe hail & wind event";
    if (isPostSolar) {
      title = "Post-solar hail & wind window";
    } else if (cluster.length >= 3 && maxHail >= 2 && maxWind >= 65) {
      title = "Severe hail & high-wind storm cycle";
    } else if (maxHail >= 2.5) {
      title = `Severe hail core (${maxHail.toFixed(2).replace(/\.?0+$/, "")}" swath)`;
    } else if (maxWind >= 70 && maxHail < 1) {
      title = `High-wind corridor (${Math.round(maxWind)} mph gusts)`;
    } else if (cluster.length > 1) {
      title = "Repeated hail & wind storm events";
    }

    const parts: string[] = [];
    if (cluster.length === 1) {
      const metrics = [
        maxHail > 0 ? `${maxHail}" radar-verified hail` : null,
        maxWind > 0 ? `${Math.round(maxWind)} mph peak wind gusts` : null,
      ].filter(Boolean);
      parts.push(`${cluster[0].name} intersected parcel (${metrics.join(", ") || "severe convective warning"}).`);
    } else {
      const peakHailPt = cluster.reduce((a, b) => (b.hailInches > a.hailInches ? b : a));
      const peakWindPt = cluster.reduce((a, b) => (b.windMph > a.windMph ? b : a));
      const summaryBits = [
        `${cluster.length} radar-verified storm swaths crossed this property`,
        maxHail > 0 ? `peaking at ${maxHail}" hail (${formatMonthYear(peakHailPt.date)})` : null,
        maxWind > 0 ? `up to ${Math.round(maxWind)} mph wind gusts (${formatMonthYear(peakWindPt.date)})` : null,
      ].filter(Boolean);
      parts.push(summaryBits.join(", ") + ".");
    }

    const nearestReport = cluster
      .filter((c) => c.nearestReportDistMi != null)
      .sort((a, b) => (a.nearestReportDistMi ?? 999) - (b.nearestReportDistMi ?? 999))[0];
    if (nearestReport && nearestReport.nearestReportDistMi != null) {
      parts.push(
        `Nearest SPC ground report: ${nearestReport.hailInches}" hail ${nearestReport.nearestReportDistMi.toFixed(1)} mi away${nearestReport.nearestReportCity ? ` (${nearestReport.nearestReportCity})` : ""}.`,
      );
    }
    if (isPostSolar) {
      parts.push("Occurred after solar array installation with zero subsequent roof permits filed.");
    } else if (isPostRoof && lastRoofDate) {
      parts.push(`Struck after the ${formatMonthYear(lastRoofDate)} roof permit with no post-storm replacement filed.`);
    }

    return {
      id: `storm-${start}-${idx}`,
      kind: "storm",
      tone: "storm",
      dateLabel,
      sortDate: start,
      title,
      summary: parts.join(" "),
      hailInches: maxHail > 0 ? maxHail : undefined,
      windMph: maxWind > 0 ? maxWind : undefined,
      stormCount: cluster.length,
    };
  });
}

export function buildPropertyTimeline(input: {
  parcel: TimelineParcelInput;
  permits: TimelinePermitInput[];
  swaths?: TimelineSwathInput[];
  hailReports?: TimelineHailReportInput[];
  nowYear?: number;
}): PropertyTimelineData {
  const nowYear = input.nowYear || new Date().getFullYear();
  const { parcel } = input;
  const dedupedPermits = deduplicateTimelinePermits(input.permits);

  const roofPermits = dedupedPermits.filter(
    (p) => p.classified === "roof_replacement" || p.classified === "roof_repair",
  );
  const solarPermits = dedupedPermits.filter((p) => p.classified === "solar");
  const capitalPermits = dedupedPermits.filter(
    (p) => p.classified !== "roof_replacement" && p.classified !== "roof_repair" && p.classified !== "solar",
  );

  const lastRoofPermit = roofPermits[roofPermits.length - 1] || null;
  const lastRoofDate = lastRoofPermit?.cleanDate || null;
  const lastRoofYear = lastRoofDate ? Number(lastRoofDate.slice(0, 4)) : null;
  const lastRoofAgeYears =
    lastRoofYear && lastRoofYear > 1900
      ? Math.max(0, nowYear - lastRoofYear)
      : parcel.yearBuilt && parcel.yearBuilt > 1900
        ? Math.max(0, nowYear - parcel.yearBuilt)
        : null;

  const firstSolarDate = solarPermits[0]?.cleanDate || null;
  const latestSolarDate = solarPermits[solarPermits.length - 1]?.cleanDate || null;

  // Important permit milestones split storm cycles cleanly (like solar install or reroof)
  const boundaryDates = [
    ...roofPermits.map((r) => r.cleanDate),
    ...solarPermits.map((s) => s.cleanDate),
  ];

  const swaths = input.swaths || [];
  const hailReports = input.hailReports || [];

  const events: TimelineEvent[] = [];

  if (parcel.yearBuilt && parcel.yearBuilt > 1800) {
    const acres = parcel.landSqft ? `${(parcel.landSqft / 43560).toFixed(2)} acres` : null;
    const storiesLabel = parcel.stories ? `${parcel.stories}-story` : null;
    const sqftLabel = parcel.sqft ? `${parcel.sqft.toLocaleString()} sq ft` : null;
    const typeLabel = parcel.propertyType ? parcel.propertyType.toLowerCase() : "commercial building";
    const specs = [storiesLabel, sqftLabel, typeLabel].filter(Boolean).join(" ");
    const noun = /warehouse/i.test(typeLabel)
      ? "warehouse"
      : /office/i.test(typeLabel)
        ? "office building"
        : /retail/i.test(typeLabel)
          ? "retail building"
          : /industrial/i.test(typeLabel)
            ? "industrial facility"
            : "commercial building";
    events.push({
      id: `built-${parcel.yearBuilt}`,
      kind: "built",
      tone: "neutral",
      dateLabel: String(parcel.yearBuilt),
      sortDate: `${parcel.yearBuilt}-01-01`,
      title: `Original ${noun} built`,
      summary: `${specs.charAt(0).toUpperCase() + specs.slice(1)} constructed${acres ? ` on ${acres}` : ""} in ${parcel.city || "Dallas"}${parcel.state ? `, ${parcel.state}` : ""}.`,
    });
  }

  events.push(...groupPermitsForTimeline(dedupedPermits));
  events.push(...clusterStormEvents(swaths, hailReports, boundaryDates, firstSolarDate, lastRoofDate));

  events.sort((a, b) => a.sortDate.localeCompare(b.sortDate));

  // Stats
  const maxHailInches = Math.max(
    0,
    ...swaths.map((s) => s.maxHailInches || 0),
    ...hailReports.map((h) => h.inches || 0),
  );
  const maxWindMph = Math.max(0, ...swaths.map((s) => s.maxGustMph || 0));
  const capitalPermitsTotal = dedupedPermits.reduce((sum, p) => sum + p.numericValuation, 0);

  const uniqueStormDates = new Set<string>([
    ...swaths.map((s) => isoDate(s.eventDate)).filter(Boolean),
    ...hailReports.map((h) => isoDate(h.stormDate)).filter(Boolean),
  ]);
  const postRoofStormCount = lastRoofDate
    ? Array.from(uniqueStormDates).filter((d) => d >= lastRoofDate).length
    : uniqueStormDates.size;
  const postSolarStormCount = latestSolarDate
    ? Array.from(uniqueStormDates).filter((d) => d >= latestSolarDate).length
    : 0;

  // Build up to 4 actionable callouts (matching PDF dossier structure)
  const callouts: TimelineCallout[] = [];

  if (solarPermits.length > 0 && (!lastRoofDate || (latestSolarDate && latestSolarDate > lastRoofDate))) {
    const solarLabel = formatMonthYear(solarPermits[0].cleanDate);
    const roofCtx = lastRoofDate
      ? `a ${lastRoofDate.slice(0, 4)} membrane (zero roof permits filed since ${formatMonthYear(lastRoofDate)})`
      : `a ${parcel.yearBuilt || "older"} roof baseline (zero roof replacement permits on file)`;
    callouts.push({
      label: `${solarLabel} solar over ${lastRoofDate ? `${lastRoofDate.slice(0, 4)} roof` : "aging roof"}`,
      detail: `${solarPermits.length} solar permit${solarPermits.length > 1 ? "s" : ""} added roof penetrations over ${roofCtx}.`,
      tone: "alert",
    });
  } else if (lastRoofDate && lastRoofAgeYears != null) {
    callouts.push({
      label: `Last roof permit: ${formatMonthYear(lastRoofDate)}`,
      detail: `${lastRoofAgeYears} year${lastRoofAgeYears === 1 ? "" : "s"} since last recorded roof permit${lastRoofPermit?.cleanContractor ? ` (${lastRoofPermit.cleanContractor})` : ""}.`,
      tone: lastRoofAgeYears >= 10 ? "alert" : "info",
    });
  } else if (parcel.yearBuilt) {
    const age = Math.max(0, nowYear - parcel.yearBuilt);
    callouts.push({
      label: "Dark-market roof baseline",
      detail: `Built ${parcel.yearBuilt} (~${age} yrs old) with zero commercial re-roof permits logged on municipal record.`,
      tone: age >= 15 ? "alert" : "info",
    });
  }

  if (postSolarStormCount > 0 && latestSolarDate) {
    callouts.push({
      label: "Post-solar storm exposure",
      detail: `${postSolarStormCount} radar-verified storm event${postSolarStormCount > 1 ? "s" : ""} struck after the ${formatMonthYear(latestSolarDate)} solar installation.`,
      tone: "weather",
    });
  } else if (uniqueStormDates.size > 0) {
    const hailStr = maxHailInches > 0 ? `up to ${maxHailInches}" hail` : null;
    const windStr = maxWindMph > 0 ? `${Math.round(maxWindMph)} mph wind gusts` : null;
    callouts.push({
      label: "Verified storm & hail history",
      detail: `${uniqueStormDates.size} storm swath${uniqueStormDates.size > 1 ? "s" : ""} intersected this parcel (${[hailStr, windStr].filter(Boolean).join(" and ") || "severe convective corridor"}).`,
      tone: "weather",
    });
  }

  if (uniqueStormDates.size > 0 && postSolarStormCount > 0) {
    const hailStr = maxHailInches > 0 ? `up to ${maxHailInches}" hail` : null;
    const windStr = maxWindMph > 0 ? `${Math.round(maxWindMph)} mph gusts` : null;
    callouts.push({
      label: "Verified local hail & wind history",
      detail: `${uniqueStormDates.size} radar storm swaths intersected this parcel (${[hailStr, windStr].filter(Boolean).join(", ")}).`,
      tone: "weather",
    });
  }

  const validTenant =
    parcel.tenantName &&
    !/commercial\s+facility$/i.test(parcel.tenantName.trim()) &&
    parcel.tenantName.trim().toLowerCase() !== parcel.address.trim().toLowerCase()
      ? parcel.tenantName.trim()
      : "";

  if (parcel.ownerName || capitalPermitsTotal > 0) {
    const ownerPart = parcel.ownerName ? `Owned by ${parcel.ownerName}` : "Commercial owner on roll";
    const valPart = parcel.totalValuation ? ` (${usd(parcel.totalValuation)} valuation)` : "";
    const tenantPart = validTenant ? ` and occupied by ${validTenant}` : "";
    const capPart = capitalPermitsTotal > 0 ? `, with ${usd(capitalPermitsTotal)} in permitted capital improvements` : "";
    callouts.push({
      label: validTenant ? "Capitalized owner & occupant" : "Verified ownership & capital history",
      detail: `${ownerPart}${valPart}${tenantPart}${capPart}.`,
      tone: "capital",
    });
  }

  return {
    callouts: callouts.slice(0, 4),
    events,
    stats: {
      totalEvents: events.length,
      roofPermitsCount: roofPermits.length,
      solarPermitsCount: solarPermits.length,
      capitalPermitsCount: capitalPermits.length,
      capitalPermitsTotal,
      lastRoofPermitDate: lastRoofDate,
      lastRoofPermitAgeYears: lastRoofAgeYears,
      stormHitsCount: uniqueStormDates.size,
      maxHailInches,
      maxWindMph,
      postRoofStormCount,
      postSolarStormCount,
    },
  };
}
