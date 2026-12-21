// Guarda dos alertas CodeQL: rate limit em memoria e regex de <br> sem backtracking.
import assert from 'node:assert';
import { rateLimit } from '../dist/utils/rateLimit.js';

const mk = () => ({ code: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, send() {} });
const lim = rateLimit(2, 60_000);
let passou = 0;
for (let i = 0; i < 3; i++) lim({ ip: '1.1.1.1' }, mk(), () => passou++);
assert.strictEqual(passou, 2, 'terceira chamada deveria ser bloqueada');
const r = mk();
lim({ ip: '1.1.1.1' }, r, () => assert.fail('nao deveria passar'));
assert.strictEqual(r.code, 429);
lim({ ip: '2.2.2.2' }, mk(), () => passou++);
assert.strictEqual(passou, 3, 'outro IP tem janela propria');

const BR = /<\s{0,16}b\s{0,16}r\s{0,16}\/?\s{0,16}>/gi;
assert.strictEqual('a<br>b< b r / >c'.replace(BR, '\n'), 'a\nb\nc');
const t = Date.now();
'<' .concat(' '.repeat(50000), 'b').replace(BR, '');
assert.ok(Date.now() - t < 500, 'entrada longa nao pode travar');
console.log('OK — rate limit e regex de <br>');
