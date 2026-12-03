import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const CACHE_DIR = path.join(process.cwd(), 'public', 'aerial_cache');

const TIMELINE_RELEASES = {
  '2021': '8432',
  '2022': '4905',
  '2023': '47963',
  '2024': '39767',
};

function latLonToTileFraction(lat, lon, zoom = 19) {
  const x = ((lon + 180) / 360) * Math.pow(2, zoom);
  const y =
    ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
    Math.pow(2, zoom);
  return {
    ix: Math.floor(x),
    iy: Math.floor(y),
    fx: x - Math.floor(x),
    fy: y - Math.floor(y),
  };
}

async function fetchTile(releaseId, z, y, x) {
  const url = `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${releaseId}/${z}/${y}/${x}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Depoii/1.0' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function renderPrecisionStitched(lat, lng, year, width = 800, height = 600) {
  const releaseId = TIMELINE_RELEASES[year];
  const zoom = 19;
  const { ix, iy, fx, fy } = latLonToTileFraction(lat, lng, zoom);

  const compositeList = [];
  const fetches = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const left = (dx + 1) * 256;
      const top = (dy + 1) * 256;
      fetches.push(
        fetchTile(releaseId, zoom, iy + dy, ix + dx)
          .then((buf) => compositeList.push({ input: buf, left, top }))
          .catch(() => {})
      );
    }
  }
  await Promise.all(fetches);

  const centerPixelX = Math.round(256 + fx * 256);
  const centerPixelY = Math.round(256 + fy * 256);
  const targetW = Math.min(width, 768);
  const targetH = Math.min(height, 768);
  let cropLeft = Math.max(0, Math.min(768 - targetW, centerPixelX - Math.floor(targetW / 2)));
  let cropTop = Math.max(0, Math.min(768 - targetH, centerPixelY - Math.floor(targetH / 2)));

  return sharp({
    create: { width: 768, height: 768, channels: 3, background: { r: 30, g: 30, b: 30 } },
  })
    .composite(compositeList)
    .extract({ left: cropLeft, top: cropTop, width: targetW, height: targetH })
    .resize(width, height, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .modulate({ brightness: 0.94, saturation: 1.1 })
    .linear(1.08, -10)
    .sharpen({ sigma: 0.85, m1: 1.0, m2: 1.8 })
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toBuffer();
}

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limitPerCity = limitArg ? parseInt(limitArg.split('=')[1], 10) : 100;

  const { rows } = await pool.query(`
    (
      SELECT DISTINCT ON (s.parcel_id)
        s.parcel_id AS id, p.city, p.latitude, p.longitude, s.exposure_score, p.building_sqft
      FROM warehouse.scored_parcel_leads s
      JOIN warehouse.parcels p ON s.parcel_id = p.id
      WHERE s.city = 'Fort Worth'
        AND s.lead_tier = 'HOT'
        AND s.aerial_snapshot_url IS NULL
        AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
      ORDER BY s.parcel_id, s.exposure_score DESC
      LIMIT $1
    )
    UNION ALL
    (
      SELECT DISTINCT ON (s.parcel_id)
        s.parcel_id AS id, p.city, p.latitude, p.longitude, s.exposure_score, p.building_sqft
      FROM warehouse.scored_parcel_leads s
      JOIN warehouse.parcels p ON s.parcel_id = p.id
      WHERE s.city = 'Irving'
        AND s.lead_tier = 'HOT'
        AND s.aerial_snapshot_url IS NULL
        AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
      ORDER BY s.parcel_id, s.exposure_score DESC
      LIMIT $1
    )
  `, [limitPerCity]);

  console.log(`Pre-caching 4-year aerials (2021-2024 + latest) for ${rows.length} HOT leads (${limitPerCity}/city)...`);

  let done = 0;
  let updatedIds = [];
  const CONCURRENCY = 6;

  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const chunk = rows.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (row) => {
        const parcelId = row.id;
        const lat = parseFloat(row.latitude);
        const lng = parseFloat(row.longitude);
        if (!lat || !lng) return;

        const outDir = path.join(CACHE_DIR, parcelId);
        await fs.mkdir(outDir, { recursive: true });

        for (const yr of ['2021', '2022', '2023', '2024']) {
          const targetFile = path.join(outDir, `hd_opt_${yr}.jpg`);
          try {
            const stat = await fs.stat(targetFile);
            if (stat.size > 20000) continue;
          } catch {}
          try {
            const buf = await renderPrecisionStitched(lat, lng, yr);
            await fs.writeFile(targetFile, buf);
          } catch {}
        }

        const latestFile = path.join(outDir, 'hd_latest.png');
        let hasLatest = false;
        try {
          const stat = await fs.stat(latestFile);
          if (stat.size >= 20000) hasLatest = true;
        } catch {}

        if (!hasLatest) {
          try {
            const delta = 0.0016;
            const esriUrl = `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${lng - delta},${lat - delta * 0.75},${lng + delta},${lat + delta * 0.75}&bboxSR=4326&size=800,600&f=image`;
            const res = await fetch(esriUrl, { headers: { 'User-Agent': 'Depoii/1.0' }, signal: AbortSignal.timeout(8000) });
            if (res.ok) {
              const buf = Buffer.from(await res.arrayBuffer());
              if (buf.length > 5000) {
                await fs.writeFile(latestFile, buf);
                hasLatest = true;
              }
            }
          } catch {}
        }

        if (hasLatest) updatedIds.push(parcelId);
        done++;
        if (done % 25 === 0 || done === rows.length) {
          console.log(`Progress: ${done}/${rows.length} (${updatedIds.length} with hd_latest.png)`);
        }
      })
    );
  }

  if (updatedIds.length > 0) {
    const upd = await pool.query(`
      UPDATE warehouse.scored_parcel_leads
      SET
        aerial_snapshot_url = '/aerial_cache/' || parcel_id || '/hd_latest.png',
        aerial_capture_date = '2024-01-01'
      WHERE parcel_id = ANY($1::text[])
        AND aerial_snapshot_url IS NULL
    `, [updatedIds]);
    console.log(`Updated aerial_snapshot_url on ${upd.rowCount} scored_parcel_leads rows.`);
  }

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
