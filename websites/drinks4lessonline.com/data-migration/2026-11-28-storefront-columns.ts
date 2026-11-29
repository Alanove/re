import dotenv from 'dotenv';
import * as path from 'path';

const nodeEnv = process.env.NODE_ENV || 'development';
dotenv.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`) });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import { ensureStoreColumns } from '../src/utils/storeColumns';

async function run(): Promise<void> {
  console.log('\nMigration: storefront columns and order reviews\n');
  await ensureStoreColumns();
  console.log('Done.\n');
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
