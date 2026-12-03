// Checks run against the built site in dist/ (npm test builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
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
  const at = ['/stories/', '/history/', '/still/', 'https://shop.hollowandstill.store/'].map((h) => html.indexOf(`href="${h}"`));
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
  // internal links must have a built page; the Store button goes to the shop subdomain
  for (const href of hrefs.filter((h) => h.startsWith('/'))) assert.doesNotThrow(() => page(href), `missing page ${href}`);
  assert.ok(hrefs.includes('https://shop.hollowandstill.store/'), 'Store button should link to the shop');
});

test('/store/ forwards to the shop subdomain', () => {
  const html = page('/store/');
  assert.ok(html.includes('url=https://shop.hollowandstill.store/'), 'meta refresh to the shop');
  assert.ok(html.includes('href="https://shop.hollowandstill.store/"'), 'plain link to the shop');
  assert.ok(html.includes('noindex'));
});

test('help links the store policies', () => {
  const html = page('/help/');
  for (const p of ['shipping', 'returns', 'privacy']) {
    assert.ok(html.includes(`https://shop.hollowandstill.store/policies/${p}`), p);
  }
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

// ---- Round 3: history ----

const HISTORY_SRC = new URL('../src/content/history/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

/** Every era folder in src/content/history, read straight from its frontmatter. */
export function eraSources() {
  if (!existsSync(HISTORY_SRC)) return [];
  return readdirSync(HISTORY_SRC)
    .filter((slug) => existsSync(join(HISTORY_SRC, slug, 'index.md')))
    .map((slug) => {
      const fm = readFileSync(join(HISTORY_SRC, slug, 'index.md'), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      const field = (k) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
      return { slug, title: field('title'), order: Number(field('order')), draft: field('draft') === 'true' };
    });
}

/** Published eras (draft: false or no draft line), earliest first. */
export const PUBLISHED_ERAS = eraSources()
  .filter((e) => !e.draft)
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

test('history: every era has a source folder with index.md', () => {
  assert.ok(eraSources().length >= 1, 'no era folders in src/content/history');
});

test('history: no draft era is built', () => {
  for (const era of eraSources().filter((e) => e.draft)) {
    assert.ok(!existsSync(join(DIST, 'history', era.slug, 'index.html')), `draft era ${era.slug} is in dist`);
  }
});

test('history: landing no longer says "check back soon"', () => {
  assert.ok(!page('/history/').includes('Check back soon'), 'history still shows the coming-soon page');
});

test('history: landing has an intro', () => {
  const html = page('/history/');
  assert.match(html, /<h1[^>]*>History<\/h1>/);
  assert.ok(html.includes('history__intro'), 'no intro');
});

test('history: empty state when nothing is published', () => {
  if (PUBLISHED_ERAS.length > 0) return;
  const html = page('/history/');
  assert.ok(html.includes('More history coming soon'), 'no empty-state line');
  assert.ok(!/<ul class="history__list/.test(html), 'empty grid rendered');
});

test('history: published eras listed as cards in order', () => {
  if (PUBLISHED_ERAS.length === 0) return;
  const html = page('/history/');
  const at = PUBLISHED_ERAS.map((e) => html.indexOf(`href="/history/${e.slug}/"`));
  at.forEach((i, n) => assert.ok(i >= 0, `missing card for ${PUBLISHED_ERAS[n].slug}`));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'cards out of order');
  const list = html.match(/<ul class="history__list[\s\S]*?<\/ul>/)[0];
  const imgs = list.match(/<img[^>]*>/g) ?? [];
  assert.equal(imgs.length, PUBLISHED_ERAS.length, 'one image per card');
  for (const img of imgs) assert.match(img, /alt="[^"]{10,}"/, 'card image needs alt text');
});

/** The <article> of a built era page. */
function eraArticle(slug) {
  return page(`/history/${slug}/`).match(/<article[^>]*>([\s\S]*?)<\/article>/)[1];
}

test('history: era page has title, years and cover credit', () => {
  for (const era of PUBLISHED_ERAS) {
    const main = eraArticle(era.slug);
    assert.match(main, /<h1[^>]*>[^<]+<\/h1>/, `${era.slug}: no h1`);
    assert.ok(main.includes('history__years'), `${era.slug}: no years`);
    assert.ok(main.includes('history__credit'), `${era.slug}: no cover credit`);
  }
});

test('history: era page lists its sources', () => {
  for (const era of PUBLISHED_ERAS) {
    const sources = eraArticle(era.slug).match(/<h2 id="sources"[^>]*>Sources<\/h2>([\s\S]*)$/);
    assert.ok(sources, `${era.slug}: no Sources heading`);
    assert.match(sources[1], /<a href="http/, `${era.slug}: no source links`);
  }
});

test('history: every inline image has a credit', () => {
  for (const era of PUBLISHED_ERAS) {
    // each Markdown image (<p><img></p>) must be followed by a paragraph that starts with *Image: ...*
    const main = eraArticle(era.slug);
    const inline = [...main.matchAll(/<p[^>]*>\s*<img[^>]*>\s*<\/p>\s*(<p[^>]*>\s*<em[^>]*>\s*Image:)?/g)];
    inline.forEach((m, n) => assert.ok(m[1], `${era.slug}: inline image #${n + 1} has no "*Image: ...*" credit right after it`));
  }
});

test('history: previous/next do not wrap', () => {
  PUBLISHED_ERAS.forEach((era, i) => {
    const html = page(`/history/${era.slug}/`);
    const prev = PUBLISHED_ERAS[i - 1];
    const next = PUBLISHED_ERAS[i + 1];
    if (prev) assert.match(html, new RegExp(`class="history__prev"[^>]*href="/history/${prev.slug}/"|href="/history/${prev.slug}/"[^>]*class="history__prev"`), `${era.slug}: wrong previous link`);
    else assert.ok(!/class="history__prev"/.test(html), `${era.slug}: first era has a previous link`);
    if (next) assert.match(html, new RegExp(`class="history__next"[^>]*href="/history/${next.slug}/"|href="/history/${next.slug}/"[^>]*class="history__next"`), `${era.slug}: wrong next link`);
    else assert.ok(!/class="history__next"/.test(html), `${era.slug}: last era has a next link`);
    assert.ok(html.includes('href="/history/"'), `${era.slug}: no link back to all history`);
  });
});

// ---- Round 4: The Still ----

const STILL_SRC = new URL('../src/content/still/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

/** The seven still parts, in vapor (and tab) order. Must match src/lib/still.ts. */
const STILL_PARTS = ['furnace', 'pot', 'cap', 'cap-arm', 'thump-keg', 'worm', 'flake-stand'];

/** Every card folder in src/content/still, read straight from its frontmatter. */
function stillSources() {
  if (!existsSync(STILL_SRC)) return [];
  return readdirSync(STILL_SRC)
    .filter((id) => existsSync(join(STILL_SRC, id, 'index.md')))
    .map((id) => {
      const fm = readFileSync(join(STILL_SRC, id, 'index.md'), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      const field = (k) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
      return { id, title: field('title'), draft: field('draft') === 'true' };
    });
}

/** The page goes live only when all seven cards are published. */
const STILL_LIVE = STILL_PARTS.every((id) => stillSources().some((c) => c.id === id && !c.draft));

test('still: one card folder per part, no extras', () => {
  assert.deepEqual(stillSources().map((c) => c.id).sort(), [...STILL_PARTS].sort());
});

test('still: coming soon until all seven cards are published', () => {
  if (STILL_LIVE) return;
  const html = page('/still/');
  assert.ok(html.includes('being built'), 'not the coming-soon page');
  assert.ok(!/<ol class="still__cards/.test(html), 'card list leaked into the live build');
});

const DRAWING_FILE = new URL('../src/components/StillDrawing.astro', import.meta.url);
const drawing = () => readFileSync(DRAWING_FILE, 'utf8');

test('still: drawing has the seven parts in vapor order, each a focusable button', () => {
  const groups = [...drawing().matchAll(/<g\b[^>]*\bid="part-([a-z-]+)"[^>]*>/g)];
  assert.deepEqual(groups.map((m) => m[1]), STILL_PARTS);
  for (const [tag] of groups) {
    assert.match(tag, /role="button"/, tag);
    assert.match(tag, /tabindex="0"/, tag);
    assert.match(tag, /aria-label="[^"]+"/, tag);
  }
});

test('still: pipes are separate paths and the worm shows through the flake stand', () => {
  const svg = drawing();
  for (const id of ['pipe-cap-arm', 'pipe-keg-to-stand', 'pipe-worm']) assert.ok(svg.includes(`id="${id}"`), id);
  assert.match(svg, /<path\b(?=[^>]*\bid="hit-flake-stand")(?=[^>]*fill-rule="evenodd")[^>]*>/, 'flake stand hit shape needs a hole (evenodd) over the cutaway');
});

test('still: live page has the drawing, a card per part and sources', () => {
  if (!STILL_LIVE) return;
  const html = page('/still/');
  assert.ok(!html.includes('being built'), 'still showing coming soon');
  const cards = [...html.matchAll(/<li class="still__card[^"]*" id="card-([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cards, STILL_PARTS, 'cards in vapor order, readable without JS');
  for (const id of STILL_PARTS) assert.ok(html.includes(`id="part-${id}"`), `no drawing part ${id}`);
  const sources = html.match(/<h2 id="sources"[^>]*>Sources<\/h2>([\s\S]*?)<\/ol>/);
  assert.ok(sources, 'no Sources list');
  assert.match(sources[1], /<a href="https?:/);
});

test('still: no draft tag on the live page', () => {
  if (!STILL_LIVE) return;
  assert.ok(!/class="draft-tag/.test(page('/still/')), 'draft tag on the live page');
});

test('still: a short explainer paragraph comes before the drawing', () => {
  if (!STILL_LIVE) return;
  const html = page('/still/');
  const lead = html.search(/<p class="still__lead/);
  assert.ok(lead >= 0, 'no explainer paragraph');
  assert.ok(lead < html.indexOf('class="still__svg'), 'explainer must come before the drawing');
});

// ---- Round 4 final review fixes ----

const stillCss = () => readFileSync(new URL('../src/components/Still.astro', import.meta.url), 'utf8');

test('still: worm and pipes get a visible keyboard focus (not hidden under the flake stand)', () => {
  const css = stillCss();
  assert.match(css, /\.still__part:focus-visible \.still__coil path\s*\{[^}]*stroke-dasharray/, 'worm coil needs its own focus cue');
  assert.match(css, /\.still__part:focus-visible \.still__pipe-core\s*\{[^}]*stroke:\s*var\(--ink\)/, 'pipes need an ink focus cue');
  assert.ok(!/0\.18\)/.test(css), 'faint 18% focus halo removed');
});

test('still: pipe tap targets are wider on phones and do not steal the cap corner', () => {
  const css = stillCss();
  assert.match(css, /@media \(max-width: 760px\)\s*\{\s*\.still__svg \.still__hit--line\s*\{\s*stroke-width:\s*(\d+)/, 'no phone rule');
  assert.ok(Number(css.match(/@media \(max-width: 760px\)\s*\{\s*\.still__svg \.still__hit--line\s*\{\s*stroke-width:\s*(\d+)/)[1]) >= 60);
  assert.match(css, /\.still__hit--line\s*\{[^}]*stroke-linecap:\s*butt/, 'round caps on pipe hit lines overlap the cap');
});

test('still: cards are hidden before first paint when JS is on, and the tap hint only shows with JS', () => {
  if (!STILL_LIVE) return;
  const html = page('/still/');
  const sectionOpen = html.search(/<section class="still/);
  const inline = html.slice(sectionOpen, html.indexOf('<ol class="still__cards')).match(/<script\b[^>]*>[^<]*still--js[^<]*<\/script>/);
  assert.ok(inline, 'inline script marking still--js must run before the card list is parsed');
  const css = allCss();
  assert.match(css, /\.still--js[^{,]*\.still__card[^{,]*:not\(\.is-current\)\s*\{\s*display:\s*none/, 'cards not hidden by CSS under still--js');
  assert.match(css, /\.still__intro[^{]*\{[^}]*display:\s*none/, 'intro not hidden without JS');
});
