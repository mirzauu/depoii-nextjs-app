import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config();
const pg = require('pg');

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function haversineMiles(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function main() {
  // 1. Backfill geom_point on Irving parcels
  const geomBackfill = await pool.query(`
    UPDATE warehouse.parcels
    SET geom_point = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
    WHERE city ILIKE '%irving%'
      AND geom_point IS NULL
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL
  `);
  console.log('Backfilled geom_point on Irving parcels:', geomBackfill.rowCount);

  // 2. Link unlinked Irving permits by normalized street address
  const addrRes = await pool.query(`
    UPDATE warehouse.normalized_permits np
    SET parcel_id = p.id
    FROM warehouse.parcels p
    WHERE np.city ILIKE '%irving%'
      AND np.parcel_id IS NULL
      AND p.city ILIKE '%irving%'
      AND UPPER(REGEXP_REPLACE(TRIM(SPLIT_PART(np.normalized_address, ',', 1)), '\s+', ' ', 'g')) = UPPER(REGEXP_REPLACE(TRIM(p.address), '\s+', ' ', 'g'))
  `);
  console.log('Linked Irving permits by street address:', addrRes.rowCount);

  // 3. Link remaining unlinked Irving permits by spatial proximity (<=50m)
  const geoRes = await pool.query(`
    UPDATE warehouse.normalized_permits np
    SET parcel_id = nearest.parcel_id
    FROM (
      SELECT DISTINCT ON (np2.id)
        np2.id AS permit_id,
        p.id AS parcel_id
      FROM warehouse.normalized_permits np2
      JOIN warehouse.parcels p
        ON p.city ILIKE '%irving%'
       AND p.geom_point IS NOT NULL
       AND ST_DWithin(
         p.geom_point::geography,
         ST_SetSRID(ST_MakePoint(np2.longitude, np2.latitude), 4326)::geography,
         50
       )
      WHERE np2.city ILIKE '%irving%'
        AND np2.parcel_id IS NULL
        AND np2.latitude IS NOT NULL
        AND np2.longitude IS NOT NULL
      ORDER BY np2.id, ST_Distance(
        p.geom_point::geography,
        ST_SetSRID(ST_MakePoint(np2.longitude, np2.latitude), 4326)::geography
      )
    ) nearest
    WHERE np.id = nearest.permit_id
  `);
  console.log('Linked Irving permits by spatial proximity (<=50m):', geoRes.rowCount);

  // 4. Refresh reroof history on Irving parcels
  const reroofRes = await pool.query(`
    UPDATE warehouse.parcels p
    SET
      last_reroof_date = sub.issue_date::date::text,
      last_reroof_permit_no = sub.raw_permit_number,
      roof_age_years = GREATEST(0, EXTRACT(YEAR FROM AGE(CURRENT_DATE, sub.issue_date))::int),
      roof_age_basis = 'reroof_permit'
    FROM (
      SELECT DISTINCT ON (np.parcel_id)
        np.parcel_id,
        np.issue_date,
        np.raw_permit_number
      FROM warehouse.normalized_permits np
      WHERE np.city ILIKE '%irving%'
        AND np.parcel_id IS NOT NULL
        AND np.issue_date IS NOT NULL
        AND (np.is_pure_reroof = true OR np.permit_scope = 'COMMERCIAL_REROOF')
      ORDER BY np.parcel_id, np.issue_date DESC
    ) sub
    WHERE p.id = sub.parcel_id
      AND p.city ILIKE '%irving%'
  `);
  console.log('Updated reroof history on Irving parcels:', reroofRes.rowCount);

  // 5. Refresh HVAC history on Irving parcels
  const hvacRes = await pool.query(`
    UPDATE warehouse.parcels p
    SET
      last_hvac_date = sub.issue_date::date,
      last_hvac_permit_no = sub.raw_permit_number,
      hvac_age_years = GREATEST(0, EXTRACT(YEAR FROM AGE(CURRENT_DATE, sub.issue_date))::int)
    FROM (
      SELECT DISTINCT ON (np.parcel_id)
        np.parcel_id,
        np.issue_date,
        np.raw_permit_number
      FROM warehouse.normalized_permits np
      WHERE np.city ILIKE '%irving%'
        AND np.parcel_id IS NOT NULL
        AND np.issue_date IS NOT NULL
        AND np.trade_category = 'hvac'
      ORDER BY np.parcel_id, np.issue_date DESC
    ) sub
    WHERE p.id = sub.parcel_id
      AND p.city ILIKE '%irving%'
  `);
  console.log('Updated HVAC history on Irving parcels:', hvacRes.rowCount);

  // 6. Score unscored Irving commercial parcels against storm_swaths & hail_reports
  const swRes = await pool.query(`
    SELECT id, storm_name, event_date, max_hail_inches, properties->'polygon' AS poly
    FROM warehouse.storm_swaths
    WHERE properties ? 'polygon'
  `);

  const irvSwaths = [];
  for (const s of swRes.rows) {
    const ring = s.poly;
    if (!Array.isArray(ring) || ring.length < 4) continue;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX >= -97.08 && minX <= -96.88 && maxY >= 32.77 && minY <= 32.98) {
      irvSwaths.push({ ...s, ring, minX, maxX, minY, maxY });
    }
  }
  console.log(`Loaded ${irvSwaths.length} storm swaths overlapping Irving bbox.`);

  const hrRes = await pool.query(`
    SELECT lat, lng, inches, city
    FROM warehouse.hail_reports
    WHERE lat BETWEEN 32.5 AND 33.2 AND lng BETWEEN -97.3 AND -96.6
  `);
  console.log(`Loaded ${hrRes.rows.length} DFW hail reports.`);

  const pRes = await pool.query(`
    SELECT p.id, p.address, p.city, p.state, p.zip_code, p.owner_name, p.property_type,
           p.building_sqft, p.year_built, p.total_valuation, p.roof_age_years,
           p.roof_age_basis, p.last_reroof_date, p.latitude, p.longitude
    FROM warehouse.parcels p
    WHERE p.city ILIKE '%irving%'
      AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
      AND (p.building_sqft >= 5000 OR p.improvement_valuation > 0)
      AND NOT EXISTS (
        SELECT 1 FROM warehouse.scored_parcel_leads s WHERE s.parcel_id = p.id
      )
  `);
  console.log(`Loaded ${pRes.rows.length} unscored Irving commercial parcels.`);

  const toInsert = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const p of pRes.rows) {
    let bestSwath = null;
    for (const sw of irvSwaths) {
      if (p.longitude < sw.minX || p.longitude > sw.maxX || p.latitude < sw.minY || p.latitude > sw.maxY) continue;
      if (pointInRing(p.longitude, p.latitude, sw.ring)) {
        if (!bestSwath || (sw.max_hail_inches || 0) > (bestSwath.max_hail_inches || 0)) {
          bestSwath = sw;
        }
      }
    }
    if (!bestSwath) continue;

    let nearestHail = null;
    let bestHailScore = -1;
    for (const hr of hrRes.rows) {
      const dist = haversineMiles(p.latitude, p.longitude, hr.lat, hr.lng);
      if (dist <= 10) {
        const rank = (hr.inches || 0) * 100 - dist;
        if (rank > bestHailScore) {
          bestHailScore = rank;
          nearestHail = { ...hr, dist: Number(dist.toFixed(2)) };
        }
      }
    }

    const hailIn = nearestHail?.inches ?? bestSwath.max_hail_inches ?? 0;
    const roofAge = p.roof_age_years ?? 20;
    const sqft = Number(p.building_sqft || 5000);

    const hailPts = hailIn >= 2.0 ? 40 : hailIn >= 1.5 ? 30 : 20;
    const agePts = roofAge >= 20 ? 35 : roofAge >= 12 ? 25 : 10;
    const sizePts = sqft >= 50000 ? 25 : sqft >= 15000 ? 18 : 10;
    const exposureScore = Math.min(100, Math.max(20, hailPts + agePts + sizePts));

    const leadTier = (hailIn >= 1.75 && roofAge >= 15 && !p.last_reroof_date)
      ? 'HOT'
      : hailIn >= 1.25 ? 'WARM' : 'MONITOR';

    toInsert.push([
      p.id, p.address, p.city, p.state, p.zip_code || '', p.owner_name, p.property_type,
      sqft, p.year_built || 1990, p.total_valuation,
      bestSwath.id, bestSwath.storm_name, bestSwath.event_date, hailIn,
      exposureScore, leadTier,
      Math.round(sqft * 8.5), Math.round(sqft * 14.0), Math.round(sqft * 11.25),
      nearestHail?.dist ?? null, nearestHail?.inches ?? null, nearestHail?.city ?? null,
      p.last_reroof_date ? 'Reroof Permit Found' : 'No Recent Reroof',
      roofAge, p.roof_age_basis || 'year_built',
      false, false, 'DCAD_SWATH', today
    ]);
  }

  console.log(`Matched ${toInsert.length} Irving parcels inside storm swaths. Inserting...`);

  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += 500) {
    const chunk = toInsert.slice(i, i + 500);
    const placeholders = [];
    const vals = [];
    let idx = 1;
    for (const row of chunk) {
      const ps = row.map(() => `$${idx++}`);
      placeholders.push(`(${ps.join(', ')})`);
      vals.push(...row);
    }
    const insRes = await pool.query(`
      INSERT INTO warehouse.scored_parcel_leads (
        parcel_id, address, city, state, zip_code, owner_name, property_type,
        building_sqft, year_built, cad_total_valuation,
        storm_id, storm_name, event_date, max_hail_inches,
        exposure_score, lead_tier,
        estimated_replacement_low, estimated_replacement_high, estimated_replacement_mid,
        nearest_hail_distance_mi, nearest_hail_size_in, nearest_hail_location,
        muni_permit_status, roof_age_years, roof_age_basis,
        is_mock, outbound_ready, data_provenance, provenance_date
      ) VALUES ${placeholders.join(',\n')}
    `, vals);
    inserted += insRes.rowCount || 0;
  }

  console.log(`Inserted ${inserted} new Irving scored parcel leads.`);

  const totals = await pool.query(`
    SELECT lead_tier, COUNT(*)::int AS cnt
    FROM warehouse.scored_parcel_leads
    WHERE city ILIKE '%irving%'
    GROUP BY lead_tier
    ORDER BY cnt DESC
  `);
  console.table(totals.rows);

  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
