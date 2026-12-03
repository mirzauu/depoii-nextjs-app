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
    WHERE np.source_system ILIKE '%accela%'
    LIMIT 20
  `);
  console.log('Accela permits in DB:', JSON.stringify(r.rows, null, 2));

  const countAccela = await pool.query(`
    SELECT count(*)::int as cnt
    FROM warehouse.normalized_permits
    WHERE source_system ILIKE '%accela%'
  `);
  console.log('Total Accela permits in DB:', countAccela.rows[0].cnt);

  await pool.end();
}
run();
