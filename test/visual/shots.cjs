// Visual regression harness for The Shelf. Uses only Playwright (global install is fine: NODE_PATH=$(npm root -g)).
// Every TMDB image and /api call is mocked with generated SVGs, so runs are offline, repeatable and copyright-free.
//
//   npx vite build && npx vite preview --port 4173 &          (serve the build you want to test)
//   node test/visual/shots.cjs themes 4173 out/new colorfield softfocus videoclub:dark ...   Home, shelves, film page, Library per look
//   node test/visual/shots.cjs cover  4173 out/cov colorfield videoclub:dark ...          ~24 screens per look (sheets, You, Stats...); ONLY=you,film limits it
//   node test/visual/shots.cjs chroma 4173 out/chroma                         adaptive color, neutral shell, contextual sheets
//   node test/visual/shots.cjs chroma-switch 4173 out/switch                 delayed, stale and failed artwork reads
//   node test/visual/shots.cjs logos  4173 out/logos softfocus colorfield ...            white/black/red/tall logos, banner + film page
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
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const [, , mode, a1, a2, ...rest] = process.argv;
const LOOKS_ALL = ['colorfield', 'colorfield:dark', 'softfocus', 'nowplaying', 'videoclub', 'videoclub:dark', 'chroma'];
const FIXED_NOW = Date.UTC(2026, 11, 19, 20, 0, 0); // a Saturday evening: Tonight's pick, shelves and "days ago" never drift
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const posterSvg = (u) => { const h = hash(u) % 360; return `<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513" viewBox="0 0 342 513"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h},55%,45%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360},60%,15%)"/></linearGradient></defs><rect width="342" height="513" fill="url(#g)"/><circle cx="171" cy="210" r="90" fill="hsl(${(h + 180) % 360},70%,60%)" opacity=".55"/><text x="24" y="470" font-family="Georgia" font-size="40" fill="#fff">FILM ${hash(u) % 97}</text></svg>`; };
const heroSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b5a3e"/><stop offset=".6" stop-color="#2a3340"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/><circle cx="420" cy="300" r="190" fill="#c9a27a" opacity=".5"/><rect x="760" y="140" width="380" height="420" fill="#8a2c22" opacity=".45"/></svg>`;
const logoSvg = (fill, txt, w = 800, h = 150) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><text x="0" y="${h - 22}" font-size="${h * 0.85}" font-family="Arial" font-weight="bold" fill="${fill}" textLength="${w - 10}">${txt}</text></svg>`;
const LOGOS = { white: logoSvg('#fff', 'WHITE LOGO'), black: logoSvg('#151515', 'BLACK LOGO'), red: logoSvg('#d0201a', 'RED LOGO'),
  tall: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect x="180" y="20" width="40" height="200" fill="#222"/><text x="10" y="360" font-size="120" font-family="Georgia" font-style="italic" fill="#c0302a">Tall</text></svg>` };
const svg = (r, body) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body });

async function open(b, port, look, { logo = null, scheme = 'light', artwork = null } = {}) {
  const [k, tone] = look.split(':');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (/\[shelf\] crashed/.test(m.text())) p.errs.push(m.text().split('\n')[0]); });   // the error boundary swallows render crashes
  if (!process.env.REAL) await p.route('**/image.tmdb.org/**', (r) => { const u = r.request().url(); const m = u.match(/\/t\/p\/(\w+)(\/[^?]+)/);
    if (m && /\.(png|svg)$/.test(m[2])) return logo ? svg(r, LOGOS[logo]) : r.fulfill({ status: 404, body: '' });
    return svg(r, m && /w300|w780|w1280|original/.test(m[1]) ? (artwork || heroSvg) : posterSvg(u)); });
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, json: {} }));
  await p.addInitScript(([k, tone, fixed]) => {
    localStorage.setItem('shelf-look', k); localStorage.setItem('shelf-catalog-tone', tone || 'light');
    // Shift the clock, don't stop it: timers, animations and "how long did that take" still behave.
    const Real = Date, shift = fixed - Real.now();
    class Fixed extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } }
    globalThis.Date = Fixed;
  }, [k, tone, FIXED_NOW]);
  await p.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' });
  if (process.env.TOP) await p.addStyleTag({ content: `:root { --top: ${process.env.TOP}px !important; }` });   // TOP=59 fakes an iPhone status bar (no safe area in Playwright)
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  p.ctx = ctx; return p;
}
const tab = async (p, i) => { (await p.$$('.tab'))[i].click(); await p.waitForTimeout(500); };
const B = (p, n) => p.getByRole('button', { name: n }).first();
const you = (n) => async (p) => { await tab(p, 2); await B(p, n).click(); };
const SCREENS = {
  home: async () => {}, 'home-shelves': async (p) => p.mouse.wheel(0, 650), 'tonight-filters': async (p) => p.click('.chip-filters'),
  'home-quick': async (p) => B(p, '100 min').click(),
  'home-pinned': async (p) => { await p.click('.chip-filters'); await p.waitForTimeout(500); await p.click('[data-pin="tonight/genre:horror"]', { button: 'right' });
    await p.waitForTimeout(300); await p.getByRole('button', { name: /^Pick from/ }).click(); await p.waitForTimeout(700); await p.click('[data-pin="tonight/seen:never"]', { button: 'right' }); await p.waitForTimeout(3500); },
  library: async (p) => tab(p, 1), 'library-filter': async (p) => { await tab(p, 1); await B(p, 'Filter').click(); },
  'library-list': async (p) => { await tab(p, 1); await B(p, 'Show as list').click(); },
  'library-noresults': async (p) => { await tab(p, 1); await p.fill('.search input', 'zzzqqq'); },
  'add-film': async (p) => { await tab(p, 1); await B(p, 'Add a film').click(); },
  film: async (p) => p.click('.hero-title'), 'film-lower': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.mouse.wheel(0, 700); },
  'log-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await B(p, 'Log a watch').click(); },
  'copy-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.getByText('Add a copy', { exact: true }).first().click(); },
  'artwork-sheet': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await p.click('button[aria-label="Change banner"]'); },
  deck: async (p) => { await tab(p, 2); await p.click('.deck-shelf .shelf-links .link'); },
  you: async (p) => tab(p, 2), 'you-lower': async (p) => { await tab(p, 2); await p.mouse.wheel(0, 900); },
  theme: you(/^Theme/), preferences: you(/^Preferences/), diary: you(/this year/), stats: you(/^Stats/),
  'year-review': you(/in review/), feels: you(/^Feels/), tags: you(/^Tags & labels/),
  reviews: you(/^Reviews/), 'review-read': async (p) => { await you(/^Reviews/)(p); await p.waitForTimeout(500); await p.click('.review-body'); },
  'film-reviews': async (p) => { await you(/^Reviews/)(p); await p.waitForTimeout(500); await p.click('.review-thumb'); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('.film-reviews').scrollIntoView({ block: 'center' })); },
  'review-draft': async (p) => { await p.click('.hero-title'); await p.waitForTimeout(800); await B(p, 'Write a review').click(); await p.waitForTimeout(600); await p.click('.review-input'); await p.keyboard.type('Tense, cold, gorgeous. The <i>heat</i> of the title is all in the score.'); },
  collage: async (p) => { await you(/^Stats/)(p); await p.waitForTimeout(500); await p.getByText('Make a collage').first().click(); },
  'year-card': async (p) => { await you(/in review/)(p); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.wrapped .collage-preview').scrollIntoView({ block: 'start' })); },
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
    const b = await chromium.launch(); const p = await b.newPage(); let bad = extras(), n = 0;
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
  const b = await chromium.launch(); let failed = 0;
  const shot = async (p, name) => { await p.waitForTimeout(1000); await p.screenshot({ path: path.join(out, name + '.png') }); };
  if (mode === 'chroma-switch') {
    const art = color => `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="${color}"/></svg>`;
    const p = await open(b, port, 'chroma', { artwork: art('#bf803c') });
    const field = () => p.locator('.chroma-home').evaluate(el => el.style.getPropertyValue('--chroma-field'));
    const gates = [];
    const waitForGate = async n => {
      for (let i = 0; i < 100 && gates.length < n; i++) await p.waitForTimeout(50);
      assert.ok(gates.length >= n, `Expected artwork request ${n}`);
    };
    try {
      const initial = await field();
      assert.notEqual(initial, '#214b45', 'Initial artwork must be resolved');
      await p.route('**/t/p/w300/**', r => new Promise(resolve => {
        gates.push(async color => { await svg(r, art(color)); resolve(); });
      }));
      await p.locator('.btn-another').click(); await waitForGate(1);
      await p.waitForTimeout(400);
      assert.equal(await field(), initial, 'Keep the previous palette while artwork is pending');
      await p.locator('.btn-another').click(); await waitForGate(2);
      await gates[1]('#285cb6');
      await p.waitForFunction(old => document.querySelector('.chroma-home')?.style.getPropertyValue('--chroma-field') !== old, initial);
      const latest = await field();
      await gates[0]('#bf803c'); await p.waitForTimeout(450);
      assert.equal(await field(), latest, 'A late result must not replace the current palette');
      await p.route('**/t/p/w300/**', r => r.abort());
      await p.route('**/t/p/w92/**', r => r.abort());
      await p.locator('.btn-another').click();
      await p.waitForFunction(() => document.querySelector('.chroma-home')?.style.getPropertyValue('--chroma-field') === '#214b45');
      assert.equal(p.errs.length, 0, p.errs.join('\n'));
      console.log('Chroma switching checks passed');
    } finally { await p.ctx.close(); await b.close(); }
    return;
  }
  // Controlled art samples exercise the real image read, not hard-coded CSS variables.
  if (mode === 'chroma') {
    const colors = { amber: '#bf803c', blue: '#285cb6', monochrome: '#888888' };
    const observed = {};
    const value = (p, selector, prop) => p.locator(selector).first().evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop).trim(), prop);
    for (const [name, color] of Object.entries(colors)) {
      const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="${color}"/></svg>`;
      const p = await open(b, port, 'chroma', { artwork });
      try {
        const neutral = await value(p, 'html', '--primary');
        const accent = await value(p, '.chroma-pick', '--primary');
        observed[name] = accent;
        assert.equal(await value(p, 'html', '--bg'), '#14171B');
        assert.equal(await value(p, '.tabbar', '--primary'), neutral);
        assert.equal(await value(p, '.hero', '--star'), accent);
        const ambient = await value(p, '.chroma-pick', '--chroma-field');
        const fade = await p.locator('.hero').evaluate(el => getComputedStyle(el, '::after').backgroundImage);
        assert.ok(fade.includes(ambient), 'Hero must fade into the exact metadata background');
        await shot(p, `chroma--${name}-home`);
        await SCREENS['tonight-filters'](p); await p.waitForTimeout(500);
        assert.equal(await value(p, '.chroma-sheet', '--primary'), accent);
        await shot(p, `chroma--${name}-filters`);
        await B(p, 'Done').click(); await p.waitForTimeout(500);
        await SCREENS.film(p); await p.waitForTimeout(900);
        assert.equal(await value(p, '.film-inner', '--primary'), accent);
        await shot(p, `chroma--${name}-film`);
        await B(p, 'Log a watch').click(); await p.waitForTimeout(900);
        assert.equal(await value(p, '.chroma-sheet', '--primary'), accent);
        await shot(p, `chroma--${name}-log`);
        await B(p, 'Cancel').click(); await p.waitForTimeout(500);
        await tab(p, 1);
        assert.equal(await value(p, '.wall', '--primary'), neutral);
        await shot(p, `chroma--${name}-library`);
        assert.equal(p.errs.length, 0, p.errs.join('\n'));
      } catch (e) { failed++; console.log('FAIL', name, e.message); }
      finally { await p.ctx.close(); }
    }
    console.log('adaptive accents:', observed);
    // CSS registered colors normalize to rgb(); compare observed values across the three cases.
    if (new Set(Object.values(observed)).size !== 3) { failed++; console.log('FAIL: the three artwork palettes must differ'); }
    await b.close(); process.exit(failed ? 1 : 0);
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
