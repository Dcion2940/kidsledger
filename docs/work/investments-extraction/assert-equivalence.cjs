const assert = require('node:assert/strict');
const fs = require('node:fs');

const [base, candidate, lock, page, final] = process.argv.slice(2);
const read = (dir, file) => JSON.parse(fs.readFileSync(dir + '/' + file, 'utf8'));
function normalise(run) {
  const ids = new Map(run.requests.filter(row => row.method === 'POST' && row.path === '/api/investments')
    .map((row, index) => [row.body.id, 'generated-' + index]));
  return JSON.parse(JSON.stringify(run), (_key, value) => ids.get(value) ?? value);
}
function compare(before, after, label) {
  assert.equal(before.error, null, label);
  assert.equal(after.error, null, label);
  const { requests: left, ...a } = normalise(before);
  const { requests: right, ...b } = normalise(after);
  assert.deepEqual(a, b, label);
  // Two existing init effects overlap when the fake session returns. Preserve raw traces,
  // compare the exact writes and their payloads, and compare reads without imposing a
  // total order on the independent init chains. The fixture asserts POST→GET for each sync.
  const sortedReads = rows => rows.filter(row => row.method === 'GET').map(row => JSON.stringify(row)).sort();
  const writes = rows => rows.filter(row => row.method !== 'GET');
  assert.deepEqual(writes(left), writes(right), label + ': write order');
  assert.deepEqual(sortedReads(left), sortedReads(right), label + ': read payloads and counts');
}
const compareAndReport = (...args) => {
  try {
    compare(...args);
    console.log('PASS ' + args[2]);
  } catch (error) {
    console.error('FAIL ' + error.message);
    process.exitCode = 1;
  }
};
for (const size of ['1440x900', '390x550']) {
  for (const mode of ['io', 'empty', 'bootstrap', 'bootstrap-failure', 'read-failure', 'anonymous']) {
    const file = mode + '-FIFO-' + size + '.json';
    compareAndReport(read(base, file), read(final, file), 'baseline/final ' + file);
  }
  for (const strategy of ['LOWEST_COST', 'SPECIFIC']) {
    const file = 'baseline-' + strategy + '-' + size + '.json';
    compareAndReport(read(candidate, file), read(page, file), 'baseline/page ' + file);
  }
  const file = 'lock-FIFO-' + size + '.json';
  compareAndReport(read(lock, file), read(page, file), 'lock/page ' + file);
  compareAndReport(read(lock, file), read(final, file), 'lock/final ' + file);
  const original = read(candidate, 'baseline-FIFO-' + size + '.json');
  const locked = read(lock, file);
  for (const key of ['dashboard', 'excel', 'aHoldings', 'profit', 'lots', 'holdings乙', 'holdings空', 'holdings甲', 'history', 'editForm', 'saveLayout', 'saved']) {
    assert.deepEqual(locked[key], original[key], size + ' before lock: ' + key);
  }
  assert.deepEqual(locked.requests.slice(0, original.requests.length).map(row => JSON.stringify(row)).sort(),
    original.requests.map(row => JSON.stringify(row)).sort(), size + ' before lock');
  console.log('PASS ' + size + ' before lock');
}
