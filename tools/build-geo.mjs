// Writes a .js twin of every geo/*.json. Bundlers can follow import() to a module but often miss
// JSON files that are fetched by URL. Run "npm run build:geo" after changing the JSON.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../geo/', import.meta.url);
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  writeFileSync(new URL(f.replace(/json$/, 'js'), dir), `export default ${readFileSync(new URL(f, dir), 'utf8').trim()};\n`);
}
