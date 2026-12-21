import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDashboardSummary } from '../features/dashboard/summary';
import { TransactionType, type Investment, type Price, type Transaction } from '../types';

const date = '2026-12-01';
const entry = (id: string, type: TransactionType, amount: number, childId = 'a'): Transaction => ({
  id, childId, type, amount, date, category: '一般', description: id
});
const trade = (id: string, overrides: Partial<Investment> = {}): Investment => ({
  id, childId: 'a', date, market: 'TW', symbol: 'SAME', companyName: 'Synthetic',
  quantity: 10, price: 100, totalAmount: 1000, netAmountTwd: 1000, action: 'BUY',
  ...overrides
});
const transactions = [
  entry('expense', TransactionType.EXPENSE, 1200),
  entry('other', TransactionType.INCOME, 9000.25, 'b'),
  entry('income', TransactionType.INCOME, 10000),
  entry('legacy', TransactionType.INVESTMENT, 300)
];
const investments = [
  trade('later', { date: '2026-12-02', action: 'SELL', quantity: 4, netAmountTwd: 520 }),
  trade('first'),
  trade('usd', { market: 'US', quantity: 2, netAmountTwd: 6400 }),
  trade('other', { childId: 'b', quantity: 1, netAmountTwd: 400 })
];
const prices: Price[] = [
  { market: 'TW', symbol: ' same ', price: 130 },
  { market: 'US', symbol: 'SAME', price: 120, fxRateToTwd: 32 }
];
const fixture = { selectedChildId: 'a', transactions, investments, prices, usdTwdReferenceRate: 31 };

test('selected person, ledger order, cash flow and separate market quotes', () => {
  const before = structuredClone(fixture);
  const a = buildDashboardSummary(fixture);
  assert.deepEqual(a.transactions.map(t => t.id), ['expense', 'income', 'legacy']);
  assert.deepEqual([a.income, a.expense, a.balance, a.investedInMarket, a.assetDistributionTotal],
    [10000, 1200, 1620, 8460, 10080]);
  assert.deepEqual(a.assetDistributionData, [
    { name: '可用餘額', value: 1620, color: '#10b981' },
    { name: '股市中資金', value: 8460, color: '#f59e0b' }
  ]);
  const b = buildDashboardSummary({ ...fixture, selectedChildId: 'b' });
  assert.deepEqual(b.transactions.map(t => t.id), ['other']);
  assert.deepEqual([b.balance, b.investedInMarket], [8600.25, 130]);
  assert.deepEqual(fixture, before);
});

test('an unmatched person has empty history and zero-valued legend', () => {
  const empty = buildDashboardSummary({ ...fixture, selectedChildId: 'unknown' });
  assert.deepEqual(empty.transactions, []);
  assert.deepEqual([empty.income, empty.expense, empty.balance, empty.investedInMarket, empty.assetDistributionTotal], [0, 0, 0, 0, 0]);
  assert.deepEqual(empty.assetDistributionData.map(s => s.value), [0, 0]);
});

test('uses positive quote FX before the fallback; no price means zero value', () => {
  const summary = (prices: Price[]) => buildDashboardSummary({ ...fixture, prices });
  assert.equal(summary([{ ...prices[0], fxRateToTwd: 4 }, prices[1]]).investedInMarket, 8460);
  assert.equal(summary([prices[0], { ...prices[1], fxRateToTwd: undefined }]).investedInMarket, 8220);
  assert.equal(summary([{ ...prices[1], fxRateToTwd: -5 }]).investedInMarket, 7440);
  assert.equal(summary([]).investedInMarket, 0);
});

test('signed fractional balance is independent of the pie clamp and rounding', () => {
  const summary = (amount: number) => buildDashboardSummary({
    ...fixture, transactions: [entry('income', TransactionType.INCOME, amount)],
    investments: [trade('buy', { netAmountTwd: 100.25 }), trade('missing', { netAmountTwd: undefined })],
    prices: []
  });
  assert.equal(summary(99.5).balance, -0.75);
  assert.equal(summary(99.5).assetDistributionData[0].value, 0);
  assert.equal(summary(101).balance, 0.75);
  assert.equal(summary(101).assetDistributionData[0].value, 1);
});

test('partial sales and liquidation across FIFO, lowest-cost and specified lots', () => {
  const buys = [
    trade('c', { date: '2026-12-02', quantity: 3, totalAmount: 150 }),
    trade('b', { quantity: 2, totalAmount: 160 }),
    trade('a', { quantity: 4, totalAmount: 560 })
  ];
  const value = (...sales: Investment[]) => buildDashboardSummary({
    ...fixture, investments: [...sales, ...buys]
  }).investedInMarket;
  const sell = (overrides: Partial<Investment>) => trade('z', {
    date: '2026-12-02', action: 'SELL', quantity: 5, ...overrides
  });
  assert.equal(value(sell({ sellStrategy: 'FIFO' })), 520);
  assert.equal(value(sell({ sellStrategy: 'LOWEST_COST' })), 520);
  assert.equal(value(sell({ sellStrategy: 'SPECIFIC', sellAllocations: '[{"lotId":"a","quantity":4},{"lotId":"c","quantity":1}]' })), 520);
  assert.equal(value(sell({ sellStrategy: 'SPECIFIC', sellAllocations: 'invalid' })), 520);
  assert.equal(value(sell({ sellStrategy: 'SPECIFIC', sellAllocations: '[{"lotId":"a","quantity":1}]' })), 1040);
  assert.equal(value(sell({ quantity: 9 })), 0);
  assert.equal(value(trade('aa', { action: 'SELL', quantity: 8 })), 650); // only the four shares in id "a" precede this sale
});
