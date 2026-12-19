'use client';

import { startTransition, useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion } from 'motion/react';
import { attendanceAction, type AttendanceState } from '@/app/attendance-actions';
import type { Status } from '@/lib/employees';
import type { ToastKey } from '@/lib/flash';
import ConfirmDialog from './ConfirmDialog';
import { toast } from './Toaster';

type Props = {
  status: Status;
  dayClosed: boolean;
  requests: { id: number; title: string; client: string }[];
};

function doneKey(fd: FormData): ToastKey {
  if (fd.get('type') === 'arrive') return 'arrived';
  if (fd.get('type') === 'return') return 'returned';
  return fd.get('reason') === 'end_of_day' ? 'finished' : 'left';
}

export default function AttendanceControls({ status, dayClosed, requests }: Props) {
  const t = useTranslations('me');
  const tr = useTranslations('reasons');
  const te = useTranslations('errors');
  const [choosing, setChoosing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [state, action, pending] = useActionState<AttendanceState, FormData>(async (prev, fd) => {
    const result = await attendanceAction(prev, fd);
    setChoosing(false);
    if (result.time) toast(doneKey(fd), { time: result.time });
    return result;
  }, {});

  function finish() {
    const fd = new FormData();
    fd.set('type', 'leave');
    fd.set('reason', 'end_of_day');
    startTransition(() => action(fd));
  }

  if (dayClosed) return <p className="note text-muted">{t('dayClosed')}</p>;

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        {status === 'off' && (
          <button name="type" value="arrive" disabled={pending} aria-busy={pending} className="btn btn-primary w-full !py-4 text-lg">
            {t('arrive')}
          </button>
        )}

        {status === 'out' && (
          <button name="type" value="return" disabled={pending} aria-busy={pending} className="btn btn-primary w-full !py-4 text-lg">
            {t('return')}
          </button>
        )}

        {status === 'in' && (
          <button
            type="button"
            onClick={() => setChoosing((v) => !v)}
            aria-expanded={choosing}
            className="btn btn-primary w-full !py-4 text-lg"
          >
            {t('leave')}
          </button>
        )}

        <AnimatePresence initial={false}>
          {choosing && status === 'in' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <input type="hidden" name="type" value="leave" />
              <p className="mb-2 text-sm font-medium text-muted">{t('chooseReason')}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button name="reason" value="lunch" disabled={pending} className="btn btn-ghost !py-3">{tr('lunch')}</button>
                <button name="reason" value="personal" disabled={pending} className="btn btn-ghost !py-3">{tr('personal')}</button>
                {requests.map((r) => (
                  <button key={r.id} name="reason" value={`request:${r.id}`} disabled={pending} className="btn btn-ghost !justify-start !py-3 text-left">
                    <span>
                      <span className="block">{tr('request')}: {r.title}</span>
                      <span className="block text-xs font-normal text-muted">{r.client}</span>
                    </span>
                  </button>
                ))}
              </div>
              {requests.length === 0 && <p className="mt-2 text-sm text-muted">{t('noRequests')}</p>}
            </motion.div>
          )}
        </AnimatePresence>

        {status !== 'off' && (
          <div className="border-t border-border pt-4">
            <button type="button" disabled={pending} onClick={() => setConfirmEnd(true)} className="btn btn-ghost w-full !py-4 text-lg">
              {t('finishWork')}
            </button>
          </div>
        )}
      </form>
      <ConfirmDialog open={confirmEnd} title={t('finishTitle')} text={t('finishConfirm')} yes={t('finishYes')} no={t('cancel')} onYes={finish} onClose={() => setConfirmEnd(false)} />

      {state.error && (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{te(state.error)}</p>
      )}
    </div>
  );
}
