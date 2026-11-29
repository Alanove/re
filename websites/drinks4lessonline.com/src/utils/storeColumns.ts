import { db } from '../config/database';
import { HomePageSectionService } from '../../admin/services/homePageSectionService';

let ready: Promise<void> | null = null;

/** Adds the columns and auxiliary tables this storefront writes. Safe to call more than once. */
export function ensureStoreColumns(): Promise<void> {
  if (!ready) {
    ready = apply().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

async function apply(): Promise<void> {
  const alters: Array<[string, string, string]> = [
    ['users', 'date_of_birth', 'DATE NULL'],
    ['users', 'newsletter_opt_in', 'TINYINT(1) NOT NULL DEFAULT 0'],
    ['products', 'country_of_origin', 'VARCHAR(255) NULL'],
    ['products', 'fabrication_type', 'VARCHAR(255) NULL'],
    ['products', 'volume_tiers', 'JSON NULL'],
    ['products', 'tags', 'JSON NULL'],
    ['orders', 'gift_wrap_fee', 'DECIMAL(10,2) NOT NULL DEFAULT 0'],
    ['orders', 'gift_message', 'VARCHAR(300) NULL'],
    ['orders', 'volume_discount_amount', 'DECIMAL(10,2) NOT NULL DEFAULT 0']
  ];
  for (const [table, column, definition] of alters) {
    const [cols] = await db.query<any[]>(`SHOW COLUMNS FROM ${table} WHERE Field = ?`, [column]);
    if (cols.length === 0) {
      await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
  await db.query(`
    CREATE TABLE IF NOT EXISTS order_reviews (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      customer_id INT NOT NULL,
      rating TINYINT NOT NULL,
      message TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_order_review (order_id)
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS page_tags (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      slug VARCHAR(100) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS page_tag_relationships (
      id INT AUTO_INCREMENT PRIMARY KEY,
      page_id INT NOT NULL,
      tag_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_page_tag (page_id, tag_id),
      INDEX idx_ptr_page (page_id),
      INDEX idx_ptr_tag (tag_id)
    )
  `);
  await HomePageSectionService.getInstance().ensureTable();
}
