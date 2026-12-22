// Run from an offline project snapshot. All DB state is synthetic and in memory.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SqliteD1 } from '../../../tests/helpers/sqlite-d1';
import { onRequest as middleware } from '../../../functions/api/_middleware';
import * as investments from '../../../functions/api/investments/index';
import * as investment from '../../../functions/api/investments/[id]';
import * as bulk from '../../../functions/api/investments/bulk-upsert';
import * as prices from '../../../functions/api/prices/index';
import * as ensure from '../../../functions/api/prices/ensure';
import * as settings from '../../../functions/api/settings/index';

globalThis.fetch = async () => { throw new Error('Fixture disallows external fetch'); };
const DB = new SqliteD1(':memory:', false);
for (const migration of readdirSync('migrations').filter(name => name.endsWith('.sql')).sort()) {
  DB.db.exec(readFileSync('migrations/' + migration, 'utf8'));
}
const env = { DB, APP_AUTH_ENFORCE: '1', HOUSEHOLD_LEDGER_MEMBERS: 'qa@example.test', APP_READ_API_KEY: 'test-only-quantdinger' };
const site = 'https://fixture.example.test';
const evidence = JSON.parse(readFileSync(process.argv[2], 'utf8'));
assert.equal(evidence.error, null);
const request = (method: string, path: string, body?: unknown, key?: string) => new Request(site + path, {
  method,
  headers: {
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(key ? { 'x-kidsledger-read-key': key } : {})
  },
  ...(body === undefined ? {} : { body: JSON.stringify(body) })
});
const originHandler = async (method: string, path: string, body: unknown, handler: Function, id?: string) => {
  const response: Response = await handler({ request: request(method, path, body), env, params: { id } });
  const json = await response.json();
  assert.ok(response.ok, JSON.stringify({ method, path, status: response.status, json }));
  return { method, path, status: response.status, json };
};

const seeded = evidence.mockInvestments.filter((row: any) => !['NEW-TW', 'NEW-US', 'SALE'].includes(row.companyName));
seeded.find((row: any) => row.id === 'older/buy').quantity = 10;
seeded.find((row: any) => row.id === 'older/buy').totalAmount = 1002;
seeded.find((row: any) => row.id === 'older/buy').netAmountTwd = 1002;
seeded.push({ ...seeded[0], id: 'partial-sell', companyName: 'partial-sell', date: '2026-12-02', quantity: 6, price: 120, totalAmount: 718, netAmountTwd: 718, action: 'SELL', sellStrategy: 'FIFO' });
// The fixture's NOQUOTE intentionally lacks a US trade FX; seed that legacy row via SQL below.
await originHandler('POST', '/api/investments/bulk-upsert', { items: seeded.filter((row: any) => row.id !== 'missing') }, bulk.onRequestPost);
DB.db.exec(`INSERT INTO investments (id, child_id, date, symbol, company_name, quantity, price, total_amount, action, market)
VALUES ('missing', 'a', '2026-12-01', 'NOQUOTE', 'missing', 1, 10, 12, 'BUY', 'US')`);
const replay = [];
for (const row of evidence.requests) {
  const { method, path, body } = row;
  if (method === 'POST' && path === '/api/prices/ensure' && body.symbol === 'NEWQA') {
    replay.push(await originHandler(method, path, body, ensure.onRequestPost));
  } else if (method === 'POST' && path === '/api/investments' && body.companyName !== 'WRITE-FAIL') {
    replay.push(await originHandler(method, path, body, investments.onRequestPost));
  } else if (method === 'PUT' && path === '/api/investments/older%2Fbuy' && body.quantity === 11) {
    replay.push(await originHandler(method, path, body, investment.onRequestPut, 'older/buy'));
  } else if (method === 'DELETE' && path === '/api/investments/partial-sell') {
    replay.push(await originHandler(method, path, undefined, investment.onRequestDelete, 'partial-sell'));
  }
}
assert.equal(replay.length, 6);
const checks = [];
for (const [path, handler, root] of [
  ['/api/investments', investments.onRequestGet, 'investments'],
  ['/api/prices', prices.onRequestGet, 'prices'],
  ['/api/settings', settings.onRequestGet, 'settings']
] as const) {
  const checked = async (method: string, key?: string) => {
    let nextCount = 0;
    const req = request(method, path, undefined, key);
    const response: Response = await middleware({
      request: req, env, data: {},
      next: async () => { nextCount++; return handler({ request: req, env } as any); }
    } as any);
    assert.equal(nextCount, method === 'GET' && key === env.APP_READ_API_KEY ? 1 : 0);
    return { method, path, status: response.status, data: await response.json() };
  };
  const allowed = await checked('GET', env.APP_READ_API_KEY);
  assert.equal(allowed.status, 200);
  assert.deepEqual(Object.keys(allowed.data), [root]);
  if (root === 'investments') {
    const rows = allowed.data.investments;
    assert.equal(rows.find((row: any) => row.id === 'older/buy').quantity, 11);
    assert.equal(rows.find((row: any) => row.companyName === 'NEW-US').fxRateToTwd, 31.2);
    assert.equal(rows.find((row: any) => row.companyName === 'SALE').action, 'SELL');
    assert.ok(!rows.some((row: any) => ['partial-sell', 'WRITE-FAIL'].includes(row.companyName)));
  } else if (root === 'prices') {
    assert.deepEqual(allowed.data.prices.map((row: any) => [row.symbol, row.price]), [['NEWQA', 0]]);
  } else {
    assert.equal(typeof allowed.data.settings.telegramBotTokenConfigured, 'boolean');
    assert.equal(typeof allowed.data.settings.usdTwdReferenceRate, 'number');
  }
  const denied = await Promise.all([
    checked('GET'), checked('GET', 'wrong'), checked('POST', env.APP_READ_API_KEY),
    checked('PUT', env.APP_READ_API_KEY), checked('DELETE', env.APP_READ_API_KEY)
  ]);
  assert.ok(denied.every(row => row.status === 401), JSON.stringify(denied));
  checks.push({ allowed, denied });
}
process.stdout.write(JSON.stringify({ replay, checks }, null, 2) + '\n');
DB.db.close();
