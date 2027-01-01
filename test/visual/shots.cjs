// Visual regression harness for The Shelf. Uses only Playwright (global install is fine: NODE_PATH=$(npm root -g)).
// Every TMDB image and /api call is mocked with generated SVGs, so runs are offline, repeatable and copyright-free.
//
//   npx vite build && npx vite preview --port 4173 &          (serve the build you want to test)
//   node test/visual/shots.cjs themes 4173 out/new colorfield softfocus colorfield:dark ...   Home, shelves, film page, Library per look
//   node test/visual/shots.cjs cover  4173 out/cov colorfield colorfield:dark ...          ~24 screens per look (sheets, You, Stats...); ONLY=you,film limits it
//   node test/visual/shots.cjs logos  4173 out/logos softfocus colorfield ...            white/black/red/tall logos, banner + film page
//   node test/visual/shots.cjs intro  4173 out/intro softfocus nowplaying ...           the cold-start intro (every other mode skips it)
//   GLOW=strong node test/visual/shots.cjs ...   turns on Theme > Glow (subtle|strong); it shows on dark pages only
//   ACCENT=ice node test/visual/shots.cjs ...    wears one of the look's accents (scripts/gen-accents.py), for the looks that have it
//   node test/visual/shots.cjs glow   4173 out/glow                                     old Halation wearers move to Soft Focus + glow; the Glow row persists
//   EXTRAS='serif liquid' node test/visual/shots.cjs ...   turns on the look's switches (LOOK_SWITCHES in registry.js)
//   ENGINE=webkit node test/visual/shots.cjs ...   Safari's engine instead of Chromium (engine.cjs). Compare its shots only with its own
//   WIDE=1 node test/visual/shots.cjs ...    a laptop window (1440 by 860)
//   TOP=59 node test/visual/shots.cjs ...    fakes the iPhone status-bar inset (--top), which is 0 in Playwright
//   REAL=1 node test/visual/shots.cjs ...   lets real TMDB art through (needs image.tmdb.org reachable) to judge a look with real posters
//   node test/visual/shots.cjs diff   out/base out/new                                   pixel diff of same-named PNGs (exit 1 if any differ)
//   node test/visual/shots.cjs same   out/base out/new                                   byte-for-byte compare; use it for refactors and unaffected looks
//
// Runs are deterministic: the clock starts at a fixed instant (FIXED_NOW) and runs normally from there, fonts are awaited, and any
// FAIL or PAGE ERROR makes the run exit 1. Two runs of the same build must give byte-identical PNGs (`same` proves it).
//
// "look:dark" sets Appearance to Dark for looks that have it. Workflow for any visual change: shoot `themes` for ALL looks on the
// live build (git worktree of main) and on the branch, then `diff`; only the looks you meant to change may differ.
const { launch, wheel } = require('./engine.cjs');
const fs = require('fs'), path = require('path');
const [, , mode, a1, a2, ...rest] = process.argv;
const LOOKS_ALL = ['colorfield', 'colorfield:dark', 'softfocus', 'nowplaying', 'glasshouse'];
const FIXED_NOW = Date.UTC(2026, 11, 19, 20, 0, 0); // a Saturday evening: Tonight's pick, shelves and "days ago" never drift
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const posterSvg = (u) => { const h = hash(u) % 360; return `<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513" viewBox="0 0 342 513"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h},55%,45%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360},60%,15%)"/></linearGradient></defs><rect width="342" height="513" fill="url(#g)"/><circle cx="171" cy="210" r="90" fill="hsl(${(h + 180) % 360},70%,60%)" opacity=".55"/><text x="24" y="470" font-family="Georgia" font-size="40" fill="#fff">FILM ${hash(u) % 97}</text></svg>`; };
const heroSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b5a3e"/><stop offset=".6" stop-color="#2a3340"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/><circle cx="420" cy="300" r="190" fill="#c9a27a" opacity=".5"/><rect x="760" y="140" width="380" height="420" fill="#8a2c22" opacity=".45"/></svg>`;
const logoSvg = (fill, txt, w = 800, h = 150) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><text x="0" y="${h - 22}" font-size="${h * 0.85}" font-family="Arial" font-weight="bold" fill="${fill}" textLength="${w - 10}">${txt}</text></svg>`;
const LOGOS = { white: logoSvg('#fff', 'WHITE LOGO'), black: logoSvg('#151515', 'BLACK LOGO'), red: logoSvg('#d0201a', 'RED LOGO'),
  tall: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect x="180" y="20" width="40" height="200" fill="#222"/><text x="10" y="360" font-size="120" font-family="Georgia" font-style="italic" fill="#c0302a">Tall</text></svg>` };
const svg = (r, body) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body });

async function open(b, port, look, { logo = null, scheme = 'light', intro = false } = {}) {
  const [k, tone] = look.split(':');
  const ctx = await b.newContext({ viewport: process.env.WIDE ? { width: 1440, height: 860 } : { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (/\[shelf\] crashed/.test(m.text())) p.errs.push(m.text().split('\n')[0]); });   // the error boundary swallows render crashes
  if (!process.env.REAL) await p.route('**/image.tmdb.org/**', (r) => { const u = r.request().url(); const m = u.match(/\/t\/p\/(\w+)(\/[^?]+)/);
    if (m && /\.(png|svg)$/.test(m[2])) return logo ? svg(r, LOGOS[logo]) : r.fulfill({ status: 404, body: '' });
    return svg(r, m && /w780|w1280|original/.test(m[1]) ? heroSvg : posterSvg(u)); });
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, json: {} }));
  if (intro) { await p.clock.install({ time: FIXED_NOW }); await p.clock.pauseAt(FIXED_NOW + 1000); }   // page timers wait for clock.runFor: the intro stays up while it's filmed
  await p.addInitScript(([k, tone, fixed, intro, glow, accent, extras]) => {
    if (!localStorage.getItem('shelf-look')) localStorage.setItem('shelf-look', k);
    if (!intro) sessionStorage.setItem('shelf-intro', '1');   // the cold-start intro would cover every shot; `intro` mode films it
    localStorage.setItem('shelf-catalog-tone', tone || 'light');
    if (glow) localStorage.setItem('shelf-glow', glow);
    if (accent) localStorage.setItem('shelf-accents', k + ':' + accent);
    if (extras) localStorage.setItem('shelf-extras', extras);
    // Shift the clock, don't stop it: timers, animations and "how long did that take" still behave.
    const Real = Date, shift = fixed - Real.now();
    class Fixed extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }
    globalThis.Date = Fixed;
  }, [k, tone, FIXED_NOW, intro, process.env.GLOW || '', process.env.ACCENT || '', process.env.EXTRAS || '']);
  await p.goto(`http://localhost:${port}/`, { waitUntil: intro ? 'load' : 'networkidle' });
  if (intro) { p.ctx = ctx; return p; }
  if (process.env.TOP) await p.addStyleTag({ content: `:root { --top: ${process.env.TOP}px !important; }` });   // TOP=59 fakes an iPhone status bar (no safe area in Playwright)
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  p.ctx = ctx; return p;
}
const tab = async (p, i) => { await (await p.$$('.tab, .side-tab'))[i].click(); await p.waitForTimeout(500); };
const B = (p, n) => p.getByRole('button', { name: n }).first();
const you = (n) => async (p) => { await tab(p, 2); await B(p, n).click(); };
const copTicked = async (p) => { await you(/^Cult of Personality/)(p); await p.waitForTimeout(600); const c = await p.$$('.cop-row .cop-check'); await c[0].click(); await c[2].click();
  await p.click('.cop-body'); await p.waitForTimeout(500); await B(p, '4.5 stars').click(); await B(p, 'Done').click(); await p.waitForTimeout(500); };
const SCREENS = {
  home: async () => {}, 'home-shelves': async (p) => wheel(p, 650), 'tonight-filters': async (p) => p.click('.chip-filters'),
  'home-quick': async (p) => B(p, '100 min').click(),
  // Two moods picked, and one film passed on.
  'home-filters': async (p) => { await p.click('.chip-filters'); await p.waitForTimeout(500); for (const t of ['Revenge', 'Heist night']) await p.locator('.sheet .chip', { hasText: t }).first().click(); await p.click('.sheet-foot button'); await p.waitForTimeout(600); await p.click('.btn-another'); await p.waitForTimeout(900); },
  'library-filtered': async (p) => { await tab(p, 1); await B(p, 'Filter').click(); await p.waitForTimeout(400); for (const t of ['1970s', 'Horror']) await p.locator('.sheet .fchip', { hasText: t }).first().click(); await p.click('.sheet-foot button'); },
  'labels-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(1500); await B(p, 'Add tags and feels').click(); },
  'home-pinned': async (p) => { await p.click('.chip-filters'); await p.waitForTimeout(500); await p.click('[data-pin="tonight/genre:horror"]', { button: 'right' });
    await p.waitForTimeout(300); await p.getByRole('button', { name: /^Pick from/ }).click(); await p.waitForTimeout(700); await p.click('[data-pin="tonight/seen:never"]', { button: 'right' }); await p.waitForTimeout(3500); },
  // Pinned shelves, the third one lifted and carried up a bit (mouse).
  'home-reorder': async (p) => { await p.evaluate(() => localStorage.setItem('shelf-pinned-shelves', JSON.stringify(['tag:hidden', 'heist', 'horror', 'epic', 'five']))); await p.reload({ waitUntil: 'networkidle' }); const h = p.locator('.shelf.pinned .shelf-head').nth(2);
    await h.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 420)); await p.waitForTimeout(500); const b = await h.boundingBox(); await p.mouse.move(b.x + 60, b.y + 12); await p.mouse.down(); await p.mouse.move(b.x + 60, b.y - 28, { steps: 6 }); },
  'press-menu': async (p) => p.locator('.shelf-item').first().click({ button: 'right' }),
  'prefs-blocked': async (p) => { await SCREENS['press-menu'](p); await p.getByText('Block from shelves').click(); await you(/^Preferences/)(p); await p.waitForTimeout(3500); await p.getByText('Blocked from shelves').click(); },
  library: async (p) => tab(p, 1), 'library-filter': async (p) => { await tab(p, 1); await B(p, 'Filter').click(); },
  'library-rated': async (p) => { await tab(p, 1); await p.selectOption('.sort select', 'rating'); await p.locator('.rail button', { hasText: '4★' }).evaluate((b) => b.click()); },
  'library-rated-list': async (p) => { await tab(p, 1); await B(p, 'Show as list').click(); await p.selectOption('.sort select', 'rating'); await p.locator('.rail button', { hasText: '4★' }).evaluate((b) => b.click()); await wheel(p, -300); },
  'library-list': async (p) => { await tab(p, 1); await B(p, 'Show as list').click(); },
  'library-flow': async (p) => { await tab(p, 1); await B(p, 'Show as Cover Flow').click(); await p.waitForTimeout(500); await p.evaluate(() => { document.querySelector('.flow-scroller').scrollLeft = 92 * 40; }); await p.waitForTimeout(2500); },
  'library-flow-back': async (p) => { await SCREENS['library-flow'](p); await p.locator('.flow-scroller').click(); await p.waitForTimeout(900); },
  'library-noresults': async (p) => { await tab(p, 1); await p.fill('.search input', 'zzzqqq'); },
  'add-film': async (p) => { await tab(p, 1); await B(p, 'Add a film').click(); },
  film: async (p) => p.click('.hero-title'), 'film-lower': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.mouse.wheel(0, 700); },
  'film-foot': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.film-page').scrollTo(0, 1e6)); },
  person: async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.click('.film-head .who'); },
  'log-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await B(p, 'Log or remove a watch').click(); },
  'copy-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.getByText('Add a copy', { exact: true }).first().click(); },
  'film-facts': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.film-page .dl').scrollIntoView({ block: 'center' })); },
  'details-sheet': async (p) => { await SCREENS['film-facts'](p); await B(p, 'Edit country').click(); await p.waitForTimeout(700); await p.selectOption('#country-sel', 'JP'); },
  'artwork-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.click('button[aria-label="Change banner"]'); },
  deck: async (p) => { await tab(p, 2); await p.click('.deck-shelf .shelf-links .link'); },
  // Three films on deck: added today, days ago and weeks ago.
  'deck-shelf': async (p) => { await p.evaluate(() => localStorage.setItem('shelf-deck', JSON.stringify([['Alien|1979', '2026-12-19'], ['12 Angry Men|1957', '2026-12-15'], ['1917|2019', '2026-11-20']].map(([key, added]) => ({ key, added, seen: '9999-12-31' })))));
    await p.reload({ waitUntil: 'networkidle' }); await tab(p, 2); await p.evaluate(() => document.querySelector('.deck-shelf').scrollIntoView({ block: 'center' })); },
  'deck-full': async (p) => { await SCREENS['deck-shelf'](p); await p.click('.deck-shelf .shelf-links .link'); },
  'film-deck': async (p) => { await SCREENS['deck-shelf'](p); await p.click('.deck-tile .shelf-item'); },
  you: async (p) => tab(p, 2), 'you-lower': async (p) => { await tab(p, 2); await wheel(p, 900); },
  theme: you(/^Theme/), preferences: you(/^Preferences/), diary: you(/this year/), stats: you(/^Stats/),
  'year-review': you(/in review/), feels: you(/^Feels/), tags: you(/^Tags & labels/),
  reviews: you(/^Reviews/), 'review-read': async (p) => { await you(/^Reviews/)(p); await p.waitForTimeout(500); await p.click('.review-body'); },
  'film-reviews': async (p) => { await you(/^Reviews/)(p); await p.waitForTimeout(500); await p.click('.review-thumb'); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('.film-reviews').scrollIntoView({ block: 'center' })); },
  // The film with the most reviews, an older one pinned: its page, then that review's sheet.
  'review-pinned': async (p) => { await p.evaluate(() => localStorage.setItem('shelf-userdata', JSON.stringify({ 'Heat|1995': { pinnedReview: '2025-05-02' } }))); await p.reload({ waitUntil: 'networkidle' }); await tab(p, 1); await p.fill('.search input', 'heat');
    await p.waitForTimeout(500); await p.click('main:not([hidden]) [data-key="Heat|1995"]'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.film-reviews').scrollIntoView({ block: 'center' })); },
  'review-pin-sheet': async (p) => { await SCREENS['review-pinned'](p); await p.waitForTimeout(500); await p.locator('.film-reviews .review-card').nth(1).click(); },
  'review-draft': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await B(p, 'Write a review').click(); await p.waitForTimeout(600); await p.click('.review-input'); await p.keyboard.type('Tense, cold, gorgeous. The <i>heat</i> of the title is all in the score.'); },
  collage: async (p) => { await you(/^Stats/)(p); await p.waitForTimeout(500); await p.getByText('Make a collage').first().click(); },
  'year-card': async (p) => { await you(/in review/)(p); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.wrapped .collage-preview').scrollIntoView({ block: 'start' })); },
  'collage-firsts': async (p) => { await SCREENS.collage(p); await p.getByRole('tab', { name: 'Year' }).click(); await p.getByRole('button', { name: 'First watches' }).click(); await p.waitForTimeout(4000); },
  // Cult of Personality 2027: two slots ticked (one rated), the list, grouped by credit, and a slot's sheet.
  cop: async (p) => { await copTicked(p); }, 'cop-grouped': async (p) => { await copTicked(p); await B(p, 'By credit').click(); await p.waitForTimeout(400); await p.evaluate(() => document.querySelectorAll('.cop-group')[1].scrollIntoView({ block: 'center' })); },
  'cop-slot': async (p) => { await copTicked(p); await p.click('.cop-body'); },
  'double-share': async (p) => { await you(/^Double features/)(p); await p.waitForTimeout(600); await p.click('.dbl-card'); await p.waitForTimeout(700); await B(p, 'Share the night as a card').click(); await p.waitForTimeout(2500); },
};
(async () => {
  const pngs = (d) => fs.readdirSync(d).filter((f) => /\.(png|jpe?g)$/.test(f));
  const extras = () => pngs(a2).filter((f) => !fs.existsSync(path.join(a1, f))).map((f) => console.log('extra in new:', f)).length;
  if (mode === 'same') {
    let bad = extras(), n = 0;
    for (const f of pngs(a1)) {
      if (!fs.existsSync(path.join(a2, f))) { console.log('missing in new:', f); bad++; continue; }
      n++; if (!fs.readFileSync(path.join(a1, f)).equals(fs.readFileSync(path.join(a2, f)))) { console.log('NOT SAME', f); bad++; }
    }
    console.log(`${n} compared, ${bad} not byte-identical/missing/extra`); process.exit(bad ? 1 : 0);
  }
  if (mode === 'diff') {
    const b = await launch(); const p = await b.newPage(); let bad = extras(), n = 0;
    for (const f of pngs(a1)) {
      if (!fs.existsSync(path.join(a2, f))) { console.log('missing in new:', f); bad++; continue; }
      n++;
      const frac = await p.evaluate(async ([x, y]) => {
        const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
        const [i1, i2] = await Promise.all([load(x), load(y)]); if (i1.width !== i2.width || i1.height !== i2.height) return 1;
        const c = document.createElement('canvas'); c.width = i1.width; c.height = i1.height; const g = c.getContext('2d');
        g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, c.width, c.height).data; g.clearRect(0, 0, c.width, c.height); g.drawImage(i2, 0, 0);
        const d2 = g.getImageData(0, 0, c.width, c.height).data; let diff = 0;
        for (let i = 0; i < d1.length; i += 4) if (Math.max(Math.abs(d1[i] - d2[i]), Math.abs(d1[i + 1] - d2[i + 1]), Math.abs(d1[i + 2] - d2[i + 2])) > 40) diff++;
        return diff / (d1.length / 4);
      }, [f, f].map((x, i) => 'data:image/' + (x.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(path.join(i ? a2 : a1, x)).toString('base64')));
      if (frac > 0.005) { bad++; console.log('DIFF', f, (frac * 100).toFixed(2) + '%'); }
    }
    console.log(`${n} compared, ${bad} differ`); await b.close(); process.exit(bad ? 1 : 0);
  }
  const port = a1, out = a2, looks = rest.length ? rest : LOOKS_ALL; fs.mkdirSync(out, { recursive: true });
  const b = await launch(); let failed = 0;
  const shot = async (p, name) => { await p.waitForTimeout(1000); await p.screenshot({ path: path.join(out, name + '.png') }); };
  if (mode === 'glow') {
    const assert = require('node:assert/strict');
    const p = await open(b, port, 'halation');   // a saved look that no longer exists
    try {
      await p.evaluate(() => { localStorage.setItem('shelf-accents', 'halation:mint,glasshouse:champagne'); localStorage.removeItem('shelf-glow'); localStorage.setItem('shelf-look', 'halation'); });
      await p.reload({ waitUntil: 'networkidle' });
      const st = await p.evaluate(() => [document.documentElement.dataset.look, document.documentElement.dataset.glow, localStorage.getItem('shelf-look'), localStorage.getItem('shelf-accents')]);
      assert.deepEqual(st, ['softfocus', 'strong', 'softfocus', 'glasshouse:champagne,softfocus:mint']);
      await shot(p, 'glow--migrated');
      await SCREENS.theme(p);
      await p.getByRole('button', { name: 'Subtle' }).click();
      await p.reload({ waitUntil: 'networkidle' });
      assert.equal(await p.evaluate(() => document.documentElement.dataset.glow), 'subtle');
      await tab(p, 2); await B(p, /^Theme/).click();
      await p.getByRole('group', { name: 'Glow' }).getByRole('button', { name: 'Off' }).click();
      assert.equal(await p.evaluate(() => 'glow' in document.documentElement.dataset), false);
      assert.equal(p.errs.length, 0, p.errs.join('\n'));
      console.log('Glow migration and setting passed');
    } finally { await p.ctx.close(); await b.close(); }
    return;
  }
  if (mode === 'intro') {   // the cold-start intro per look: the rise at fixed moments, then the hand-off to Home
    const seek = (p, t, out = null) => p.evaluate(([t, out]) => document.getAnimations().forEach((a) => {   // out: the exit's moment, the rest done
      a.pause(); a.currentTime = out === null ? t : /intro-(hide|lift)/.test(a.animationName) ? out : 5000; }), [t, out]).then(() => p.clock.runFor(34));   // frames are faked too: let two render
    for (const look of looks) {
      const tag = look.replace(':', '-'), p = await open(b, port, look, { intro: true });
      try {
        for (let i = 0; i < 80 && !(await p.$('#intro.go')); i++) { await p.clock.runFor(20); await p.waitForTimeout(25); }   // starts after the app's first frame
        await p.evaluate(() => document.fonts.ready);
        // An iPhone's first frames can show the app past the intro, so take the intro away: nothing but the page color may be there.
        const bare = await p.addStyleTag({ content: 'html[data-intro] #intro { visibility: hidden; } #intro * { visibility: hidden !important; }' }); await seek(p, 0); await p.screenshot({ path: path.join(out, `${tag}--intro-under.png`) }); await bare.evaluate((e) => e.remove());
        for (const t of [0, 200, 350, 500, 750, 1200]) { await seek(p, t); await p.screenshot({ path: path.join(out, `${tag}--intro-${t}.png`) }); }
        for (let i = 0; i < 100 && !(await p.evaluate(() => !!document.getElementById('root').firstChild)); i++) await p.waitForTimeout(100);
        for (let i = 0; i < 60 && !(await p.$('#intro.out')); i++) await p.clock.runFor(50);
        await seek(p, 0, 140);
        await p.screenshot({ path: path.join(out, `${tag}--intro-out.png`) });
      } catch (e) { failed++; console.log('FAIL', tag, 'intro', e.message.split('\n')[0]); }
      if (p.errs.length) { failed++; console.log('PAGE ERROR', tag, 'intro', p.errs[0]); } await p.ctx.close(); console.log('done', tag);
    }
    await b.close(); if (failed) process.exit(1); return;
  }
  for (const look of looks) {
    const tag = look.replace(':', '-');
    const list = mode === 'themes' ? ['home', 'home-shelves', 'film', 'library'] : mode === 'cover' ? Object.keys(SCREENS).filter((k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k)) : [];
    for (const s of list) {
      const p = await open(b, port, look);
      try { await SCREENS[s](p); } catch (e) { failed++; console.log('FAIL', tag, s, e.message.split('\n')[0]); }
      await shot(p, `${tag}--${s}`); if (p.errs.length) { failed++; console.log('PAGE ERROR', tag, s, p.errs[0]); } await p.ctx.close();
    }
    if (mode === 'logos') for (const lg of Object.keys(LOGOS)) {
      const p = await open(b, port, look, { logo: lg });
      await p.screenshot({ path: path.join(out, `${tag}--${lg}-banner.png`), clip: { x: 0, y: 150, width: 390, height: 200 } });
      await p.click('.hero-title'); await p.waitForTimeout(1200);
      await p.screenshot({ path: path.join(out, `${tag}--${lg}-film.png`), clip: { x: 0, y: 120, width: 390, height: 190 } });
      if (p.errs.length) { failed++; console.log('PAGE ERROR', tag, lg, p.errs[0]); } await p.ctx.close();
    }
    console.log('done', tag);
  }
  await b.close(); if (failed) { console.log(`${failed} failed`); process.exit(1); }
})();
