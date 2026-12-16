// The deployable UI must never contain the standalone adapter or its data.
import { readdirSync, readFileSync } from 'node:fs';

const assets = new URL('../static/main-ui/dist/assets/', import.meta.url);
const files = readdirSync(assets).filter(name => name.endsWith('.js'));
if (!files.length) throw new Error('Production UI assets missing');
const fixtures = JSON.parse(readFileSync(new URL('../src/demo/incidents.json', import.meta.url), 'utf8'));
for (const file of files) {
  const code = readFileSync(new URL(file, assets), 'utf8');
  if (file.includes('localPreview') || fixtures.some(item => code.includes(item.symptoms))) {
    throw new Error('Standalone demo data found in Jira bundle: ' + file);
  }
}
console.log('Verified production UI assets (' + files.length + ' chunks).');
