// An error whose text is meant for the person (or the AI) who asked. Anything else is logged and hidden.
export class UserError extends Error {}

const BUSY = /SQLITE_BUSY|database is locked/;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The site writes to the same SQLite file from another process: wait a little instead of failing at once.
export async function retryBusy<T>(work: () => Promise<T>, tries = 6): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await work();
    } catch (e) {
      if (!BUSY.test(String(e))) throw e;
      if (i >= tries) throw new UserError('База сейчас занята другой записью. Повторите запрос через несколько секунд.');
      await pause(100 * i);
    }
  }
}
