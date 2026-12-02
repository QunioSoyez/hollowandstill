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

// ---- Task 3: home page ----

test('home links to all four sections in order', () => {
  const html = page('/');
  const at = ['/stories/', '/history/', '/still/', '/store/'].map((h) => html.indexOf(`href="${h}"`));
  at.forEach((i, n) => assert.ok(i >= 0, `missing link #${n + 1}`));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'links out of order');
});

test('home footer links About and Help', () => {
  const html = page('/');
  assert.ok(html.includes('href="/about/"'));
  assert.ok(html.includes('href="/help/"'));
});

test('home logo has alt text', () => {
  assert.ok(page('/').includes('alt="Hollow &amp; Still, Wilkes County, NC"'));
});

test('home has nothing else', () => {
  const main = page('/').match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.ok(!/<h2[\s>]/.test(main), 'no h2');
  assert.ok(!/<p[\s>]/.test(main), 'no paragraphs');
});

test('logo ships optimized', () => {
  const dir = join(DIST, '_astro');
  const sizes = readdirSync(dir)
    .filter((f) => f.startsWith('hollowandstill-logo-white'))
    .map((f) => statSync(join(dir, f)).size);
  assert.ok(sizes.length > 0, 'no optimized logo found');
  assert.ok(Math.max(...sizes) < 150000, `largest logo is ${Math.max(...sizes)} bytes`);
});

test('phones get a 2x2 grid', () => {
  const css = allCss().replace(/\s+/g, '');
  assert.match(css, /@media\((max-width:|width<=?)/, 'no max-width media query');
  assert.ok(css.includes('grid-template-columns:repeat(2'), 'no 2-column grid');
});

// ---- Task 4: coming-soon pages + 404 ----

test('every home link lands on a real page', () => {
  for (const href of ['/stories/', '/history/', '/still/', '/store/']) {
    assert.doesNotThrow(() => page(href), `missing page ${href}`);
  }
});

test('store says coming soon', () => {
  assert.ok(page('/store/').includes('The store is coming soon.'));
});

test('404 page exists', () => {
  const html = readFileSync(join(DIST, '404.html'), 'utf8');
  assert.ok(html.includes('Lost in the holler'));
});

// ---- Task 5: about + help ----

test('help shows the contact email', () => {
  assert.ok(page('/help/').includes('mailto:help@hollowandstill.store'));
});

test('about page exists', () => {
  assert.ok(page('/about/').includes('<h1>About</h1>'));
});
