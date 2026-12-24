// Fluxo real do produto: um cliente MCP cria um diagrama pelo stdio e o canvas o devolve.
// Uso: node scripts/verify-flow.mjs <url-do-canvas> <comando que sobe o MCP...>
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const [canvasUrl, command, ...args] = process.argv.slice(2);
const mcp = spawn(command, args, { stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map();
createInterface({ input: mcp.stdout }).on('line', line => {
  if (!line.startsWith('{')) return;
  const message = JSON.parse(line);
  waiting.get(message.id)?.(message);
});

let lastId = 0;
function send(message) {
  mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
}

function call(method, params) {
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`sem resposta em 60s para ${method}`)), 60_000);
    waiting.set(id, message => {
      clearTimeout(timer);
      if (message.error || message.result?.isError) reject(new Error(`${method}: ${JSON.stringify(message)}`));
      else resolve(message.result);
    });
    send({ id, method, params });
  });
}

const shapes = [
  { id: 'verify-api', type: 'rectangle', x: 100, y: 100, width: 180, height: 80, text: 'API' },
  { id: 'verify-db', type: 'rectangle', x: 500, y: 100, width: 180, height: 80, text: 'DB' },
  { type: 'arrow', x: 0, y: 0, startElementId: 'verify-api', endElementId: 'verify-db' },
];

try {
  await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'verify', version: '1' } });
  send({ method: 'notifications/initialized' });
  const { tools } = await call('tools/list', {});
  await call('tools/call', { name: 'batch_create_elements', arguments: { elements: shapes } });
  const { elements } = await (await fetch(`${canvasUrl}/api/elements`)).json();
  const ids = elements.map(element => element.id);
  if (!ids.includes('verify-api') || !ids.includes('verify-db') || !elements.some(e => e.type === 'arrow')) {
    throw new Error(`canvas devolveu ${JSON.stringify(ids)}, esperado verify-api, verify-db e uma seta`);
  }
  console.log(`fluxo MCP ok: ${tools.length} ferramentas, ${elements.length} elementos no canvas`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  mcp.stdin.end();
  // O servidor MCP nem sempre sai com o fim do stdin. Sem isto o script fica preso.
  setTimeout(() => mcp.kill(), 5000).unref();
}
