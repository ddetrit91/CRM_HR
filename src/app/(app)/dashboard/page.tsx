import { getTranslations } from 'next-intl/server';
import { requireWorking } from '@/lib/auth';
import { listEmployees, type Employee, type Status } from '@/lib/employees';
import { getTodayByEmployee } from '@/lib/attendance';
import { lateToday } from '@/lib/attendance-rules';
import { getPlan } from '@/lib/office-plan';
import { maySee } from '@/lib/position-rules';
import { officeDots } from '@/lib/office-dots';
import { livePositions } from '@/lib/positions';
import { roomAt } from '@/lib/rooms';
import { spanText } from '@/lib/span';
import { localTime } from '@/lib/time';
import { reopenDayAction } from '@/app/attendance-actions';
import AutoRefresh from '@/components/AutoRefresh';
import OfficeClock from '@/components/OfficeClock';
import { Layer, Stage } from '@/components/Parallax';
import { PickProvider, PickRow } from '@/components/Pick';
import SubmitButton from '@/components/SubmitButton';
import ToastForm from '@/components/ToastForm';
import Avatar from '@/components/Avatar';
import MiniMap from '@/components/MiniMap';
import OfficePlan from '@/components/OfficePlan';

export default async function DashboardPage() {
  const user = await requireWorking();
  const isAdmin = user.role === 'admin';
  const me = await getTranslations('me');
  const reasons = await getTranslations('reasons');
  const t = await getTranslations('dashboard');
  const ts = await getTranslations('status');
  const tz = await getTranslations('zoneKind');
  const [people, plan, positions] = await Promise.all([listEmployees(), getPlan(), livePositions()]);
  const live = positions.filter((l) => maySee(user, l) && l.kind === 'plan');
  // Times, lateness and reasons are shown to the manager only.
  const today = isAdmin ? await getTodayByEmployee() : null;
  const { missing, came } = today
    ? lateToday(people.filter((p) => p.role === 'employee'), today, new Date())
    : { missing: [], came: [] };
  const span = (minutes: number) => spanText(me, minutes);
  const clock = (iso: string) => localTime(new Date(iso));
  const group = (s: Status) => people.filter((p) => p.status === s);

  function where(p: Employee): string {
    const info = today?.get(p.id);
    if (p.status === 'in') {
      const at = live.find((l) => l.employeeId === p.id);
      const room = at && roomAt(plan.zones, { x: at.x!, y: at.y! });
      if (room) return room.name || tz(room.kind);
      const seat = plan.seats.find((s) => s.occupant?.id === p.id);
      return seat ? t('atSeat', { seat: seat.label }) : t('noSeat');
    }
    if (p.status === 'out' && info?.outReason) return t('outSince', { reason: reasons(info.outReason), time: clock(info.outSince!) });
    if (p.status === 'off' && info) return t('dayDone');
    if (p.status === 'off' && isAdmin) return t('notMarked');
    return p.position;
  }

  return (
    <PickProvider>
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <AutoRefresh />
      <section className="min-w-0">
        <Stage className="relative lg:sticky lg:top-24">
          <h1 className="title relative z-10 max-w-[12em]" data-testid="headline">
            {t('headline', { in: group('in').length, out: group('out').length })}
          </h1>
          <Layer depth={-24} className={`pointer-events-none mt-2 flex justify-end lg:-mt-14 ${plan.imageUrl ? 'mb-3' : '-mb-[6%] lg:-mb-[19%]'}`}><OfficeClock initial={localTime(new Date())} /></Layer>
          <Layer depth={-60} className="relative"><OfficePlan plan={plan} meId={user.id} /></Layer>
          <p className="mt-2 text-sm text-muted">{t('pickHint')}</p>
        </Stage>
      </section>

      <aside className="space-y-7">
        {missing.length > 0 && (
          <div role="alert" className="note note-danger" data-testid="missing">
            <h2 className="font-medium text-danger">{t('missingTitle')}: {missing.length}</h2>
            <ul className="mt-1 text-sm">
              {missing.map(({ employee, minutes }) => (
                <li key={employee.id}>
                  <PickRow id={employee.id} className="num flex justify-between gap-3 py-1">
                    <span>{employee.fullName}</span>
                    <span className="text-muted">{span(minutes)}</span>
                  </PickRow>
                </li>
              ))}
            </ul>
          </div>
        )}
        {came.length > 0 && (
          <div className="note note-warn" data-testid="late">
            <h2 className="font-medium text-warn">{t('lateTitle')}: {came.length}</h2>
            <ul className="mt-1 text-sm">
              {came.map(({ employee, minutes, cameAt }) => (
                <li key={employee.id}>
                  <PickRow id={employee.id} className="num flex justify-between gap-3 py-1">
                    <span>{employee.fullName}</span>
                    <span className="text-muted">{clock(cameAt)}, +{span(minutes)}</span>
                  </PickRow>
                </li>
              ))}
            </ul>
          </div>
        )}
        {today && <MiniMap plan={plan} initial={officeDots(people, plan, live, today)} />}
        {people.length === 0 && <p className="text-muted">{t('empty')}</p>}
        {(['in', 'out', 'off'] as const).map((status) => {
          const list = group(status);
          if (!list.length) return null;
          return (
            <section key={status}>
              <h2 className="heading mb-2">{ts(status)}</h2>
              <ul className="rows">
                {list.map((p) => {
                  const info = today?.get(p.id);
                  return (
                    <li key={p.id} className="flex items-center gap-2 py-1">
                      <PickRow id={p.id} className="-mx-2 flex min-w-0 flex-1 items-center gap-3 px-2 py-1.5">
                        <Avatar id={p.id} female={p.gender === 'f'} status={p.status} className="size-11" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{p.fullName}</span>
                          <span className="block text-sm text-muted">{where(p)}</span>
                        </span>
                        {info && <span className="num">{clock(info.cameAt)}</span>}
                      </PickRow>
                      {p.status === 'off' && info?.closed && (
                        <ToastForm action={reopenDayAction} done="reopened" values={{ name: p.fullName }}>
                          <input type="hidden" name="employeeId" value={p.id} />
                          <SubmitButton className="btn btn-ghost text-sm">{t('reopen')}</SubmitButton>
                        </ToastForm>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </aside>
    </div>
    </PickProvider>
  );
}
