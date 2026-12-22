// Bugs from the Dec 22 2026 hunt that only show in a real browser, each done the way a person would hit it.
// Everything is mocked, like shots.cjs. Serve a build, then: node test/visual/flows.cjs 4173   (exit 1 if any fails; ONLY="On deck" runs the matching ones; ENGINE=webkit: engine.cjs)
const { launch, finger, webkit } = require('./engine.cjs');
const port = process.argv[2] || 4173;
const svgR = (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="#456"/></svg>' });
(async () => {
  const b = await launch();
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
  const t = async (name, fn) => { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { const r = await fn(); if (!r.ok) bad++; console.log((r.ok ? 'PASS ' : 'FAIL ') + name + '  ' + JSON.stringify(r.got)); } catch (e) { bad++; console.log('ERR  ' + name + ' ' + e.message.split('\n').slice(0, 3).join(' | ')); } };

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
  await t('copy date: says so when empty, then shows the date', async () => { const p = await open(); await openFirst(p, 'heat'); await p.locator('.film-page button', { hasText: 'Add a copy' }).click(); await p.waitForTimeout(300);
    const box = p.locator('.date-field'), before = await box.textContent(); await p.locator('#copy-date').fill('2026-12-05'); return { ok: before === 'Pick a date' && /Dec 5, 2026/.test(await box.textContent()), got: [before, await box.textContent()] }; });
  await t('corrected film keeps its copies, watches and On deck spot', async () => { const [a, b] = ['Dawn of the Dead|1978', 'Dawn of the Dead|2004'];
    const p = await open({ 'shelf-userdata': { [a]: { copies: [{ id: 'k1', format: '4K UHD', package: [] }], tags: ['comfort'] } }, 'shelf-watchlog': { [a]: [{ date: '2026-12-20' }] }, 'shelf-deck': [{ key: a, added: '2026-12-21' }] });
    const got = await p.evaluate(() => ['userdata', 'watchlog', 'deck'].map((k) => localStorage.getItem('shelf-' + k)).join()); await openFirst(p, 'dawn of the dead');
    const page = await p.locator('.film-page').last().innerText(); return { ok: !got.includes(a) && got.split(b).length === 4 && got.includes('k1') && /Zack Snyder/.test(page) && /2004/.test(page) && !p.errs.length, got: [got, p.errs] }; });
  await t('film removed on another device while its page is open', async () => { let doc = { version: 1, updatedAt: 1, data: { userData: { 'Heat|1995': { note: 'x' } } } };
    const p = await open({ 'shelf-sync-pass': 'test-passphrase' }, (x) => x.startsWith('/api/sync') ? { doc, version: doc.version, updatedAt: doc.updatedAt } : null);
    await openFirst(p, 'alien'); const k = 'Alien|1979'; doc = { version: 9, updatedAt: 2, data: { ...doc.data, userData: { [k]: { removed: '2026-12-22' } } } };
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(900);
    const covered = await p.locator('.under.covered').count(), pages = await p.locator('.film-page').count(); const rm = (await ud(p))[k]; return { ok: rm?.removed && !(covered && !pages), got: { rm, covered, pages } }; });
  await t('fix the match drops artwork picked from the wrong film', async () => { const p = await open({ 'shelf-userdata': { 'Alien|1979': { backdrop: '/w.jpg', logo: '/w.png', backdropPos: 'top', poster: '/w2.jpg', note: 'n' } } }, (x) => x === '/search/movie' ? { results: [{ id: 5, title: 'Other', release_date: '1979-01-01', poster_path: '/o.jpg' }] } : x === '/movie/5' ? { id: 5, title: 'Other', runtime: 90, credits: {} } : null);
    await openFirst(p, 'alien'); await p.getByText('Edit details').click(); await p.getByText('Wrong film?').click(); await p.waitForTimeout(900); await p.locator('.scrim').getByText('Other').first().click(); await p.waitForTimeout(500); const u = (await ud(p))['Alien|1979']; return { ok: u.match?.tmdb === 5 && !u.backdrop && !u.logo && !u.backdropPos && u.note === 'n', got: { b: u.backdrop, l: u.logo, pos: u.backdropPos, m: u.match?.tmdb } }; });
  await t('Library filter counts match the wall', async () => { const p = await open({ 'shelf-hide-sell': '1', 'shelf-userdata': { 'Alien|1979': { tags: ['sell'], copies: [{ id: 'a1', format: '4K UHD', package: [] }, { id: 'a2', format: '4K', package: [] }] } } }); await tab(p, 1); await p.getByRole('button', { name: /^Filter/ }).first().click(); await p.waitForTimeout(400);
    const chip = p.locator('.fchip', { hasText: /^4K/ }).first(); const n = +(await chip.locator('.n').textContent()); await chip.click(); await p.waitForTimeout(200); await p.locator('.scrim .btn-primary').click(); await p.waitForTimeout(500); const wall = await p.locator('main:not([hidden]) .lib-count').first().textContent(); return { ok: parseInt(wall) === n, got: { n, wall } }; });
  // On deck page: hold and drag with a real touch. `days` ago per film; the last day of the week puts one in Leaving soon.
  const iso = (ago) => { const d = new Date(Date.now() - ago * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const deckPage = async (n, old = []) => { const p = await open(); await tab(p, 1); const keys = await p.evaluate(() => [...new Set([...document.querySelectorAll('main:not([hidden]) .wall [data-key]')].map((e) => e.dataset.key))]);
    await p.evaluate((d) => localStorage.setItem('shelf-deck', d), JSON.stringify(keys.slice(0, n).map((key, i) => ({ key, added: iso(old.includes(i) ? 6 : 0), seen: '9999-12-31' }))));
    await p.reload(); await p.waitForSelector('.tab'); await tab(p, 2); await p.locator('.deck-shelf .shelf-links .link').click(); await p.waitForTimeout(600);
    await p.locator('.film-page').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));   // still sliding in on a slow machine: a touch would miss the rows
    p.touch = await finger(p);
    p.rows = () => p.locator('.deck-row-main').evaluateAll((r) => r.map((e) => e.dataset.key)); p.keys = keys.slice(0, n);
    p.saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('shelf-deck')).map((x) => x.key));
    p.at = async (i) => { const r = await p.locator('.deck-row-main').nth(i).boundingBox(); return { x: r.x + 120, y: r.y + r.height / 2 }; };
    p.drag = async (from, dy, { hold = 520, rest = 0, dx = 0 } = {}) => { const { x, y } = await p.at(from); await p.touch('touchStart', x, y); await p.waitForTimeout(hold); for (let i = 1; i <= 8; i++) { await p.touch('touchMove', x + dx * i / 8, y + dy * i / 8); await p.waitForTimeout(16); } await p.waitForTimeout(rest); await p.touch('touchEnd'); await p.waitForTimeout(450); };
    return p; };
  const moved = (keys, from, to) => { const k = [...keys]; k.splice(to, 0, k.splice(from, 1)[0]); return k; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  await t('On deck page: drag to reorder, first, middle and last', async () => { const p = await deckPage(4); const h = (await p.at(1)).y - (await p.at(0)).y; let want = p.keys; const got = [];
    for (const [from, to] of [[0, 3], [3, 0], [1, 2], [0, 1]]) { await p.drag(from, h * (to - from)); want = moved(want, from, to); got.push(same(await p.rows(), want) && same(await p.saved(), want)); }
    return { ok: got.every(Boolean) && !(await p.locator('.press-scrim').count()) && !p.errs.length, got: [got, p.errs] }; });
  await t('On deck page: sideways drift while dragging doesn\'t swipe back', async () => { const p = await deckPage(3); const h = (await p.at(1)).y - (await p.at(0)).y; await p.drag(0, h, { dx: 200 }); return { ok: same(await p.rows(), moved(p.keys, 0, 1)) && (await p.locator('.film-page').count()) === 1, got: await p.rows() }; });
  await t('On deck page: swipe back and scrolling still work from a row', async () => { const p = await deckPage(14); await p.drag(3, -200, { hold: 0 }); const top = await p.locator('.film-page').evaluate((e) => e.scrollTop); const order = same(await p.rows(), p.keys); await p.drag(5, 0, { hold: 0, dx: 230 }); await p.waitForTimeout(400); const pages = await p.locator('.film-page').count(); return { ok: (top > 50 || webkit) && order && !pages, got: { top, order, pages } }; });
  await t('On deck page: hold and let go opens the menu, a tap opens the film', async () => { const p = await deckPage(3); const { x, y } = await p.at(1); await p.touch('touchStart', x, y); await p.waitForTimeout(700); await p.touch('touchEnd'); await p.waitForTimeout(400); const menu = await p.locator('.press-scrim').count(), pages = await p.locator('.film-page').count();
    const q = await deckPage(3); const a = await q.at(1); await q.touchscreen.tap(a.x, a.y); await q.waitForTimeout(600); return { ok: menu === 1 && pages === 1 && (await q.locator('.film-page').count()) === 2, got: { menu, pages } }; });
  await t('On deck page: right-click opens the menu', async () => { const p = await deckPage(2); await p.locator('.deck-row-main').nth(1).click({ button: 'right' }); await p.waitForTimeout(300); return { ok: (await p.locator('.press-scrim').count()) === 1, got: await p.locator('.press-scrim').count() }; });
  await t('On deck page: Leaving soon reorders on its own, the rest stay put', async () => { const p = await deckPage(5, [1, 3]); const h = (await p.at(1)).y - (await p.at(0)).y; await p.drag(0, h * 4); const [a, b, c, d, e] = p.keys; const one = await p.saved(); await p.drag(4, -h * 4); const two = await p.saved();
    return { ok: same(one, [c, b, e, d, a]) && same(two, [c, d, e, b, a]), got: { keys: p.keys, one, two } }; });
  await t('On deck page: long list scrolls under the finger and stops at the end', async () => { const p = await deckPage(14); const y = (await p.at(0)).y; const bottom = await p.locator('.film-page').evaluate((e) => e.getBoundingClientRect().bottom); await p.drag(0, bottom - 12 - y, { rest: 2500 }); const down = same(await p.rows(), moved(p.keys, 0, 13)); const seen = (await p.at(13)).y; const bar = await p.locator('.list-bar').evaluate((e) => e.getBoundingClientRect().bottom); await p.drag(13, bar + 10 - seen, { rest: 2500 });
    return { ok: down && seen < bottom && same(await p.rows(), p.keys), got: { down, seen, bottom } }; });
  await t('picking another title logo on the film page shows that logo, in its own colors', async () => { const got = [];
    for (const [logo, art] of [['none', {}], ['/black.png', { '/black.png': 'dark:ink', '/white.png': 'light:pale' }]]) { const p = await open({ 'shelf-logo-art-v1': art, 'shelf-userdata': { 'Alien|1979': { logo } } }, (x) => /images$/.test(x) ? { posters: [], backdrops: [], logos: [{ file_path: '/white.png', iso_639_1: 'en', vote_average: 5, vote_count: 1 }] } : null);
      await p.unroute('**/image.tmdb.org/**'); await p.route('**/image.tmdb.org/**', (r) => r.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="${/black/.test(r.request().url()) ? '#000' : '#fff'}"/></svg>` }));
      await openFirst(p, 'alien'); await p.click('.banner-edit'); await p.getByRole('tab', { name: 'Title' }).click(); await p.locator('.picker-grid .picker-item').first().click(); await p.waitForTimeout(700);
      got.push(await p.evaluate(() => { const i = document.querySelector('.film-title img'); return i && [i.className, i.src.split('/').pop()].join(' '); })); }
    return { ok: got.every((x) => x === 'logo-pale logo-in white.png'), got }; });
  await t('tapping the current tab from a stack of pages: the page on screen slides away as it was', async () => { const p = await open(); await openFirst(p, 'alien'); await p.locator('.who').first().click(); await p.waitForTimeout(500); await p.locator('.film-page .wall button').first().click(); await p.waitForTimeout(600);
    const got = await p.evaluate(async () => { const top = () => [...document.querySelectorAll('.film-page')].pop(); const e = top(); e.scrollTop = 300; document.querySelectorAll('.tab')[1].click(); await new Promise((ok) => setTimeout(ok, 80)); return [top() === e, e.scrollTop, e.classList.contains('leaving')]; });
    await p.waitForTimeout(600); got.push(await p.locator('.film-page, .under.covered').count()); return { ok: same(got, [true, 300, true, 0]), got }; });
  await t('Undo after removing a film puts it back on deck too', async () => { const p = await open(); await openFirst(p, 'alien'); const d = ['Heat|1995', 'Alien|1979', 'Jaws|1975'].map((key) => ({ key, added: iso(0), seen: '9999-12-31' }));
    await p.evaluate((d) => localStorage.setItem('shelf-deck', d), JSON.stringify(d)); await p.reload(); await p.waitForSelector('.tab'); await openFirst(p, 'alien'); const x = p.locator('.film-page button.danger'); await x.click(); await x.click(); await p.waitForTimeout(300);
    const deck = () => p.evaluate(() => JSON.parse(localStorage.getItem('shelf-deck')).map((x) => x.key)); const gone = await deck(); await p.locator('.toast button').click(); await p.waitForTimeout(300); const back = await deck();
    return { ok: !gone.includes('Alien|1979') && back.indexOf('Alien|1979') === gone.indexOf('Heat|1995') + 1, got: [gone, back] }; });
  await t('drafts: You counts what the Reviews page lists, owned or not', async () => { const p = await open({ 'shelf-reviews': [{ id: 'd:1', key: 'Nothing I Own|1990', date: '2026-12-01', text: 'x', status: 'draft' }] }); await tab(p, 2); const row = await p.locator('main:not([hidden])').getByText('Reviews', { exact: false }).first().locator('xpath=ancestor-or-self::button').innerText();
    await p.locator('main:not([hidden])').getByText('Reviews', { exact: false }).first().click(); await p.waitForTimeout(700); const n = await p.locator('.film-page .seg-n').first().textContent(); return { ok: /\b1 draft/.test(row) && n === '1', got: [row, n] }; });
  await b.close();
  process.exit(bad ? 1 : 0);
})();
