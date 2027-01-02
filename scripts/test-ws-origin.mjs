// Guarda contra CSWSH: o upgrade do WebSocket so aceita a propria pagina, a lista extra ou cliente sem Origin.
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';

const probe = net.createServer().listen(0, '127.0.0.1');
await once(probe, 'listening');
const { port } = probe.address();
probe.close();

const server = spawn(process.execPath, ['dist/server.js'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', CANVAS_ALLOWED_ORIGINS: 'https://draw.example.com/' },
  stdio: 'ignore',
});

const upgrade = (headers) => new Promise((resolve) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers });
  ws.on('open', () => { ws.close(); resolve(101); });
  ws.on('unexpected-response', (_req, res) => { resolve(res.statusCode); ws.terminate(); });
  ws.on('error', () => resolve(0));
});

const ACCEPTED = [
  {},
  { Origin: `http://127.0.0.1:${port}` },
  { Origin: `http://localhost:${port}`, Host: `localhost:${port}` },
  // Porta publicada pelo Docker diferente da PORT, e acesso pela rede por IP.
  { Origin: 'http://localhost:8080', Host: 'localhost:8080' },
  { Origin: 'http://192.168.1.10:3000', Host: '192.168.1.10:3000' },
  { Origin: `http://[::1]:${port}`, Host: `[::1]:${port}` },
  { Origin: 'https://draw.example.com', Host: 'draw.example.com' },
];
const REJECTED = [
  { Origin: 'http://evil.example' },
  // DNS rebinding: Origin e Host batem, mas o nome nao e nosso.
  { Origin: `http://evil.example:${port}`, Host: `evil.example:${port}` },
  // Outro app em outra porta da mesma maquina.
  { Origin: 'http://localhost:5555', Host: `localhost:${port}` },
  { Origin: 'null' },
];

try {
  for (let i = 0; (await upgrade({})) !== 101; i++) {
    assert.ok(i < 100, `canvas server nao aceitou WebSocket na porta ${port}`);
    await sleep(100);
  }
  for (const headers of ACCEPTED) {
    assert.strictEqual(await upgrade(headers), 101, `deveria aceitar ${JSON.stringify(headers)}`);
  }
  for (const headers of REJECTED) {
    assert.strictEqual(await upgrade(headers), 403, `deveria recusar ${JSON.stringify(headers)}`);
  }
} finally {
  server.kill();
}
console.log('OK — Origin do WebSocket');
