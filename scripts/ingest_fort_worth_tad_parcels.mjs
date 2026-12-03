import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
require('dotenv').config();
const pg = require('pg');

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BASE_URL = 'https://mapit.tarrantcounty.com/arcgis/rest/services/Dynamic/TADParcels/MapServer/0/query';
const OUT_FIELDS = [
  'OBJECTID', 'ACCOUNT', 'TAXPIN', 'SITUS_ADDR', 'CITY', 'ZIPCODE', 'STATE',
  'OWNER_NAME', 'OWNER_ADDR', 'OWNER_CITY', 'OWNER_ZIP',
  'YEAR_BUILT', 'LIVING_ARE', 'LAND_SQFT', 'LAND_VALUE', 'IMPR_VALUE', 'TOTAL_VALU',
  'DESCR', 'PARCELTYPE'
].join(',');

function cleanStr(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim().replace(/\s+/g, ' ').toUpperCase();
  return s.length ? s : null;
}

function parseOwnerCityState(rawCity) {
  const s = cleanStr(rawCity);
  if (!s) return { ownerCity: null, ownerState: null };
  const m = s.match(/^(.*?),\s*([A-Z]{2})$/);
  if (m) {
    return { ownerCity: cleanStr(m[1]), ownerState: m[2] };
  }
  return { ownerCity: s, ownerState: null };
}

function centroidFromRings(rings) {
  if (!rings || !rings.length || !rings[0].length) return { lat: null, lng: null };
  const pts = rings[0];
  let sumX = 0, sumY = 0;
  for (const [x, y] of pts) {
    sumX += x;
    sumY += y;
  }
  return {
    lng: Number((sumX / pts.length).toFixed(6)),
    lat: Number((sumY / pts.length).toFixed(6)),
  };
}

async function fetchBatch(lastObjectId) {
  const where = `UPPER(CITY) LIKE '%FORT WORTH%' AND (LIVING_ARE >= 5000 OR (IMPR_VALUE > 0 AND (LIVING_ARE IS NULL OR LIVING_ARE = 0))) AND OBJECTID > ${lastObjectId}`;
  const params = new URLSearchParams({
    where,
    outFields: OUT_FIELDS,
    returnGeometry: 'true',
    outSR: '4326',
    orderByFields: 'OBJECTID ASC',
    resultRecordCount: '5000',
    f: 'json',
  });
  const res = await fetch(`${BASE_URL}?${params}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function upsertBatch(features, existingAccounts) {
  if (!features.length) return 0;
  const values = [];
  const placeholders = [];
  let idx = 1;
  const nowYear = new Date().getFullYear();

  for (const f of features) {
    const a = f.attributes;
    if (!a.ACCOUNT || !a.SITUS_ADDR) continue;
    const acct = `TAD:${String(a.ACCOUNT).trim()}`;
    if (existingAccounts.has(acct)) continue;
    existingAccounts.add(acct);

    const addr = cleanStr(a.SITUS_ADDR);
    if (!addr) continue;
    const { lat, lng } = centroidFromRings(f.geometry?.rings);
    const { ownerCity, ownerState } = parseOwnerCityState(a.OWNER_CITY);
    const yearBuilt = a.YEAR_BUILT && a.YEAR_BUILT > 1800 && a.YEAR_BUILT <= nowYear ? a.YEAR_BUILT : null;
    const roofAge = yearBuilt ? nowYear - yearBuilt : null;
    const bldgSqft = a.LIVING_ARE && a.LIVING_ARE > 0 ? Math.round(a.LIVING_ARE) : null;
    const landSqft = a.LAND_SQFT && a.LAND_SQFT > 0 ? Math.round(a.LAND_SQFT) : null;
    const totalVal = a.TOTAL_VALU && a.TOTAL_VALU > 0 ? Math.round(a.TOTAL_VALU) : null;
    const imprVal = a.IMPR_VALUE && a.IMPR_VALUE > 0 ? Math.round(a.IMPR_VALUE) : null;
    const zip = cleanStr(a.ZIPCODE)?.slice(0, 10) || null;
    const ownerZip = cleanStr(a.OWNER_ZIP)?.slice(0, 10) || null;
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);

    const pId = idx++, pAcct = idx++, pAddr = idx++, pZip = idx++, pBldg = idx++, pLand = idx++, pYb = idx++;
    const pOwnName = idx++, pOwnAddr = idx++, pOwnCity = idx++, pOwnState = idx++, pOwnZip = idx++;
    const pTotVal = idx++, pImprVal = idx++, pLat = idx++, pLng = idx++;
    const pRoofAge = idx++, pRoofBasis = idx++, pProvDate = idx++, pSqftSrc = idx++, pYbSrc = idx++, pEnriched = idx++;

    placeholders.push(`($${pId}, $${pAcct}, 'tx_tarrant', 'Fort Worth', $${pAddr}, 'Fort Worth', 'Tarrant', 'TX', $${pZip}, $${pBldg}, $${pLand}, $${pYb}, $${pOwnName}, $${pOwnAddr}, $${pOwnCity}, $${pOwnState}, $${pOwnZip}, $${pTotVal}, $${pImprVal}, $${pLat}, $${pLng}, CASE WHEN $${pLat}::double precision IS NOT NULL AND $${pLng}::double precision IS NOT NULL THEN ST_SetSRID(ST_MakePoint($${pLng}::double precision, $${pLat}::double precision), 4326) ELSE NULL END, 'Tarrant Appraisal District (TAD)', false, true, $${pRoofAge}, $${pRoofBasis}, 'TAD_ARCGIS', $${pProvDate}, $${pSqftSrc}, $${pYbSrc}, $${pEnriched})`);
    values.push(
      crypto.randomUUID(),
      acct,
      addr,
      zip,
      bldgSqft,
      landSqft,
      yearBuilt,
      cleanStr(a.OWNER_NAME) || 'UNKNOWN',
      cleanStr(a.OWNER_ADDR),
      ownerCity,
      ownerState,
      ownerZip,
      totalVal,
      imprVal,
      lat,
      lng,
      roofAge,
      roofAge !== null ? 'year_built' : null,
      todayDate,
      bldgSqft !== null ? 'tad_arcgis' : null,
      yearBuilt !== null ? 'tad_arcgis' : null,
      nowIso,
    );
  }

  if (!placeholders.length) return 0;

  const sql = `
    INSERT INTO warehouse.parcels (
      id, account_number, jurisdiction_id, jurisdiction, address, city, county, state, zip_code,
      building_sqft, land_sqft, year_built, owner_name, owner_address, owner_city, owner_state, owner_zip,
      total_valuation, improvement_valuation, latitude, longitude, geom_point,
      data_source, is_mock, is_live, roof_age_years, roof_age_basis,
      data_provenance, provenance_date, building_sqft_source, year_built_source, enriched_at
    )
    VALUES ${placeholders.join(',\n')}
  `;
  const res = await pool.query(sql, values);
  return res.rowCount || 0;
}

async function main() {
  const existingRes = await pool.query(`SELECT account_number FROM warehouse.parcels WHERE account_number LIKE 'TAD:%'`);
  const existingAccounts = new Set(existingRes.rows.map(r => r.account_number));
  console.log(`Loaded ${existingAccounts.size} existing TAD accounts.`);

  let lastId = 0;
  let totalFetched = 0;
  let totalInserted = 0;
  let batchNum = 0;

  while (true) {
    const data = await fetchBatch(lastId);
    const features = data.features || [];
    if (!features.length) break;

    batchNum++;
    lastId = features[features.length - 1].attributes.OBJECTID;
    totalFetched += features.length;

    // Insert in chunks of 500 to stay well under Postgres parameter limits
    for (let i = 0; i < features.length; i += 500) {
      const chunk = features.slice(i, i + 500);
      totalInserted += await upsertBatch(chunk, existingAccounts);
    }

    console.log(`Batch ${batchNum}: fetched=${features.length}, totalFetched=${totalFetched}, totalInserted=${totalInserted}, lastObjectId=${lastId}`);
    if (features.length < 5000) break;
  }

  console.log(`\nDONE. Total fetched: ${totalFetched}, Total inserted: ${totalInserted}`);
  await pool.end();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
