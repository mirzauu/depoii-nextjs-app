import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function run() {
  const r = await pool.query(`
    SELECT np.parcel_id, p.address, np.raw_permit_number, np.source_system, np.source_url
    FROM warehouse.normalized_permits np
    JOIN warehouse.parcels p ON p.id = np.parcel_id
    WHERE np.source_url IS NOT NULL OR np.raw_permit_number IS NOT NULL
    LIMIT 25
  `);
  console.log('Sample rows:', JSON.stringify(r.rows, null, 2));
  
  const sources = await pool.query(`
    SELECT source_system, count(*)::int as cnt
    FROM warehouse.normalized_permits
    GROUP BY source_system
  `);
  console.log('Sources:', sources.rows);

  const urlSamples = await pool.query(`
    SELECT source_url, count(*)::int as cnt
    FROM warehouse.normalized_permits
    WHERE source_url IS NOT NULL
    GROUP BY source_url
    LIMIT 10
  `);
  console.log('URL samples:', urlSamples.rows);

  await pool.end();
}
run();
