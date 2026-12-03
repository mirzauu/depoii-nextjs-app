import { createHash, randomBytes } from "node:crypto";
import { recordActivity } from "@/lib/activity";
import { HttpError } from "@/lib/admin";
import { pgConfigured, query, queryOne, withClient } from "@/lib/pg";
import { getR2Object, isR2Configured, putR2Object } from "@/lib/r2";
import * as wh from "@/lib/warehouse";
import * as intel from "@/lib/warehouse-intelligence";

const ALLOWED_ROOF_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_ROOF_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export type PropertyShareLink = {
  id: string;
  token: string;
  parcelId: string;
  propertyAddress: string;
  propertyCity: string;
  label: string;
  hasRoofImage: boolean;
  roofImageUrl: string | null;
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

export type PropertyShareView = {
  id: number;
  shareLinkId: string;
  visitorHash: string;
  userAgent: string;
  openedAt: string;
};

type ShareLinkRow = {
  id: string;
  token: string;
  parcel_id: string;
  property_address: string;
  property_city: string;
  label: string;
  created_by: string;
  created_by_name: string | null;
  created_by_email: string | null;
  created_at: string;
  has_roof_image: boolean | null;
  is_active: boolean;
  revoked_at: string | null;
  revoked_by: string | null;
  revoked_by_name: string | null;
  open_count: number;
  unique_visitor_count: number;
  last_opened_at: string | null;
};

type ShareViewRow = {
  id: number;
  share_link_id: string;
  visitor_hash: string;
  user_agent: string;
  opened_at: string;
};

let schemaEnsured = false;

export async function ensurePropertyShareSchema(): Promise<void> {
  if (schemaEnsured || !pgConfigured()) return;
  try {
    await query(`
      create table if not exists app.property_share_links (
        id text primary key,
        token text not null unique,
        parcel_id text not null,
        property_address text not null default '',
        property_city text not null default '',
        label text not null default '',
        created_by text not null,
        created_at text not null,
        is_active boolean not null default true,
        revoked_at text null,
        revoked_by text null,
        open_count integer not null default 0,
        unique_visitor_count integer not null default 0,
        last_opened_at text null
      )
    `);
    await query(`
      create index if not exists property_share_links_parcel_idx
        on app.property_share_links (parcel_id, created_at desc)
    `);
    await query(`
      create index if not exists property_share_links_token_idx
        on app.property_share_links (token)
    `);
    await query(`
      create table if not exists app.property_share_views (
        id bigserial primary key,
        share_link_id text not null references app.property_share_links(id) on delete cascade,
        visitor_hash text not null,
        user_agent text not null default '',
        opened_at text not null
      )
    `);
    await query(`
      create index if not exists property_share_views_link_visitor_idx
        on app.property_share_views (share_link_id, visitor_hash)
    `);
    await query(`
      create index if not exists property_share_views_link_time_idx
        on app.property_share_views (share_link_id, opened_at desc)
    `);
    await query(`alter table app.property_share_links add column if not exists has_roof_image boolean not null default false`);
    await query(`alter table app.property_share_links add column if not exists roof_image_content_type text null`);
    await query(`alter table app.property_share_links add column if not exists roof_image_r2_key text null`);
    await query(`alter table app.property_share_links add column if not exists roof_image_data bytea null`);
    schemaEnsured = true;
  } catch {
    schemaEnsured = true;
  }
}

function mapShareLink(row: ShareLinkRow): PropertyShareLink {
  const hasRoofImage = Boolean(row.has_roof_image);
  return {
    id: row.id,
    token: row.token,
    parcelId: row.parcel_id,
    propertyAddress: row.property_address || "",
    propertyCity: row.property_city || "",
    label: row.label || "",
    hasRoofImage,
    roofImageUrl: hasRoofImage ? `/api/public/property-share/${encodeURIComponent(row.token)}/roof-image` : null,
    createdBy: row.created_by,
    createdByName: row.created_by_name || "",
    createdByEmail: row.created_by_email || "",
    createdAt: row.created_at,
    isActive: Boolean(row.is_active) && !row.revoked_at,
    revokedAt: row.revoked_at || null,
    revokedBy: row.revoked_by || null,
    revokedByName: row.revoked_by_name || "",
    openCount: Number(row.open_count || 0),
    uniqueVisitorCount: Number(row.unique_visitor_count || 0),
    lastOpenedAt: row.last_opened_at || null,
  };
}

const SELECT_LINK_SQL = `
  select s.id, s.token, s.parcel_id, s.property_address, s.property_city, s.label,
    s.has_roof_image, s.created_by, s.created_at, s.is_active, s.revoked_at,
    s.revoked_by, s.open_count, s.unique_visitor_count, s.last_opened_at,
    cu.name as created_by_name,
    cu.email as created_by_email,
    ru.name as revoked_by_name
  from app.property_share_links s
  left join app.users cu on cu.id = s.created_by
  left join app.users ru on ru.id = s.revoked_by
`;

export function hashVisitor(visitorKey: string): string {
  return createHash("sha256").update(visitorKey).digest("hex").slice(0, 24);
}

export async function createPropertyShareLink(
  actorId: string,
  input: {
    parcelId: string;
    label?: string;
    roofImage?: { buffer: Buffer; contentType: string } | null;
  },
): Promise<PropertyShareLink> {
  await ensurePropertyShareSchema();
  const parcelId = input.parcelId?.trim();
  if (!parcelId) throw new HttpError(400, "Property ID is required.");

  if (input.roofImage) {
    if (!ALLOWED_ROOF_IMAGE_TYPES.has(input.roofImage.contentType)) {
      throw new HttpError(400, "Unsupported image format. Upload PNG, JPEG, or WebP.");
    }
    if (input.roofImage.buffer.byteLength === 0) {
      throw new HttpError(400, "Uploaded image is empty.");
    }
    if (input.roofImage.buffer.byteLength > MAX_ROOF_IMAGE_BYTES) {
      throw new HttpError(400, "Image must be 10 MB or smaller.");
    }
  }

  const rawId = parcelId;
  const strippedId = parcelId.replace(/^DCAD-PARCEL-/i, "");
  const prefixedId = parcelId.startsWith("DCAD-PARCEL-") ? parcelId : `DCAD-PARCEL-${parcelId}`;

  const direct = await queryOne<{
    id: string;
    address: string | null;
    city: string | null;
  }>(
    `select id, address, city from warehouse.parcels
     where id = $1 or id = $2 or id = $3
        or account_number = $1 or account_number = $2 or account_number = $3
     limit 1`,
    [rawId, strippedId, prefixedId],
  );

  const parcel = direct ?? (await wh.permitsParcel(parcelId));
  if (!parcel) {
    throw new HttpError(404, "Property not found.");
  }

  const canonicalId = String(parcel.id || parcelId);
  const propertyAddress = String(parcel.address || "");
  const propertyCity = String(parcel.city || "");
  const label = (input.label || "").trim().slice(0, 120);

  const id = randomBytes(8).toString("hex");
  const token = randomBytes(18).toString("base64url");
  const now = new Date().toISOString();

  let hasRoofImage = false;
  let roofImageContentType: string | null = null;
  let roofImageR2Key: string | null = null;
  let roofImageData: Buffer | null = null;

  if (input.roofImage) {
    hasRoofImage = true;
    roofImageContentType = input.roofImage.contentType;
    const ext =
      roofImageContentType === "image/png"
        ? "png"
        : roofImageContentType === "image/webp"
          ? "webp"
          : "jpg";
    if (isR2Configured()) {
      const r2Key = `property-shares/${id}/roof-condition.${ext}`;
      const uploaded = await putR2Object(r2Key, input.roofImage.buffer, roofImageContentType).catch(() => false);
      if (uploaded) {
        roofImageR2Key = r2Key;
      } else {
        roofImageData = input.roofImage.buffer;
      }
    } else {
      roofImageData = input.roofImage.buffer;
    }
  }

  await query(
    `insert into app.property_share_links (
      id, token, parcel_id, property_address, property_city, label,
      has_roof_image, roof_image_content_type, roof_image_r2_key, roof_image_data,
      created_by, created_at, is_active, open_count, unique_visitor_count
    ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, 0, 0)`,
    [
      id,
      token,
      canonicalId,
      propertyAddress,
      propertyCity,
      label,
      hasRoofImage,
      roofImageContentType,
      roofImageR2Key,
      roofImageData,
      actorId,
      now,
    ],
  );

  await recordActivity({
    actorId,
    action: "property_share.created",
    targetType: "parcel",
    targetId: canonicalId,
    detail: { shareId: id, label, propertyAddress, hasRoofImage },
  }).catch(() => {});

  const created = await getPropertyShareLinkById(id);
  if (!created) throw new HttpError(500, "Failed to create shareable link.");
  return created;
}

export async function getPropertyShareLinkById(id: string): Promise<PropertyShareLink | null> {
  await ensurePropertyShareSchema();
  const row = await queryOne<ShareLinkRow>(`${SELECT_LINK_SQL} where s.id = $1`, [id]);
  return row ? mapShareLink(row) : null;
}

export async function getPropertyShareLinkByToken(token: string): Promise<PropertyShareLink | null> {
  await ensurePropertyShareSchema();
  const row = await queryOne<ShareLinkRow>(`${SELECT_LINK_SQL} where s.token = $1`, [token]);
  return row ? mapShareLink(row) : null;
}

function normalizeParcelId(id: string): string {
  return id
    .trim()
    .replace(/^(DCAD-PARCEL-|TAD-PARCEL-|NYC-PLUTO-)/i, "")
    .toLowerCase();
}

export async function isValidShareTokenForParcel(token: string, parcelId: string): Promise<boolean> {
  if (!token || !parcelId) return false;
  const link = await getPropertyShareLinkByToken(token);
  if (!link || !link.isActive) return false;
  return normalizeParcelId(link.parcelId) === normalizeParcelId(parcelId);
}

export async function listPropertyShareLinks(opts: {
  parcelId?: string;
  status?: "all" | "active" | "revoked";
  limit?: number;
} = {}): Promise<PropertyShareLink[]> {
  await ensurePropertyShareSchema();
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.parcelId?.trim()) {
    const raw = opts.parcelId.trim();
    const stripped = raw.replace(/^DCAD-PARCEL-/i, "");
    const prefixed = raw.startsWith("DCAD-PARCEL-") ? raw : `DCAD-PARCEL-${raw}`;
    params.push(raw, stripped, prefixed);
    where.push(`(s.parcel_id = $${params.length - 2} or s.parcel_id = $${params.length - 1} or s.parcel_id = $${params.length})`);
  }

  if (opts.status === "active") {
    where.push(`s.is_active = true and s.revoked_at is null`);
  } else if (opts.status === "revoked") {
    where.push(`(s.is_active = false or s.revoked_at is not null)`);
  }

  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  params.push(limit);

  const rows = await query<ShareLinkRow>(
    `${SELECT_LINK_SQL}
     ${where.length ? `where ${where.join(" and ")}` : ""}
     order by s.created_at desc
     limit $${params.length}`,
    params,
  );
  return rows.map(mapShareLink);
}

export async function revokePropertyShareLink(actorId: string, id: string): Promise<PropertyShareLink> {
  await ensurePropertyShareSchema();
  const existing = await getPropertyShareLinkById(id);
  if (!existing) throw new HttpError(404, "Shared link not found.");

  if (!existing.isActive) return existing;

  const now = new Date().toISOString();
  await query(
    `update app.property_share_links
     set is_active = false, revoked_at = $1, revoked_by = $2
     where id = $3`,
    [now, actorId, id],
  );

  await recordActivity({
    actorId,
    action: "property_share.revoked",
    targetType: "parcel",
    targetId: existing.parcelId,
    detail: { shareId: id, propertyAddress: existing.propertyAddress, openCount: existing.openCount, uniqueVisitorCount: existing.uniqueVisitorCount },
  }).catch(() => {});

  const updated = await getPropertyShareLinkById(id);
  if (!updated) throw new HttpError(404, "Shared link not found.");
  return updated;
}

export async function listPropertyShareViews(shareLinkId: string, limit = 30): Promise<PropertyShareView[]> {
  await ensurePropertyShareSchema();
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const rows = await query<ShareViewRow>(
    `select id, share_link_id, visitor_hash, user_agent, opened_at
     from app.property_share_views
     where share_link_id = $1
     order by id desc
     limit $2`,
    [shareLinkId, safeLimit],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    shareLinkId: r.share_link_id,
    visitorHash: r.visitor_hash,
    userAgent: r.user_agent,
    openedAt: r.opened_at,
  }));
}

export async function recordPropertyShareOpen(
  token: string,
  visitorKey: string,
  userAgent = "",
): Promise<
  | { status: "not_found" }
  | { status: "revoked" }
  | { status: "ok"; openCount: number; uniqueVisitorCount: number; lastOpenedAt: string }
> {
  await ensurePropertyShareSchema();
  const link = await queryOne<{ id: string; is_active: boolean; revoked_at: string | null }>(
    `select id, is_active, revoked_at from app.property_share_links where token = $1`,
    [token],
  );
  if (!link) return { status: "not_found" };
  if (!link.is_active || link.revoked_at) return { status: "revoked" };

  const visitorHash = hashVisitor(visitorKey);
  const now = new Date().toISOString();
  const cleanUa = userAgent.slice(0, 240);

  return withClient(async (client) => {
    await client.query("begin");
    try {
      const prev = await client.query<{ id: number }>(
        `select id from app.property_share_views
         where share_link_id = $1 and visitor_hash = $2
         limit 1`,
        [link.id, visitorHash],
      );
      const isNewVisitor = prev.rows.length === 0;

      await client.query(
        `insert into app.property_share_views (share_link_id, visitor_hash, user_agent, opened_at)
         values ($1, $2, $3, $4)`,
        [link.id, visitorHash, cleanUa, now],
      );

      const updated = await client.query<{ open_count: number; unique_visitor_count: number }>(
        `update app.property_share_links
         set open_count = open_count + 1,
             unique_visitor_count = unique_visitor_count + $1,
             last_opened_at = $2
         where id = $3
         returning open_count, unique_visitor_count`,
        [isNewVisitor ? 1 : 0, now, link.id],
      );

      await client.query("commit");
      const row = updated.rows[0];
      return {
        status: "ok" as const,
        openCount: Number(row?.open_count ?? 1),
        uniqueVisitorCount: Number(row?.unique_visitor_count ?? 1),
        lastOpenedAt: now,
      };
    } catch (err) {
      await client.query("rollback");
      throw err;
    }
  });
}

export async function getSharedPropertyPayload(token: string) {
  await ensurePropertyShareSchema();
  const link = await getPropertyShareLinkByToken(token);
  if (!link) return { status: "not_found" as const };
  if (!link.isActive) return { status: "revoked" as const };

  const parcel = await wh.permitsParcel(link.parcelId);
  if (!parcel) return { status: "not_found" as const };

  const dossier = await intel.leadDossier(link.parcelId).catch(() => null);

  return {
    status: "ok" as const,
    share: {
      id: link.id,
      parcelId: link.parcelId,
      propertyAddress: link.propertyAddress,
      propertyCity: link.propertyCity,
      label: link.label,
      hasRoofImage: link.hasRoofImage,
      roofImageUrl: link.roofImageUrl,
      createdAt: link.createdAt,
    },
    parcel,
    dossier,
  };
}

export async function getPropertyShareRoofImage(
  token: string,
): Promise<
  | { status: "not_found" }
  | { status: "revoked" }
  | { status: "ok"; buffer: Buffer; contentType: string }
> {
  await ensurePropertyShareSchema();
  const row = await queryOne<{
    is_active: boolean;
    revoked_at: string | null;
    has_roof_image: boolean | null;
    roof_image_content_type: string | null;
    roof_image_r2_key: string | null;
    roof_image_data: Buffer | null;
  }>(
    `select is_active, revoked_at, has_roof_image, roof_image_content_type, roof_image_r2_key, roof_image_data
     from app.property_share_links
     where token = $1`,
    [token],
  );

  if (!row) return { status: "not_found" };
  if (!row.is_active || row.revoked_at) return { status: "revoked" };
  if (!row.has_roof_image) return { status: "not_found" };

  if (row.roof_image_r2_key && isR2Configured()) {
    const obj = await getR2Object(row.roof_image_r2_key).catch(() => null);
    if (obj) {
      return {
        status: "ok",
        buffer: Buffer.isBuffer(obj.body) ? obj.body : Buffer.from(obj.body),
        contentType: obj.contentType || row.roof_image_content_type || "image/jpeg",
      };
    }
  }

  if (row.roof_image_data) {
    return {
      status: "ok",
      buffer: Buffer.isBuffer(row.roof_image_data) ? row.roof_image_data : Buffer.from(row.roof_image_data),
      contentType: row.roof_image_content_type || "image/jpeg",
    };
  }

  return { status: "not_found" };
}
