import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const res = await pool.query(`
    SELECT p.id, p.address, p.source_links->>'dcad' as dcad, p.source_links->>'accela' as accela
    FROM warehouse.parcels p
    WHERE p.source_links ? 'accela'
  `);
  console.log('Parcels with BOTH verified links:');
  console.log(JSON.stringify(res.rows, null, 2));
  await pool.end();
}
run();
