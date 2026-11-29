"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path = __importStar(require("path"));
const nodeEnv = process.env.NODE_ENV || 'development';
dotenv_1.default.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`) });
dotenv_1.default.config({ path: path.resolve(process.cwd(), '.env') });
const promise_1 = __importDefault(require("mysql2/promise"));
const database_config_1 = require("../src/config/database.config");
async function ensureIndex(connection, name, sql) {
    try {
        await connection.query(sql);
        console.log(`  ✓ Created index: ${name}`);
    }
    catch (error) {
        if (error.code === 'ER_DUP_KEYNAME') {
            console.log(`  ⚠️  Index ${name} already exists`);
        }
        else {
            throw error;
        }
    }
}
async function run() {
    console.log('\nMigration: storefront listing indexes\n');
    const pool = promise_1.default.createPool({
        ...database_config_1.dbConfig,
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 0
    });
    const connection = await pool.getConnection();
    try {
        await ensureIndex(connection, 'idx_products_listing_status', `CREATE INDEX idx_products_listing_status ON products (is_active, status, created_at)`);
        await ensureIndex(connection, 'idx_products_listing_featured', `CREATE INDEX idx_products_listing_featured ON products (is_active, status, is_featured)`);
        await ensureIndex(connection, 'idx_products_listing_on_sale', `CREATE INDEX idx_products_listing_on_sale ON products (is_active, status, is_on_sale)`);
        await ensureIndex(connection, 'idx_product_images_product_primary', `CREATE INDEX idx_product_images_product_primary ON product_images (product_id, is_primary, order_index, id)`);
        await ensureIndex(connection, 'idx_wishlists_customer', `CREATE INDEX idx_wishlists_customer ON wishlists (customer_id)`);
        await ensureIndex(connection, 'idx_wishlists_session', `CREATE INDEX idx_wishlists_session ON wishlists (session_id, customer_id)`);
        await ensureIndex(connection, 'idx_shopping_carts_session', `CREATE INDEX idx_shopping_carts_session ON shopping_carts (session_id)`);
        console.log('\nDone.\n');
    }
    finally {
        connection.release();
        await pool.end();
    }
}
if (require.main === module) {
    run().then(() => process.exit(0), (error) => {
        console.error(error);
        process.exit(1);
    });
}
exports.default = run;
//# sourceMappingURL=2026-11-29-storefront-listing-indexes.js.map