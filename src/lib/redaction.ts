import {
  FULL_DOSSIER_SCOPES,
  normalizeTargetId,
  type UnlockScope,
} from "@/lib/coins";

export interface UnlockAvailability {
  hasOwnerEntity?: boolean;
  hasOwnerAddress?: boolean;
  officersCount?: number;
  permitCount?: number;
  postStormPermitCount?: number;
  hasTimeline?: boolean;
  hasAerial?: boolean;
  hasContact?: boolean;
  hasEmail?: boolean;
  hasPhone?: boolean;
  hasBrief?: boolean;
}

export interface UnlockMeta {
  unlockedScopes: UnlockScope[];
  isSuperAdmin: boolean;
  costs: Record<string, number>;
  availability: UnlockAvailability;
}

export function maskPersonName(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 1) return "*";
      return part[0] + "*".repeat(Math.min(part.length - 1, 5));
    })
    .join(" ");
}

export function maskEntityLabel(entityType?: string | null, city?: string | null, state?: string | null): string {
  const typeLabel =
    entityType === "reit"
      ? "Commercial REIT"
      : entityType === "institutional_pe"
        ? "Institutional / PE Owner"
        : entityType === "property_manager"
          ? "Property Management Firm"
          : "Commercial Property Owner";
  const loc = [city, state].filter(Boolean).join(", ");
  return loc ? `${typeLabel} · ${loc}` : typeLabel;
}

function getScopes(
  unlockMap: Map<string, Set<UnlockScope>>,
  targetType: "parcel" | "owner" | "owner_contact" | "permit",
  rawId: string,
  isSuperAdmin = false
): Set<UnlockScope> {
  if (isSuperAdmin) {
    return new Set<UnlockScope>([
      ...FULL_DOSSIER_SCOPES,
      "contact_email",
      "contact_phone",
      "permit_contacts",
      "owner_portfolio",
      "claim_lock",
      "csv_export",
    ]);
  }
  const norm = normalizeTargetId(targetType, rawId);
  return unlockMap.get(rawId) || unlockMap.get(norm) || new Set<UnlockScope>();
}

function redactSourceLinks(
  links: unknown
): Record<string, string> {
  if (!links || typeof links !== "object") return {};
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(links as Record<string, unknown>)) {
    if (typeof v !== "string" || !v) continue;
    next[k] = v;
  }
  return next;
}

/** Redacts parcel list items returned by parcelsSearch / parcelsBrowse (/buildings). */
export function redactParcelListPayload(
  payload: Record<string, any>,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false,
  apolloRevealMap?: Map<string, { hasEmail: boolean; hasPhone: boolean }>
): Record<string, any> {
  if (!Array.isArray(payload?.parcels)) return payload;
  const parcels = payload.parcels.map((row: Record<string, any>) => {
    const id = String(row.id || row.parcel_id || row.parcelId || "");
    const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
    const hasOwner = scopes.has("owner_entity");
    const hasTimeline = scopes.has("timeline_permits_aerial");
    const apollo = apolloRevealMap?.get(id) || apolloRevealMap?.get(normalizeTargetId("parcel", id));
    const hasEmail = scopes.has("contact_email") || Boolean(apollo?.hasEmail);
    const hasPhone = scopes.has("contact_phone") || Boolean(apollo?.hasPhone);

    const unlockedScopes = Array.from(scopes);
    if (hasEmail && !unlockedScopes.includes("contact_email")) unlockedScopes.push("contact_email");
    if (hasPhone && !unlockedScopes.includes("contact_phone")) unlockedScopes.push("contact_phone");

    const rawOwner = String(row.owner_name || row.ownerName || "").trim();
    const rawOwnerAddr = String(row.owner_address || row.ownerAddress || "").trim();
    const cleanLinks = redactSourceLinks(row.source_links || row.sourceLinks);

    return {
      ...row,
      owner_name: hasOwner ? row.owner_name : "",
      ownerName: hasOwner ? row.ownerName : "",
      owner_address: hasOwner ? row.owner_address : "",
      ownerAddress: hasOwner ? row.ownerAddress : "",
      source_links: cleanLinks,
      sourceLinks: cleanLinks,
      cad_url: row.cad_url || cleanLinks.dcad || "",
      cadUrl: row.cadUrl || cleanLinks.dcad || "",
      accela_url: row.accela_url || cleanLinks.accela || "",
      accelaUrl: row.accelaUrl || cleanLinks.accela || "",
      _unlock: {
        unlockedScopes,
        isSuperAdmin,
        costs,
        availability: {
          hasOwnerEntity: Boolean(rawOwner),
          hasOwnerAddress: Boolean(rawOwnerAddr),
          hasContact: Boolean(row.has_contact),
        },
      } satisfies UnlockMeta,
    };
  });
  return { ...payload, parcels };
}

/** Redacts full parcel detail payload from permitsParcel() or parcelBrowseDetail(). */
export function redactParcelDetailPayload(
  row: Record<string, any> | null,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false,
  apolloReveal?: { hasEmail: boolean; hasPhone: boolean }
): Record<string, any> | null {
  if (!row) return row;
  const id = String(row.id || row.parcel_id || row.parcelId || "");
  const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
  const hasOwner = scopes.has("owner_entity");
  const hasTimeline = scopes.has("timeline_permits_aerial");
  const hasEmail = scopes.has("contact_email") || Boolean(apolloReveal?.hasEmail);
  const hasPhone = scopes.has("contact_phone") || Boolean(apolloReveal?.hasPhone);

  const unlockedScopes = Array.from(scopes);
  if (hasEmail && !unlockedScopes.includes("contact_email")) unlockedScopes.push("contact_email");
  if (hasPhone && !unlockedScopes.includes("contact_phone")) unlockedScopes.push("contact_phone");

  const rawPermits = Array.isArray(row.permits) ? row.permits : [];
  const rawOfficers = Array.isArray(row.officers) ? row.officers : [];
  const rawContact = (row.contact && typeof row.contact === "object" ? row.contact : null) as Record<string, any> | null;
  const rawContacts = Array.isArray(row.contacts) ? row.contacts : [];
  const rawTimeline = row.timeline && typeof row.timeline === "object" ? (row.timeline as Record<string, any>) : null;
  const cleanLinks = redactSourceLinks(row.sourceLinks || row.source_links);

  const redactedContact = rawContact
    ? {
        decisionMakerName:
          hasOwner || hasEmail || hasPhone
            ? rawContact.decisionMakerName || ""
            : maskPersonName(rawContact.decisionMakerName),
        decisionMakerTitle: rawContact.decisionMakerTitle || "",
        organizationName: hasOwner ? rawContact.organizationName || "" : "",
        phoneNumber: hasPhone ? rawContact.phoneNumber || "" : "",
        phoneType: rawContact.phoneType || "",
        emailAddress: hasEmail ? rawContact.emailAddress || "" : "",
        emailStatus: rawContact.emailStatus || "",
        websiteUrl: hasOwner ? rawContact.websiteUrl || "" : "",
        logoUrl: hasOwner ? rawContact.logoUrl || "" : "",
        tenantOrFacilityName: hasOwner ? rawContact.tenantOrFacilityName || "" : "",
        confidence: rawContact.confidence || "",
        sourceSystem: hasOwner ? rawContact.sourceSystem || "" : "",
        sourceUrl: hasOwner ? rawContact.sourceUrl || "" : "",
        hasEmail: Boolean(rawContact.emailAddress),
        hasPhone: Boolean(rawContact.phoneNumber),
      }
    : null;

  const redactedContacts: Array<Record<string, any>> = rawContacts.map((c: Record<string, any>): Record<string, any> => ({
    ...c,
    name: hasOwner || hasEmail || hasPhone ? c.name : maskPersonName(c.name),
    organization: hasOwner ? c.organization : "",
    phone: hasPhone ? c.phone : "",
    email: hasEmail ? c.email : "",
    website: hasOwner ? c.website : "",
    facility: hasOwner ? c.facility : "",
    address: hasOwner ? c.address : "",
    hasEmail: Boolean(c.email),
    hasPhone: Boolean(c.phone),
  }));

  const redactedTimeline = rawTimeline
    ? {
        ...rawTimeline,
        events: hasTimeline ? rawTimeline.events : [],
        callouts: hasTimeline ? rawTimeline.callouts : [],
      }
    : undefined;

  return {
    ...row,
    owner_name: hasOwner ? row.owner_name : "",
    ownerName: hasOwner ? row.ownerName : "",
    owner_address: hasOwner ? row.owner_address : "",
    ownerAddress: hasOwner ? row.ownerAddress : "",
    owner_city: hasOwner ? row.owner_city : "",
    owner_state: hasOwner ? row.owner_state : "",
    owner_zip: hasOwner ? row.owner_zip : "",
    accountNumber: row.accountNumber,
    account_number: row.account_number,
    sourceRecordId: row.sourceRecordId,
    sourceLinks: cleanLinks,
    source_links: cleanLinks,
    cadUrl: row.cadUrl || cleanLinks.dcad || "",
    cad_url: row.cad_url || cleanLinks.dcad || "",
    accelaUrl: row.accelaUrl || cleanLinks.accela || "",
    accela_url: row.accela_url || cleanLinks.accela || "",
    officers: hasOwner
      ? rawOfficers.map((o: any) => ({
          ...o,
          email: hasEmail ? o.email || "" : "",
          phone: hasPhone ? o.phone || "" : "",
        }))
      : [],
    entity: hasOwner ? row.entity : null,
    contact: redactedContact,
    contacts: hasOwner ? redactedContacts : redactedContacts.filter((c) => c.role && !String(c.note || "").includes("Secretary of State")),
    permits: rawPermits,
    permit_count: rawPermits.length || Number(row.permit_count || 0),
    timeline: redactedTimeline,
    improvementSections: row.improvementSections,
    improvement_sections: row.improvement_sections,
    last_reroof_date: row.last_reroof_date,
    last_reroof_permit_no: row.last_reroof_permit_no,
    maps_url: row.maps_url,
    _unlock: {
      unlockedScopes,
      isSuperAdmin,
      costs,
      availability: {
        hasOwnerEntity: Boolean(row.owner_name || row.entity || rawOfficers.length > 0),
        hasOwnerAddress: Boolean(row.ownerAddress || row.owner_address),
        officersCount: rawOfficers.length,
        permitCount: rawPermits.length || Number(row.permit_count || 0),
        hasTimeline: Boolean(rawTimeline?.events?.length),
        hasAerial: Boolean(row.latitude && row.longitude),
        hasContact: Boolean(rawContact || rawContacts.length > 0),
        hasEmail: Boolean(rawContact?.emailAddress || rawContacts.some((c: any) => c.email)),
        hasPhone: Boolean(rawContact?.phoneNumber || rawContacts.some((c: any) => c.phone)),
        hasBrief: true,
      },
    } satisfies UnlockMeta,
  };
}

/** Redacts brief / pipeline opportunities (mondayBrief). */
export function redactBriefPayload(
  payload: Record<string, any>,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false,
  apolloRevealMap?: Map<string, { hasEmail: boolean; hasPhone: boolean }>
) {
  if (!payload || !Array.isArray(payload.opportunities)) return payload;

  const opportunities = payload.opportunities.map((row: Record<string, any>) => {
    const id = String(row.parcel_id || row.parcelId || "");
    const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
    const hasOwner = scopes.has("owner_entity");
    const apollo = apolloRevealMap?.get(id) || apolloRevealMap?.get(normalizeTargetId("parcel", id));
    const hasEmail = scopes.has("contact_email") || Boolean(apollo?.hasEmail);
    const hasPhone = scopes.has("contact_phone") || Boolean(apollo?.hasPhone);

    const unlockedScopes = Array.from(scopes);
    if (hasEmail && !unlockedScopes.includes("contact_email")) unlockedScopes.push("contact_email");
    if (hasPhone && !unlockedScopes.includes("contact_phone")) unlockedScopes.push("contact_phone");

    return {
      ...row,
      owner: hasOwner ? row.owner : "",
      owner_mail: hasOwner ? row.owner_mail : "",
      organization_name: hasOwner ? row.organization_name : null,
      parent_sponsor_name: hasOwner ? row.parent_sponsor_name : null,
      tenant_operating_name: hasOwner ? row.tenant_operating_name : null,
      website_url: hasOwner ? row.website_url : null,
      logo_url: hasOwner ? row.logo_url : null,
      decision_maker_name:
        hasOwner || hasEmail || hasPhone
          ? row.decision_maker_name
          : row.decision_maker_name
            ? maskPersonName(row.decision_maker_name)
            : null,
      email_address: hasEmail ? row.email_address : null,
      phone_number: hasPhone ? row.phone_number : null,
      _unlock: {
        unlockedScopes,
        isSuperAdmin,
        costs,
        availability: {
          hasOwnerEntity: Boolean(row.owner || row.organization_name),
          hasOwnerAddress: Boolean(row.owner_mail),
          hasContact: Boolean(row.decision_maker_name || row.email_address || row.phone_number),
          hasEmail: Boolean(row.email_address),
          hasPhone: Boolean(row.phone_number),
        },
      } satisfies UnlockMeta,
    };
  });

  const topId = String(payload.top_owner?.parcel_id || "");
  const topScopes = topId ? getScopes(unlockMap, "parcel", topId, isSuperAdmin) : new Set<UnlockScope>();
  const topOwnerUnlocked = topScopes.has("owner_entity");

  return {
    ...payload,
    top_owner: payload.top_owner
      ? {
          ...payload.top_owner,
          name: topOwnerUnlocked ? payload.top_owner.name : "",
        }
      : payload.top_owner,
    opportunities,
  };
}

/** Redacts Tactical Playbook / Lead Dossier (intel.leadDossier). */
export function redactLeadDossierPayload(
  row: Record<string, any> | null,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false
): Record<string, any> | null {
  if (!row) return row;
  const id = String(row.parcel_id || row.parcelId || "");
  const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
  const hasOwner = scopes.has("owner_entity");
  const hasBrief = scopes.has("brief_playbook");

  return {
    ...row,
    owner_name: hasOwner ? row.owner_name : "",
    owner_mail: hasOwner ? row.owner_mail : "",
    why_strong_reasons: hasBrief ? row.why_strong_reasons : [],
    why_weak_reasons: hasBrief ? row.why_weak_reasons : [],
    cold_call_opening_hook: hasBrief ? row.cold_call_opening_hook : "",
    insurance_urgency_angle: hasBrief ? row.insurance_urgency_angle : "",
    recommended_inspection_offer: hasBrief ? row.recommended_inspection_offer : "",
    recommended_roof_system: hasBrief ? row.recommended_roof_system : "",
    markdown_dossier: hasBrief ? row.markdown_dossier : "",
    _unlock: {
      unlockedScopes: Array.from(scopes),
      isSuperAdmin,
      costs,
      availability: {
        hasOwnerEntity: Boolean(row.owner_name),
        hasBrief: true,
      },
    } satisfies UnlockMeta,
  };
}

/** Redacts Verification Evidence Card (intel.evidenceCard). */
export function redactEvidenceCardPayload(
  row: Record<string, any> | null,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false
): Record<string, any> | null {
  if (!row) return row;
  const id = String(row.lead_id || row.parcel_id || "");
  const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
  const hasOwner = scopes.has("owner_entity");
  const hasTimeline = scopes.has("timeline_permits_aerial");

  const full = row.full_evidence && typeof row.full_evidence === "object" ? { ...row.full_evidence } : {};
  if (full.cad && typeof full.cad === "object") {
    full.cad = {
      ...full.cad,
      owner: hasOwner ? full.cad.owner : "",
    };
  }

  return {
    ...row,
    aerial_snapshot_url: hasTimeline ? row.aerial_snapshot_url : "",
    full_evidence: full,
    _unlock: {
      unlockedScopes: Array.from(scopes),
      isSuperAdmin,
      costs,
      availability: {
        hasOwnerEntity: Boolean(row.full_evidence?.cad?.owner),
        hasAerial: Boolean(row.aerial_snapshot_url),
      },
    } satisfies UnlockMeta,
  };
}

/** Redacts roof-aging, dark-market, ranked-leads, unresolved-exposure, and swath building rows. */
export function redactPropertyCollectionPayload(
  payload: Record<string, any>,
  arrayKey: "leads" | "overdueParcels" | "targets" | "opportunities",
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false,
  apolloRevealMap?: Map<string, { hasEmail: boolean; hasPhone: boolean }>
) {
  const list = payload?.[arrayKey];
  if (!Array.isArray(list)) return payload;

  const redacted = list.map((row: Record<string, any>) => {
    const id = String(row.parcel_id || row.parcelId || row.id || "");
    const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
    const hasOwner = scopes.has("owner_entity");
    const hasTimeline = scopes.has("timeline_permits_aerial");
    const apollo = apolloRevealMap?.get(id) || apolloRevealMap?.get(normalizeTargetId("parcel", id));
    const hasEmail = scopes.has("contact_email") || Boolean(apollo?.hasEmail);
    const hasPhone = scopes.has("contact_phone") || Boolean(apollo?.hasPhone);

    const unlockedScopes = Array.from(scopes);
    if (hasEmail && !unlockedScopes.includes("contact_email")) unlockedScopes.push("contact_email");
    if (hasPhone && !unlockedScopes.includes("contact_phone")) unlockedScopes.push("contact_phone");

    const dmName = row.decision_maker_name ?? row.decisionMaker;
    const maskedDm = dmName ? maskPersonName(String(dmName)) : "";

    return {
      ...row,
      ...(Object.prototype.hasOwnProperty.call(row, "owner_name") ? { owner_name: hasOwner ? row.owner_name : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "ownerName") ? { ownerName: hasOwner ? row.ownerName : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "owner") ? { owner: hasOwner ? row.owner : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "owner_address") ? { owner_address: hasOwner ? row.owner_address : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "owner_mail") ? { owner_mail: hasOwner ? row.owner_mail : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "ownerMail") ? { ownerMail: hasOwner ? row.ownerMail : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "website_url") ? { website_url: hasOwner ? row.website_url : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "websiteUrl") ? { websiteUrl: hasOwner ? row.websiteUrl : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "logo_url") ? { logo_url: hasOwner ? row.logo_url : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "logoUrl") ? { logoUrl: hasOwner ? row.logoUrl : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "decision_maker_name")
        ? { decision_maker_name: hasOwner || hasEmail || hasPhone ? row.decision_maker_name : maskedDm }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "decisionMaker")
        ? { decisionMaker: hasOwner || hasEmail || hasPhone ? row.decisionMaker : maskedDm }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "email_address") ? { email_address: hasEmail ? row.email_address : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "email") ? { email: hasEmail ? row.email : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "phone_number") ? { phone_number: hasPhone ? row.phone_number : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "phone") ? { phone: hasPhone ? row.phone : "" } : {}),
      ...(Object.prototype.hasOwnProperty.call(row, "historical_contractor_phone")
        ? { historical_contractor_phone: hasPhone ? row.historical_contractor_phone : "" }
        : {}),
      _unlock: {
        unlockedScopes,
        isSuperAdmin,
        costs,
        availability: {
          hasOwnerEntity: Boolean(row.owner_name || row.ownerName || row.owner),
          hasEmail: Boolean(row.email_address || row.email),
          hasPhone: Boolean(row.phone_number || row.phone || row.historical_contractor_phone),
        },
      } satisfies UnlockMeta,
    };
  });

  return { ...payload, [arrayKey]: redacted };
}

/** Redacts active-swaths selected.buildings[] array. */
export function redactSwathsPayload(
  payload: Record<string, any>,
  unlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false
) {
  if (!payload?.selected?.buildings || !Array.isArray(payload.selected.buildings)) return payload;
  const buildings = payload.selected.buildings.map((b: Record<string, any>) => {
    const id = String(b.parcel_id || b.parcelId || "");
    const scopes = getScopes(unlockMap, "parcel", id, isSuperAdmin);
    const hasOwner = scopes.has("owner_entity");
    return {
      ...b,
      owner_name: hasOwner ? b.owner_name : "",
      _unlock: {
        unlockedScopes: Array.from(scopes),
        isSuperAdmin,
        costs,
        availability: { hasOwnerEntity: Boolean(b.owner_name) },
      } satisfies UnlockMeta,
    };
  });
  return {
    ...payload,
    selected: { ...payload.selected, buildings },
  };
}

/** Redacts Owners directory list payload (/api/owners & /api/engine/owners). */
export function redactOwnersDirectoryPayload(
  payload: Record<string, any>,
  ownerUnlockMap: Map<string, Set<UnlockScope>>,
  contactUnlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false
) {
  if (!Array.isArray(payload?.owners)) return payload;
  const owners = payload.owners.map((o: Record<string, any>) => {
    const ownerId = String(o.id || "");
    const oScopes = getScopes(ownerUnlockMap, "owner", ownerId, isSuperAdmin);
    const hasPortfolio = oScopes.has("owner_portfolio");
    const maskedName = maskEntityLabel(o.entityType || o.entity_type, o.headquartersCity || o.headquarters_city, o.headquartersState || o.headquarters_state);
    const rawContacts = Array.isArray(o.contacts) ? o.contacts : [];
    const contacts = rawContacts.map((c: Record<string, any>) => {
      const cScopes = getScopes(contactUnlockMap, "owner_contact", String(c.id || ""), isSuperAdmin);
      const hasEmail = cScopes.has("contact_email");
      const hasPhone = cScopes.has("contact_phone");
      return {
        ...c,
        fullName: hasPortfolio || hasEmail || hasPhone ? c.fullName : maskPersonName(c.fullName),
        email: hasEmail ? c.email : "",
        phone: hasPhone ? c.phone : "",
        linkedinUrl: hasEmail ? c.linkedinUrl : "",
        hasEmail: Boolean(c.email),
        hasPhone: Boolean(c.phone),
        unlockedScopes: Array.from(cScopes),
      };
    });

    return {
      ...o,
      canonicalName: hasPortfolio ? o.canonicalName : maskedName,
      canonical_name: hasPortfolio ? o.canonical_name : maskedName,
      normalizedName: hasPortfolio ? o.normalizedName : maskedName.toLowerCase(),
      normalized_name: hasPortfolio ? o.normalized_name : maskedName.toLowerCase(),
      headquartersAddress: hasPortfolio ? o.headquartersAddress : "",
      headquarters_address: hasPortfolio ? o.headquarters_address : "",
      websiteUrl: hasPortfolio ? o.websiteUrl : "",
      website_url: hasPortfolio ? o.website_url : "",
      linkedinUrl: hasPortfolio ? o.linkedinUrl : "",
      linkedin_url: hasPortfolio ? o.linkedin_url : "",
      logoUrl: hasPortfolio ? o.logoUrl : "",
      logo_url: hasPortfolio ? o.logo_url : "",
      managementFirm: hasPortfolio ? o.managementFirm : "",
      management_firm: hasPortfolio ? o.management_firm : "",
      contacts,
      contactCount: rawContacts.length,
      _unlock: {
        unlockedScopes: Array.from(oScopes),
        isSuperAdmin,
        costs,
        availability: {
          hasOwnerEntity: true,
          hasContact: rawContacts.length > 0,
          hasEmail: rawContacts.some((c: any) => Boolean(c.email)),
          hasPhone: rawContacts.some((c: any) => Boolean(c.phone)),
        },
      } satisfies UnlockMeta,
    };
  });
  return { ...payload, owners };
}

/** Redacts single Owner Profile / Portfolio (/api/owners/[id]). */
export function redactOwnerProfilePayload(
  payload: { owner: Record<string, any> | null },
  ownerUnlockMap: Map<string, Set<UnlockScope>>,
  contactUnlockMap: Map<string, Set<UnlockScope>>,
  costs: Record<string, number>,
  isSuperAdmin = false
) {
  if (!payload?.owner) return payload;
  const o = payload.owner;
  const ownerId = String(o.id || "");
  const oScopes = getScopes(ownerUnlockMap, "owner", ownerId, isSuperAdmin);
  const hasPortfolio = oScopes.has("owner_portfolio");
  const maskedName = maskEntityLabel(o.entityType, o.headquartersCity, o.headquartersState);

  const rawContacts = Array.isArray(o.contacts) ? o.contacts : [];
  const contacts = rawContacts.map((c: Record<string, any>) => {
    const cScopes = getScopes(contactUnlockMap, "owner_contact", String(c.id || ""), isSuperAdmin);
    const hasEmail = cScopes.has("contact_email");
    const hasPhone = cScopes.has("contact_phone");
    return {
      ...c,
      fullName: hasPortfolio || hasEmail || hasPhone ? c.fullName : maskPersonName(c.fullName),
      firstName: hasPortfolio || hasEmail || hasPhone ? c.firstName : "",
      lastName: hasPortfolio || hasEmail || hasPhone ? c.lastName : "",
      email: hasEmail ? c.email : "",
      phone: hasPhone ? c.phone : "",
      linkedinUrl: hasEmail ? c.linkedinUrl : "",
      hasEmail: Boolean(c.email),
      hasPhone: Boolean(c.phone),
      unlockedScopes: Array.from(cScopes),
    };
  });

  const rawParcels = Array.isArray(o.parcels) ? o.parcels : [];

  return {
    owner: {
      ...o,
      canonicalName: hasPortfolio ? o.canonicalName : maskedName,
      normalizedName: hasPortfolio ? o.normalizedName : maskedName.toLowerCase(),
      headquartersAddress: hasPortfolio ? o.headquartersAddress : "",
      websiteUrl: hasPortfolio ? o.websiteUrl : "",
      linkedinUrl: hasPortfolio ? o.linkedinUrl : "",
      logoUrl: hasPortfolio ? o.logoUrl : "",
      managementFirm: hasPortfolio ? o.managementFirm : "",
      parcels: hasPortfolio ? rawParcels : [],
      portfolioCount: rawParcels.length,
      contacts,
      _unlock: {
        unlockedScopes: Array.from(oScopes),
        isSuperAdmin,
        costs,
        availability: {
          hasOwnerEntity: true,
          hasContact: rawContacts.length > 0,
          hasEmail: rawContacts.some((c: any) => Boolean(c.email)),
          hasPhone: rawContacts.some((c: any) => Boolean(c.phone)),
        },
      } satisfies UnlockMeta,
    },
  };
}
