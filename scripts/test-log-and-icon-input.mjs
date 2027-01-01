// Guarda dos alertas CodeQL: valor logado em uma linha so e SVG remoto conferido antes do cache.
import assert from 'node:assert';
import fs from 'node:fs';
import ts from 'typescript';
import { resolveIconRef } from '../dist/officialIcons.js';

const source = fs.readFileSync(new URL('../frontend/src/logSafe.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { logSafe } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

assert.strictEqual(logSafe('a\nb\r\x1b[31mc'), 'a b  [31mc');
assert.strictEqual(logSafe(3), '3');
assert.strictEqual(logSafe(undefined), 'undefined');
assert.strictEqual(logSafe({ type: 'x\ny' }), '{"type":"x\\ny"}');
assert.ok(!logSafe(new Error('boom\nforged')).includes('\n'));

class FakeHtmlResponse {
  ok = true;
  async text() { return '<!doctype html><p>maintenance</p>'; }
}
globalThis.fetch = async () => new FakeHtmlResponse();
// Nome unico por execucao: um cache antigo nao pode mascarar o teste.
await assert.rejects(resolveIconRef(`iconify:test:not-svg-${process.pid}-${Date.now()}`), /non-SVG content/);

console.log('ok: log em uma linha e SVG remoto validado');
