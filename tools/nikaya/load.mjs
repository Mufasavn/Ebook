import fs from 'node:fs';
import { Engine } from '../../web/nikaya/js/engine.js';
const dir = new URL('../../web/nikaya/data/', import.meta.url);
export async function load() {
  const idx = JSON.parse(fs.readFileSync(new URL('index.json', dir)));
  return new Engine().build(idx.map((b) => JSON.parse(fs.readFileSync(new URL(b.id + '.json', dir)))));
}
