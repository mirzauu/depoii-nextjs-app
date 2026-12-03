#!/usr/bin/env node
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

const args = process.argv.slice(2);
function getArg(name, fallback = null) {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1) return fallback;
  const val = args[idx + 1];
  return val && !val.startsWith("--") ? val : true;
}

const LIMIT = getArg("limit") ? Number(getArg("limit")) : null;
const CONCURRENCY = Math.max(1, Number(getArg("concurrency", "2")));
const DELAY_MS = Math.max(0, Number(getArg("delay-ms", "350")));
const RETRY_ERRORS = Boolean(getArg("retry-errors", false));
const FORCE = Boolean(getArg("force", false));
const IDS_RAW = getArg("ids");
const SPECIFIC_IDS = typeof IDS_RAW === "string"
  ? IDS_RAW.split(",").map((s) => s.trim()).filter(Boolean)
  : null;

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const BUCKET = process.env.DCAD_PHOTO_BUCKET || "property-photos";

function parseCloudinaryConfig() {
  if (process.env.CLOUDINARY_URL) {
    try {
      const u = new URL(process.env.CLOUDINARY_URL);
      return {
        cloudName: u.hostname,
        apiKey: decodeURIComponent(u.username),
        apiSecret: decodeURIComponent(u.password),
      };
    } catch {
      // Fall back to individual env vars
    }
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
  const apiKey = process.env.CLOUDINARY_API_KEY || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }
  return null;
}

const CLOUDINARY = parseCloudinaryConfig();
const CLOUDINARY_FOLDER = (process.env.CLOUDINARY_FOLDER || "depoii/dcad-photos").replace(/^\/+|\/+$/g, "");
const LOCAL_DIR = process.env.DCAD_PHOTO_LOCAL_DIR || path.join(process.cwd(), "Roofx", "property-photos");
const STORAGE_MODE = (() => {
  const arg = getArg("storage");
  if (typeof arg === "string") return arg.toLowerCase();
  if (CLOUDINARY) return "cloudinary";
  if (SUPABASE_URL && SUPABASE_KEY) return "supabase";
  return "local";
})();
const USE_CLOUDINARY = STORAGE_MODE === "cloudinary" && Boolean(CLOUDINARY);
const USE_STORAGE = STORAGE_MODE === "supabase" && Boolean(SUPABASE_URL && SUPABASE_KEY);
const USE_LOCAL = STORAGE_MODE === "local";

const CONN = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!CONN) {
  console.error("Missing DIRECT_URL or DATABASE_URL");
  process.exit(1);
}

const pool = new Pool({
  connectionString: CONN,
  max: Math.max(4, CONCURRENCY + 2),
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
  ssl: /localhost|127\.0\.0\.1/.test(CONN) ? undefined : { rejectUnauthorized: false },
});

pool.on("error", (err) => {
  console.warn("[dcad-photos] PG pool idle client error (will reconnect):", err?.message || err);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dbQuery(sql, params = [], attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await pool.query(sql, params);
    } catch (err) {
      lastErr = err;
      const msg = err?.message || "";
      if (i < attempts - 1 && /connection|terminated|reset|timeout|ECONNRESET|ETIMEDOUT/i.test(msg)) {
        await sleep(1000 * (i + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function isValidImageBuffer(buf, contentType) {
  if (!buf || buf.length < 16) return false;
  if (contentType && !contentType.toLowerCase().startsWith("image/")) return false;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isGif = buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38;
  const isWebp = buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  return isJpeg || isPng || isGif || isWebp;
}

function extractDcadAccountId(recordUrl, sourceLinks) {
  const candidates = [
    recordUrl,
    sourceLinks && typeof sourceLinks === "object" ? sourceLinks.dcad : null,
  ].filter((u) => typeof u === "string" && u.toLowerCase().includes("dallascad.org"));

  for (const url of candidates) {
    const m = url.match(/[?&]ID=([A-Za-z0-9]+)/i);
    if (m) return m[1];
  }
  return null;
}

function parseCapturedDate(photoUrl) {
  const m = photoUrl.match(/\/(\d{4}-\d{2}-\d{2})\//);
  return m ? m[1] : null;
}

async function fetchWithRetry(url, attempts = 4) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,image/jpeg,image/*,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 403 || res.status === 429 || res.status >= 500) {
        const waitMs = (res.status === 403 || res.status === 429 ? 5000 : 1500) * Math.pow(2, i) + Math.floor(Math.random() * 1000);
        await sleep(waitMs);
        lastErr = new Error(`HTTP ${res.status}`);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      const backoff = 1500 * Math.pow(2, i) + Math.floor(Math.random() * 500);
      await sleep(backoff);
    }
  }
  throw lastErr;
}

async function ensureStorageBucket() {
  if (!USE_STORAGE) return;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, {
    headers: { Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY },
  });
  if (res.ok) return;
  const createRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SUPABASE_KEY}`,
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  if (!createRes.ok && createRes.status !== 409) {
    throw new Error(`Failed creating bucket ${BUCKET}: ${createRes.status} ${await createRes.text()}`);
  }
}

async function uploadToCloudinary(accountId, idx, buffer, contentType, ext) {
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${accountId}_${idx}`;
  const paramsToSign = {
    folder: CLOUDINARY_FOLDER,
    overwrite: "true",
    public_id: publicId,
    timestamp: String(timestamp),
  };
  const signatureBase =
    Object.keys(paramsToSign)
      .sort()
      .map((k) => `${k}=${paramsToSign[k]}`)
      .join("&") + CLOUDINARY.apiSecret;
  const signature = crypto.createHash("sha1").update(signatureBase).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: contentType }), `${publicId}.${ext}`);
  form.append("api_key", CLOUDINARY.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", CLOUDINARY_FOLDER);
  form.append("public_id", publicId);
  form.append("overwrite", "true");
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`Cloudinary upload failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return {
    publicUrl: data.secure_url || data.url,
    publicId: data.public_id,
  };
}

async function uploadToStorage(storagePath, buffer, contentType) {
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${storagePath}`;
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SUPABASE_KEY}`,
      apikey: SUPABASE_KEY,
      "Content-Type": contentType,
      "x-upsert": "true",
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`Storage upload failed (${res.status}): ${await res.text()}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${storagePath}`;
}

async function fetchDcadPhotoUrls(accountId) {
  const pageUrl = `https://www.dallascad.org/AcctPhoto.aspx?ID=${encodeURIComponent(accountId)}`;
  const res = await fetchWithRetry(pageUrl);
  if (!res.ok) {
    throw new Error(`AcctPhoto.aspx HTTP ${res.status}`);
  }
  const html = await res.text();
  const seen = new Set();
  const urls = [];
  for (const m of html.matchAll(/changeImg\('([^']+)'\)/g)) {
    const normalized = m[1].replace(/^https?:\/\/\/+/i, "https://").trim();
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      urls.push(normalized);
    }
  }
  return urls;
}

async function processParcel(row) {
  const accountId = extractDcadAccountId(row.record_url, row.source_links);
  if (!accountId) {
    await dbQuery(
      `UPDATE warehouse.parcels
       SET dcad_photo_status = 'no_account_id', dcad_photo_checked_at = now()
       WHERE id = $1`,
      [row.id]
    );
    return { status: "no_account_id" };
  }

  const photoUrls = await fetchDcadPhotoUrls(accountId);
  if (photoUrls.length === 0) {
    await dbQuery(
      `UPDATE warehouse.parcels
       SET dcad_photo_status = 'no_photo', dcad_photo_checked_at = now(), property_photo_url = NULL
       WHERE id = $1`,
      [row.id]
    );
    return { status: "no_photo" };
  }

  let primaryUrl = null;
  let uploadedCount = 0;

  for (let idx = 0; idx < photoUrls.length; idx++) {
    const srcUrl = photoUrls[idx];
    const imgRes = await fetchWithRetry(srcUrl);
    if (!imgRes.ok) {
      throw new Error(`Image fetch HTTP ${imgRes.status} for ${srcUrl}`);
    }
    const contentType = (imgRes.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (!isValidImageBuffer(buf, contentType)) {
      throw new Error(`Invalid image payload from ${srcUrl} (len=${buf.length}, ct=${contentType})`);
    }

    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const capturedDate = parseCapturedDate(srcUrl);
    const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
    const storagePath = `dcad/${accountId}/${idx}.${ext}`;

    let publicUrl = null;
    let imageData = null;
    let storageBucket = null;
    let savedStoragePath = null;

    if (USE_CLOUDINARY) {
      const uploaded = await uploadToCloudinary(accountId, idx, buf, contentType, ext);
      publicUrl = uploaded.publicUrl;
      storageBucket = "cloudinary";
      savedStoragePath = uploaded.publicId;
    } else if (USE_STORAGE) {
      publicUrl = await uploadToStorage(storagePath, buf, contentType);
      storageBucket = BUCKET;
      savedStoragePath = storagePath;
    } else if (USE_LOCAL) {
      const relPath = `dcad/${accountId}_${idx}.${ext}`;
      const absPath = path.join(LOCAL_DIR, relPath);
      await fs.mkdir(path.dirname(absPath), { recursive: true });
      await fs.writeFile(absPath, buf);
      storageBucket = "local";
      savedStoragePath = relPath;
    } else {
      imageData = buf;
    }

    await dbQuery(
      `INSERT INTO warehouse.parcel_photos (
        parcel_id, dcad_account_id, photo_index, source_photo_url, captured_date,
        storage_bucket, storage_path, public_url, image_data, content_type, byte_size, sha256, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
      ON CONFLICT (parcel_id, photo_index) DO UPDATE SET
        dcad_account_id = EXCLUDED.dcad_account_id,
        source_photo_url = EXCLUDED.source_photo_url,
        captured_date = EXCLUDED.captured_date,
        storage_bucket = EXCLUDED.storage_bucket,
        storage_path = EXCLUDED.storage_path,
        public_url = EXCLUDED.public_url,
        image_data = EXCLUDED.image_data,
        content_type = EXCLUDED.content_type,
        byte_size = EXCLUDED.byte_size,
        sha256 = EXCLUDED.sha256,
        updated_at = now()`,
      [
        row.id,
        accountId,
        idx,
        srcUrl,
        capturedDate,
        storageBucket,
        savedStoragePath,
        publicUrl,
        imageData,
        contentType,
        buf.length,
        sha256,
      ]
    );

    if (idx === 0) {
      primaryUrl = publicUrl || `/api/parcels/${encodeURIComponent(row.id)}/photo`;
    }
    uploadedCount++;
  }

  await dbQuery(
    `UPDATE warehouse.parcels
     SET dcad_photo_status = 'uploaded',
         dcad_photo_checked_at = now(),
         property_photo_url = $2
     WHERE id = $1`,
    [row.id, primaryUrl]
  );

  return { status: "uploaded", count: uploadedCount };
}

async function loadBatch() {
  if (SPECIFIC_IDS?.length) {
    const res = await pool.query(
      `SELECT id, record_url, source_links
       FROM warehouse.parcels
       WHERE id = ANY($1::text[])
         AND (record_url ILIKE '%dallascad%' OR source_links::text ILIKE '%dallascad%')`,
      [SPECIFIC_IDS]
    );
    return res.rows;
  }

  const statusFilter = FORCE
    ? "TRUE"
    : RETRY_ERRORS
      ? "dcad_photo_status = 'error'"
      : "dcad_photo_status IS NULL";

  const limitSql = LIMIT && Number.isFinite(LIMIT) ? `LIMIT ${Math.max(1, LIMIT)}` : "";
  const res = await pool.query(
    `SELECT id, record_url, source_links
     FROM warehouse.parcels
     WHERE (record_url ILIKE '%dallascad%' OR source_links::text ILIKE '%dallascad%')
       AND ${statusFilter}
     ORDER BY id
     ${limitSql}`
  );
  return res.rows;
}

async function main() {
  const modeLabel = USE_CLOUDINARY
    ? `Cloudinary(${CLOUDINARY.cloudName}/${CLOUDINARY_FOLDER})`
    : USE_STORAGE
      ? `SupabaseStorage(${BUCKET})`
      : USE_LOCAL
        ? `LocalDisk(${LOCAL_DIR})`
        : "PostgresBytea";
  console.log(
    `[dcad-photos] Mode=${modeLabel} concurrency=${CONCURRENCY} delayMs=${DELAY_MS} limit=${LIMIT ?? "ALL"}`
  );
  await ensureStorageBucket();

  const rows = await loadBatch();
  console.log(`[dcad-photos] Loaded ${rows.length} parcels to process.`);
  if (rows.length === 0) {
    await pool.end();
    return;
  }

  const stats = { uploaded: 0, photos: 0, no_photo: 0, no_account_id: 0, errors: 0 };
  let cursor = 0;
  const startedAt = Date.now();

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= rows.length) break;
      const row = rows[idx];
      try {
        const res = await processParcel(row);
        if (res.status === "uploaded") {
          stats.uploaded++;
          stats.photos += res.count || 1;
        } else if (res.status === "no_photo") {
          stats.no_photo++;
        } else if (res.status === "no_account_id") {
          stats.no_account_id++;
        }
      } catch (err) {
        stats.errors++;
        console.error(`[dcad-photos] ERROR ${row.id}: ${err?.message || err}`);
        await dbQuery(
          `UPDATE warehouse.parcels
           SET dcad_photo_status = 'error', dcad_photo_checked_at = now()
           WHERE id = $1`,
          [row.id]
        ).catch(() => {});
      }

      const done = stats.uploaded + stats.no_photo + stats.no_account_id + stats.errors;
      if (done % 10 === 0 || done === rows.length) {
        const elapsedSec = Math.max(1, (Date.now() - startedAt) / 1000);
        const rate = done / elapsedSec;
        const etaMin = rate > 0 ? ((rows.length - done) / rate / 60).toFixed(1) : "?";
        console.log(
          `[dcad-photos] ${done}/${rows.length} | uploaded=${stats.uploaded} (imgs=${stats.photos}) no_photo=${stats.no_photo} no_id=${stats.no_account_id} errors=${stats.errors} | ${rate.toFixed(2)}/s | ETA ${etaMin}m`
        );
      }

      if (DELAY_MS > 0) await sleep(DELAY_MS);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log("[dcad-photos] DONE:", stats);
  await pool.end();
}

main().catch((err) => {
  console.error("[dcad-photos] FATAL:", err);
  process.exit(1);
});
