const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [project, playwright, tailwindFile, evidence] = process.argv.slice(2).map(p => path.resolve(p));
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
  const page = await ctx.newPage();
  page.setDefaultTimeout(7500);
  const saveEvidence = data => fs.writeFileSync(path.join(evidence, `baseline-${width}x${height}.json`), JSON.stringify(data, null, 2) + '\n');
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
    if (method === 'GET' && p === '/api/investments') return route.fulfill({ json: { investments: db } });
    if (method === 'GET' && p === '/api/prices') return route.fulfill({ json: { prices } });
    if (method === 'GET' && Object.hasOwn(fixtures, p)) return route.fulfill({ json: fixtures[p] });
    if (method === 'PUT' && p === '/api/investments/older%2Fbuy' && body?.id === 'older/buy') {
      db[0] = body;
      return route.fulfill({ json: { ok: true } });
    }
    blocked.push({ method, path: p });
    return route.fulfill({ status: 403, json: { error: 'Isolated fixture: request not allowed' } });
  });
  page.on('dialog', async dialog => {
    alerts.push(dialog.message());
    await dialog.dismiss();
  });
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const go = async name => {
    if (width < 1024) await btn('開啟選單').click();
    await btn(name).first().click();
  };
  const cache = () => page.evaluate(() => Object.fromEntries(['investments', 'prices'].map(k => [k, JSON.parse(localStorage.getItem(k))])));
  const capture = {};
  try {
    assert.equal((await page.goto(base + '/')).status(), 200);
    await go('帳務總覽');
    await page.getByText('QA-income', { exact: true }).filter({ visible: true }).first().waitFor();
    capture.dashboard = await page.locator('main').innerText();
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
    const writes = () => requests.filter(r => r.method !== 'GET');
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
    // Check focus containment without submitting any form while locked.
    await edit.click();
    await save.focus();
    await page.evaluate(() => window.dispatchEvent(new Event('kidsledger-website-locked')));
    const lock = page.getByRole('heading', { name: 'KidsLedger 已鎖定' });
    await lock.waitFor();
    capture.lock = await save.evaluate(button => {
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return { pointerCovered: Boolean(hit?.closest('[class*="z-[120]"]')), saveStillFocused: document.activeElement === button, saveDisabled: button.disabled, saveInert: Boolean(button.closest('[inert]')) };
    });
    const inputCount = await page.locator('button:visible, input:visible, select:visible, a[href]:visible').count();
    capture.lock.tabEntersEdit = false;
    for (let i = 0; i <= inputCount; i++) {
      await page.keyboard.press('Tab');
      if (await dialog.evaluate(form => form.contains(document.activeElement))) {
        capture.lock.tabEntersEdit = true;
        break;
      }
    }
    await page.screenshot({ path: path.join(evidence, `locked-${width}x${height}.png`) });
    assert.ok(capture.lock.pointerCovered, 'Lock overlay does not cover the investment dialog');
    assert.ok(!capture.lock.saveStillFocused && !capture.lock.tabEntersEdit, 'Lock overlay does not contain keyboard focus');
    assert.ok(capture.saveLayout.bottom <= height, 'The save button is clipped on initial render');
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
    for (const [width, height] of [[1440, 900], [390, 550]]) {
      if (!await run(browser, width, height)) process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
