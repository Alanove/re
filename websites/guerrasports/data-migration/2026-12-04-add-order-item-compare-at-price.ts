import dotenv from 'dotenv';
import * as path from 'path';

const nodeEnv = process.env.NODE_ENV || 'development';
dotenv.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`) });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import mysql from 'mysql2/promise';
import { dbConfig } from '../src/config/database.config';

/**
 * order_items.compare_at_price: original (regular) unit price at the time of purchase.
 * NULL when the line was not discounted, and for orders placed before this column existed.
 */
async function run(): Promise<void> {
  const pool = mysql.createPool({
    ...dbConfig,
    waitForConnections: true,
    connectionLimit: 2,
    queueLimit: 0
  });
  const conn = await pool.getConnection();
  try {
    console.log('\n🔄 Migration: order_items.compare_at_price\n');
    const [cols] = await conn.query<any[]>(
      `SHOW COLUMNS FROM order_items WHERE Field = ?`,
      ['compare_at_price']
    );
    if (cols.length > 0) {
      console.log('  ⚠️  order_items.compare_at_price already exists — skip');
    } else {
      await conn.query(
        `ALTER TABLE order_items ADD COLUMN compare_at_price DECIMAL(10,2) NULL COMMENT 'Original unit price when the line was discounted' AFTER unit_price`
      );
      console.log('  ✓ Added order_items.compare_at_price (NULL for existing orders)');
    }
    console.log('\n✅ Done.\n');
  } finally {
    conn.release();
    await pool.end();
  }
}

if (require.main === module) {
  run().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    }
  );
}

export default run;
