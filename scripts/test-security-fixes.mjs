// Guarda dos alertas CodeQL: rate limit em memoria e regex de <br> sem backtracking.
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import express from 'express';
import { rateLimit } from '../dist/utils/rateLimit.js';

// App real: o express-rate-limit é assíncrono e depende de req.app.
const app = express();
app.set('trust proxy', 'loopback');
app.get('/x', rateLimit(2, 60_000), (_req, res) => res.send('ok'));
const mini = app.listen(0, '127.0.0.1');
await once(mini, 'listening');
const call = (ip) => fetch(`http://127.0.0.1:${mini.address().port}/x`, { headers: { 'X-Forwarded-For': ip } });
for (let i = 0; i < 2; i++) assert.strictEqual((await call('1.1.1.1')).status, 200);
const blocked = await call('1.1.1.1');
assert.strictEqual(blocked.status, 429, 'terceira chamada deveria ser bloqueada');
assert.ok(Number(blocked.headers.get('retry-after')) > 0, 'faltou Retry-After');
assert.strictEqual((await call('2.2.2.2')).status, 200, 'outro IP tem janela propria');
mini.close();

// Rota real do canvas server: GET / aceita 120 por minuto e devolve 429 na 121a.
const port = 34000 + Math.floor(Math.random() * 2000);
const server = spawn(process.execPath, ['dist/server.js'], {
  cwd: new URL('..', import.meta.url),
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error' },
  stdio: 'ignore',
});
const url = `http://127.0.0.1:${port}`;
try {
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/health`).then((r) => r.ok, () => false)) break;
    assert.ok(i < 100, `canvas server nao respondeu em ${url}/health`);
    await sleep(100);
  }
  for (let i = 1; i <= 120; i++) {
    const page = await fetch(`${url}/`);
    // 404 so quando o frontend nao foi compilado (test:ci compila so o server).
    assert.ok([200, 404].includes(page.status), `GET / devolveu ${page.status} na chamada ${i}`);
  }
  assert.strictEqual((await fetch(`${url}/`)).status, 429, 'GET / deveria limitar na chamada 121');
  assert.strictEqual((await fetch(`${url}/health`)).status, 200, '/health segue sem limite');
} finally {
  server.kill();
}

const BR = /<\s{0,16}b\s{0,16}r\s{0,16}\/?\s{0,16}>/gi;
assert.strictEqual('a<br>b< b r / >c'.replace(BR, '\n'), 'a\nb\nc');
const t = Date.now();
'<' .concat(' '.repeat(50000), 'b').replace(BR, '');
assert.ok(Date.now() - t < 500, 'entrada longa nao pode travar');
console.log('OK — rate limit e regex de <br>');
await import('./test-ws-origin.mjs');
