import { isRequestStatus, resolveStatus, type RequestStatus } from './request-rules';

export type ClientErrors = Partial<Record<'name' | 'phone' | 'address' | 'point', string>>;
export type RequestErrors = Partial<Record<'client' | 'title' | 'description' | 'executor' | 'status' | 'due', string>>;

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const get = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export function parseClientForm(fd: FormData) {
  const errors: ClientErrors = {};
  const name = get(fd, 'name');
  const phone = get(fd, 'phone');
  const address = get(fd, 'address');
  const lat = Number(get(fd, 'lat'));
  const lon = Number(get(fd, 'lon'));

  if (name.length < 2 || name.length > 80) errors.name = 'nameLength';
  if (!PHONE_RE.test(phone)) errors.phone = 'phoneFormat';
  if (address.length < 3 || address.length > 160) errors.address = 'addressLength';
  const hasPoint = get(fd, 'lat') !== '' && get(fd, 'lon') !== '';
  if (!hasPoint || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) errors.point = 'pickPoint';

  if (Object.keys(errors).length) return { ok: false as const, errors };
  return { ok: true as const, value: { name, phone, address, lat, lon } };
}

export type ParsedRequest = {
  clientId: number;
  title: string;
  description: string;
  executorId: number | null;
  status: RequestStatus;
  dueDate: string | null;
};

function isRealDate(s: string) {
  const d = new Date(`${s}T00:00:00Z`);
  return DATE_RE.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function parseRequestForm(fd: FormData) {
  const errors: RequestErrors = {};
  const clientId = Number(get(fd, 'clientId'));
  const title = get(fd, 'title');
  const description = get(fd, 'description');
  const executorRaw = get(fd, 'executorId');
  const statusRaw = get(fd, 'status') || 'new';
  const due = get(fd, 'dueDate');

  if (!Number.isInteger(clientId) || clientId <= 0) errors.client = 'clientRequired';
  if (title.length < 3 || title.length > 80) errors.title = 'titleLength';
  if (description.length > 1000) errors.description = 'descLength';

  let executorId: number | null = null;
  if (executorRaw) {
    executorId = Number(executorRaw);
    if (!Number.isInteger(executorId) || executorId <= 0) errors.executor = 'invalid';
  }
  if (due && !isRealDate(due)) errors.due = 'dueInvalid';

  let status: RequestStatus = 'new';
  if (!isRequestStatus(statusRaw)) errors.status = 'invalid';
  else if (!errors.executor) {
    const resolved = resolveStatus(statusRaw, executorId);
    if ('error' in resolved) errors.executor = resolved.error;
    else status = resolved.status;
  }

  if (Object.keys(errors).length) return { ok: false as const, errors };
  return {
    ok: true as const,
    value: { clientId, title, description, executorId, status, dueDate: due || null } satisfies ParsedRequest,
  };
}
