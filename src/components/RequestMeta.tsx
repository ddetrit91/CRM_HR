import { useFormatter, useTranslations } from 'next-intl';
import { dueOf } from '@/lib/due';
import type { CrmRequest } from '@/lib/requests';

// "Срок завтра", "Просрочена на 2 дня": the due date as a person would say it.
export function DueText({ request, today }: { request: CrmRequest; today: string }) {
  const t = useTranslations('requests');
  const format = useFormatter();
  const due = dueOf(request.dueDate, request.status === 'done', today);
  if (due.kind === 'none') return <span className="text-muted">{t('noDueLine')}</span>;
  if (due.kind === 'late') return <span className="font-medium text-danger">{t('late', { days: due.days })}</span>;
  if (due.kind === 'today') return <span className="font-medium text-warn">{t('dueToday')}</span>;
  if (due.kind === 'tomorrow') return <span>{t('dueTomorrow')}</span>;
  const date = format.dateTime(new Date(`${request.dueDate}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return <span className="text-muted">{t('dueOn', { date })}</span>;
}

export function PhoneLink({ phone, className = 'num link' }: { phone: string; className?: string }) {
  return <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className={className}>{phone}</a>;
}
