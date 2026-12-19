// Start: npm run mcp. Listens on this computer only; the key is MCP_API_KEY in .env.local.
import fs from 'node:fs';
import path from 'node:path';
import { createMcpServer, MIN_KEY } from './server';

process.chdir(path.join(__dirname, '..')); // the database path is relative to the project
if (fs.existsSync('.env.local')) process.loadEnvFile('.env.local');

const key = (process.env.MCP_API_KEY ?? '').trim();
const port = Number(process.env.MCP_PORT || 3200);

if (key.length < MIN_KEY) {
  console.error(key ? `Ключ MCP_API_KEY слишком короткий: нужно не меньше ${MIN_KEY} символов.` : 'Нет ключа. Впишите MCP_API_KEY=... в файл .env.local и запустите снова.');
  process.exit(1);
}

createMcpServer(key)
  .on('error', (e: NodeJS.ErrnoException) => {
    console.error(e.code === 'EADDRINUSE' ? `Порт ${port} занят: возможно, MCP-сервер уже запущен.` : `Сервер не запустился: ${e.message}`);
    process.exit(1);
  })
  .listen(port, '127.0.0.1', () => console.log(`MCP-сервер работает: http://127.0.0.1:${port}/mcp (остановить: Ctrl+C)`));
