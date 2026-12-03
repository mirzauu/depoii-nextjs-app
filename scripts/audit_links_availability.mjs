import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/depoii',
});

async function check() {
  try {
    const accelaCount = await pool.query("SELECT count(*)::int as cnt FROM warehouse.parcels WHERE source_links ? 'accela'");
    const dcadCount = await pool.query("SELECT count(*)::int as cnt FROM warehouse.parcels WHERE source_links ? 'dcad'");
    const totalDallas = await pool.query("SELECT count(*)::int as cnt FROM warehouse.parcels WHERE county = 'Dallas' AND id NOT LIKE 'MOCK-%'");
    
    const sampleDcad = await pool.query("SELECT id, address, source_links->>'dcad' as dcad_url FROM warehouse.parcels WHERE source_links ? 'dcad' LIMIT 3");
    const sampleAccela = await pool.query("SELECT id, address, source_links->>'accela' as accela_url FROM warehouse.parcels WHERE source_links ? 'accela' LIMIT 3");

    console.log(JSON.stringify({
      totalDallasParcels: totalDallas.rows[0].cnt,
      dcadLinksAvailable: dcadCount.rows[0].cnt,
      accelaLinksAvailable: accelaCount.rows[0].cnt,
      sampleDcad: sampleDcad.rows,
      sampleAccela: sampleAccela.rows
    }, null, 2));
  } catch (err) {
    console.error('Error querying database:', err);
  } finally {
    await pool.end();
  }
}

check();
