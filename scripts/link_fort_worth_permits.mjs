import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require('dotenv').config();
const pg = require('pg');

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  // 1. Link unlinked Fort Worth permits by normalized street address
  const addrRes = await pool.query(`
    UPDATE warehouse.normalized_permits np
    SET parcel_id = p.id
    FROM warehouse.parcels p
    WHERE np.city ILIKE '%fort worth%'
      AND np.parcel_id IS NULL
      AND p.city = 'Fort Worth'
      AND UPPER(REGEXP_REPLACE(TRIM(SPLIT_PART(np.normalized_address, ',', 1)), '\s+', ' ', 'g')) = p.address
  `);
  console.log('Linked permits by street address:', addrRes.rowCount);

  // 2. Link remaining unlinked Fort Worth permits that have lat/lng via nearest parcel within ~50m
  const geoRes = await pool.query(`
    UPDATE warehouse.normalized_permits np
    SET parcel_id = nearest.parcel_id
    FROM (
      SELECT DISTINCT ON (np2.id)
        np2.id AS permit_id,
        p.id AS parcel_id
      FROM warehouse.normalized_permits np2
      JOIN warehouse.parcels p
        ON p.city = 'Fort Worth'
       AND p.geom_point IS NOT NULL
       AND ST_DWithin(
         p.geom_point::geography,
         ST_SetSRID(ST_MakePoint(np2.longitude, np2.latitude), 4326)::geography,
         50
       )
      WHERE np2.city ILIKE '%fort worth%'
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
  console.log('Linked permits by spatial proximity (<=50m):', geoRes.rowCount);

  // 3. Also normalize legacy 'TAD-PARCEL-xxxxxxxx' parcel_id links to actual warehouse.parcels.id where possible
  const legacyRes = await pool.query(`
    UPDATE warehouse.normalized_permits np
    SET parcel_id = p.id
    FROM warehouse.parcels p
    WHERE np.city ILIKE '%fort worth%'
      AND np.parcel_id LIKE 'TAD-PARCEL-%'
      AND p.city = 'Fort Worth'
      AND p.account_number = 'TAD:' || REPLACE(np.parcel_id, 'TAD-PARCEL-', '')
  `);
  console.log('Normalized legacy TAD-PARCEL-* links to parcel UUIDs:', legacyRes.rowCount);

  // 4. Update last_reroof_date, last_reroof_permit_no, roof_age_years on Fort Worth parcels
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
      WHERE np.city ILIKE '%fort worth%'
        AND np.parcel_id IS NOT NULL
        AND np.issue_date IS NOT NULL
        AND (np.is_pure_reroof = true OR np.permit_scope = 'COMMERCIAL_REROOF')
      ORDER BY np.parcel_id, np.issue_date DESC
    ) sub
    WHERE p.id = sub.parcel_id
      AND p.city = 'Fort Worth'
  `);
  console.log('Updated reroof history on Fort Worth parcels:', reroofRes.rowCount);

  // 5. Update last_hvac_date, last_hvac_permit_no, hvac_age_years on Fort Worth parcels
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
      WHERE np.city ILIKE '%fort worth%'
        AND np.parcel_id IS NOT NULL
        AND np.issue_date IS NOT NULL
        AND np.trade_category = 'hvac'
      ORDER BY np.parcel_id, np.issue_date DESC
    ) sub
    WHERE p.id = sub.parcel_id
      AND p.city = 'Fort Worth'
  `);
  console.log('Updated HVAC history on Fort Worth parcels:', hvacRes.rowCount);

  // 6. Final summary
  const summary = await pool.query(`
    SELECT
      COUNT(*)::int AS total_fw_permits,
      COUNT(parcel_id)::int AS linked_permits
    FROM warehouse.normalized_permits
    WHERE city ILIKE '%fort worth%'
  `);
  console.table(summary.rows);

  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
