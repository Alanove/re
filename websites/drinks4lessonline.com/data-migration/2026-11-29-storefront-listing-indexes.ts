import dotenv from 'dotenv';
import * as path from 'path';

const nodeEnv = process.env.NODE_ENV || 'development';
dotenv.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`) });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import mysql from 'mysql2/promise';
import { dbConfig } from '../src/config/database.config';

/**
 * Indexes that support storefront listing, wishlist, and guest cart lookups.
 * Skips names already created by 2026-01-28-performance-indexes.
 */
async function ensureIndex(
  connection: mysql.PoolConnection,
  name: string,
  sql: string
): Promise<void> {
  try {
    await connection.query(sql);
    console.log(`  ✓ Created index: ${name}`);
  } catch (error: any) {
    if (error.code === 'ER_DUP_KEYNAME') {
      console.log(`  ⚠️  Index ${name} already exists`);
    } else {
      throw error;
    }
  }
}

async function run(): Promise<void> {
  console.log('\nMigration: storefront listing indexes\n');
  const pool = mysql.createPool({
    ...dbConfig,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0
  });
  const connection = await pool.getConnection();
  try {
    await ensureIndex(
      connection,
      'idx_products_listing_status',
      `CREATE INDEX idx_products_listing_status ON products (is_active, status, created_at)`
    );
    await ensureIndex(
      connection,
      'idx_products_listing_featured',
      `CREATE INDEX idx_products_listing_featured ON products (is_active, status, is_featured)`
    );
    await ensureIndex(
      connection,
      'idx_products_listing_on_sale',
      `CREATE INDEX idx_products_listing_on_sale ON products (is_active, status, is_on_sale)`
    );
    await ensureIndex(
      connection,
      'idx_product_images_product_primary',
      `CREATE INDEX idx_product_images_product_primary ON product_images (product_id, is_primary, order_index, id)`
    );
    await ensureIndex(
      connection,
      'idx_wishlists_customer',
      `CREATE INDEX idx_wishlists_customer ON wishlists (customer_id)`
    );
    await ensureIndex(
      connection,
      'idx_wishlists_session',
      `CREATE INDEX idx_wishlists_session ON wishlists (session_id, customer_id)`
    );
    await ensureIndex(
      connection,
      'idx_shopping_carts_session',
      `CREATE INDEX idx_shopping_carts_session ON shopping_carts (session_id)`
    );
    console.log('\nDone.\n');
  } finally {
    connection.release();
    await pool.end();
  }
}

if (require.main === module) {
  run().then(
    () => process.exit(0),
    (error) => {
      console.error(error);
      process.exit(1);
    }
  );
}

export default run;
