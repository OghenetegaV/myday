import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { DATA_DIR } from './db.js';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(here, '..');
export const UPLOADS = process.env.DIDAY_UPLOADS || join(DATA_DIR, 'uploads');
export const PUBLIC = join(here, 'public');
export const SITE = join(ROOT, 'dist');
mkdirSync(UPLOADS, { recursive: true });
