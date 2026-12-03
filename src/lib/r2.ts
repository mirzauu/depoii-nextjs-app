import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

let cachedClient: S3Client | null = null;

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const endpoint =
    process.env.R2_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  return { accountId, bucket, accessKeyId, secretAccessKey, endpoint };
}

/** Returns true when Cloudflare R2 S3 credentials and bucket name are configured. */
export function isR2Configured(): boolean {
  const { bucket, accessKeyId, secretAccessKey, endpoint } = getR2Config();
  return Boolean(bucket && accessKeyId && secretAccessKey && endpoint);
}

/** Returns the configured R2 bucket name, or empty string if unconfigured. */
export function getR2BucketName(): string {
  return getR2Config().bucket;
}

/** Returns a singleton S3Client configured for Cloudflare R2, or null if unconfigured. */
export function getR2Client(): S3Client | null {
  if (!isR2Configured()) return null;
  if (cachedClient) return cachedClient;

  const { accessKeyId, secretAccessKey, endpoint } = getR2Config();
  cachedClient = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return cachedClient;
}

/** Fetches an object from R2 by key. Returns null on NotFound or error. */
export async function getR2Object(
  key: string,
  bucketOverride?: string
): Promise<{ body: Uint8Array; contentType: string; contentLength: number } | null> {
  const client = getR2Client();
  const bucket = bucketOverride || getR2BucketName();
  if (!client || !bucket) return null;

  try {
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) return null;
    const body = await res.Body.transformToByteArray();
    return {
      body,
      contentType: res.ContentType || "application/octet-stream",
      contentLength: res.ContentLength ?? body.byteLength,
    };
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number }; name?: string })?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status !== 404 && name !== "NoSuchKey" && name !== "NotFound") {
      console.warn(`[r2] getR2Object failed for ${key}:`, err);
    }
    return null;
  }
}

/** Checks if an object exists in R2 without downloading its body. */
export async function headR2Object(
  key: string,
  bucketOverride?: string
): Promise<{ contentLength: number; contentType: string } | null> {
  const client = getR2Client();
  const bucket = bucketOverride || getR2BucketName();
  if (!client || !bucket) return null;

  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return {
      contentLength: res.ContentLength ?? 0,
      contentType: res.ContentType || "application/octet-stream",
    };
  } catch {
    return null;
  }
}

/** Uploads an object to R2. Swallows errors with a warning so callers can fall back gracefully. */
export async function putR2Object(
  key: string,
  body: Buffer | Uint8Array | string,
  contentType: string,
  cacheControl = "public, max-age=604800, stale-while-revalidate=86400",
  bucketOverride?: string
): Promise<boolean> {
  const client = getR2Client();
  const bucket = bucketOverride || getR2BucketName();
  if (!client || !bucket) return false;

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: cacheControl,
      })
    );
    return true;
  } catch (err) {
    console.warn(`[r2] putR2Object failed for ${key}:`, err);
    return false;
  }
}
