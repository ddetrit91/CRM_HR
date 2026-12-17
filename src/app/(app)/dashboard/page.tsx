import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees } from '@/lib/employees';
import StatusBadge from '@/components/StatusBadge';
import { getTodayByEmployee } from '@/lib/attendance';
import { localTime } from '@/lib/time';
import { lateToday } from '@/lib/attendance-rules';
import { reopenDayAction } from '@/app/attendance-actions';

export default async function DashboardPage() {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const me = await getTranslations('me');
  const reasons = await getTranslations('reasons');
  const t = await getTranslations('dashboard');
  const people = await listEmployees();
  // Times, lateness and reasons are shown to the manager only.
  const today = isAdmin ? await getTodayByEmployee() : null;

  const { missing, came } = today
    ? lateToday(people.filter((p) => p.role === 'employee'), today, new Date())
    : { missing: [], came: [] };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('subtitle')}</p>
      </div>
      {isAdmin && (missing.length > 0 || came.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {missing.length > 0 && (
            <div role="alert" className="card border-danger/60 bg-danger/10 p-4" data-testid="missing">
              <h2 className="font-semibold text-danger">{t('missingTitle')} · {missing.length}</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {missing.map(({ employee, minutes }) => (
                  <li key={employee.id}>
                    <b>{employee.fullName}</b> · {employee.position}
                    <span className="ml-2 text-muted">{me('late', { minutes })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {came.length > 0 && (
            <div className="card border-warn/60 bg-warn/10 p-4" data-testid="late">
              <h2 className="font-semibold text-warn">{t('lateTitle')} · {came.length}</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {came.map(({ employee, minutes, cameAt }) => (
                  <li key={employee.id}>
                    <b>{employee.fullName}</b> · {employee.position}
                    <span className="ml-2 text-muted">{t('cameAt', { time: localTime(new Date(cameAt)) })} · {me('late', { minutes })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {people.length === 0 ? (
        <p className="text-muted">{t('empty')}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => {
            const info = today?.get(p.id);
            return (
            <li key={p.id} className="card p-4 transition-transform hover:-translate-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{p.fullName}</div>
                  <div className="text-sm text-muted">{p.position}</div>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-3 text-sm text-muted">{p.seatLabel ?? t('noSeat')}</div>
              {info && (
                <div className="mt-2 space-y-1 border-t border-border pt-2 text-sm">
                  <div>
                    {me('came')}: <b>{localTime(new Date(info.cameAt))}</b>
                    {info.lateMinutes > 0 && <span className="ml-2 text-warn">{me('late', { minutes: info.lateMinutes })}</span>}
                  </div>
                  {p.status === 'out' && info.outReason && <div className="text-muted">{reasons(info.outReason)}</div>}
                  {p.status === 'off' && info.closed && (
                    <form action={reopenDayAction}>
                      <input type="hidden" name="employeeId" value={p.id} />
                      <button className="btn btn-ghost !py-1 text-sm">{t('reopen')}</button>
                    </form>
                  )}
                </div>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
