const assert = require('node:assert/strict');
const fs = require('node:fs');

const [before, after] = process.argv.slice(2);
function read(file) {
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!run.requests) {
    // The local D1 replay uses the generated IDs from the browser capture.
    const created = new Set(['NEW-TW', 'NEW-US', 'SALE']);
    const rows = run.checks.find(check => check.allowed.path === '/api/investments').allowed.data.investments;
    for (const row of rows) {
      if (created.has(row.companyName)) row.id = 'generated-' + row.companyName;
    }
    return run;
  }
  assert.equal(run.error, null, file);
  const ids = new Map(run.requests.filter(row => row.method === 'POST' && row.path === '/api/investments')
    .map((row, i) => [row.body.id, 'generated-' + i]));
  return JSON.parse(JSON.stringify(run), (_, value) => ids.get(value) ?? value);
}
const { requests: traceA, ...a } = read(before);
const { requests: traceB, ...b } = read(after);
assert.deepEqual(a, b);
if (traceA) {
  // Preserve exact write order, payloads and per-sync POST→GET assertions made by
  // the fixture. Parallel startup reads retain their raw order in the evidence;
  // their counts and payloads are compared independently of scheduling.
  const reads = trace => trace.filter(row => row.method === 'GET').map(row => JSON.stringify(row)).sort();
  const writes = trace => trace.filter(row => row.method !== 'GET');
  assert.deepEqual(writes(traceA), writes(traceB));
  assert.deepEqual(reads(traceA), reads(traceB));
}
console.log('PASS ' + require('node:path').basename(after));
