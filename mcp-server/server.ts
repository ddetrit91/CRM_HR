// HTTP door of the MCP server. The key is checked before anything else is read or answered.
import { createHash, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { handleMessage, rpcError } from './protocol';

export const MIN_KEY = 24;
const MAX_BODY = 64_000;
const digest = (s: string) => createHash('sha256').update(s).digest();

function send(res: http.ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage): Promise<string | null> {
  if (Number(req.headers['content-length'] ?? 0) > MAX_BODY) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createMcpServer(key: string): http.Server {
  if (key.length < MIN_KEY) throw new Error(`MCP_API_KEY must be at least ${MIN_KEY} characters`);
  const expected = digest(key);
  const allowed = (header = '') => header.startsWith('Bearer ') && timingSafeEqual(digest(header.slice(7)), expected);

  const handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    if (!allowed(req.headers.authorization)) {
      const error = req.headers.authorization ? 'Доступ закрыт: неверный ключ.' : 'Доступ закрыт: нужен ключ в заголовке Authorization: Bearer <ключ>.';
      return send(res, 401, { error }, { 'www-authenticate': 'Bearer', connection: 'close' });
    }
    if (req.headers.origin) return send(res, 403, { error: 'Запросы со страниц сайтов запрещены.' });
    if ((req.url ?? '').split('?')[0] !== '/mcp') return send(res, 404, { error: 'Такого адреса нет. Сервер отвечает на /mcp.' });
    if (req.method !== 'POST') return send(res, 405, { error: 'Поддерживается только POST.' }, { allow: 'POST' });
    const body = await readBody(req);
    if (body === null) return send(res, 413, rpcError(null, -32600, 'Запрос слишком большой.'), { connection: 'close' });
    let message: unknown;
    try {
      message = JSON.parse(body);
    } catch {
      return send(res, 400, rpcError(null, -32700, 'Запрос не похож на JSON.'));
    }
    const answer = await handleMessage(message);
    return answer ? send(res, 200, answer) : send(res, 202);
  };

  return http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      console.error('MCP:', e);
      if (res.headersSent) res.end();
      else send(res, 500, rpcError(null, -32603, 'Внутренняя ошибка сервера.'));
    });
  });
}
