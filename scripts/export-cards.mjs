// `npm run cards -- <path to a terraforming-mars clone>`
// Runs scripts/export-cards.ts inside the clone (with the clone's own tsx and path aliases)
// and writes src/data/cards.json here. The clone needs its dependencies installed first:
// `npm ci --ignore-scripts` in the clone.
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const clone = process.argv[2];
if (!clone) {
  console.error('Usage: npm run cards -- <path to a terraforming-mars clone>');
  process.exit(1);
}
const outFile = resolve(here, '../src/data/cards.json');
execFileSync('npx', ['tsx', resolve(here, 'export-cards.ts'), outFile], { cwd: resolve(clone), stdio: 'inherit' });
