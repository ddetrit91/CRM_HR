// Claude Code runs this (headersHelper in .mcp.json) to get the key, so the key lives only in .env.local.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env.local', import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);

const key = (process.env.MCP_API_KEY ?? '').trim();
if (key) {
  console.log(JSON.stringify({ Authorization: `Bearer ${key}` }));
} else {
  console.error('MCP_API_KEY is empty in .env.local');
  process.exitCode = 1;
}
