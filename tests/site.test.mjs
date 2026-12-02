// Checks run against the built site in dist/ (npm test builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

/** HTML of a built page: page('/') or page('/store/'). */
export function page(path) {
  const clean = path.replace(/^\/|\/$/g, '');
  return readFileSync(join(DIST, clean, 'index.html'), 'utf8');
}

/** Every file under dist/ (relative paths). */
function walk(dir = DIST, base = '') {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    return statSync(full).isDirectory() ? walk(full, rel) : [rel];
  });
}

/** All built CSS: .css files plus any <style> Astro inlined into HTML. */
function allCss() {
  const files = walk();
  const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(DIST, f), 'utf8'));
  const inline = files
    .filter((f) => f.endsWith('.html'))
    .flatMap((f) => [...readFileSync(join(DIST, f), 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]));
  return [...css, ...inline].join('\n').toLowerCase();
}

test('home page builds and has the site title', () => {
  assert.match(page('/'), /<title>Hollow &amp; Still<\/title>/);
});

test('global CSS sets white paper and logo palette', () => {
  const css = allCss();
  assert.match(css, /#fff(fff)?\b/, 'white paper');
  assert.ok(css.includes('#b69b47'), 'gold');
  assert.ok(css.includes('#40403e'), 'ink');
});

test('buttons have a visible focus style', () => {
  assert.ok(allCss().includes('.crate-btn:focus-visible'));
});

test('no requests to Google Fonts', () => {
  for (const f of walk().filter((f) => /\.(html|css)$/.test(f))) {
    assert.ok(!readFileSync(join(DIST, f), 'utf8').includes('fonts.googleapis.com'), f);
  }
});
