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
  // the 2-column rule must live inside the phone media query, not just anywhere
  const m = css.match(/@media\((?:max-width:640px|width<=640px)\)\{((?:[^{}]*\{[^{}]*\})*)\}/);
  assert.ok(m, 'no 640px phone media query');
  assert.ok(/\.home(\[[^\]]*\])?\{[^}]*grid-template-columns:repeat\(2/.test(m[1]), 'phone query does not set a 2-column grid on .home');
});

// ---- Task 4: coming-soon pages + 404 ----

test('every home link lands on a real page', () => {
  const nav = page('/').match(/<nav[^>]*aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(hrefs.length, 4, 'expected four menu links');
  for (const href of hrefs) assert.doesNotThrow(() => page(href), `missing page ${href}`);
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

// ---- Final review fixes ----

test('button focus ring is ink, not the decorative gold', () => {
  const css = allCss().replace(/\s+/g, '');
  const rule = css.match(/\.crate-btn:focus-visible\{([^}]*)\}/);
  assert.ok(rule, 'no focus rule');
  assert.ok(!/gold|#b69b47/.test(rule[1]), 'focus ring uses gold');
  assert.ok(/--ink|#40403e/.test(rule[1]), 'focus ring is not ink');
});

test('home page does not scroll on desktop', () => {
  const css = allCss().replace(/\s+/g, '');
  assert.ok(!css.includes('calc(100vh-4rem)'), 'home still sized with calc(100vh - 4rem)');
  assert.ok(/main(\[[^\]]*\])?\{[^}]*display:flex/.test(css), 'main is not a flex container');
});

test('inner header logo is sharp on phones and loads eagerly', () => {
  const header = page('/history/').match(/<header[\s\S]*?<\/header>/)[0];
  const img = header.match(/<img[^>]*>/)[0];
  assert.match(img, /srcset="[^"]*2x/, 'no 2x density');
  assert.ok(!/loading="lazy"/.test(img), 'header logo is lazy-loaded');
});

// ---- Round 2: stories ----

const STORIES = ['the-midnight-coon-hunt', 'the-last-run-of-shine'];

test('stories page lists every story as a card, in order', () => {
  const html = page('/stories/');
  assert.ok(!html.includes('coming soon'), 'stories page still says coming soon');
  const at = STORIES.map((s) => html.indexOf(`href="/stories/${s}/"`));
  at.forEach((i, n) => assert.ok(i >= 0, `missing card for ${STORIES[n]}`));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'cards out of order');
});

test('story cards have images with alt text', () => {
  const list = page('/stories/').match(/<ul class="stories__list[\s\S]*?<\/ul>/)[0];
  const imgs = list.match(/<img[^>]*>/g) ?? [];
  assert.equal(imgs.length, STORIES.length, 'one image per card');
  for (const img of imgs) assert.match(img, /alt="[^"]{10,}"/, 'card image needs alt text');
});

test('each story page has its title, subtitle and scene art', () => {
  for (const slug of STORIES) {
    const html = page(`/stories/${slug}/`);
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
    assert.match(main, /<h1[^>]*>[^<]+<\/h1>/, `${slug}: no h1`);
    assert.ok(main.includes('story__subtitle'), `${slug}: no subtitle`);
    const imgs = main.match(/<img[^>]*>/g) ?? [];
    assert.ok(imgs.length >= 1, `${slug}: no scene images`);
    for (const img of imgs) assert.match(img, /alt="[^"]{10,}"/, `${slug}: scene image needs alt text`);
    assert.ok(main.includes('href="/stories/"'), `${slug}: no link back to all stories`);
  }
});

test('the deputy\'s letter is set apart as a quote', () => {
  assert.match(page('/stories/the-last-run-of-shine/'), /<blockquote>[\s\S]*Deputy R\.J\. Parsons[\s\S]*<\/blockquote>/);
});

test('coon hunt keeps its section headings', () => {
  assert.ok(page('/stories/the-midnight-coon-hunt/').includes('<h2 id="the-hunt-begins">The Hunt Begins</h2>'));
});

test('scene art ships optimized (no multi-MB originals)', () => {
  const big = walk().filter((f) => /\.(png|jpe?g|webp|avif)$/i.test(f) && statSync(join(DIST, f)).size > 400000);
  assert.deepEqual(big, [], 'images over 400 KB in dist');
});
