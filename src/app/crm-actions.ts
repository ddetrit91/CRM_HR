'use server';

import { formId } from '@/lib/form-id';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin, requireUser } from '@/lib/auth';
import { getClientById, insertClient, updateClientRow } from '@/lib/clients';
import { assignExecutor, getRequest, insertRequest, setStatus, updateRequestRow } from '@/lib/requests';
import { parseClientForm, parseRequestForm, type ClientErrors, type RequestErrors } from '@/lib/crm-validation';
import { setFlash } from '@/lib/set-flash';
import { EXECUTOR_STATUSES, isRequestStatus } from '@/lib/request-rules';
import { getEmployee } from '@/lib/employees';

export type ClientFormState = { errors?: ClientErrors; values?: Record<string, string> };
export type RequestFormState = { errors?: RequestErrors; values?: Record<string, string> };

const keep = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? '')]));

function refresh() {
  revalidatePath('/clients');
  revalidatePath('/requests');
  revalidatePath('/me');
}

export async function saveClientAction(_prev: ClientFormState, fd: FormData): Promise<ClientFormState> {
  await requireAdmin();
  const id = formId(fd);
  const values = keep(fd, ['name', 'phone', 'address', 'lat', 'lon']);
  const parsed = parseClientForm(fd);
  if (!parsed.ok) return { errors: parsed.errors, values };
  if (id === null) await insertClient(parsed.value);
  else {
    if (!(await getClientById(id))) redirect('/clients');
    await updateClientRow(id, parsed.value);
  }
  refresh();
  await setFlash('clientSaved', { name: parsed.value.name });
  redirect('/clients');
}

export async function saveRequestAction(_prev: RequestFormState, fd: FormData): Promise<RequestFormState> {
  await requireAdmin();
  const id = formId(fd);
  const values = keep(fd, ['clientId', 'title', 'description', 'executorId', 'status', 'dueDate']);
  const parsed = parseRequestForm(fd);
  if (!parsed.ok) return { errors: parsed.errors, values };
  const v = parsed.value;

  if (!(await getClientById(v.clientId))) return { errors: { client: 'clientRequired' }, values };
  if (v.executorId !== null && !(await getEmployee(v.executorId))) return { errors: { executor: 'invalid' }, values };

  if (id === null) await insertRequest(v);
  else {
    if (!(await getRequest(id))) redirect('/requests');
    await updateRequestRow(id, v);
  }
  refresh();
  await setFlash('requestSaved', { name: v.title });
  redirect('/requests');
}

// Quick assignment from the list (manager only). Empty value removes the executor.
export async function assignRequestAction(fd: FormData): Promise<boolean> {
  await requireAdmin();
  const requestId = Number(fd.get('requestId'));
  const raw = String(fd.get('executorId') ?? '');
  const executorId = raw === '' ? null : Number(raw);
  if (!Number.isInteger(requestId)) return false;
  if (executorId !== null && (!Number.isInteger(executorId) || !(await getEmployee(executorId)))) return false;
  await assignExecutor(requestId, executorId);
  refresh();
  return true;
}

// The executor moves their own request between assigned / in progress / done.
export async function setMyRequestStatusAction(fd: FormData): Promise<boolean> {
  const user = await requireUser();
  const requestId = Number(fd.get('requestId'));
  const status = fd.get('status');
  if (!Number.isInteger(requestId) || !isRequestStatus(status) || !EXECUTOR_STATUSES.includes(status)) return false;
  const request = await getRequest(requestId);
  if (!request || request.executorId !== user.id) return false;
  await setStatus(requestId, status);
  refresh();
  return true;
}
