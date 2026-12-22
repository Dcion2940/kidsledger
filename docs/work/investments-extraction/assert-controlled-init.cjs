const assert = require('node:assert/strict');
const fs = require('node:fs');

const [base, candidate] = process.argv.slice(2);
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const { requests: baseRequests, ...a } = read(base);
const { requests: candidateRequests, ...b } = read(candidate);
assert.equal(a.error, null, base);
assert.equal(b.error, null, candidate);
// stockTrace retains order and full payload; compare unrelated concurrent requests
// by count and payload. Both complete unmodified request traces remain in evidence.
assert.deepEqual(a, b);
const ordered = rows => rows.map(row => JSON.stringify(row)).sort();
assert.deepEqual(ordered(baseRequests), ordered(candidateRequests));
const stock = a.stockTrace.map(row => row.method + ' ' + row.path).join(' → ');
console.log(`PASS ${a.width}×${a.height}: ${stock}; ${a.priceWrites.length} price cache writes`);
