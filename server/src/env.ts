/**
 * env.ts — must be the FIRST import in index.ts.
 *
 * ES module imports are hoisted, so dotenv.config() placed anywhere
 * other than a dedicated first-import module will execute AFTER
 * other modules (e.g. database.ts) have already read process.env.
 *
 * Importing this file first guarantees .env is loaded before any
 * other module reads process.env.
 */
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

const serverEnv = path.resolve(process.cwd(), 'server/.env');
const localEnv = path.resolve(process.cwd(), '.env');

if (fs.existsSync(serverEnv)) {
  dotenv.config({ path: serverEnv });
} else {
  dotenv.config({ path: localEnv });
}
