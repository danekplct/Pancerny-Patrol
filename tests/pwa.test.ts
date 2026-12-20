import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync('index.html', 'utf8');
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

test('PWA obsługuje obie orientacje i samodzielny tryb aplikacji', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /rel="manifest" href="\/manifest.webmanifest"/);
});

function checkPng(path: string, size: number) {
  const png = readFileSync('public' + path);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}

test('ikony manifestu są plikami PNG o zadeklarowanych rozmiarach', () => {
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((item: { sizes: string }) => item.sizes === size + 'x' + size);
    assert.ok(icon);
    assert.equal(icon.type, 'image/png');
    checkPng(icon.src, size);
  }
});

test('Safari otrzymuje osobną ikonę 180×180 dla ekranu początkowego', () => {
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\/icons\/apple-touch-icon.png"/);
  checkPng('/icons/apple-touch-icon.png', 180);
  checkPng('/icons/favicon-32.png', 32);
});
