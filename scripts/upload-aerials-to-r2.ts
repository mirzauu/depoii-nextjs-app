import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { Pool } from "pg";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

sharp.cache(false);
sharp.concurrency(2);

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {
    // .env may not exist if vars are already in environment
  }
}

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const PASSTHROUGH_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

interface UploadItem {
  localPath: string;
  ext: string;
  key: string;
  size: number;
  contentType: string;
  convertToWebp: boolean;
}

async function collectFiles(baseDir: string, keyPrefix: string, out: UploadItem[]): Promise<void> {
  try {
    await stat(baseDir);
  } catch {
    return;
  }

  const stack: Array<{ dir: string; rel: string }> = [{ dir: baseDir, rel: "" }];
  while (stack.length > 0) {
    const current = stack.pop()!;
    const items = await readdir(current.dir, { withFileTypes: true });
    for (const item of items) {
      const fullPath = path.join(current.dir, item.name);
      const relPath = current.rel ? `${current.rel}/${item.name}` : item.name;
      if (item.isDirectory()) {
        stack.push({ dir: fullPath, rel: relPath });
      } else if (item.isFile()) {
        const ext = path.extname(item.name).toLowerCase();
        const isConvertibleImage = ext === ".jpg" || ext === ".jpeg" || ext === ".png";
        const passthroughMime = PASSTHROUGH_MIME[ext];
        if (!isConvertibleImage && !passthroughMime) continue;

        const info = await stat(fullPath);
        const targetRel = isConvertibleImage ? relPath.replace(/\.(jpe?g|png)$/i, ".webp") : relPath;
        out.push({
          localPath: fullPath,
          ext,
          key: `${keyPrefix}/${targetRel.replace(/\\/g, "/")}`,
          size: info.size,
          contentType: isConvertibleImage ? "image/webp" : passthroughMime,
          convertToWebp: isConvertibleImage,
        });
      }
    }
  }
}

async function toUploadBuffer(item: UploadItem): Promise<Buffer> {
  const raw = await readFile(item.localPath);
  if (!item.convertToWebp) return raw;

  if (item.ext === ".png") {
    return sharp(raw).webp({ nearLossless: true, quality: 92, effort: 4 }).toBuffer();
  }
  return sharp(raw).webp({ quality: 92, effort: 4 }).toBuffer();
}

async function updateParcelPhotosDb(): Promise<number> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return 0;
  const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false } });
  try {
    const res = await pool.query(`
      UPDATE warehouse.parcel_photos
      SET
        storage_bucket = 'r2',
        storage_path = 'property-photos/' || regexp_replace(ltrim(replace(storage_path, '\\', '/'), '/'), '\\.(jpe?g|png)$', '.webp', 'i'),
        content_type = 'image/webp'
      WHERE storage_bucket = 'local'
        AND storage_path IS NOT NULL
        AND storage_path <> ''
    `);
    return res.rowCount ?? 0;
  } finally {
    await pool.end();
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const includePhotos = !args.has("--no-photos");
  const skipExisting = !args.has("--overwrite");
  const updateDb = args.has("--update-db");
  const dryRun = args.has("--dry-run");
  const concurrency = Number(process.env.R2_UPLOAD_CONCURRENCY || 8);

  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const endpoint =
    process.env.R2_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  if (!bucket || !accessKeyId || !secretAccessKey || !endpoint) {
    console.error("Missing R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, or R2_ENDPOINT/R2_ACCOUNT_ID in environment.");
    process.exit(1);
  }

  const items: UploadItem[] = [];
  const cwd = process.cwd();
  await collectFiles(path.join(cwd, "public", "aerial_cache"), "aerial-cache", items);
  await collectFiles(process.env.DEPOII_THUMBNAIL_DIR || path.join(cwd, "Roofx", "thumbnails"), "thumbnails", items);
  if (includePhotos) {
    await collectFiles(process.env.DCAD_PHOTO_LOCAL_DIR || path.join(cwd, "Roofx", "property-photos"), "property-photos", items);
  }

  const totalRawBytes = items.reduce((sum, i) => sum + i.size, 0);
  console.log(`Found ${items.length} files (${(totalRawBytes / 1024 ** 3).toFixed(3)} GiB source) -> WebP upload to bucket "${bucket}".`);
  if (dryRun) return;

  const client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });

  let cursor = 0;
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  let uploadedBytes = 0;

  async function uploadWithRetry(item: UploadItem, attempts = 3): Promise<{ status: "uploaded" | "skipped"; bytes: number }> {
    if (skipExisting) {
      try {
        const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: item.key }));
        if ((head.ContentLength ?? 0) > 0) {
          return { status: "skipped", bytes: 0 };
        }
      } catch {
        // Object does not exist yet
      }
    }

    const body = await toUploadBuffer(item);
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: item.key,
            Body: body,
            ContentType: item.contentType,
            CacheControl: "public, max-age=604800, stale-while-revalidate=86400",
          })
        );
        return { status: "uploaded", bytes: body.byteLength };
      } catch (err) {
        if (attempt === attempts) throw err;
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
    return { status: "uploaded", bytes: body.byteLength };
  }

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      const item = items[idx];
      try {
        const res = await uploadWithRetry(item);
        if (res.status === "skipped") {
          skipped++;
        } else {
          uploaded++;
          uploadedBytes += res.bytes;
        }
      } catch (err) {
        failed++;
        console.error(`Failed: ${item.key}`, err instanceof Error ? err.message : err);
      }
      const done = uploaded + skipped + failed;
      if (done % 250 === 0 || done === items.length) {
        console.log(
          `Progress: ${done}/${items.length} | uploaded=${uploaded} (${(uploadedBytes / 1024 ** 2).toFixed(1)} MiB WebP) | skipped=${skipped} | failed=${failed}`
        );
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`Upload complete. uploaded=${uploaded}, skipped=${skipped}, failed=${failed}, webpBytes=${uploadedBytes}`);

  if (updateDb && failed === 0) {
    const updatedRows = await updateParcelPhotosDb();
    console.log(`Updated ${updatedRows} warehouse.parcel_photos rows to storage_bucket='r2' (image/webp).`);
  }

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
