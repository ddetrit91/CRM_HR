import { cookies } from 'next/headers';
import { FLASH_COOKIE, type Flash, type ToastKey } from './flash';

export async function setFlash(key: ToastKey, values?: Flash['values']) {
  // readable by the page script on purpose: it holds only the text of a notice
  (await cookies()).set(FLASH_COOKIE, JSON.stringify({ key, values }), { path: '/', maxAge: 30, sameSite: 'lax' });
}
