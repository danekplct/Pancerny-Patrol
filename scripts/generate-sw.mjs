// Generate a fresh app-shell cache from the exact Vite production output.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = 'dist';
async function listFiles(dir, prefix = '') {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const relative = prefix + entry.name;
    if (entry.isDirectory()) paths.push(...await listFiles(join(dir, entry.name), relative + '/'));
    else if (entry.isFile() && relative !== 'sw.js') paths.push(relative);
  }
  return paths.sort();
}

const files = await listFiles(dist);
if (!files.includes('index.html') || !files.includes('manifest.json')) {
  throw new Error('Production app shell is incomplete');
}
const template = await readFile(new URL('./sw-template.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
for (const file of files) {
  hash.update(file + '\0').update(await readFile(join(dist, file)));
}

const revision = hash.digest('hex').slice(0, 20);
const html = await readFile(join(dist, 'index.html'), 'utf8');
if (!html.includes('__PATROL_BUILD__')) throw new Error('Missing build marker in HTML');
await writeFile(join(dist, 'index.html'), html.replace('__PATROL_BUILD__', revision));
const worker = template
  .replace('__CACHE_NAME__', JSON.stringify('pancerny-patrol-' + revision))
  .replace('__PRECACHE_URLS__', JSON.stringify(files.map(file => '/' + file)));
await writeFile(join(dist, 'sw.js'), worker);
console.log('PWA cache:', revision, '(' + files.length + ' files)');
