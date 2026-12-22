// Derived from baseline.cjs; leave the original FAIL fixture unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [project, playwright, tailwindFile, evidence] = process.argv.slice(2).map(p => path.resolve(p));
const mode = process.argv[6] || 'lock';
const strategy = process.argv[7] || 'FIFO';
const controlledBootstrap = ['bootstrap-serial', 'bootstrap-overlap'].includes(mode);
const settledAnonymous = mode === 'anonymous-settled';
const controlledInit = controlledBootstrap || settledAnonymous;
const fullVerification = process.argv[8] === '--complete';
const trackInit = controlledInit || (fullVerification && mode !== 'household');
const XLSX = require(path.join(project, 'node_modules/xlsx'));
const { chromium } = require(playwright);
const tailwind = fs.readFileSync(tailwindFile);
const base = 'http://127.0.0.1:19372';
const day = '2026-12-01';
const trade = (id, fields = {}) => ({
  id, date: day, childId: 'a', market: 'TW', symbol: 'TEST', companyName: id,
  action: 'BUY', quantity: 10, price: 100, feeAmount: 2, totalAmount: 1002,
  netAmountTwd: 1002, ...fields
});
const rows = [
  trade('older/buy'), trade('later-buy', { date: '2026-12-02', price: 80, totalAmount: 802, netAmountTwd: 802 }),
  trade('partial-sell', { date: '2026-12-02', action: 'SELL', quantity: 6, price: 120, totalAmount: 718, netAmountTwd: 718, sellStrategy: 'FIFO' }),
  trade('us-buy', { market: 'US', symbol: 'USQA', quantity: 2, price: 50, feeAmount: 1, totalAmount: 101, fxRateToTwd: 30, netAmountTwd: 3030 }),
  trade('b-buy', { childId: 'b' }),
  trade('missing', { market: 'US', symbol: 'NOQUOTE', quantity: 1, price: 10, totalAmount: 12, netAmountTwd: 0 }),
];
const prices = [
  { symbol: 'TEST', price: 130 },
  { symbol: 'USQA', market: 'US', price: 60, fxRateToTwd: 32 }
];
const user = { name: 'QA', email: 'qa@example.test', picture: '' };
const fixtures = {
  '/api/auth/session': { enabled: true, ok: true, locked: false, trusted: true, method: 'password', expiresAt: Date.now() + 3600000, user },
  '/api/settings': { settings: { aiMentorEnabled: false, idleLockMinutes: 10, usdTwdReferenceRate: 31 } },
  '/api/fx/usd-twd': { rate: 31, source: 'fixture', updatedAt: day },
  '/api/children': { children: ['甲', '乙', '空'].map((name, i) => ({ id: ['a', 'b', 'empty'][i], name: '合成' + name, avatar: 'data:,', role: 'CHILD' })) },
  '/api/transactions': { transactions: [{ id: 'seed', date: day, childId: 'a', type: 'INCOME', category: '一般', description: 'QA-income', amount: 10000 }] },
  '/api/family-cash-records': { records: [] },
  '/api/calendar/status': {}, '/api/calendar/members': { members: [] }, '/api/calendar/events': { events: [] },
  '/api/app-lock/passkeys': { passkeys: [] }
};

async function run(browser, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'zh-TW', timezoneId: 'Asia/Taipei', serviceWorkers: 'block', offline: true });
  const requests = [], blocked = [], alerts = [];
  const db = structuredClone(rows);
  let quoteMode = '';
  let syncMode = '';
  let quoteRows = structuredClone(prices);
  let acceptConfirm = false;
  let releaseSync;
  const cachedRows = [rows[0], rows[1]];
  const barrier = count => {
    let arrive = 0, release;
    const ready = new Promise(resolve => { release = resolve; });
    return () => {
      if (++arrive === count) release();
      return ready;
    };
  };
  const bothGets = barrier(2);
  const bothPosts = barrier(2);
  let childrenGets = 0;
  let releaseSecondInit;
  const firstInitPricesServed = new Promise(resolve => { releaseSecondInit = resolve; });
  const investmentResponses = [];
  const hasCache = controlledBootstrap || ['bootstrap', 'bootstrap-failure', 'read-failure', 'household'].includes(mode);
  if (mode !== 'io' && !['lock', 'baseline'].includes(mode)) db.length = 0;
  if (db[2]) db[2].sellStrategy = strategy;
  if (strategy === 'SPECIFIC') db[2].sellAllocations = JSON.stringify([{ lotId: 'later-buy', quantity: 6 }]);
  let releasePassword, releasePasskey;
  const authRequests = [];
  const allow = kind => new Promise(resolve => {
    if (kind === 'password') releasePassword = resolve;
    else releasePasskey = resolve;
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    navigator.credentials.get = async () => null;
  });
  if (hasCache || trackInit) await page.addInitScript(({ seed, track, trades, quotes }) => {
    if (seed) {
      if (!localStorage.getItem('investments')) localStorage.setItem('investments', JSON.stringify(trades));
      if (!localStorage.getItem('prices')) localStorage.setItem('prices', JSON.stringify(quotes));
    }
    if (track) {
      window.fixturePriceWrites = [];
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        const result = setItem.call(this, key, value);
        if (this === localStorage && key === 'prices') window.fixturePriceWrites.push(JSON.parse(value));
        return result;
      };
    }
  }, { seed: hasCache, track: trackInit, trades: cachedRows, quotes: prices });
  page.setDefaultTimeout(7500);
  const saveEvidence = data => fs.writeFileSync(path.join(evidence, `${mode}-${strategy}-${width}x${height}.json`), JSON.stringify(data, null, 2) + '\n');
  await ctx.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    if (url.href === 'https://cdn.tailwindcss.com/') return route.fulfill({ contentType: 'application/javascript', body: tailwind });
    if (url.origin !== base) return route.abort();
    const p = url.pathname;
    if (!p.startsWith('/api/')) {
      if (method !== 'GET' || (p !== '/' && !/^\/assets\/[\w.-]+$/.test(p))) return route.abort();
      const file = path.join(project, 'dist', p === '/' ? 'index.html' : p);
      if (!fs.existsSync(file)) return route.abort();
      return route.fulfill({ path: file });
    }
    const body = req.postDataJSON();
    requests.push({ method, path: p + url.search, body, actor: req.headers()['x-kidsledger-user-email'] ?? null });
    if ((mode === 'anonymous' || settledAnonymous) && p === '/api/auth/session') return route.fulfill({ status: 401, json: {} });
    if (mode === 'read-failure' && p === '/api/investments') return route.fulfill({ status: 500, json: {} });
    if (p === '/api/investments/bulk-upsert' && method === 'POST' && (controlledBootstrap || ['bootstrap', 'bootstrap-failure'].includes(mode))) {
      assert.deepEqual(body.items.map(item => item.id), cachedRows.map(item => item.id));
      if (mode === 'bootstrap-failure') return route.fulfill({ status: 500, json: {} });
      if (mode === 'bootstrap-overlap') await bothPosts();
      for (const row of body.items) {
        const index = db.findIndex(current => current.id === row.id);
        if (index < 0) db.push(row);
        else db[index] = row;
      }
      db.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
      return route.fulfill({ json: { ok: true } });
    }
    if (p === '/api/prices' && (mode === 'read-failure' || quoteMode === 'error')) return route.fulfill({ status: 500, json: {} });
    if (p === '/api/prices' && quoteMode === 'invalid') return route.fulfill({ json: { prices: null } });
    if (p === '/api/prices/sync' && mode === 'io' && method === 'POST') {
      assert.equal(req.headers()['content-type'], 'application/json');
      assert.equal(req.headers()['x-kidsledger-user-email'], user.email);
      assert.equal(req.postData(), null);
      await new Promise(resolve => { releaseSync = resolve; });
      if (syncMode === 'error') return route.fulfill({ status: 502, json: { error: '合成同步失敗' } });
      if (syncMode === 'success') quoteRows = quoteRows.map(row => row.symbol === 'TEST' ? { ...row, price: 140 } : row);
      return route.fulfill({ json: {
        checkedAt: '2026-12-01T07:23:45Z', updated: syncMode === 'success' ? 1 : 0, skipped: syncMode === 'skipped'
      } });
    }
    if (p === '/api/prices/ensure' && mode === 'io' && method === 'POST' && ['NEWQA', 'FAILQA'].includes(body?.symbol)) {
      if (body.symbol === 'FAILQA') return route.fulfill({ status: 500, json: {} });
      quoteRows.push({ ...body, price: 0, updatedAt: '' });
      return route.fulfill({ json: { ok: true } });
    }
    if (p === '/api/investments' && mode === 'io' && method === 'POST' && ['NEWQA','FAILQA','TEST'].includes(body?.symbol)) {
      if (body.companyName === 'WRITE-FAIL') return route.fulfill({ status: 500, json: { error: '合成寫入失敗' } });
      db.unshift(body);
      return route.fulfill({ json: { ok: true } });
    }
    if (mode === 'io' && method === 'DELETE' && p === '/api/investments/partial-sell') {
      db.splice(db.findIndex(row => row.id === 'partial-sell'), 1);
      return route.fulfill({ json: { ok: true } });
    }
    if (method === 'GET' && p === '/api/investments') {
      const investments = mode === 'bootstrap-overlap' ? [] : structuredClone(db);
      if (mode === 'bootstrap-overlap') await bothGets();
      if (controlledInit) investmentResponses.push(investments.map(row => row.id));
      return route.fulfill({ json: { investments } });
    }
    if (method === 'GET' && p === '/api/prices') {
      await route.fulfill({ json: { prices: quoteRows } });
      if (mode === 'bootstrap-serial') releaseSecondInit();
      return;
    }
    if (mode === 'bootstrap-serial' && method === 'GET' && p === '/api/children' && ++childrenGets === 2) {
      // Block the second init before its Promise.all, until the first has served prices.
      await firstInitPricesServed;
    }
    if (p === '/api/app-lock/passkeys' && method === 'GET') return route.fulfill({ json: { passkeys: [{ id: 'qa', deviceName: 'fixture' }] } });
    if (p === '/api/app-lock/passkeys/auth/options' && method === 'POST') {
      authRequests.push(p);
      await allow('passkey');
      return route.fulfill({ json: { authentication: { publicKey: { challenge: 'cWE', rpId: '127.0.0.1' } } } });
    }
    if (p === '/api/verify-app-lock-key' && method === 'POST') {
      authRequests.push(p);
      await allow('password');
      return body?.password === '2468'
        ? route.fulfill({ json: { ok: true, session: fixtures['/api/auth/session'] } })
        : route.fulfill({ status: 401, json: { error: '合成密碼錯誤' } });
    }
    if (method === 'GET' && Object.hasOwn(fixtures, p)) return route.fulfill({ json: fixtures[p] });
    if (method === 'PUT' && ['/api/investments/older%2Fbuy', '/api/investments/us-buy'].includes(p) && p === '/api/investments/' + encodeURIComponent(body?.id)) {
      if (mode === 'io' && body.quantity === 13) return route.fulfill({ status: 500, json: { error: '合成編輯失敗' } });
      db[db.findIndex(row => row.id === body.id)] = body;
      return route.fulfill({ json: { ok: true } });
    }
    blocked.push({ method, path: p });
    return route.fulfill({ status: 403, json: { error: 'Isolated fixture: request not allowed' } });
  });
  page.on('dialog', async dialog => {
    alerts.push(dialog.message());
    if (acceptConfirm && dialog.type() === 'confirm') await dialog.accept();
    else await dialog.dismiss();
  });
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const go = async name => {
    if (width < 1024) await btn('開啟選單').click();
    await btn(name).first().click();
  };
  const cache = () => page.evaluate(() => Object.fromEntries(['investments', 'prices'].map(k => [k, JSON.parse(localStorage.getItem(k))])));
  const capture = {};
  const waitInit = n => page.waitForFunction(count => window.fixturePriceWrites.length >= count, n, { timeout: 12000 });
  try {
    assert.equal((await page.goto(base + '/')).status(), 200);
    if (controlledInit) {
      if (settledAnonymous) {
        await btn('使用 Google 登入').waitFor();
        assert.equal(await btn('股票投資').count(), 0);
        assert.equal(await page.locator('main').count(), 0);
      } else {
        await go('股票投資');
        await page.getByText('雲端同步正常', { exact: true }).filter({ visible: true }).first().waitFor();
      }
      // Each completed successful init writes the quotes once in the loader and once
      // when applying the snapshot. No fixed sleep and no dependence on login timing.
      const expectedPriceWrites = settledAnonymous ? 2 : 4;
      await waitInit(expectedPriceWrites);
      capture.priceWrites = await page.evaluate(() => window.fixturePriceWrites);
      capture.investmentResponses = investmentResponses;
      capture.snapshot = await cache();
      capture.stockTrace = requests.filter(row => /^\/api\/(investments|prices)/.test(row.path));
      capture.stockPageAccessible = !settledAnonymous;
      assert.equal(capture.priceWrites.length, expectedPriceWrites);
      const get = 'GET /api/investments';
      const bulk = 'POST /api/investments/bulk-upsert';
      const quote = 'GET /api/prices';
      const ordered = mode === 'bootstrap-serial' ? [get, bulk, quote, get, quote]
        : mode === 'bootstrap-overlap' ? [get, get, bulk, bulk, quote, quote] : [get, quote];
      assert.deepEqual(capture.stockTrace.map(row => row.method + ' ' + row.path), ordered);
      const ids = ['later-buy', 'older/buy'];
      assert.deepEqual(investmentResponses, mode === 'bootstrap-serial' ? [[], ids]
        : mode === 'bootstrap-overlap' ? [[], []] : [[]]);
      assert.deepEqual(capture.snapshot.investments.map(row => row.id), settledAnonymous ? [] : ids);
      assert.deepEqual(db.map(row => row.id), settledAnonymous ? [] : ids);
      assert.equal(blocked.length, 0);
      saveEvidence({ width, height, ...capture, alerts, requests, blocked, mockInvestments: db, error: null });
      return true;
    }
    if (trackInit) await waitInit(mode === 'read-failure' ? 2 : 4);
    if (!['lock', 'baseline', 'io'].includes(mode)) {
      if (mode === 'anonymous') {
        await btn('使用 Google 登入').waitFor();
        assert.equal(await btn('股票投資').count(), 0);
        assert.equal(await page.locator('main').count(), 0);
      } else if (mode === 'household') {
        await page.getByText('家庭帳本測試站 · 獨立資料').waitFor();
        assert.equal(await btn('股票投資').count(), 0);
        assert.equal(requests.some(r => /^\/api\/(investments|prices)/.test(r.path)), false);
      } else {
        await go('股票投資');
        await page.getByText('雲端同步正常', { exact: true }).filter({ visible: true }).first().waitFor();
        const snapshot = await cache();
        const ids = snapshot.investments.map(row => row.id);
        const bulk = requests.filter(row => row.path === '/api/investments/bulk-upsert');
        if (mode === 'empty') assert.deepEqual(ids, []);
        else if (mode === 'bootstrap') assert.deepEqual(ids, ['later-buy','older/buy']);
        else assert.deepEqual(ids, ['older/buy','later-buy']);
        if (mode.startsWith('bootstrap')) {
          assert.ok(bulk.length >= 1 && bulk.length <= requests.filter(row => row.path === '/api/investments').length);
          if (mode === 'bootstrap-failure') assert.equal(db.length, 0);
        } else assert.equal(bulk.length, 0);
        if (mode === 'read-failure') assert.deepEqual(snapshot.prices.map(row => row.symbol), ['TEST', 'USQA']);
        capture.snapshot = snapshot;
      }
      assert.equal(blocked.length, 0);
      saveEvidence({ width, height, ...capture, alerts, requests, blocked, mockInvestments: db, error: null });
      return true;
    }
    await go('帳務總覽');
    await page.getByText('QA-income', { exact: true }).filter({ visible: true }).first().waitFor();
    capture.dashboard = await page.locator('main').innerText();
    if (width >= 1024) {
      const downloaded = page.waitForEvent('download');
      await btn('匯出帳本 Excel').click();
      const workbook = XLSX.readFile(await (await downloaded).path());
      capture.excel = Object.fromEntries(workbook.SheetNames.map(name => [
        name, XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 })
      ]));
      assert.ok(capture.excel.Investments.some(row => row[0] === 'b-buy'));
      assert.equal(capture.excel.Investments.length, rows.length + 1);
    }
    await go('股票投資');
    const marketTable = () => page.locator('main table tbody tr').allInnerTexts();
    capture.aHoldings = await marketTable();
    assert.equal(capture.aHoldings.length, 3);
    capture.profit = await page.getByText('已實現損益（台幣）', { exact: true }).locator('..').innerText();
    await page.locator('main tr').filter({ hasText: 'TEST' }).getByRole('button', { name: '查看明細' }).click();
    const details = page.getByRole('heading', { name: 'TEST 持倉明細' }).locator('xpath=../../..');
    capture.lots = await details.locator('tbody tr').allInnerTexts();
    assert.equal(capture.lots.length, 2);
    await details.locator('button').first().click();
    for (const person of ['乙', '空', '甲']) {
      await page.locator('header button').filter({ hasText: '合成' + person }).click();
      capture['holdings' + person] = await marketTable();
    }
    await btn('歷史成交').click();
    capture.history = await marketTable();
    const edit = page.locator('main tr').filter({ hasText: 'older/buy' }).locator('button').first();
    const dialog = page.getByRole('heading', { name: '編輯成交紀錄' }).locator('xpath=ancestor::form[1]');
    const qty = dialog.getByText('股數', { exact: true }).locator('..').locator('input');
    const save = btn('儲存修改');
    const writes = () => requests.filter(r => r.method !== 'GET' && /^\/api\/(investments|prices)/.test(r.path));
    await edit.click();
    await qty.fill('1');
    await btn('取消').click();
    assert.equal(writes().length, 0);
    await edit.click();
    await qty.fill('0');
    await save.click();
    assert.equal(alerts.at(-1), '股票 TEST 的股數必須大於 0');
    assert.equal(writes().length, 0);
    await qty.fill('11');
    capture.editForm = await dialog.locator('input').evaluateAll(xs => xs.map(x => [x.type, x.value]));
    capture.saveLayout = await save.evaluate(button => {
      const rect = button.getBoundingClientRect();
      const footer = button.parentElement.parentElement;
      const body = footer.previousElementSibling;
      return { top: rect.top, bottom: rect.bottom, viewportHeight: innerHeight, formBodyScrolls: body.scrollHeight > body.clientHeight };
    });
    await save.click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(writes().length, 1);
    assert.equal(writes()[0].body.quantity, 11);
    capture.saved = await cache();
    assert.ok(capture.saveLayout.bottom <= height);
    if (height === 550) assert.ok(capture.saveLayout.formBodyScrolls);
    if (mode === 'io') {
      capture.io = {};
      const status = text => page.getByText(text, { exact: true }).filter({ visible: true }).first();
      const newForm = page.locator('main form').filter({ has: page.getByRole('button', { name: '新增', exact: true }) });
      const entry = label => newForm.locator('label').filter({ hasText: label }).locator('..').locator('input,select');
      const add = async (market, symbol, action, name, date, quantity = '2') => {
        await entry(/^市場$/).selectOption(market);
        await entry(/^日期$/).fill(date);
        await entry(/^股票代碼$/).fill(symbol);
        await entry(/^股票名稱$/).fill(name);
        await entry(/^動作$/).selectOption(action);
        await entry(/^股數$/).fill(quantity);
        await entry(/^成交單價/).fill('40');
        await entry(/^手續費/).fill('1');
        if (market === 'US') await entry(/^匯率/).fill('31.2');
        await newForm.getByRole('button', { name: '新增', exact: true }).click();
      };
      let n = writes().length;
      await add('TW','TEST','SELL','OVERSELL','2026-11-30');
      await newForm.getByText(/嘗試賣出 .* 可用持股僅 0 股|嘗試賣出 .*但可用持股僅 0 股/).waitFor();
      assert.equal(writes().length,n);
      const remove = id => page.locator('main tr').filter({ hasText: id }).locator('button').last();
      await remove('older/buy').click();
      assert.equal(writes().length,n);
      acceptConfirm = true;
      const dateInput = dialog.locator('input[type=date]');
      // A sale dated before all purchases is rejected with no edit request.
      const oversell = page.locator('main tr').filter({ hasText: 'partial-sell' }).locator('button').first();
      await oversell.click();
      await dateInput.fill('2026-11-29');
      await save.click();
      assert.match(alerts.at(-1), /可用持股僅 0 股/);
      assert.equal(writes().length,n);
      await btn('取消').click();
      await remove('partial-sell').click();
      await status('雲端同步正常').waitFor();
      assert.equal(writes().at(-1).method,'DELETE');
      for (const scenario of [
        ['TW','NEWQA','BUY','NEW-TW','2026-12-04','雲端同步正常'],
        ['US','FAILQA','BUY','NEW-US','2026-12-05','雲端同步正常'],
        ['TW','TEST','BUY','WRITE-FAIL','2026-12-06','同步失敗'],
        ['TW','TEST','SELL','SALE','2026-12-07','雲端同步正常']
      ]) {
        const [market,symbol,action,name,date,expected] = scenario;
        n = writes().length;
        await add(market,symbol,action,name,date,action === 'SELL' ? '13' : '2');
        await entry(/^股票代碼$/).evaluate(el => el.value);
        await page.waitForFunction(() => document.querySelector('main form input[placeholder="例如 2330"]')?.value === '');
        await status(expected).waitFor();
        assert.deepEqual(writes().slice(n).map(row=>row.path), ['NEWQA','FAILQA'].includes(symbol)
          ? ['/api/prices/ensure','/api/investments'] : ['/api/investments']);
        (capture.io.trades ??= {})[name] = { cache: await cache(), stub: structuredClone(db), sync: expected };
      }
      n = writes().length;
      await remove('older/buy').click();
      assert.match(alerts.at(-1), /^無法刪除此筆紀錄：.*可用持股僅 12 股/);
      assert.equal(writes().length,n);
      await edit.click();
      await qty.fill('13');
      await save.click();
      await dialog.waitFor({ state: 'hidden' });
      await status('同步失敗').waitFor();
      capture.io.failedEdit = { cache: await cache(), stub: structuredClone(db) };
      await btn('持倉總覽').click();
      const update = btn('重新整理股價');
      for (const [sync, quotes] of [['success',''], ['skipped','invalid'], ['skipped','error'], ['error','']]) {
        syncMode = sync;
        quoteMode = quotes;
        releaseSync = null;
        const from = requests.length;
        await update.click();
        await status('同步中...').waitFor();
        assert.equal(await update.isDisabled(), true);
        assert.equal(typeof releaseSync, 'function');
        releaseSync();
        await status(sync === 'error' ? '同步失敗' : '雲端同步正常').waitFor();
        assert.deepEqual(requests.slice(from).map(row => row.path), sync === 'error'
          ? ['/api/prices/sync'] : ['/api/prices/sync','/api/prices']);
        (capture.io.sync ??= []).push({ sync, quotes, cache: await cache(), holdings: await marketTable() });
      }
      await go('帳務總覽');
      capture.io.updatedDashboard = await page.locator('main').innerText();
      await page.reload();
      if (trackInit) await waitInit(4);
      await status('雲端同步正常').waitFor();
      capture.io.reloaded = { cache: await cache(), stub: structuredClone(db) };
      assert.equal(capture.io.reloaded.cache.investments.find(row => row.id === 'older/buy').quantity, 11);
      assert.ok(!capture.io.reloaded.cache.investments.some(row => row.companyName === 'WRITE-FAIL'));
      assert.ok(!capture.io.reloaded.cache.investments.some(row => row.id === 'partial-sell'));
    }
    if (mode === 'lock') {
      const lock = page.getByRole('dialog', { name: 'KidsLedger 已鎖定' });
      const title = lock.getByRole('heading');
      const password = lock.getByPlaceholder('請輸入密碼');
      const passkey = lock.getByRole('button', { name: '使用 Passkey 解鎖' });
      const globalTitle = page.locator('h2').filter({ hasText: /^\s*編輯成交紀錄\s*$/ });
      const form = globalTitle.locator('xpath=ancestor::form[1]');
      const pressLock = () => page.evaluate(() => window.dispatchEvent(new Event('kidsledger-website-locked')));
      const focus = () => lock.evaluate(modal => {
        const el = document.activeElement;
        return { inside: modal.contains(el), key: el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.textContent.trim(), tag: el.tagName };
      });
      const cycle = async (label, reverse = false) => {
        const step = reverse ? 'Shift+Tab' : 'Tab';
        const controls = await lock.locator('input:visible:enabled,button:visible:enabled').count();
        const visited = [];
        for (let i = 0; i < controls + 2; i++) {
          await page.keyboard.press(step);
          const active = await focus();
          assert.ok(active.inside, label);
          visited.push(active.key);
        }
        if (controls) {
          assert.equal(visited[0], visited[controls], label);
          assert.equal(new Set(visited.slice(0, controls)).size, controls, label);
        } else assert.ok(visited.every(key => key === 'KidsLedger 已鎖定'), label);
        capture.lock[label] = visited;
      };
      const fillPassword = async digits => {
        if (width >= 1024) await password.fill(digits);
        else {
          await page.keyboard.press('Escape');
          for (const digit of digits) await lock.getByRole('button', { name: digit, exact: true }).click();
        }
      };
      const unlock = async (digits, expectedSuccess) => {
        await fillPassword(digits);
        await lock.getByRole('button', { name: '送出', exact: true }).click();
        await lock.getByRole('button', { name: '驗證中...' }).waitFor();
        assert.equal(await passkey.isDisabled(), true);
        await cycle('passwordBusy' + digits);
        assert.equal(typeof releasePassword, 'function');
        releasePassword();
        if (expectedSuccess) await lock.waitFor({ state: 'hidden' });
        else await lock.getByText('合成密碼錯誤').waitFor();
      };
      const snapshot = () => form.locator('input,select').evaluateAll(controls => controls.map(el => [el.parentElement.querySelector('label')?.textContent, el.value]));
      const main = page.locator('main');
      const scroll = () => page.evaluate(() => [scrollY, document.querySelector('main').scrollTop, document.activeElement.closest('form')?.querySelector('.overflow-y-auto')?.scrollTop ?? 0]);
      const usEdit = page.locator('main tr').filter({ hasText: 'us-buy' }).locator('button').first();
      await usEdit.click();
      await form.locator('input[type=date]').fill('2026-12-03');
      for (const [label, value] of [['股數', '3'], ['單價', '55'], ['手續費', '2']]) {
        const field = form.locator('label').filter({ hasText: new RegExp('^' + label + '$') }).locator('..').locator('input');
        await field.fill(value);
      }
      const fx = form.locator('input[step="0.001"]');
      await fx.fill('34.5');
      const draft = await snapshot();
      const before = await cache();
      const priorWrites = structuredClone(writes());
      const priorDb = structuredClone(db);
      await save.focus();
      capture.lock = { draft, user, before, priorWrites };
      const buttonRect = await save.boundingBox();
      const beforeScroll = await scroll();
      await pressLock();
      await lock.waitFor();
      capture.lock.initial = await focus();
      assert.equal(capture.lock.initial.tag, width >= 1024 ? 'INPUT' : 'H2');
      assert.ok(capture.lock.initial.inside);
      assert.equal(await form.evaluate(el => !!el.closest('[inert]')), true);
      assert.equal(await main.evaluate(el => !!el.closest('[inert]')), true);
      const { x, y, height: bh, width: bw } = buttonRect;
      const point = { x: x + bw / 2, y: y + bh / 2 };
      assert.equal(await lock.evaluate((el, p) => document.elementFromPoint(p.x, p.y)?.closest('.fixed') === el.parentElement, point), true);
      await page.mouse.click(point.x, point.y);
      if (width < 1024) await page.keyboard.press('Escape');
      await cycle('forward');
      await cycle('backward', true);
      await passkey.focus();
      assert.equal((await focus()).key.trim(), '使用 Passkey 解鎖');
      await page.keyboard.press('Space');
      await lock.getByRole('button', { name: '驗證 Passkey 中...' }).waitFor();
      await cycle('passkeyBusy');
      assert.equal(typeof releasePasskey, 'function');
      releasePasskey();
      await passkey.waitFor();
      assert.equal(await lock.getByText('Passkey 驗證已取消').count(), 0);
      await cycle('passkeyCancelled', true);
      await unlock('1357', false);
      await cycle('passwordRejected', true);
      assert.deepEqual(await snapshot(), draft);
      assert.deepEqual(await cache(), before);
      assert.deepEqual(writes(), priorWrites);
      assert.deepEqual(db, priorDb);
      await unlock('2468', true);
      assert.equal(await globalTitle.evaluate(el => document.activeElement === el), true);
      assert.deepEqual((await scroll()).slice(0, 2), beforeScroll.slice(0, 2));
      assert.deepEqual(await snapshot(), draft);
      assert.deepEqual(writes(), priorWrites);
      await save.click();
      await form.waitFor({ state: 'hidden' });
      assert.equal(writes().length, priorWrites.length + 1);
      assert.equal(writes().at(-1).path, '/api/investments/us-buy');
      await usEdit.click();
      await pressLock();
      await lock.waitFor();
      await unlock('2468', true);
      await btn('取消').click();
      assert.equal(writes().length, priorWrites.length + 1);
      const buyForm = page.getByPlaceholder('例如 2330', { exact: true });
      await buyForm.fill('UNSAVED');
      await pressLock();
      await lock.waitFor();
      await cycle('stockWithoutEdit');
      await unlock('2468', true);
      assert.equal(await main.evaluate(el => document.activeElement === el), true);
      assert.equal(await buyForm.inputValue(), 'UNSAVED');
      await go('帳務總覽');
      await pressLock();
      await lock.waitFor();
      await cycle('dashboard');
      await unlock('2468', true);
      assert.equal(await main.evaluate(el => document.activeElement === el), true);
      await go('股票投資');
      assert.equal(await buyForm.inputValue(), '');
      assert.equal(writes().length, priorWrites.length + 1);
      if (fullVerification) {
        await waitInit(12); // Two initial runs and four successful fake unlocks.
        const mobile = width < 1024;
        await pressLock();
        await lock.waitFor();
        const disappearing = mobile ? lock.getByRole('button', { name: '1', exact: true }) : password;
        await disappearing.focus();
        await page.setViewportSize(mobile ? { width: 1440, height: 900 } : { width: 390, height: 550 });
        const replacement = mobile ? password : title;
        // The title is always rendered. Wait for the layout-specific controls to
        // change before checking where focus landed.
        await disappearing.waitFor({ state: 'detached' });
        await (mobile ? password : lock.getByRole('button', { name: '1', exact: true })).waitFor();
        capture.lock.afterLayoutChange = await focus();
        assert.equal(await replacement.evaluate(el => document.activeElement === el), true, 'focus after replacing the active unlock control');
        assert.equal(await form.count(), 0);
        assert.equal(await main.evaluate(el => !!el.closest('[inert]')), true);
        assert.equal(writes().length, priorWrites.length + 1);
      }
      Object.assign(capture.lock, { after: await cache(), authRequests, savedDraft: writes().at(-1) });
    }
    const error = null;
    saveEvidence({ width, height, ...capture, alerts, requests, blocked, mockInvestments: db, error });
    assert.ok(!error, error);
    assert.equal(blocked.length, 0);
    return true;
  } catch (e) {
    saveEvidence({ width, height, ...capture, alerts, requests, blocked, mockInvestments: db, error: e.message });
    console.error(`${width}x${height}: ${e.message}`);
    return false;
  } finally {
    await ctx.close();
  }
}

(async () => {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--disable-background-networking', '--disable-component-update', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    const sizes = controlledInit && !fullVerification ? [[390, 550]] : [[1440, 900], [390, 550]];
    for (const [width, height] of sizes) {
      if (!await run(browser, width, height)) process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
