// Standalone regression derived from comparison-final.cjs; serves a built site only via route.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [dist, playwright, tailwindFile] = process.argv.slice(2).map(p => path.resolve(p));
assert.ok(dist && playwright && tailwindFile, 'usage: node idle-unlock.cjs DIST PLAYWRIGHT_CORE TAILWIND_JS');
const { chromium } = require(playwright);
const tailwind = fs.readFileSync(tailwindFile);
const origin = 'https://kidsledger-idle.test';
const start = Date.parse('2026-12-01T04:00:00Z');
const user = { name: 'QA', email: 'qa@example.test', picture: '' };
const trade = {
  id: 'us/buy', childId: 'a', date: '2026-12-01', market: 'US', symbol: 'USQA',
  companyName: '合成股票', action: 'BUY', quantity: 2, price: 50, feeAmount: 1,
  totalAmount: 101, fxRateToTwd: 30, netAmountTwd: 3030,
  broker: '', orderChannel: 'ELECTRONIC', tradeCurrency: 'USD', settlementCurrency: 'TWD', feeCurrency: 'USD'
};

async function run(browser, width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, timezoneId: 'Asia/Taipei', serviceWorkers: 'block', offline: true
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const events = [], writes = [], unexpected = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let serverNow = start, locked = false, row = trade, pendingPassword, releasePassword;
  const session = () => ({
    enabled: true, ok: true, locked, trusted: false, method: 'password',
    expiresAt: serverNow + 3600000, user
  });
  const reads = {
    '/api/settings': { settings: { aiMentorEnabled: false, idleLockMinutes: 1, usdTwdReferenceRate: 31 } },
    '/api/fx/usd-twd': { rate: 31, source: 'fixture' },
    '/api/children': { children: [{ id: 'a', name: '合成甲', avatar: 'data:,', role: 'CHILD' }] },
    '/api/transactions': { transactions: [] },
    '/api/prices': { prices: [{ symbol: 'USQA', market: 'US', price: 60, fxRateToTwd: 32 }] },
    '/api/family-cash-records': { records: [] },
    '/api/calendar/status': {}, '/api/calendar/members': { members: [] }, '/api/calendar/events': { events: [] },
    '/api/app-lock/passkeys': { passkeys: [] }
  };
  const tradePath = '/api/investments/us%2Fbuy';
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const method = req.method();
    if (url.href === 'https://cdn.tailwindcss.com/') {
      return route.fulfill({ contentType: 'application/javascript', body: tailwind });
    }
    if (url.origin !== origin) return route.abort();
    if (method === 'GET' && (p === '/' || /^\/assets\/[\w.-]+$/.test(p))) {
      return route.fulfill({ path: path.join(dist, p === '/' ? 'index.html' : p) });
    }
    const respond = (status, json) => {
      events.push({ atMs: serverNow - start, method, path: p, status });
      return route.fulfill({ status, json });
    };
    if (p === '/api/auth/session' && method === 'GET') return route.fulfill({ json: session() });
    if (p === '/api/auth/lock' && method === 'POST') {
      locked = true;
      return respond(200, { ok: true });
    }
    if (p === '/api/verify-app-lock-key' && method === 'POST') {
      const { password, remember } = req.postDataJSON();
      await pendingPassword;
      if (password !== '2468' || remember !== false) return respond(401, { error: '合成密碼錯誤' });
      locked = false;
      return respond(200, { ok: true, session: session() });
    }
    if (method === 'GET' && Object.hasOwn(reads, p)) return route.fulfill({ json: reads[p] });
    if (method === 'GET' && p === '/api/investments') return route.fulfill({ json: { investments: [row] } });
    if (method !== 'GET' && p.startsWith('/api/investments')) {
      writes.push({ path: p, method, body: req.postDataJSON() });
      if (method === 'PUT' && p === tradePath && !locked) {
        row = req.postDataJSON();
        return respond(200, { ok: true });
      }
    }
    unexpected.push({ method, path: p });
    return route.fulfill({ status: 403, json: { error: 'Blocked by fixture' } });
  });
  const lockPath = '/api/auth/lock';
  const unlockPath = '/api/verify-app-lock-key';
  const locks = () => events.filter(e => e.path === lockPath);
  const lock = page.getByRole('dialog', { name: 'KidsLedger 已鎖定' });
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const title = page.locator('h2').filter({ hasText: /^\s*編輯成交紀錄\s*$/ });
  const form = title.locator('xpath=ancestor::form[1]');
  const snapshot = () => form.locator('input,select,textarea').evaluateAll(xs => xs.map(x => [x.type, x.value]));
  const storage = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('kidsledger_app_lock_session')));
  const response = p => page.waitForResponse(r => new URL(r.url()).pathname === p && r.request().method() === 'POST');
  // Advance the simulated backend clock with the page, so nothing depends on the host's wall clock.
  const advance = async ms => {
    serverNow += ms;
    await page.clock.fastForward(ms);
  };
  const unlock = async (digits, status, pendingMs = 0) => {
    if (width >= 1024) await lock.getByPlaceholder('請輸入密碼').fill(digits);
    else {
      await page.keyboard.press('Escape');
      for (const digit of digits) await lock.getByRole('button', { name: digit, exact: true }).click();
    }
    pendingPassword = new Promise(resolve => { releasePassword = resolve; });
    const request = page.waitForRequest(r => new URL(r.url()).pathname === unlockPath);
    await lock.getByRole('button', { name: '送出', exact: true }).click();
    await request;
    await lock.getByRole('button', { name: '驗證中...' }).waitFor();
    // The handler is gated until explicitly released; advance while it is in flight.
    const before = locks().length;
    if (pendingMs) await advance(pendingMs);
    assert.equal(await lock.isVisible(), true);
    assert.deepEqual(await storage(), { locked: true });
    assert.equal(locks().length, before);
    assert.equal(writes.length, 0);
    const result = response(unlockPath);
    releasePassword();
    assert.equal((await result).status(), status);
    if (status === 401) await lock.getByText('合成密碼錯誤').waitFor();
    else {
      // Let React apply the response before crossing the next idle timer tick.
      const settled = lock.getByRole('button', { name: '驗證中...' });
      await settled.waitFor({ state: 'hidden' });
      await advance(1000);
      const state = await storage();
      if (state?.locked) {
        // Wait for the intercepted POST to be recorded before printing the baseline evidence.
        for (let i = 0; i < 20 && locks().length === before; i++) {
          await new Promise(resolve => setTimeout(resolve, 25));
        }
      }
      assert.equal(locks().length, before, 'unlock 200 caused an immediate extra POST /api/auth/lock');
      assert.deepEqual(state, { locked: false, unlockedAt: serverNow - 1000, unlockMethod: 'password' });
      await lock.waitFor({ state: 'hidden' });
    }
  };
  let draft;
  try {
    await page.clock.install({ time: start - 1000 });
    await page.clock.pauseAt(start);
    assert.equal((await page.goto(origin + '/')).status(), 200);
    if (width < 1024) await btn('開啟選單').click();
    await btn('股票投資').first().click();
    await page.getByText('雲端同步正常', { exact: true }).first().waitFor({ state: 'attached' });
    await btn('歷史成交').click();
    await page.locator('main tbody tr').filter({ hasText: '合成股票' }).locator('button').first().click();
    await form.locator('input[type=date]').fill('2026-12-03');
    for (const [name, value] of [['股數', '3'], ['單價', '55'], ['手續費', '2']]) {
      await form.locator('label').filter({ hasText: new RegExp('^' + name + '$') }).locator('..').locator('input').fill(value);
    }
    await form.locator('input[step="0.001"]').fill('34');
    draft = await snapshot();
    const checkDraft = async () => {
      assert.deepEqual(await snapshot(), draft);
      assert.equal(await btn('儲存修改').isEnabled(), true);
      assert.equal(await form.evaluate(el => Boolean(el.closest('[inert]'))), false);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsledger_user'))?.email), user.email);
      assert.equal(await page.locator('header').getByText('合成甲', { exact: true }).first().isVisible(), true);
      assert.equal(await page.getByRole('heading', { name: '歷史成交清單' }).isVisible(), true);
      assert.equal(await page.locator('main tbody tr').filter({ hasText: '合成股票' }).count(), 1);
    };
    await advance(58000);
    assert.equal(locks().length, 0);
    await checkDraft();
    const first = response(lockPath);
    await advance(2000);
    assert.equal((await first).status(), 200);
    await lock.waitFor();
    assert.equal(locks().length, 1);
    await unlock('1357', 401, 7000);
    assert.equal(await lock.isVisible(), true);
    assert.deepEqual(await snapshot(), draft);
    await unlock('2468', 200, 17000);
    await checkDraft();
    await advance(57000); // 58 seconds after the successful unlock.
    assert.equal(locks().length, 1);
    assert.equal(await lock.isVisible(), false);
    await checkDraft(); // DOM reads only: no activity resets between idle checks.
    const second = response(lockPath);
    await advance(2000);
    assert.equal((await second).status(), 200);
    await lock.waitFor();
    await advance(5000);
    assert.equal(locks().length, 2);
    assert.deepEqual(await snapshot(), draft);
    await unlock('2468', 200);
    await checkDraft();
    await btn('儲存修改').click();
    await form.waitFor({ state: 'hidden' });
    assert.deepEqual(writes, [{
      path: tradePath, method: 'PUT',
      body: { ...trade, date: '2026-12-03', quantity: 3, price: 55, feeAmount: 2,
        totalAmount: 167, fxRateToTwd: 34, netAmountTwd: 5678 }
    }]);
    assert.deepEqual(events.map(e => [e.path, e.status]), [
      [lockPath, 200], [unlockPath, 401], [unlockPath, 200],
      [lockPath, 200], [unlockPath, 200], [tradePath, 200]
    ]);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ width, height, result: 'PASS', events, draft, writes }));
  } catch (error) {
    process.exitCode = 1;
    console.error(JSON.stringify({ width, height, result: 'FAIL', error: error.message, events, draft, writes, unexpected, errors }));
  } finally {
    releasePassword?.();
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--disable-background-networking', '--disable-component-update', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    for (const [width, height] of [[390, 550], [1440, 900]]) await run(browser, width, height);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
