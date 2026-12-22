// Offline full-site acceptance; all routes, sessions and credentials are synthetic.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [dist, playwright, tailwindFile] = process.argv.slice(2).map(p => path.resolve(p));
assert.ok(dist && playwright && tailwindFile, 'usage: node IPHONE-INCIDENT-ACCEPTANCE.cjs DIST PLAYWRIGHT_CORE TAILWIND_JS');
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
  let serverNow = start, locked = false, row = trade, methodUsed = 'password';
  let pendingLock, releaseLock, pendingPassword, releasePassword;
  const unlockRequests = [];
  const optionsPath = '/api/app-lock/passkeys/auth/options';
  const verifyPath = '/api/app-lock/passkeys/auth/verify';
  await page.addInitScript(() => {
    // Model a platform prompt independently from network latency and simulated time.
    navigator.credentials.get = () => new Promise((resolve, reject) => {
      window.finishPasskey = accepted => {
        delete window.finishPasskey;
        if (!accepted) return reject(new DOMException('Cancelled', 'NotAllowedError'));
        const bytes = new Uint8Array([1, 2, 3]).buffer;
        resolve({ id: 'fixture', type: 'public-key', rawId: bytes, response: {
          clientDataJSON: bytes, authenticatorData: bytes, signature: bytes, userHandle: null
        } });
      };
    });
  });
  const session = () => ({
    enabled: true, ok: true, locked, trusted: false, method: methodUsed,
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
    '/api/app-lock/passkeys': { passkeys: [{ id: 'fixture', deviceName: '合成 Passkey' }] }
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
      await pendingLock;
      locked = true;
      return respond(200, { ok: true });
    }
    if (p === optionsPath && method === 'POST') {
      unlockRequests.push(p);
      assert.equal(locked, true);
      return respond(200, { authentication: { challengeId: 'fixture', publicKey: {
        challenge: 'AQID', rpId: new URL(origin).hostname, allowCredentials: []
      } } });
    }
    if (p === verifyPath && method === 'POST') {
      unlockRequests.push(p);
      assert.equal(locked, true);
      const assertion = req.postDataJSON();
      assert.equal(assertion.challengeId, 'fixture');
      assert.equal(assertion.credential.id, 'fixture');
      assert.equal(assertion.remember, false);
      locked = false;
      methodUsed = 'passkey';
      return respond(200, { ok: true, session: session() });
    }
    if (p === '/api/verify-app-lock-key' && method === 'POST') {
      unlockRequests.push(p);
      assert.equal(locked, true);
      const { password, remember } = req.postDataJSON();
      await pendingPassword;
      if (password !== '2468' || remember !== false) return respond(401, { error: '合成密碼錯誤' });
      locked = false;
      methodUsed = 'password';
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
  const visibility = hidden => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const passkey = () => lock.getByRole('button', { name: '使用 Passkey 解鎖', exact: true });
  const assertLocked = async (posts) => {
    assert.equal(await lock.isVisible(), true);
    assert.deepEqual(await storage(), { locked: true });
    assert.equal(await form.evaluate(el => el.closest('[inert]') !== null), true);
    assert.equal(await form.locator('input').first().evaluate(el => {
      el.focus();
      return document.activeElement === el;
    }), false);
    assert.equal(locks().length, posts);
    assert.equal(writes.length, 0);
  };
  const assertUnlocked = async (method, posts) => {
    await lock.waitFor({ state: 'hidden' });
    assert.deepEqual(await storage(), { locked: false, unlockedAt: serverNow, unlockMethod: method });
    assert.equal(locks().length, posts);
    assert.equal(locked, false);
  };
  const clickPassword = async () => {
    if (width >= 1024) await lock.getByPlaceholder('請輸入密碼').fill('2468');
    else {
      await page.keyboard.press('Escape');
      for (const digit of '2468') await lock.getByRole('button', { name: digit, exact: true }).click();
    }
    await lock.getByRole('button', { name: '送出', exact: true }).click();
    await lock.getByRole('button', { name: '驗證中...' }).waitFor();
  };
  const holdNextLock = () => {
    pendingLock = new Promise(resolve => { releaseLock = resolve; });
    return page.waitForRequest(r => r.url().endsWith(lockPath) && r.method() === 'POST');
  };
  const finishLock = async () => {
    const result = response(lockPath);
    releaseLock();
    assert.equal((await result).status(), 200);
    pendingLock = null;
  };
  const waitForPrompt = async () => {
    for (let i = 0; i < 100; i++) {
      if (await page.evaluate(() => typeof window.finishPasskey === 'function')) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.fail('Passkey prompt did not start');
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
    const field = name => form.getByLabel(name, { exact: true });
    const qty = field('股數'), price = field('單價'), fee = field('手續費');
    const fx = field('匯率'), total = field('成交總額 (含手續費)'), net = field('台幣成本 / 入帳');
    const save = btn('儲存修改');
    const editKeys = async (input, value) => {
      await input.press('ControlOrMeta+a');
      await input.press('Backspace');
      assert.equal(await input.inputValue(), '');
      if (value) await input.pressSequentially(value);
      assert.equal(await input.inputValue(), value);
    };
    const rejectSave = async (fieldName) => {
      await save.click();
      await form.getByRole('alert').filter({ hasText: '請輸入有效的' + fieldName }).waitFor();
      assert.deepEqual(writes, []);
    };
    await editKeys(qty, '');
    await rejectSave('股數');
    await editKeys(qty, '0');
    await rejectSave('股數');
    await editKeys(qty, '10');
    assert.equal(await total.inputValue(), '501');
    await editKeys(qty, '10.5');

    await editKeys(price, '');
    await rejectSave('單價');
    await editKeys(price, '0');
    await rejectSave('單價');
    await editKeys(price, '2.5');

    await editKeys(fee, '0');
    assert.equal(await total.inputValue(), '26.25');
    await editKeys(fee, '');
    assert.equal(await total.inputValue(), '26.25');
    await editKeys(fee, '-1');
    await rejectSave('手續費');
    await editKeys(fee, '1.5');

    await editKeys(fx, '');
    await rejectSave('匯率');
    await editKeys(fx, '0');
    await rejectSave('匯率');
    await editKeys(fx, '32');
    assert.equal(await total.inputValue(), '27.75');
    assert.equal(await net.inputValue(), '888');

    const [market, action] = await form.locator('select').all();
    await market.selectOption('TW');
    assert.equal(await total.inputValue(), '27');
    assert.equal(await net.inputValue(), '27');
    await action.selectOption('SELL');
    assert.equal(await total.inputValue(), '25');
    assert.equal(await net.inputValue(), '25');
    await market.selectOption('US');
    await editKeys(fx, '32');
    assert.equal(await total.inputValue(), '24.75');
    assert.equal(await net.inputValue(), '792');
    await action.selectOption('BUY');

    await editKeys(total, '');
    await rejectSave('成交總額');
    await editKeys(total, '0');
    assert.equal(await net.inputValue(), '0');
    await editKeys(total, '28.25');
    assert.equal(await net.inputValue(), '904');
    await editKeys(net, '-1');
    await rejectSave('台幣成本');
    await editKeys(net, '');
    await rejectSave('台幣成本');
    await editKeys(fee, '');
    await editKeys(total, '28.25');
    assert.equal(await net.inputValue(), '', 'recalculation replaced the cleared amount');
    await form.locator('input[type=date]').fill('2026-12-03');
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
    const first = holdNextLock();
    await advance(2000);
    await first;
    await lock.waitFor();
    await visibility(true);
    await passkey().click();
    await lock.getByRole('button', { name: '驗證 Passkey 中...' }).waitFor();
    await advance(2000);
    assert.deepEqual(unlockRequests, [], 'Passkey options overtook the pending lock');
    await assertLocked(0);
    await finishLock();

    await waitForPrompt();
    await advance(61000);
    await assertLocked(1);
    await page.evaluate(() => window.finishPasskey(false));
    await passkey().waitFor();
    assert.deepEqual(unlockRequests, [optionsPath], 'cancelled prompt must not verify');
    await assertLocked(1);

    await passkey().click();
    await waitForPrompt();
    await advance(61000);
    await assertLocked(1);
    const verified = response(verifyPath);
    await page.evaluate(() => window.finishPasskey(true));
    assert.equal((await verified).status(), 200);
    await assertUnlocked('passkey', 1);
    await checkDraft();
    await advance(59000);
    await checkDraft();
    assert.equal(locks().length, 1);

    // Still hidden: a real, fresh idle window must lock too.
    const second = holdNextLock();
    await advance(1000);
    await second;
    await visibility(false);
    await clickPassword();
    await advance(2000);
    assert.deepEqual(unlockRequests, [optionsPath, optionsPath, verifyPath],
      'password verification overtook the pending lock');
    await assertLocked(1);
    pendingPassword = new Promise(resolve => { releasePassword = resolve; });
    const verifyingPassword = page.waitForRequest(r => r.url().endsWith(unlockPath));
    await finishLock();
    await verifyingPassword;
    await advance(61000);
    await assertLocked(2);
    const passwordResult = response(unlockPath);
    releasePassword();
    assert.equal((await passwordResult).status(), 200);
    await assertUnlocked('password', 2);
    await checkDraft();
    await advance(59000);
    await checkDraft();
    assert.equal(locks().length, 2);
    const third = response(lockPath);
    await advance(1000);
    assert.equal((await third).status(), 200);
    await lock.waitFor();
    await advance(3000);
    await assertLocked(3);
    assert.deepEqual(unlockRequests, [optionsPath, optionsPath, verifyPath, unlockPath]);
    const finalUnlock = response(unlockPath);
    await clickPassword();
    assert.equal((await finalUnlock).status(), 200);
    await assertUnlocked('password', 3);
    await checkDraft();
    await rejectSave('台幣成本');
    await editKeys(net, '0');
    const saved = page.waitForResponse(r => r.url().endsWith(tradePath) && r.request().method() === 'PUT');
    await save.click();
    assert.equal((await saved).status(), 200);
    await form.waitFor({ state: 'detached' });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].method, 'PUT');
    assert.equal(writes[0].path, tradePath);
    const expected = {
      ...trade, date: '2026-12-03', broker: '玉山證券', orderChannel: 'ELECTRONIC',
      quantity: 10.5, price: 2.5, fxRateToTwd: 32, feeAmount: 0, totalAmount: 28.25, netAmountTwd: 0
    };
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(writes[0].body[key], value, 'PUT payload: ' + key);
    }
    await page.locator('main tbody tr').filter({ hasText: '合成股票' }).locator('button').first().click();
    assert.equal(await fee.inputValue(), '0', 'reopened trade must use saved data');
    assert.equal(await net.inputValue(), '0');
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ width, height, result: 'PASS', writes: writes.length, events }));
  } catch (error) {
    process.exitCode = 1;
    console.error(JSON.stringify({ width, height, result: 'FAIL', error: error.message, events, draft, writes, unexpected, errors }));
  } finally {
    releaseLock?.();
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
