import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';

/** Charge `.env` avant le bootstrap (assertRequiredEnv s'exécute avant ConfigModule). */
const candidates = [
  join(process.cwd(), '.env'),
  join(__dirname, '..', '.env'),
  join(__dirname, '..', '..', '.env'),
];

for (const path of candidates) {
  if (existsSync(path)) {
    config({ path });
    break;
  }
}
