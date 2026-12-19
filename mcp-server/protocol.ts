// The part of the Model Context Protocol this server needs: JSON-RPC messages, no sessions, no streaming.
import { retryBusy, UserError } from './errors';
import { TOOLS } from './tools';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

export const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const ok = (id: unknown, result: Obj) => ({ jsonrpc: '2.0', id, result });

async function callTool(id: unknown, params: Obj) {
  const tool = TOOLS.find((t) => t.name === params.name);
  if (!tool) return rpcError(id, -32602, `Нет такой возможности: «${String(params.name)}». Есть: ${TOOLS.map((t) => t.name).join(', ')}.`);
  const answer = (text: string, isError = false) => ok(id, { content: [{ type: 'text', text }], isError });
  const args = params.arguments ?? {};
  if (!isObj(args)) return answer('Параметры должны быть объектом.', true);
  const extra = Object.keys(args).filter((k) => !Object.hasOwn(tool.inputSchema.properties, k));
  if (extra.length) return answer(`Лишние параметры: ${extra.join(', ')}.`, true);
  try {
    return answer(await retryBusy(() => tool.run(args)));
  } catch (e) {
    if (e instanceof UserError) return answer(e.message, true);
    console.error(`${tool.name}:`, e);
    return answer('Не получилось выполнить запрос: внутренняя ошибка сервера. Подробности в окне, где запущен MCP-сервер.', true);
  }
}

// null means "nothing to answer" (a notification).
export async function handleMessage(msg: unknown): Promise<Obj | null> {
  if (!isObj(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(null, -32600, 'Неверный запрос: ожидается одно сообщение JSON-RPC 2.0.');
  if (msg.id === undefined) return null;
  const params = isObj(msg.params) ? msg.params : {};
  switch (msg.method) {
    case 'initialize':
      return ok(msg.id, {
        protocolVersion: VERSIONS.includes(params.protocolVersion as string) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'office-crm', version: '1.0.0' },
        instructions: 'Офис веб-студии: где сотрудники, опоздания, приход и уход, назначение заявок. Время ташкентское.',
      });
    case 'ping':
      return ok(msg.id, {});
    case 'tools/list':
      return ok(msg.id, { tools: TOOLS.map(({ run: _run, ...tool }) => tool) });
    case 'tools/call':
      return callTool(msg.id, params);
    default:
      return rpcError(msg.id, -32601, `Метод «${msg.method}» не поддерживается.`);
  }
}
