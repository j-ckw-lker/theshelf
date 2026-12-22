// Bugs from the Dec 22 2026 hunt that only show in a real browser, each done the way a person would hit it.
// Everything is mocked, like shots.cjs. Serve a build, then: node test/visual/flows.cjs 4173   (exit 1 if any fails)
const { chromium } = require('playwright');
const port = process.argv[2] || 4173;
const svgR = (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="#456"/></svg>' });
(async () => {
  const b = await chromium.launch();
  const asked = [];   // every /api path the app requested
  const open = async (ls = {}, api = () => null) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/image.tmdb.org/**', svgR);
    await p.route('**/api/**', (r) => { const u = new URL(r.request().url()); const path = u.searchParams.get('path') || u.pathname + u.search; asked.push(path); const j = api(path, u); return j ? r.fulfill({ json: j }) : r.fulfill({ status: 502, json: {} }); });
    await p.addInitScript((ls) => { sessionStorage.setItem('shelf-intro', '1'); if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const k in ls) localStorage.setItem(k, typeof ls[k] === 'string' ? ls[k] : JSON.stringify(ls[k])); } }, ls);
    await p.goto(`http://localhost:${port}/`, { waitUntil: 'load' }); await p.waitForSelector('.tab'); await p.waitForTimeout(700);
    return p;
  };
  const tab = async (p, i, ms = 400) => { await p.locator('.tab').nth(i).click(); await p.waitForTimeout(ms); };
  const search = async (p, q) => { await tab(p, 1); await p.locator('main:not([hidden]) input[type=search]').fill(q); await p.waitForTimeout(300); };
  const first = (p) => p.locator('main:not([hidden]) [data-key]').first();
  const openFirst = async (p, q) => { await search(p, q); await first(p).click(); await p.waitForTimeout(500); };
  const title = (p) => p.locator('.film-page').last().getAttribute('aria-label', { timeout: 800 }).catch(() => null);
  const ud = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('shelf-userdata') || '{}'));
  let bad = 0;
  const t = async (name, fn) => { try { const r = await fn(); if (!r.ok) bad++; console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  ' + JSON.stringify(r.got)); } catch (e) { bad++; console.log('ERR  ' + name + ' ' + e.message.split('\n').slice(0, 3).join(' | ')); } };

  await t('search: accents and curly apostrophe', async () => { const p = await open(); const n = []; for (const q of ['inarritu', 'rosemary’s', 'kieslowski', 'cuaron']) { await search(p, q); n.push(await p.locator('main:not([hidden]) [data-key]').count()); } return { ok: n.filter(Boolean).length >= 2, got: n }; });
  await t('back then tap another film mid-slide', async () => { const p = await open(); await openFirst(p, 'alien'); const before = await title(p);
    await p.locator('.film-page .back').last().click(); await p.waitForTimeout(40);
    await p.evaluate(() => [...document.querySelectorAll('main:not([hidden]) [data-key]')][1].click()); await p.waitForTimeout(700); return { ok: !!(await title(p)) && (await title(p)) !== before, got: [before, await title(p)] }; });
  await t('back then switch tab mid-slide keeps that tab\'s page', async () => { const p = await open(); await tab(p, 2); await p.getByText('Preferences', { exact: true }).first().click(); await p.waitForTimeout(500); await openFirst(p, 'alien');
    await p.locator('.film-page .back').last().click(); await p.waitForTimeout(40); await tab(p, 2, 800); return { ok: (await p.locator('.film-page').count()) === 1, got: await p.locator('.film-page').count() }; });
  await t('note kept when leaving with the keyboard up', async () => { const p = await open(); await openFirst(p, 'alien'); const n = p.locator('#notes'); await n.focus(); await n.pressSequentially('borrowed by Sam'); await p.evaluate(() => document.querySelector('.tab').click()); await p.waitForTimeout(500);
    const got = Object.values(await ud(p)).map((u) => u.note); return { ok: got.includes('borrowed by Sam'), got }; });
  await t('note: typing with pauses, spaces survive', async () => { const p = await open(); await openFirst(p, 'alien'); const n = p.locator('#notes'); await n.focus(); await n.pressSequentially('one '); await p.waitForTimeout(1000); await n.pressSequentially('two'); await p.waitForTimeout(1000); return { ok: (await n.inputValue()) === 'one two', got: await n.inputValue() }; });
  await t('challenge note kept on Done', async () => { const p = await open(); await tab(p, 2); await p.getByText('Cult of Personality 2027').first().click(); await p.waitForTimeout(700); await p.locator('.cop-row button').nth(1).click(); await p.waitForTimeout(400); const n = p.locator('#cop-note'); await n.focus(); await n.pressSequentially('a b '); await p.waitForTimeout(1000); await n.pressSequentially('c'); await p.evaluate(() => document.querySelector('.sheet .right, .scrim .right').click()); await p.waitForTimeout(400);
    const got = await p.evaluate(() => Object.keys(localStorage).filter((k) => /cop/.test(k)).map((k) => localStorage.getItem(k))); return { ok: got.join().includes('a b c'), got }; });
  await t('remove film leaves no blank screen', async () => { const p = await open(); await openFirst(p, 'alien'); const r = p.locator('.film-page button.danger'); await r.click(); await r.click(); await p.waitForTimeout(60); const mid = await p.locator('.under.covered').count(), pages = await p.locator('.film-page').count(); return { ok: !(mid && !pages), got: { covered: mid, pages } }; });
  await t('TV title asks TMDB for the show, not a film', async () => { asked.length = 0; const p = await open(); await openFirst(p, 'cowboy bebop'); await p.waitForTimeout(500); const got = asked.filter((x) => /30991/.test(x)); return { ok: got.length > 0 && !got.some((x) => /movie\/30991|omdb/.test(x)), got }; });
  await t('added film without details is filled in later', async () => { const p = await open({ 'shelf-added': [{ name: 'Zzyzx', year: '2001', tmdb: 777, poster: '/x.jpg', userAdded: true, addedAt: '2026-12-01', histChecked: true }] }, (x) => x === '/movie/777' ? { id: 777, title: 'Zzyzx', runtime: 91, genres: [{ id: 1, name: 'Drama' }], credits: { cast: [], crew: [{ job: 'Director', name: 'A B' }] } } : null); await p.waitForTimeout(500);
    const got = await p.evaluate(() => JSON.parse(localStorage.getItem('shelf-added'))[0]); return { ok: got.runtime === 91, got: { runtime: got.runtime, directors: got.directors } }; });
  await t('poster lookups kept when you leave early', async () => { let n = 0; const p = await open({}, (x) => null); await p.unroute('**/api/**'); await p.route('**/api/**', async (r) => { const u = new URL(r.request().url()); if (u.searchParams.get('path') !== '/search/movie') return r.fulfill({ status: 502, json: {} }); n++; await new Promise((z) => setTimeout(z, n > 6 ? 4000 : 50)); r.fulfill({ json: { results: [{ id: 1, poster_path: '/p.jpg', release_date: '2000' }] } }).catch(() => {}); });
    await tab(p, 2); await p.getByText('Reviews', { exact: false }).first().click(); await p.waitForTimeout(1500); await p.locator('.film-page .back').last().click(); await p.waitForTimeout(600); const got = Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem('shelf-watch-art') || '{}'))).length; return { ok: got > 0, got: { asked: n, kept: got } }; });
  await t('redeemed code sets Digital', async () => { const p = await open();  await openFirst(p, 'heat'); const s = p.locator('.scrim');
    await p.locator('.film-page button', { hasText: 'Add a copy' }).click(); await p.waitForTimeout(300);
    await s.getByRole('button', { name: '4K', exact: true }).first().click(); await s.getByRole('button', { name: '4K', exact: true }).nth(1).click(); await s.getByRole('button', { name: 'Save' }).click(); await p.waitForTimeout(300);
    const before = Object.values(await ud(p)).find((x) => x.copies);
    await p.locator('.copy-row').last().click(); await p.waitForTimeout(300); await s.getByRole('button', { name: 'Not redeemed' }).click(); await s.getByRole('button', { name: 'Save' }).click(); await p.waitForTimeout(300);
    const u = Object.values(await ud(p)).find((x) => x.copies); return { ok: u.digital === '4K', got: [before.digital, u.digital] }; });
  await t('film removed on another device while its page is open', async () => { let doc = { version: 1, updatedAt: 1, data: { userData: { 'Heat|1995': { note: 'x' } } } };
    const p = await open({ 'shelf-sync-pass': 'test-passphrase' }, (x) => x.startsWith('/api/sync') ? { doc, version: doc.version, updatedAt: doc.updatedAt } : null);
    await openFirst(p, 'alien'); const k = 'Alien|1979'; doc = { version: 9, updatedAt: 2, data: { ...doc.data, userData: { [k]: { removed: '2026-12-22' } } } };
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(900);
    const covered = await p.locator('.under.covered').count(), pages = await p.locator('.film-page').count(); const rm = (await ud(p))[k]; return { ok: rm?.removed && !(covered && !pages), got: { rm, covered, pages } }; });
  await t('fix the match drops artwork picked from the wrong film', async () => { const p = await open({ 'shelf-userdata': { 'Alien|1979': { backdrop: '/w.jpg', logo: '/w.png', backdropPos: 'top', poster: '/w2.jpg', note: 'n' } } }, (x) => x === '/search/movie' ? { results: [{ id: 5, title: 'Other', release_date: '1979-01-01', poster_path: '/o.jpg' }] } : x === '/movie/5' ? { id: 5, title: 'Other', runtime: 90, credits: {} } : null);
    await openFirst(p, 'alien'); await p.getByText('Edit details').click(); await p.getByText('Wrong film?').click(); await p.waitForTimeout(900); await p.locator('.scrim').getByText('Other').first().click(); await p.waitForTimeout(500); const u = (await ud(p))['Alien|1979']; return { ok: u.match?.tmdb === 5 && !u.backdrop && !u.logo && !u.backdropPos && u.note === 'n', got: { b: u.backdrop, l: u.logo, pos: u.backdropPos, m: u.match?.tmdb } }; });
  await t('Library filter counts match the wall', async () => { const p = await open({ 'shelf-hide-sell': '1', 'shelf-userdata': { 'Alien|1979': { tags: ['sell'], copies: [{ id: 'a1', format: '4K UHD', package: [] }, { id: 'a2', format: '4K', package: [] }] } } }); await tab(p, 1); await p.getByRole('button', { name: /^Filter/ }).first().click(); await p.waitForTimeout(400);
    const chip = p.locator('.fchip', { hasText: /^4K/ }).first(); const n = +(await chip.locator('.n').textContent()); await chip.click(); await p.waitForTimeout(200); await p.locator('.scrim .btn-primary').click(); await p.waitForTimeout(500); const wall = await p.locator('main:not([hidden]) .lib-count').first().textContent(); return { ok: parseInt(wall) === n, got: { n, wall } }; });
  await b.close();
  process.exit(bad ? 1 : 0);
})();
