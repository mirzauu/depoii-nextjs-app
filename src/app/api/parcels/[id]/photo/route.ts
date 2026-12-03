import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { queryOne } from "@/lib/pg";
import { getR2Object, isR2Configured } from "@/lib/r2";

export const dynamic = "force-dynamic";

const LOCAL_DIR = process.env.DCAD_PHOTO_LOCAL_DIR || path.join(process.cwd(), "Roofx", "property-photos");

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw || "").trim();
  if (!id || id.includes("..") || id.includes("/") || id.includes("\\") || !/^[A-Za-z0-9_.-]+$/.test(id)) {
    return new NextResponse("Bad id", { status: 400 });
  }

  const url = new URL(req.url);
  const shareToken = url.searchParams.get("share")?.trim() || "";

  try {
    const { requireUser } = await import("@/lib/auth");
    const user = await requireUser();
    if (user.platformRole !== "superadmin") {
      const { canOrgAccessParcel } = await import("@/lib/territories");
      const access = await canOrgAccessParcel(user.orgId, id, false);
      if (!access.allowed) {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }
  } catch {
    const { isValidShareTokenForParcel } = await import("@/lib/property-share");
    const allowedByShare = shareToken ? await isValidShareTokenForParcel(shareToken, id) : false;
    if (!allowedByShare) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const indexParam = Number(url.searchParams.get("index") ?? "0");
  const photoIndex = Number.isInteger(indexParam) && indexParam >= 0 ? indexParam : 0;

  const stripped = id.replace(/^DCAD-PARCEL-/i, "");
  const prefixed = id.startsWith("DCAD-PARCEL-") ? id : `DCAD-PARCEL-${stripped}`;

  const row = await queryOne<{
    storage_bucket: string | null;
    storage_path: string | null;
    public_url: string | null;
    image_data: Buffer | null;
    content_type: string;
    sha256: string;
  }>(
    `SELECT pp.storage_bucket, pp.storage_path, pp.public_url, pp.image_data, pp.content_type, pp.sha256
     FROM warehouse.parcel_photos pp
     LEFT JOIN warehouse.parcels p ON p.id = pp.parcel_id
     WHERE (pp.parcel_id = $1 OR pp.parcel_id = $2 OR pp.dcad_account_id = $3 OR p.account_number = $1)
       AND pp.photo_index = $4
     LIMIT 1`,
    [id, prefixed, stripped, photoIndex]
  );

  if (!row) {
    return new NextResponse("Photo not found", { status: 404 });
  }

  const etag = `"${row.sha256}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: { ETag: etag } });
  }

  if (row.storage_bucket === "r2" && row.storage_path && isR2Configured()) {
    const webpKey = row.storage_path.replace(/\.(jpe?g|png)$/i, ".webp");
    const r2File = (await getR2Object(webpKey)) || (webpKey !== row.storage_path ? await getR2Object(row.storage_path) : null);
    if (r2File) {
      return new NextResponse(new Uint8Array(r2File.body), {
        status: 200,
        headers: {
          "Content-Type": r2File.contentType || row.content_type || "image/webp",
          "Content-Length": String(r2File.body.byteLength),
          ETag: etag,
          "Cache-Control": "public, max-age=86400",
        },
      });
    }
  }

  if (row.storage_bucket === "local" && row.storage_path) {
    if (isR2Configured()) {
      const cleanRel = row.storage_path.replace(/\\/g, "/").replace(/^\/+/, "");
      const webpKey = `property-photos/${cleanRel.replace(/\.(jpe?g|png)$/i, ".webp")}`;
      const rawKey = `property-photos/${cleanRel}`;
      const r2File = (await getR2Object(webpKey)) || (webpKey !== rawKey ? await getR2Object(rawKey) : null);
      if (r2File) {
        return new NextResponse(new Uint8Array(r2File.body), {
          status: 200,
          headers: {
            "Content-Type": r2File.contentType || "image/webp",
            "Content-Length": String(r2File.body.byteLength),
            ETag: etag,
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    }
    const resolvedBase = path.resolve(LOCAL_DIR);
    const resolvedFile = path.resolve(resolvedBase, row.storage_path);
    if (!resolvedFile.startsWith(resolvedBase + path.sep)) {
      return new NextResponse("Invalid path", { status: 400 });
    }
    try {
      const file = await readFile(resolvedFile);
      return new NextResponse(new Uint8Array(file), {
        status: 200,
        headers: {
          "Content-Type": row.content_type || "image/jpeg",
          "Content-Length": String(file.length),
          ETag: etag,
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch {
      return new NextResponse("Local photo file missing", { status: 404 });
    }
  }

  if (row.public_url) {
    return NextResponse.redirect(row.public_url, {
      status: 302,
      headers: { "Cache-Control": "public, max-age=86400" },
    });
  }

  if (!row.image_data) {
    return new NextResponse("Photo binary missing", { status: 404 });
  }

  return new NextResponse(new Uint8Array(row.image_data), {
    status: 200,
    headers: {
      "Content-Type": row.content_type || "image/jpeg",
      "Content-Length": String(row.image_data.length),
      ETag: etag,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
