'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AnimatePresence, motion } from 'motion/react';
import { attendanceAction, type AttendanceState } from '@/app/attendance-actions';
import type { Status } from '@/lib/employees';

type Props = {
  status: Status;
  dayClosed: boolean;
  requests: { id: number; title: string; client: string }[];
};

export default function AttendanceControls({ status, dayClosed, requests }: Props) {
  const t = useTranslations('me');
  const tr = useTranslations('reasons');
  const te = useTranslations('errors');
  const [choosing, setChoosing] = useState(false);
  const [state, action, pending] = useActionState<AttendanceState, FormData>(async (prev, fd) => {
    const result = await attendanceAction(prev, fd);
    setChoosing(false);
    return result;
  }, {});

  if (dayClosed) return <p className="card p-5 text-muted">{t('dayClosed')}</p>;

  return (
    <div className="card space-y-4 p-5">
      <form action={action} className="space-y-4">
        {status === 'off' && (
          <button name="type" value="arrive" disabled={pending} className="btn btn-primary w-full !py-4 text-lg">
            {t('arrive')}
          </button>
        )}

        {status === 'out' && (
          <button name="type" value="return" disabled={pending} className="btn btn-primary w-full !py-4 text-lg">
            {t('return')}
          </button>
        )}

        {status !== 'off' && (
          <button
            type="button"
            onClick={() => setChoosing((v) => !v)}
            aria-expanded={choosing}
            className={`btn w-full !py-4 text-lg ${status === 'in' ? 'btn-primary' : 'btn-ghost'}`}
          >
            {status === 'in' ? t('leave') : t('finish')}
          </button>
        )}

        <AnimatePresence initial={false}>
          {choosing && status !== 'off' && (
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
                {status === 'in' && (
                  <>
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
                  </>
                )}
                <button name="reason" value="end_of_day" disabled={pending} className="btn btn-ghost !py-3 text-danger sm:col-span-2">
                  {tr('end_of_day')}
                </button>
              </div>
              {status === 'in' && requests.length === 0 && <p className="mt-2 text-sm text-muted">{t('noRequests')}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {state.error && (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{te(state.error)}</p>
      )}
    </div>
  );
}
